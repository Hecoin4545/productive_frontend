import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getPlans, sendPlanReminderEmail, updatePlan, updateWork } from '../services/api.js';
import {
  analyzePlan,
  evaluateDueReminder,
  normalizeReminderConfig,
  playReminderChime,
  sendDesktopNotification
} from '../utils/planReminders.js';

const PlanReminderContext = createContext(null);

function getStorageKey(user) {
  const uid = user?._id || user?.id || user?.email || 'anon';
  return `arcstep_plan_reminders_${uid}`;
}

function loadLocalState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalState(storageKey, data) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function PlanReminderProvider({ children }) {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [desktopPermission, setDesktopPermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const storageKey = useMemo(() => getStorageKey(user), [user]);
  const localStateRef = useRef({});
  const plansRef = useRef([]);
  plansRef.current = plans;

  const updateLocalPlanState = useCallback((planId, updater) => {
    const prevAll = localStateRef.current || {};
    const prevOne = prevAll[planId] || {};
    const nextOne = typeof updater === 'function' ? updater(prevOne) : { ...prevOne, ...updater };
    const nextAll = { ...prevAll, [planId]: nextOne };
    localStateRef.current = nextAll;
    saveLocalState(storageKey, nextAll);
    return nextOne;
  }, [storageKey]);

  const fetchPlans = useCallback(async () => {
    if (!user) {
      setPlans([]);
      setActiveAlerts([]);
      return;
    }
    try {
      const res = await getPlans();
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setPlans(list);
    } catch {
      // Silently ignore transient fetch issues in background
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPlans([]);
      setActiveAlerts([]);
      localStateRef.current = {};
      return;
    }
    localStateRef.current = loadLocalState(storageKey);
    fetchPlans();
  }, [user, storageKey, fetchPlans]);

  // Listen to updates from PlanPage so both stay in sync without extra roundtrips
  useEffect(() => {
    const handleSync = (e) => {
      const detail = e.detail || {};
      if (Array.isArray(detail.plans)) {
        setPlans(detail.plans);
      } else if (detail.plan) {
        setPlans(prev => {
          const exists = prev.some(p => p._id === detail.plan._id);
          if (detail.deleted) return prev.filter(p => p._id !== detail.plan._id);
          if (exists) return prev.map(p => (p._id === detail.plan._id ? detail.plan : p));
          return [...prev, detail.plan];
        });
      } else {
        fetchPlans();
      }
    };
    window.addEventListener('plan-events-updated', handleSync);
    return () => window.removeEventListener('plan-events-updated', handleSync);
  }, [fetchPlans]);

  // Refresh shared progress even outside the workspace.
  useEffect(() => {
    if (!user) return undefined;
    const refreshId = setInterval(fetchPlans, 60000);
    return () => clearInterval(refreshId);
  }, [user, fetchPlans]);

  // Core 20-second reminder tick
  const runCheck = useCallback((options = {}) => {
    const { manualPlanId = null, forceManual = false } = options;
    const currentNow = new Date();
    setNow(currentNow);

    const currentPlans = plansRef.current || [];
    const newAlerts = [];
    let playedSound = false;

    for (const plan of currentPlans) {
      if (manualPlanId && plan._id !== manualPlanId) continue;

      const analysis = analyzePlan(plan, currentNow);
      if (analysis.isClosed || analysis.isEnded) continue;

      // Ensure firstSeenAt exists
      let localRec = localStateRef.current[plan._id];
      if (!localRec || !localRec.firstSeenAt) {
        localRec = updateLocalPlanState(plan._id, {
          firstSeenAt: plan.createdAt ? new Date(plan.createdAt).getTime() : currentNow.getTime()
        });
      }

      if (forceManual) {
        const parts = [];
        if (analysis.pendingPrep.length > 0) parts.push(`${analysis.pendingPrep.length} prep task${analysis.pendingPrep.length === 1 ? '' : 's'} left`);
        if (analysis.pendingPhases.length > 0) parts.push(`${analysis.pendingPhases.length} phase${analysis.pendingPhases.length === 1 ? '' : 's'} remaining`);
        if (analysis.nextMilestoneLabel) parts.push(`next: ${analysis.nextMilestoneLabel}`);
        if (manualPlanId || analysis.remainingCount > 0 || analysis.isTimelineNear || analysis.isLive) {
          newAlerts.push({
            planId: plan._id,
            plan,
            analysis,
            reason: analysis.isTimelineNear ? 'timeline' : 'interval',
            headline: analysis.isTimelineNear && analysis.nextMilestoneLabel
              ? `TIMELINE CHECK // ${analysis.nextMilestoneLabel.toUpperCase()}`
              : 'EVENT REMINDER CHECK-IN',
            detail: parts.join(' · ') || 'Event active on your competition plan',
            triggeredAt: currentNow.toISOString()
          });
          if (!playedSound && analysis.cfg.notifySound) {
            playReminderChime();
            playedSound = true;
          }
        }
        continue;
      }

      const decision = evaluateDueReminder(plan, analysis, localRec, currentNow);
      if (!decision.shouldNotify) continue;

      // Mark locally immediately to prevent multi-tab or re-tick spam
      const nextMilestones = decision.milestoneKey
        ? [...new Set([...(localRec.notifiedMilestones || []), decision.milestoneKey])].slice(-40)
        : (localRec.notifiedMilestones || []);

      updateLocalPlanState(plan._id, {
        lastRemindedAt: currentNow.getTime(),
        notifiedMilestones: nextMilestones
      });

      // Persist lastRemindedAt lightly to backend
      updatePlan(plan._id, {
        reminderConfig: { lastRemindedAt: currentNow.toISOString() }
      }).catch(() => {});

      // Dispatch optional desktop notification
      if (analysis.cfg.notifyDesktop) {
        sendDesktopNotification(
          `Arcstep: ${plan.title}`,
          `${decision.headline} — ${decision.detail}`,
          () => {
            window.location.href = plan.category === 'hackathon' ? `/hackathons/${plan._id}` : `/plan?event=${plan._id}`;
          }
        );
      }

      // Dispatch optional chime
      if (!playedSound && analysis.cfg.notifySound) {
        playReminderChime();
        playedSound = true;
      }

      // Dispatch optional email reminder (throttled server-side too)
      if (analysis.cfg.notifyEmail && plan.category !== 'hackathon') {
        sendPlanReminderEmail(plan._id, {
          countdownText: analysis.countdown.label
        }).catch(() => {});
      }

      newAlerts.push({
        planId: plan._id,
        plan,
        analysis,
        reason: decision.reason,
        phaseKey: decision.phaseKey,
        headline: decision.headline,
        detail: decision.detail,
        triggeredAt: currentNow.toISOString()
      });
    }

    if (newAlerts.length > 0) {
      setActiveAlerts(prev => {
        const merged = [...prev];
        for (const alert of newAlerts) {
          const idx = merged.findIndex(a => a.planId === alert.planId);
          if (idx >= 0 && merged[idx].reason === 'deadline' && alert.reason !== 'deadline') continue;
          if (idx >= 0) merged[idx] = alert;
          else merged.unshift(alert);
        }
        return merged.slice(0, 5);
      });
    }
  }, [updateLocalPlanState]);

  useEffect(() => {
    if (!user || plans.length === 0) return undefined;
    // Initial check shortly after plans load
    const bootTimer = setTimeout(() => runCheck(), 1500);
    const intervalId = setInterval(() => runCheck(), 20000);
    return () => {
      clearTimeout(bootTimer);
      clearInterval(intervalId);
    };
  }, [user, plans.length, runCheck]);

  // Keep activeAlerts fresh when plans change (e.g., user checks off an item)
  useEffect(() => {
    setActiveAlerts(prev => prev
      .map(alert => {
        const freshPlan = plans.find(p => p._id === alert.planId);
        if (!freshPlan) return null;
        const freshAnalysis = analyzePlan(freshPlan, now);
        if (freshAnalysis.isClosed || freshAnalysis.isEnded || !freshAnalysis.cfg.enabled) return null;
        if (alert.phaseKey && !freshAnalysis.pendingPhases.some(p => p.phaseKey === alert.phaseKey && p.endDt >= now)) return null;
        return { ...alert, plan: freshPlan, analysis: freshAnalysis };
      })
      .filter(Boolean)
    );
  }, [plans, now]);

  const requestDesktopPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setDesktopPermission('unsupported');
      return 'unsupported';
    }
    const perm = await Notification.requestPermission();
    setDesktopPermission(perm);
    return perm;
  }, []);

  const dismissAlert = useCallback((planId) => {
    const nowMs = Date.now();
    updateLocalPlanState(planId, { lastRemindedAt: nowMs });
    setActiveAlerts(prev => prev.filter(a => a.planId !== planId));
  }, [updateLocalPlanState]);

  const snoozePlan = useCallback(async (planId, minutes = 15) => {
    const until = new Date(Date.now() + minutes * 60 * 1000);
    updateLocalPlanState(planId, { snoozedUntil: until.getTime(), lastRemindedAt: Date.now() });
    setActiveAlerts(prev => prev.filter(a => a.planId !== planId));
    setPlans(prev => prev.map(p => (
      p._id === planId
        ? { ...p, reminderConfig: { ...normalizeReminderConfig(p.reminderConfig), snoozedUntil: until.toISOString() } }
        : p
    )));
    try {
      const res = await updatePlan(planId, {
        reminderConfig: { snoozedUntil: until.toISOString() }
      });
      if (res.data?.data) {
        window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: res.data.data } }));
      }
    } catch {
      // Local snooze remains active
    }
  }, [updateLocalPlanState]);

  const updateReminderConfig = useCallback(async (planId, patch) => {
    if (patch.snoozedUntil === null) {
      updateLocalPlanState(planId, { snoozedUntil: 0 });
    }
    setPlans(prev => prev.map(p => (
      p._id === planId
        ? { ...p, reminderConfig: { ...normalizeReminderConfig(p.reminderConfig), ...patch } }
        : p
    )));
    try {
      const res = await updatePlan(planId, { reminderConfig: patch });
      if (res.data?.data) {
        window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: res.data.data } }));
      }
      return res.data?.data;
    } catch (err) {
      fetchPlans();
      throw err;
    }
  }, [updateLocalPlanState, fetchPlans]);

  const togglePrepItem = useCallback(async (plan, prepIdx) => {
    const nextPrep = (plan.prepChecklist || []).map((item, idx) =>
      idx === prepIdx ? { ...item, done: !item.done } : item
    );
    const optimistic = { ...plan, prepChecklist: nextPrep };
    setPlans(prev => prev.map(p => (p._id === plan._id ? optimistic : p)));
    window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: optimistic } }));
    try {
      const res = plan.category === 'hackathon'
        ? await updateWork(plan._id, { item: nextPrep[prepIdx]._id, done: nextPrep[prepIdx].done, inProgress: false })
        : await updatePlan(plan._id, { prepChecklist: nextPrep });
      if (res.data?.data) {
        window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: res.data.data } }));
      }
    } catch {
      fetchPlans();
    }
  }, [fetchPlans]);

  const togglePhaseItem = useCallback(async (plan, phaseIdx) => {
    const nextSchedule = (plan.schedule || []).map((ph, idx) =>
      idx === phaseIdx ? { ...ph, completed: !ph.completed } : ph
    );
    const optimistic = { ...plan, schedule: nextSchedule };
    setPlans(prev => prev.map(p => (p._id === plan._id ? optimistic : p)));
    window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: optimistic } }));
    try {
      const res = plan.category === 'hackathon'
        ? await updateWork(plan._id, { kind: 'round', item: nextSchedule[phaseIdx]._id, done: nextSchedule[phaseIdx].completed })
        : await updatePlan(plan._id, { schedule: nextSchedule });
      if (res.data?.data) {
        window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan: res.data.data } }));
      }
    } catch {
      fetchPlans();
    }
  }, [fetchPlans]);

  const triggerManualCheck = useCallback((planId = null) => {
    runCheck({ manualPlanId: planId, forceManual: true });
  }, [runCheck]);

  const sendManualEmail = useCallback(async (planId) => {
    const plan = plansRef.current.find(p => p._id === planId);
    const analysis = plan ? analyzePlan(plan, new Date()) : null;
    const res = await sendPlanReminderEmail(planId, {
      force: true,
      countdownText: analysis?.countdown?.label || 'Scheduled Check-in'
    });
    return res.data;
  }, []);

  const planSummaries = useMemo(() => {
    return plans
      .map(plan => ({
        plan,
        analysis: analyzePlan(plan, now)
      }))
      .filter(({ analysis }) => !analysis.isClosed && !analysis.isEnded)
      .sort((a, b) => a.analysis.urgencyScore - b.analysis.urgencyScore);
  }, [plans, now]);

  const totalAttentionCount = useMemo(() => {
    return planSummaries.filter(({ analysis }) => analysis.remainingCount > 0 || analysis.isTimelineNear || analysis.isLive).length;
  }, [planSummaries]);

  const hasUrgentTimeline = useMemo(() => {
    return planSummaries.some(({ analysis }) => analysis.isTimelineNear || analysis.isLive);
  }, [planSummaries]);

  const value = {
    plans,
    planSummaries,
    activeAlerts,
    totalAttentionCount,
    hasUrgentTimeline,
    desktopPermission,
    requestDesktopPermission,
    triggerManualCheck,
    dismissAlert,
    snoozePlan,
    updateReminderConfig,
    togglePrepItem,
    togglePhaseItem,
    sendManualEmail,
    refreshPlans: fetchPlans
  };

  return (
    <PlanReminderContext.Provider value={value}>
      {children}
    </PlanReminderContext.Provider>
  );
}

export const usePlanReminders = () => {
  const ctx = useContext(PlanReminderContext);
  if (!ctx) throw new Error('usePlanReminders must be used within PlanReminderProvider');
  return ctx;
};

export default PlanReminderContext;
