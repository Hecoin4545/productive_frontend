import { DateTime } from 'luxon';

export const DEFAULT_REMINDER_CONFIG = {
  enabled: true,
  intervalMinutes: 60,
  leadMinutes: 30,
  notifyDesktop: true,
  notifySound: true,
  notifyEmail: false,
  lastRemindedAt: null,
  lastEmailSentAt: null,
  snoozedUntil: null
};

export const INTERVAL_OPTIONS = [
  { value: 15, label: 'Every 15m' },
  { value: 30, label: 'Every 30m' },
  { value: 60, label: 'Every 1h' },
  { value: 120, label: 'Every 2h' },
  { value: 240, label: 'Every 4h' }
];

export const LEAD_OPTIONS = [
  { value: 15, label: '15m before' },
  { value: 30, label: '30m before' },
  { value: 60, label: '1h before' },
  { value: 120, label: '2h before' }
];

export function normalizeReminderConfig(raw) {
  return {
    ...DEFAULT_REMINDER_CONFIG,
    ...(raw && typeof raw === 'object' ? raw : {})
  };
}

export function toDateKey(val) {
  if (typeof val === 'string' && /^\d{4}-\d\d-\d\d/.test(val)) return val.slice(0, 10);
  const d = new Date(val);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parsePlanDateTime(dateVal, timeStr = '09:00', zone) {
  const key = typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateVal)
    ? dateVal.slice(0, 10)
    : toDateKey(dateVal || new Date());
  if (zone) return DateTime.fromISO(key + 'T' + (timeStr || '09:00'), { zone }).toJSDate();
  const [y, m, d] = key.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
}

export function formatMinutesShort(mins) {
  if (mins <= 0) return 'now';
  if (mins < 60) return `${mins}m`;
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  const remMins = mins % 60;
  if (days > 0) return `${days}d ${hours}h`;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}

export function getCountdownBadge(plan, now = new Date()) {
  if (plan.status === 'completed') return { label: 'COMPLETED', tone: 'success' };
  const start = parsePlanDateTime(plan.startDate, plan.startTime || '09:00', plan.timeZone);
  const end = parsePlanDateTime(plan.endDate || plan.startDate, plan.endTime || '21:00', plan.timeZone);

  if (now >= start && now <= end) {
    const remMins = Math.max(1, Math.round((end - now) / 60000));
    if (remMins < 60) return { label: `LIVE · ${remMins}M LEFT`, tone: 'live' };
    const remHrs = Math.max(1, Math.round(remMins / 60));
    return { label: `LIVE · ${remHrs}H LEFT`, tone: 'live' };
  }
  if (now > end) {
    return { label: 'ENDED', tone: 'muted' };
  }
  const diffMins = Math.max(0, Math.round((start - now) / 60000));
  const days = Math.floor(diffMins / 1440);
  const hours = Math.floor((diffMins % 1440) / 60);
  if (days > 0) return { label: `T-${days}D ${hours}H`, tone: 'upcoming' };
  return { label: `T-${hours}H ${diffMins % 60}M`, tone: 'soon' };
}

/**
 * Analyze a PlanEvent to determine what tasks/phases remain and which timeline milestone is approaching.
 */
export function analyzePlan(plan, now = new Date()) {
  const cfg = normalizeReminderConfig(plan.reminderConfig);
  const eventStart = parsePlanDateTime(plan.startDate, plan.startTime || '09:00', plan.timeZone);
  let eventEnd = parsePlanDateTime(plan.endDate || plan.startDate, plan.endTime || '21:00', plan.timeZone);
  if (eventEnd < eventStart) {
    eventEnd = new Date(eventEnd.getTime() + 86400000);
  }

  const allPhases = (plan.schedule || []).map((ph, index) => {
    const baseDate = ph.date || toDateKey(plan.startDate);
    const startDt = parsePlanDateTime(baseDate, ph.startTime || '09:00', plan.timeZone);
    let endDt = parsePlanDateTime(ph.endDate || baseDate, ph.endTime || '10:00', plan.timeZone);
    if (endDt < startDt) {
      endDt = new Date(endDt.getTime() + 86400000);
    }
    return {
      ...ph,
      index,
      phaseKey: String(ph._id || `${index}-${ph.title}`),
      startDt,
      endDt
    };
  });

  const latestPhaseEnd = allPhases.reduce((maxDt, ph) => (ph.endDt > maxDt ? ph.endDt : maxDt), eventEnd);
  const effectiveEnd = latestPhaseEnd > eventEnd ? latestPhaseEnd : eventEnd;

  const isClosed = plan.status === 'completed' || plan.status === 'archived';
  const isEnded = now > effectiveEnd;
  const isLive = !isClosed && now >= eventStart && now <= eventEnd;

  const minsToStart = Math.round((eventStart - now) / 60000);
  const minsToEnd = Math.round((eventEnd - now) / 60000);

  const pendingPrep = (plan.prepChecklist || [])
    .map((item, index) => ({ ...item, index }))
    .filter(item => !item.done);

  const pendingPhases = allPhases.filter(ph => !ph.completed).sort((a, b) => a.endDt - b.endDt);

  const activePhase = pendingPhases.find(ph => now >= ph.startDt && now <= ph.endDt) || null;
  const upcomingPhases = pendingPhases
    .filter(ph => ph.startDt > now)
    .sort((a, b) => a.startDt - b.startDt);
  const nextPhase = upcomingPhases[0] || null;
  const overduePhases = pendingPhases.filter(ph => ph.endDt < now && now <= effectiveEnd);

  const minsToNextPhase = nextPhase ? Math.round((nextPhase.startDt - now) / 60000) : null;
  const minsToActivePhaseEnd = activePhase ? Math.round((activePhase.endDt - now) / 60000) : null;

  const isEventApproaching = !isClosed && !isLive && !isEnded && minsToStart >= 0 && minsToStart <= cfg.leadMinutes;
  const isPhaseApproaching = !isClosed && !isEnded && nextPhase && minsToNextPhase >= 0 && minsToNextPhase <= cfg.leadMinutes;
  const isWrapUpApproaching = !isClosed && isLive && minsToEnd >= 0 && minsToEnd <= cfg.leadMinutes;
  const isTimelineNear = Boolean(isEventApproaching || isPhaseApproaching || isWrapUpApproaching || activePhase);

  let nextMilestoneLabel = null;
  let nextMilestoneMins = null;
  if (activePhase) {
    nextMilestoneLabel = `Active phase: ${activePhase.title}`;
    nextMilestoneMins = Math.max(0, minsToActivePhaseEnd || 0);
  } else if (nextPhase) {
    nextMilestoneLabel = `${nextPhase.title}`;
    nextMilestoneMins = Math.max(0, minsToNextPhase || 0);
  } else if (!isLive && !isEnded && minsToStart >= 0) {
    nextMilestoneLabel = 'Event starts';
    nextMilestoneMins = minsToStart;
  } else if (isLive && minsToEnd >= 0) {
    nextMilestoneLabel = 'Event window closes';
    nextMilestoneMins = minsToEnd;
  }

  const remainingCount = pendingPrep.length + pendingPhases.length + (plan.registrationStatus === 'not_registered' ? 1 : 0);
  const countdown = getCountdownBadge(plan, now);

  // Lower score = higher urgency
  const urgencyScore = isClosed || isEnded
    ? 9999999
    : isLive
      ? (isPhaseApproaching ? -200 : -100) + (nextPhase ? minsToNextPhase : minsToEnd)
      : Math.max(0, minsToStart);

  return {
    cfg,
    eventStart,
    eventEnd,
    effectiveEnd,
    isClosed,
    isEnded,
    isLive,
    minsToStart,
    minsToEnd,
    pendingPrep,
    pendingPhases,
    activePhase,
    nextPhase,
    overduePhases,
    minsToNextPhase,
    minsToActivePhaseEnd,
    isEventApproaching,
    isPhaseApproaching,
    isWrapUpApproaching,
    isTimelineNear,
    nextMilestoneLabel,
    nextMilestoneMins,
    remainingCount,
    countdown,
    urgencyScore
  };
}

/**
 * Determine whether a reminder should fire right now for a plan.
 */
export function evaluateDueReminder(plan, analysis, localRecord = {}, now = new Date()) {
  const { cfg, isClosed, isEnded, isLive, minsToStart, minsToEnd, activePhase, nextPhase, minsToNextPhase, pendingPrep, pendingPhases, remainingCount } = analysis;

  if (!cfg.enabled || isClosed || isEnded) {
    return { shouldNotify: false };
  }

  const nowMs = now.getTime();
  const snoozedCandidates = [
    cfg.snoozedUntil ? new Date(cfg.snoozedUntil).getTime() : 0,
    localRecord.snoozedUntil || 0
  ];
  const snoozedUntilMs = Math.max(...snoozedCandidates);
  if (snoozedUntilMs > nowMs) {
    return { shouldNotify: false };
  }

  const notifiedMilestones = Array.isArray(localRecord.notifiedMilestones) ? localRecord.notifiedMilestones : [];

  if (plan.category === 'hackathon') {
    for (const phase of pendingPhases) {
      if (phase.type === 'break') continue;
      const minutes = Math.ceil((phase.endDt - now) / 60000);
      if (minutes <= 0) continue;
      const threshold = [60, 1440, 4320].find(lead => minutes <= lead);
      if (!threshold) continue;
      const milestoneKey = `due-${phase.phaseKey}-${+phase.endDt}-${threshold}`;
      if (notifiedMilestones.includes(milestoneKey)) continue;
      const status = phase.type === 'submission' ? 'Not submitted' : 'Pending';
      return {
        shouldNotify: true, reason: 'deadline', phaseKey: phase.phaseKey, milestoneKey,
        headline: `${status} · due in ${minutes % 1440 === 0 ? minutes / 1440 + (minutes === 1440 ? ' day' : ' days') : formatMinutesShort(minutes)}`,
        detail: `${phase.title} · ${phase.endDate || phase.date} ${phase.endTime} ${plan.timeZone || ''}`
      };
    }
  }

  // 1. Timeline Approaching Triggers (higher priority than regular interval)
  if (activePhase) {
    const key = `phase-live-${activePhase.phaseKey}`;
    if (!notifiedMilestones.includes(key)) {
      return {
        shouldNotify: true,
        reason: 'timeline',
        milestoneKey: key,
        headline: `PHASE LIVE NOW: ${activePhase.title}`,
        detail: `${activePhase.startTime}–${activePhase.endTime}${remainingCount > 0 ? ` · ${remainingCount} item${remainingCount === 1 ? '' : 's'} left` : ''}`
      };
    }
  }

  if (nextPhase && minsToNextPhase !== null && minsToNextPhase >= 0 && minsToNextPhase <= cfg.leadMinutes) {
    const key = `phase-near-${nextPhase.phaseKey}`;
    if (!notifiedMilestones.includes(key)) {
      return {
        shouldNotify: true,
        reason: 'timeline',
        milestoneKey: key,
        headline: `UPCOMING PHASE IN ${formatMinutesShort(minsToNextPhase).toUpperCase()}: ${nextPhase.title}`,
        detail: `Scheduled ${nextPhase.startTime}–${nextPhase.endTime}${pendingPrep.length > 0 ? ` · ${pendingPrep.length} prep task${pendingPrep.length === 1 ? '' : 's'} left` : ''}`
      };
    }
  }

  if (!isLive && minsToStart >= 0 && minsToStart <= cfg.leadMinutes) {
    const key = `event-near-${plan._id}`;
    if (!notifiedMilestones.includes(key)) {
      return {
        shouldNotify: true,
        reason: 'timeline',
        milestoneKey: key,
        headline: `EVENT STARTING IN ${formatMinutesShort(minsToStart).toUpperCase()}`,
        detail: remainingCount > 0
          ? `${pendingPrep.length} prep task${pendingPrep.length === 1 ? '' : 's'} & ${pendingPhases.length} phase${pendingPhases.length === 1 ? '' : 's'} remaining`
          : 'All prep tasks ready — launch when ready.'
      };
    }
  }

  if (isLive && minsToEnd >= 0 && minsToEnd <= cfg.leadMinutes) {
    const key = `event-end-${plan._id}`;
    if (!notifiedMilestones.includes(key)) {
      return {
        shouldNotify: true,
        reason: 'timeline',
        milestoneKey: key,
        headline: `EVENT WINDOW CLOSES IN ${formatMinutesShort(minsToEnd).toUpperCase()}`,
        detail: `${pendingPhases.length} schedule phase${pendingPhases.length === 1 ? '' : 's'} still uncompleted`
      };
    }
  }

  // 2. Regular Interval Reminder (for things left or upcoming timeline)
  // Keep long registration windows quiet between milestones.
  if (plan.category === 'hackathon' && !analysis.isTimelineNear &&
      (minsToStart > 1440 || (minsToStart < -1440 && minsToEnd > 1440))) {
    return { shouldNotify: false };
  }
  const hasWorkOrNearWindow = remainingCount > 0 || isLive || minsToStart <= 7 * 24 * 60;
  if (!hasWorkOrNearWindow) {
    return { shouldNotify: false };
  }

  const intervalMs = Math.max(5, Number(cfg.intervalMinutes) || 60) * 60 * 1000;
  const serverLast = cfg.lastRemindedAt ? new Date(cfg.lastRemindedAt).getTime() : 0;
  const localLast = localRecord.lastRemindedAt || 0;
  const createdMs = plan.createdAt ? new Date(plan.createdAt).getTime() : nowMs;
  const firstSeenMs = localRecord.firstSeenAt || createdMs;

  // If never reminded before, anchor to firstSeenAt/createdAt so a brand-new event waits 1 interval first,
  // while an older event created earlier can trigger after its interval has passed.
  const anchorMs = Math.max(serverLast, localLast) || firstSeenMs;

  if (nowMs - anchorMs >= intervalMs) {
    const parts = [];
    if (pendingPrep.length > 0) parts.push(`${pendingPrep.length} prep task${pendingPrep.length === 1 ? '' : 's'} left`);
    if (pendingPhases.length > 0) parts.push(`${pendingPhases.length} phase${pendingPhases.length === 1 ? '' : 's'} left`);
    if (plan.registrationStatus === 'not_registered') parts.push('registration pending');
    if (nextPhase && minsToNextPhase !== null) {
      parts.push(`next: ${nextPhase.title} in ${formatMinutesShort(minsToNextPhase)}`);
    } else if (!isLive && minsToStart > 0) {
      parts.push(`starts in ${formatMinutesShort(minsToStart)}`);
    }

    return {
      shouldNotify: true,
      reason: 'interval',
      milestoneKey: null,
      headline: `INTERVAL CHECK-IN // EVERY ${formatMinutesShort(cfg.intervalMinutes).toUpperCase()}`,
      detail: parts.join(' · ') || 'Event check-in reminder'
    };
  }

  return { shouldNotify: false };
}

let sharedAudioCtx = null;
export function playReminderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const t = sharedAudioCtx.currentTime;
    const playNote = (freq, offset, dur) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + offset);
      gain.gain.setValueAtTime(0.08, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);
      osc.connect(gain).connect(sharedAudioCtx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + dur);
    };
    playNote(784, 0, 0.12);
    playNote(1046.5, 0.11, 0.18);
  } catch {
    // Audio playback blocked before user gesture; ignore safely.
  }
}

export function sendDesktopNotification(title, body, onClick) {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    const n = new Notification(title, {
      body,
      tag: `arcstep-plan-${title}`,
      requireInteraction: false
    });
    if (onClick) {
      n.onclick = () => {
        window.focus();
        onClick();
        n.close();
      };
    }
  } catch {
    // Ignore browser notification errors
  }
}
