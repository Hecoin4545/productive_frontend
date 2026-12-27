import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Clock,
  ExternalLink, CheckCircle2, Circle, Users, Code2, Target,
  Trophy, Trash2, Edit3, RefreshCw, ListTodo, Search,
  MapPin, Globe, Layers, ArrowRight, CheckSquare, Bell, BellOff, Mail
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import StatCard from '../components/StatCard.jsx';
import PlanEventModal from '../components/PlanEventModal.jsx';
import { usePlanReminders } from '../context/PlanReminderContext.jsx';
import {
  CATEGORY_META,
  PHASE_TYPES,
  STATUS_META,
  formatDurationLabel
} from '../data/planTemplates.js';
import {
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
  createTodo
} from '../services/api.js';
import {
  INTERVAL_OPTIONS,
  analyzePlan,
  formatMinutesShort,
  getCountdownBadge,
  parsePlanDateTime as parseEventDateTime,
  toDateKey
} from '../utils/planReminders.js';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const getPhaseTypeMeta = (type) =>
  PHASE_TYPES.find(p => p.value === type) || { label: 'Milestone', color: '#141413' };

const formatShortDate = (dateVal) => {
  const d = parseEventDateTime(dateVal, '12:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const getMonthCells = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, i) => {
    const cell = new Date(start);
    cell.setDate(start.getDate() + i);
    return { date: cell, inMonth: cell.getMonth() === month };
  });
};

export default function PlanPage() {
  const [searchParams] = useSearchParams();
  const {
    planSummaries,
    togglePrepItem, togglePhaseItem,
    desktopPermission,
    requestDesktopPermission,
    triggerManualCheck,
    snoozePlan,
    updateReminderConfig,
    sendManualEmail
  } = usePlanReminders();

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'agenda'
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() => toDateKey(new Date()));
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [modalDefaultDate, setModalDefaultDate] = useState(() => toDateKey(new Date()));
  const [modalDefaultCategory, setModalDefaultCategory] = useState('hackathon');
  const [syncingTodos, setSyncingTodos] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  const broadcastPlansSync = (detail) => {
    window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { ...detail, source: 'plan-page' } }));
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  // Listen to updates coming from global reminder toast / topbar bell
  useEffect(() => {
    const onExternalSync = (e) => {
      const detail = e.detail || {};
      if (detail.source === 'plan-page') return;
      if (detail.plan) {
        setPlans(prev => prev.map(p => (p._id === detail.plan._id ? detail.plan : p)));
      }
    };
    window.addEventListener('plan-events-updated', onExternalSync);
    return () => window.removeEventListener('plan-events-updated', onExternalSync);
  }, []);

  // Support deep-linking via ?event=<id>
  useEffect(() => {
    const targetId = searchParams.get('event');
    if (!targetId || plans.length === 0) return;
    const match = plans.find(p => p._id === targetId);
    if (match) {
      setSelectedPlanId(match._id);
      setSelectedDateKey(toDateKey(match.startDate));
      const dt = parseEventDateTime(match.startDate, '12:00');
      setCurrentMonth(new Date(dt.getFullYear(), dt.getMonth(), 1));
    }
  }, [searchParams, plans]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await getPlans();
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setPlans(list);
      broadcastPlansSync({ plans: list });
      if (list.length > 0 && !selectedPlanId) {
        const now = new Date();
        const nextUpcoming = list.find(p => parseEventDateTime(p.endDate || p.startDate, p.endTime) >= now);
        setSelectedPlanId((nextUpcoming || list[0])._id);
      }
    } catch (err) {
      console.error('Failed to load plans:', err);
      setLoadError('Could not load planned competitions. Check backend connection.');
    } finally {
      setLoading(false);
    }
  };

  const openNewModal = (dateKey = selectedDateKey, category = 'hackathon') => {
    setEditingPlan(null);
    setModalDefaultDate(dateKey || toDateKey(new Date()));
    setModalDefaultCategory(category);
    setModalOpen(true);
  };

  const openEditModal = (plan) => {
    setEditingPlan(plan);
    setModalDefaultDate(toDateKey(plan.startDate));
    setModalDefaultCategory(plan.category || 'hackathon');
    setModalOpen(true);
  };

  const handleSavePlan = async (payload) => {
    try {
      setSaving(true);
      if (editingPlan?._id) {
        const res = await updatePlan(editingPlan._id, payload);
        const updated = res.data?.data;
        if (updated) {
          setPlans(prev => prev.map(p => (p._id === updated._id ? updated : p)));
          setSelectedPlanId(updated._id);
          broadcastPlansSync({ plan: updated });
        }
        setNotice('Competition plan updated & reminder schedule synced.');
      } else {
        const res = await createPlan(payload);
        const created = res.data?.data;
        if (created) {
          setPlans(prev => [...prev, created].sort((a, b) => new Date(a.startDate) - new Date(b.startDate)));
          setSelectedPlanId(created._id);
          setSelectedDateKey(toDateKey(created.startDate));
          broadcastPlansSync({ plan: created });
        }
        setNotice('Event scheduled with interval reminders enabled.');
      }
      setModalOpen(false);
      setEditingPlan(null);
    } catch (err) {
      console.error('Failed to save plan:', err);
      setNotice(err.response?.data?.message || 'Could not save event plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async (plan) => {
    if (!plan) return;
    if (!window.confirm(plan.category === 'hackathon'
      ? `Delete "${plan.title}" and all tasks, discussions and files for everyone on this team?`
      : `Delete "${plan.title}" and its entire schedule?`)) return;
    try {
      await deletePlan(plan._id);
      setPlans(prev => {
        const next = prev.filter(p => p._id !== plan._id);
        if (selectedPlanId === plan._id) {
          setSelectedPlanId(next[0]?._id || null);
        }
        return next;
      });
      broadcastPlansSync({ plan, deleted: true });
      setNotice('Event removed from plan.');
    } catch (err) {
      console.error('Delete plan error:', err);
      setNotice('Failed to delete event.');
    }
  };

  const handleStatusChange = async (plan, nextStatus) => {
    const prevPlans = plans;
    const optimistic = { ...plan, status: nextStatus };
    setPlans(prev => prev.map(p => (p._id === plan._id ? optimistic : p)));
    broadcastPlansSync({ plan: optimistic });
    try {
      const res = await updatePlan(plan._id, { status: nextStatus });
      if (res.data?.data) broadcastPlansSync({ plan: res.data.data });
      setNotice(`Status set to ${STATUS_META[nextStatus]?.label || nextStatus}.`);
    } catch (err) {
      console.error('Status update failed:', err);
      setPlans(prevPlans);
    }
  };

  const handleTogglePhaseDone = async (plan, phaseIdx) => {
    if (plan.category === 'hackathon') return togglePhaseItem(plan, phaseIdx);
    const nextSchedule = (plan.schedule || []).map((ph, idx) =>
      idx === phaseIdx ? { ...ph, completed: !ph.completed } : ph
    );
    const prevPlans = plans;
    const optimistic = { ...plan, schedule: nextSchedule };
    setPlans(prev => prev.map(p => (p._id === plan._id ? optimistic : p)));
    broadcastPlansSync({ plan: optimistic });
    try {
      const res = await updatePlan(plan._id, { schedule: nextSchedule });
      if (res.data?.data) broadcastPlansSync({ plan: res.data.data });
    } catch (err) {
      console.error('Phase toggle failed:', err);
      setPlans(prevPlans);
    }
  };

  const handleTogglePrepDone = async (plan, prepIdx) => {
    if (plan.category === 'hackathon') return togglePrepItem(plan, prepIdx);
    const nextPrep = (plan.prepChecklist || []).map((item, idx) =>
      idx === prepIdx ? { ...item, done: !item.done } : item
    );
    const prevPlans = plans;
    const optimistic = { ...plan, prepChecklist: nextPrep };
    setPlans(prev => prev.map(p => (p._id === plan._id ? optimistic : p)));
    broadcastPlansSync({ plan: optimistic });
    try {
      const res = await updatePlan(plan._id, { prepChecklist: nextPrep });
      if (res.data?.data) broadcastPlansSync({ plan: res.data.data });
    } catch (err) {
      console.error('Checklist toggle failed:', err);
      setPlans(prevPlans);
    }
  };

  const handleReminderConfigPatch = async (plan, patch) => {
    try {
      const updated = await updateReminderConfig(plan._id, patch);
      if (updated) {
        setPlans(prev => prev.map(p => (p._id === updated._id ? updated : p)));
      }
      setNotice('Reminder preferences updated.');
    } catch {
      setNotice('Could not update reminder settings.');
    }
  };

  const handleSendReminderEmail = async (plan) => {
    if (!plan || sendingEmail) return;
    try {
      setSendingEmail(true);
      const res = await sendManualEmail(plan._id);
      if (res?.skipped) {
        setNotice(res.message || 'SMTP email is not configured on backend.');
      } else {
        setNotice('Reminder summary email sent!');
      }
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not send reminder email.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSyncToTodos = async (plan) => {
    if (!plan || syncingTodos) return;
    const phases = plan.schedule && plan.schedule.length > 0
      ? plan.schedule
      : [{
          title: plan.title,
          date: toDateKey(plan.startDate),
          startTime: plan.startTime || '09:00',
          endTime: plan.endTime || '11:00',
          notes: plan.targetGoal || ''
        }];

    try {
      setSyncingTodos(true);
      let createdCount = 0;
      for (const ph of phases) {
        const dateKey = ph.date || toDateKey(plan.startDate);
        const [y, m, d] = dateKey.split('-').map(Number);
        const [sh, sm] = (ph.startTime || '09:00').split(':').map(Number);
        const [eh, em] = (ph.endTime || '10:00').split(':').map(Number);
        let dur = (eh * 60 + em) - (sh * 60 + sm);
        if (dur <= 0) dur = 60;
        const dueDate = new Date(y, (m || 1) - 1, d || 1, sh || 9, sm || 0, 0).toISOString();

        await createTodo({
          title: `[${CATEGORY_META[plan.category]?.shortLabel || 'PLAN'}] ${plan.title}: ${ph.title}`,
          description: `Subject: ${CATEGORY_META[plan.category]?.label || 'Competition'}${ph.notes ? ` — ${ph.notes}` : ''}`,
          dueDate,
          startTime: ph.startTime || '09:00',
          endTime: ph.endTime || '10:00',
          estimatedDuration: `${Math.min(720, dur)}`,
          priority: plan.priority === 'critical' ? 'high' : (plan.priority || 'high'),
          type: 'planned_session',
          tags: [plan.category, 'plan-sync']
        });
        createdCount += 1;
      }
      setNotice(`Synced ${createdCount} block${createdCount === 1 ? '' : 's'} to Today & Calendar!`);
    } catch (err) {
      console.error('Sync to todos failed:', err);
      setNotice('Could not sync phases to Daily Todos.');
    } finally {
      setSyncingTodos(false);
    }
  };

  // Filtering
  const filteredPlans = useMemo(() => {
    return plans.filter(p => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.title} ${p.platformOrVenue} ${p.problemTrackOrTheme} ${p.teamName} ${(p.techStackOrLanguages || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [plans, categoryFilter, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const now = new Date();
    const upcoming = plans
      .filter(p => p.status !== 'completed' && p.status !== 'archived' && parseEventDateTime(p.endDate || p.startDate, p.endTime) >= now)
      .sort((a, b) => parseEventDateTime(a.startDate, a.startTime) - parseEventDateTime(b.startDate, b.startTime));

    const nextEvent = upcoming[0] || null;
    const nextCountdown = nextEvent ? getCountdownBadge(nextEvent, now).label : 'CLEAR';

    let totalPrep = 0;
    let donePrep = 0;
    let totalPhases = 0;
    let donePhases = 0;
    for (const p of plans) {
      for (const c of (p.prepChecklist || [])) {
        totalPrep += 1;
        if (c.done) donePrep += 1;
      }
      for (const ph of (p.schedule || [])) {
        totalPhases += 1;
        if (ph.completed) donePhases += 1;
      }
    }
    const readinessPct = totalPrep > 0 ? Math.round((donePrep / totalPrep) * 100) : 0;

    return {
      nextCountdown,
      nextTitle: nextEvent ? nextEvent.title : 'No upcoming competitions',
      upcomingCount: upcoming.length,
      hackCount: plans.filter(p => p.category === 'hackathon').length,
      dsaCpCount: plans.filter(p => p.category === 'dsa' || p.category === 'cp').length,
      readinessPct,
      prepSummary: totalPrep > 0 ? `${donePrep}/${totalPrep} tasks ready` : 'Add prep items',
      totalPhases,
      donePhases
    };
  }, [plans]);

  const monthCells = useMemo(() => getMonthCells(currentMonth), [currentMonth]);

  // Events per calendar day (supporting multi-day spans!)
  const eventsByDay = useMemo(() => {
    const map = {};
    for (const cell of monthCells) {
      map[toDateKey(cell.date)] = [];
    }
    for (const plan of filteredPlans) {
      const startKey = toDateKey(plan.startDate);
      const endKey = toDateKey(plan.endDate || plan.startDate);
      const [sy, sm, sd] = startKey.split('-').map(Number);
      const [ey, em, ed] = endKey.split('-').map(Number);
      const startDt = new Date(sy, sm - 1, sd);
      const endDt = new Date(ey, em - 1, ed);
      const totalDays = Math.max(1, Math.round((endDt - startDt) / 86400000) + 1);

      for (const { date } of monthCells) {
        const key = toDateKey(date);
        const round = plan.schedule?.find(p => (p.endDate || p.date) === key);
        if (!round && (key < startKey || key > endKey)) continue;
        map[key].push({ plan, dayIndex: Math.round((date - startDt) / 86400000) + 1, totalDays, round });
      }
    }
    return map;
  }, [filteredPlans, monthCells]);

  const selectedPlan = useMemo(() => {
    return plans.find(p => p._id === selectedPlanId) || null;
  }, [plans, selectedPlanId]);

  const selectedDayEvents = useMemo(() => {
    return eventsByDay[selectedDateKey] || [];
  }, [eventsByDay, selectedDateKey]);

  const handleSelectDay = (cellDate) => {
    const key = toDateKey(cellDate);
    setSelectedDateKey(key);
    const dayMatches = eventsByDay[key] || [];
    if (dayMatches.length > 0) {
      setSelectedPlanId(dayMatches[0].plan._id);
    } else {
      setSelectedPlanId(null);
    }
  };

  const categoryCounts = useMemo(() => ({
    all: plans.length,
    hackathon: plans.filter(p => p.category === 'hackathon').length,
    dsa: plans.filter(p => p.category === 'dsa').length,
    cp: plans.filter(p => p.category === 'cp').length,
    other: plans.filter(p => p.category === 'other').length
  }), [plans]);

  const agendaGroups = useMemo(() => {
    const now = new Date();
    const active = [];
    const past = [];
    for (const p of filteredPlans) {
      const end = parseEventDateTime(p.endDate || p.startDate, p.endTime || '23:59');
      if (p.status === 'completed' || p.status === 'archived' || end < now) {
        past.push(p);
      } else {
        active.push(p);
      }
    }
    return { active, past };
  }, [filteredPlans]);

  return (
    <div className="stagger" style={{ paddingBottom: '48px' }}>
      <PageHeader
        eyebrow="COMPETITION & HACKATHON OPS"
        metricTag="PLANNER"
        title="EVENT & COMPETITION PLAN"
        subtitle="Schedule hackathons, DSA sprints, and competitive programming contests with full multi-phase timelines, team rosters, and readiness checklists."
        actions={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <Link className="btn btn-secondary" to="/hackathons">Hackathon teams</Link>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openNewModal(selectedDateKey, 'hackathon')}
            >
              <Plus size={13} style={{ color: '#E03E2D' }} /> Hackathon
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openNewModal(selectedDateKey, 'dsa')}
            >
              <Plus size={13} style={{ color: '#2563EB' }} /> DSA Sprint
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => openNewModal(selectedDateKey, 'cp')}
            >
              <Plus size={13} style={{ color: '#7C3AED' }} /> CP Contest
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openNewModal(selectedDateKey, 'hackathon')}
            >
              <Plus size={14} /> SCHEDULE EVENT
            </button>
          </div>
        }
      />

      {loadError && (
        <div className="plan-error-banner" style={{ marginBottom: '16px' }}>
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={fetchPlans}>
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Telemetry Strip */}
      <div className="stats-grid stagger">
        <StatCard
          metricCode="01"
          tag="NEXT"
          value={stats.nextCountdown}
          label="Next competition window"
          targetInfo={stats.nextTitle}
        />
        <StatCard
          metricCode="02"
          tag="EVENTS"
          value={plans.length}
          label="Total planned events"
          targetInfo={`${stats.hackCount} Hackathons · ${stats.dsaCpCount} DSA/CP`}
        />
        <StatCard
          metricCode="03"
          tag="READINESS"
          value={plans.length > 0 ? `${stats.readinessPct}%` : '—'}
          label="Prep checklist completion"
          targetInfo={stats.prepSummary}
        />
        <StatCard
          metricCode="04"
          tag="TIMELINE"
          value={stats.totalPhases > 0 ? `${stats.donePhases} / ${stats.totalPhases}` : '0'}
          label="Event phases completed"
          targetInfo={`${stats.upcomingCount} active or upcoming`}
        />
      </div>

      {/* Reminder Radar Strip */}
      {planSummaries.length > 0 && (
        <div className="mx-card plan-radar-bar">
          <div className="plan-radar-left">
            <span className="plan-radar-pill">
              <Bell size={12} color="#E03E2D" /> REMINDER ENGINE ACTIVE
            </span>
            <span className="plan-radar-summary">
              {(() => {
                const top = planSummaries[0];
                const { plan, analysis } = top;
                const pieces = [`${plan.title}`];
                if (analysis.nextMilestoneLabel) {
                  pieces.push(
                    analysis.nextMilestoneMins <= 0
                      ? `${analysis.nextMilestoneLabel} NOW`
                      : `${analysis.nextMilestoneLabel} in ${formatMinutesShort(analysis.nextMilestoneMins)}`
                  );
                }
                if (analysis.remainingCount > 0) {
                  pieces.push(`${analysis.remainingCount} item${analysis.remainingCount === 1 ? '' : 's'} left`);
                }
                return pieces.join(' · ');
              })()}
            </span>
          </div>
          <div className="plan-radar-actions">
            {desktopPermission === 'default' && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={requestDesktopPermission}>
                Enable Desktop Alerts
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => triggerManualCheck()}
            >
              <Bell size={12} /> Remind Now
            </button>
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="mx-card plan-controls-bar">
        <div className="plan-controls-left">
          <div className="plan-nav-group">
            <button
              type="button"
              className="plan-nav-btn"
              onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
              title="Previous Month"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="plan-nav-today"
              onClick={() => {
                const today = new Date();
                setCurrentMonth(today);
                setSelectedDateKey(toDateKey(today));
              }}
            >
              TODAY
            </button>
            <button
              type="button"
              className="plan-nav-btn"
              onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
              title="Next Month"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="plan-month-title">
            {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase()}
          </div>

          <div className="plan-filter-pills">
            {[
              { key: 'all', label: 'ALL' },
              { key: 'hackathon', label: 'HACKATHON', dot: '#E03E2D' },
              { key: 'dsa', label: 'DSA', dot: '#2563EB' },
              { key: 'cp', label: 'CP', dot: '#7C3AED' },
              { key: 'other', label: 'OTHER', dot: '#D97706' }
            ].map(f => (
              <button
                key={f.key}
                type="button"
                className={`plan-filter-pill ${categoryFilter === f.key ? 'active' : ''}`}
                onClick={() => setCategoryFilter(f.key)}
              >
                {f.dot && <span className="plan-cat-dot" style={{ background: f.dot }} />}
                <span>{f.label}</span>
                <span className="plan-filter-count">{categoryCounts[f.key]}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="plan-controls-right">
          <div className="plan-search-wrap">
            <Search size={13} color="var(--color-text-tertiary)" />
            <input
              type="text"
              placeholder="Filter events, tracks, platforms..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="plan-segmented">
            <button
              type="button"
              className={viewMode === 'calendar' ? 'active' : ''}
              onClick={() => setViewMode('calendar')}
            >
              CALENDAR
            </button>
            <button
              type="button"
              className={viewMode === 'agenda' ? 'active' : ''}
              onClick={() => setViewMode('agenda')}
            >
              AGENDA
            </button>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="mx-card" style={{ padding: '48px', textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
          LOADING COMPETITION LEDGER...
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="plan-workspace-grid">
          {/* LEFT: MONTH CALENDAR */}
          <div className="mx-card plan-calendar-card">
            <div className="plan-cal-weekdays">
              {DAYS.map(d => (
                <div key={d} className="plan-cal-weekday">{d}</div>
              ))}
            </div>

            <div className="plan-cal-grid">
              {monthCells.map(({ date: cellDate, inMonth }, idx) => {
                const key = toDateKey(cellDate);
                const isToday = isSameDay(cellDate, new Date());
                const isSelected = selectedDateKey === key;
                const cellEvents = eventsByDay[key] || [];
                const visible = cellEvents.slice(0, 3);
                const overflow = cellEvents.length - visible.length;

                return (
                  <div
                    key={`${key}-${idx}`}
                    className={`plan-cal-cell ${inMonth ? '' : 'outside'} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectDay(cellDate)}
                    onDoubleClick={() => openNewModal(key, 'hackathon')}
                  >
                    <div className="plan-cal-cell-head">
                      <span className="plan-cal-day-num">
                        {cellDate.getDate()}
                        {isToday && <span className="plan-today-dot">●</span>}
                      </span>
                      <button
                        type="button"
                        className="plan-cell-add-btn"
                        title={`Schedule event on ${key}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDateKey(key);
                          openNewModal(key, 'hackathon');
                        }}
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <div className="plan-cal-events">
                      {visible.map(({ plan, dayIndex, totalDays, round }) => {
                        const cat = CATEGORY_META[plan.category] || CATEGORY_META.other;
                        const isActivePlan = selectedPlan?._id === plan._id;
                        return (
                          <div
                            key={`${plan._id}-${dayIndex}`}
                            className={`plan-cal-pill ${isActivePlan ? 'active' : ''} ${plan.status === 'completed' ? 'done' : ''}`}
                            style={{
                              borderLeftColor: cat.color,
                              background: isActivePlan ? cat.bg : undefined
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDateKey(key);
                              setSelectedPlanId(plan._id);
                            }}
                            title={`${plan.title} (${plan.startTime || '09:00'})`}
                          >
                            <span className="plan-cal-pill-time" style={{ color: cat.color }}>
                              {round ? round.endTime : totalDays > 1 ? `D${dayIndex}` : (plan.startTime || '09:00')}
                            </span>
                            <span className="plan-cal-pill-title">{plan.title}{round && ' · ' + round.title}</span>
                          </div>
                        );
                      })}
                      {overflow > 0 && (
                        <div className="plan-cal-overflow">+{overflow} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mx-card-foot" style={{ padding: '12px 16px', marginTop: 0 }}>
              <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                {Object.values(CATEGORY_META).map(cat => (
                  <span key={cat.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span className="plan-cat-dot" style={{ background: cat.color }} />
                    {cat.label}
                  </span>
                ))}
              </div>
              <span>Click date to inspect · Double-click or + to schedule</span>
            </div>
          </div>

          {/* RIGHT: STICKY MISSION COMMAND CENTER */}
          <div className="plan-inspector-pane">
            {selectedPlan ? (
              <MissionInspector
                plan={selectedPlan}
                onEdit={() => openEditModal(selectedPlan)}
                onDelete={() => handleDeletePlan(selectedPlan)}
                onStatusChange={handleStatusChange}
                onTogglePhase={handleTogglePhaseDone}
                onTogglePrep={handleTogglePrepDone}
                onSyncToTodos={() => handleSyncToTodos(selectedPlan)}
                syncingTodos={syncingTodos}
                onUpdateReminder={(patch) => handleReminderConfigPatch(selectedPlan, patch)}
                onRemindNow={() => triggerManualCheck(selectedPlan._id)}
                onSnooze={(mins) => {
                  snoozePlan(selectedPlan._id, mins);
                  setNotice(`Reminders snoozed for ${mins}m.`);
                }}
                onSendEmail={() => handleSendReminderEmail(selectedPlan)}
                sendingEmail={sendingEmail}
              />
            ) : (
              <div className="mx-card plan-inspector-empty">
                <div className="plan-inspector-eyebrow">
                  ■ DAY BRIEFING // {selectedDateKey}
                </div>
                <h3>
                  {selectedDayEvents.length > 0
                    ? `${selectedDayEvents.length} Event${selectedDayEvents.length > 1 ? 's' : ''} on this date`
                    : 'No Competitions Scheduled'}
                </h3>
                <p>
                  Click any date on the calendar to inspect its events, or schedule a Hackathon, DSA Sprint, or Competitive Programming contest with a full timeline.
                </p>

                <div className="plan-quick-launch-stack">
                  <button
                    type="button"
                    className="plan-quick-launch-btn"
                    onClick={() => openNewModal(selectedDateKey, 'hackathon')}
                  >
                    <span className="plan-cat-dot" style={{ background: '#E03E2D' }} />
                    <span>Schedule Hackathon (24h / 36h Blueprint)</span>
                    <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="plan-quick-launch-btn"
                    onClick={() => openNewModal(selectedDateKey, 'dsa')}
                  >
                    <span className="plan-cat-dot" style={{ background: '#2563EB' }} />
                    <span>Schedule DSA Sprint / Mock OA</span>
                    <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="plan-quick-launch-btn"
                    onClick={() => openNewModal(selectedDateKey, 'cp')}
                  >
                    <span className="plan-cat-dot" style={{ background: '#7C3AED' }} />
                    <span>Schedule CP Contest + Upsolve Window</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AGENDA TIMELINE VIEW */
        <div className="plan-agenda-wrap">
          {filteredPlans.length === 0 ? (
            <div className="mx-card plan-inspector-empty" style={{ padding: '48px' }}>
              <div className="plan-inspector-eyebrow">■ COMPETITION LEDGER EMPTY</div>
              <h3>Schedule Your First Hackathon, DSA Sprint, or CP Contest</h3>
              <p>Plan dates, round-by-round schedules, team rosters, tech stacks, and pre-event checklists in one unified workspace.</p>
              <button type="button" className="btn btn-primary" onClick={() => openNewModal(selectedDateKey, 'hackathon')}>
                <Plus size={14} /> SCHEDULE FIRST EVENT
              </button>
            </div>
          ) : (
            <>
              {agendaGroups.active.length > 0 && (
                <div className="plan-agenda-section">
                  <div className="plan-agenda-section-head">
                    <span>■ UPCOMING & ACTIVE MISSIONS ({agendaGroups.active.length})</span>
                  </div>
                  <div className="plan-agenda-list">
                    {agendaGroups.active.map(plan => (
                      <AgendaCard
                        key={plan._id}
                        plan={plan}
                        onInspect={() => {
                          setSelectedPlanId(plan._id);
                          setSelectedDateKey(toDateKey(plan.startDate));
                          setViewMode('calendar');
                        }}
                        onEdit={() => openEditModal(plan)}
                        onDelete={() => handleDeletePlan(plan)}
                        onTogglePhase={handleTogglePhaseDone}
                      />
                    ))}
                  </div>
                </div>
              )}

              {agendaGroups.past.length > 0 && (
                <div className="plan-agenda-section">
                  <div className="plan-agenda-section-head">
                    <span>■ COMPLETED & PAST LOGS ({agendaGroups.past.length})</span>
                  </div>
                  <div className="plan-agenda-list">
                    {agendaGroups.past.map(plan => (
                      <AgendaCard
                        key={plan._id}
                        plan={plan}
                        onInspect={() => {
                          setSelectedPlanId(plan._id);
                          setSelectedDateKey(toDateKey(plan.startDate));
                          setViewMode('calendar');
                        }}
                        onEdit={() => openEditModal(plan)}
                        onDelete={() => handleDeletePlan(plan)}
                        onTogglePhase={handleTogglePhaseDone}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Modal */}
      <PlanEventModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingPlan(null);
        }}
        onSave={handleSavePlan}
        initialEvent={editingPlan}
        defaultDate={modalDefaultDate}
        defaultCategory={modalDefaultCategory}
        saving={saving}
      />

      {/* Toast Notice */}
      {notice && (
        <div className="plan-toast-notice">{notice}</div>
      )}
    </div>
  );
}

function MissionInspector({
  plan,
  onEdit,
  onDelete,
  onStatusChange,
  onTogglePhase,
  onTogglePrep,
  onSyncToTodos,
  syncingTodos,
  onUpdateReminder,
  onRemindNow,
  onSnooze,
  onSendEmail,
  sendingEmail
}) {
  const cat = CATEGORY_META[plan.category] || CATEGORY_META.other;
  const analysis = analyzePlan(plan);
  const countdown = analysis.countdown;
  const rCfg = analysis.cfg;
  const snoozed = rCfg.snoozedUntil && new Date(rCfg.snoozedUntil) > new Date();
  const startKey = toDateKey(plan.startDate);
  const endKey = toDateKey(plan.endDate || plan.startDate);
  const duration = formatDurationLabel(startKey, plan.startTime, endKey, plan.endTime);

  const phases = plan.schedule || [];
  const prep = plan.prepChecklist || [];
  const prepDone = prep.filter(i => i.done).length;
  const prepPct = prep.length > 0 ? Math.round((prepDone / prep.length) * 100) : 0;

  return (
    <div className="mx-card plan-inspector-card">
      {/* Top Meta Row */}
      <div className="plan-inspector-top">
        <span
          className="plan-cat-badge"
          style={{ color: cat.color, background: cat.bg, borderColor: cat.border }}
        >
          ■ {cat.label}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span className={`plan-countdown-badge tone-${countdown.tone}`}>
            {countdown.label}
          </span>
          <select
            className="plan-status-select"
            value={plan.status || 'planned'}
            onChange={(e) => onStatusChange(plan, e.target.value)}
            aria-label="Event status"
            disabled={plan.isOwner === false}
          >
            <option value="planned">PLANNED</option>
            <option value="registered">REGISTERED</option>
            <option value="in_progress">LIVE NOW</option>
            <option value="completed">COMPLETED</option>
            <option value="archived">ARCHIVED</option>
          </select>
        </div>
      </div>

      {/* Title & Venue */}
      <h3 className="plan-inspector-title">{plan.title}</h3>
      {plan.category === 'hackathon' && <Link className="btn btn-primary" to={'/hackathons/' + plan._id}><Users size={14}/> Team workspace</Link>}
      <div className="plan-inspector-meta-row">
        {plan.platformOrVenue && (
          <span><MapPin size={12} /> {plan.platformOrVenue}</span>
        )}
        <span><Globe size={12} /> {(plan.mode || 'online').toUpperCase()}</span>
        {plan.eventUrl && (
          <a href={plan.eventUrl} target="_blank" rel="noreferrer" className="plan-ext-link">
            Open Link <ExternalLink size={11} />
          </a>
        )}
      </div>

      {/* Time Window Box */}
      <div className="plan-inspector-window">
        <div>
          <div className="plan-mini-label">START WINDOW</div>
          <div className="plan-mini-val">{formatShortDate(plan.startDate)} · {plan.startTime || '09:00'}</div>
        </div>
        <div>
          <div className="plan-mini-label">END WINDOW</div>
          <div className="plan-mini-val">{formatShortDate(plan.endDate || plan.startDate)} · {plan.endTime || '21:00'}</div>
        </div>
        <div>
          <div className="plan-mini-label">DURATION</div>
          <div className="plan-mini-val">{duration}</div>
        </div>
      </div>

      {/* Reminder Engine Box */}
      <div className="plan-inspector-reminder-box">
        <div className="plan-section-heading-row" style={{ marginBottom: '6px' }}>
          <span className="plan-section-heading">
            {rCfg.enabled ? <Bell size={12} color="#E03E2D" /> : <BellOff size={12} />}
            INTERVAL REMINDERS
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <select
              className="plan-status-select"
              value={rCfg.intervalMinutes}
              onChange={(e) => onUpdateReminder({ intervalMinutes: Number(e.target.value), enabled: true, snoozedUntil: null })}
              aria-label="Reminder interval"
              disabled={!rCfg.enabled}
            >
              {INTERVAL_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              className={`plan-reminder-toggle-btn ${rCfg.enabled ? 'on' : ''}`}
              onClick={() => onUpdateReminder({ enabled: !rCfg.enabled, snoozedUntil: null })}
            >
              {rCfg.enabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="plan-inspector-reminder-meta">
          {analysis.isClosed || analysis.isEnded ? (
            <span>Event closed — reminders inactive.</span>
          ) : !rCfg.enabled ? (
            <span>Paused. Turn ON for regular check-ins on remaining items & timelines.</span>
          ) : snoozed ? (
            <span>Snoozed until {new Date(rCfg.snoozedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.</span>
          ) : (
            <span>
              Alerting every <strong>{formatMinutesShort(rCfg.intervalMinutes)}</strong> &amp; <strong>{rCfg.leadMinutes}m</strong> before milestones.
              {analysis.remainingCount > 0 ? ` ${analysis.remainingCount} item${analysis.remainingCount === 1 ? '' : 's'} left.` : ' All tasks ready.'}
            </span>
          )}
        </div>

        {!analysis.isClosed && !analysis.isEnded && (
          <div className="plan-inspector-reminder-actions">
            <button type="button" className="plan-reminder-mini-btn" onClick={onRemindNow}>
              <Bell size={11} /> Remind Now
            </button>
            <button type="button" className="plan-reminder-mini-btn" onClick={() => onSnooze(30)}>
              <Clock size={11} /> Snooze 30m
            </button>
            <button
              type="button"
              className="plan-reminder-mini-btn"
              onClick={onSendEmail}
              disabled={sendingEmail}
              title="Send current remaining tasks & schedule summary to your email"
            >
              <Mail size={11} /> {sendingEmail ? 'Sending...' : 'Email Summary'}
            </button>
          </div>
        )}
      </div>

      {/* Track / Objective */}
      {(plan.problemTrackOrTheme || plan.targetGoal || plan.prizeOrRatingTarget) && (
        <div className="plan-inspector-section">
          <div className="plan-section-heading">
            <Target size={12} /> OBJECTIVE & TRACK
          </div>
          {plan.problemTrackOrTheme && (
            <div className="plan-kv-line"><span>Track:</span> {plan.problemTrackOrTheme}</div>
          )}
          {plan.targetGoal && (
            <div className="plan-kv-line"><span>Target:</span> {plan.targetGoal}</div>
          )}
          {plan.prizeOrRatingTarget && (
            <div className="plan-kv-line"><span><Trophy size={11} /> Goal:</span> {plan.prizeOrRatingTarget}</div>
          )}
        </div>
      )}

      {/* Full Event Schedule Timeline */}
      <div className="plan-inspector-section">
        <div className="plan-section-heading-row">
          <span className="plan-section-heading">
            <Layers size={12} /> FULL EVENT SCHEDULE ({phases.length})
          </span>
          <button
            type="button"
            className="plan-inline-link-btn"
            onClick={onEdit}
            hidden={plan.isOwner === false}
          >
            Edit Schedule
          </button>
        </div>

        {phases.length === 0 ? (
          <div className="plan-muted-note">
            No schedule phases added yet. Click <strong>Edit Event</strong> to add rounds, checkpoints, or apply a 24h/36h blueprint.
          </div>
        ) : (
          <div className="plan-timeline-list">
            {phases.map((ph, idx) => {
              const pMeta = getPhaseTypeMeta(ph.type);
              return (
                <div
                  key={ph._id || idx}
                  className={`plan-timeline-item ${ph.completed ? 'done' : ''}`}
                >
                  <button
                    type="button"
                    className="plan-check-btn"
                    onClick={() => onTogglePhase(plan, idx)}
                    title={ph.completed ? 'Mark phase incomplete' : 'Mark phase complete'}
                  >
                    {ph.completed
                      ? <CheckCircle2 size={15} color="#16A34A" />
                      : <Circle size={15} color="var(--color-text-tertiary)" />}
                  </button>
                  <div className="plan-timeline-content">
                    <div className="plan-timeline-top">
                      <span className="plan-timeline-time">
                        {ph.date ? `${ph.date.slice(5)} ` : ''}{ph.startTime}–{ph.endDate && ph.endDate !== ph.date ? ph.endDate.slice(5) + ' ' : ''}{ph.endTime}
                      </span>
                      <span className="plan-phase-pill" style={{ color: pMeta.color, borderColor: `${pMeta.color}40` }}>
                        {pMeta.label}
                      </span>
                    </div>
                    <div className="plan-timeline-title">{ph.title}</div>
                    {ph.notes && <div className="plan-timeline-notes">{ph.notes}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Readiness Checklist */}
      {prep.length > 0 && (
        <div className="plan-inspector-section">
          <div className="plan-section-heading-row">
            <span className="plan-section-heading">
              <CheckSquare size={12} /> READINESS CHECKLIST
            </span>
            <span className="plan-mono-badge">{prepDone}/{prep.length} ({prepPct}%)</span>
          </div>
          <div className="plan-progress-track">
            <div className="plan-progress-fill" style={{ width: `${prepPct}%` }} />
          </div>
          <div className="plan-prep-list">
            {prep.map((item, idx) => (
              <label key={item._id || idx} className={`plan-prep-row ${item.done ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  checked={!!item.done}
                  onChange={() => onTogglePrep(plan, idx)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Team & Stack */}
      {((plan.techStackOrLanguages && plan.techStackOrLanguages.length > 0) || plan.participationType === 'team') && (
        <div className="plan-inspector-section">
          <div className="plan-section-heading">
            <Code2 size={12} /> STACK & TEAM
          </div>
          {plan.techStackOrLanguages?.length > 0 && (
            <div className="plan-chip-wrap">
              {plan.techStackOrLanguages.map(t => (
                <span key={t} className="plan-chip">{t}</span>
              ))}
            </div>
          )}
          {plan.participationType === 'team' && (
            <div style={{ marginTop: '8px', fontSize: '12px' }}>
              <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Users size={12} /> {plan.teamName || 'Team Mode'}
              </div>
              {plan.teamMembers?.length > 0 && (
                <div className="plan-chip-wrap" style={{ marginTop: '6px' }}>
                  {plan.teamMembers.map((m, i) => (
                    <span key={i} className="plan-chip">
                      {m.name}{m.role ? ` · ${m.role}` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Links & Notes */}
      {plan.links?.length > 0 && (
        <div className="plan-inspector-section">
          <div className="plan-section-heading">LINKS</div>
          <div className="plan-chip-wrap">
            {plan.links.map((lk, i) => (
              <a key={i} href={lk.url} target="_blank" rel="noreferrer" className="plan-link-chip">
                {lk.label} <ExternalLink size={10} />
              </a>
            ))}
          </div>
        </div>
      )}

      {plan.notes && (
        <div className="plan-inspector-section">
          <div className="plan-section-heading">STRATEGY NOTES</div>
          <div className="plan-notes-box">{plan.notes}</div>
        </div>
      )}

      {/* Actions Footer */}
      <div className="plan-inspector-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onSyncToTodos}
          disabled={syncingTodos}
          title="Push all schedule blocks into Today & Calendar Todos"
        >
          <ListTodo size={13} /> {syncingTodos ? 'SYNCING...' : 'SYNC TO TODOS'}
        </button>
        <div style={{ display: plan.isOwner === false ? 'none' : 'flex', gap: '8px' }}>
          <button type="button" className="btn btn-secondary" onClick={onDelete} style={{ color: '#E03E2D' }}>
            <Trash2 size={13} />
          </button>
          <button type="button" className="btn btn-primary" onClick={onEdit}>
            <Edit3 size={13} /> EDIT EVENT
          </button>
        </div>
      </div>
    </div>
  );
}

function AgendaCard({ plan, onInspect, onEdit, onDelete, onTogglePhase }) {
  const cat = CATEGORY_META[plan.category] || CATEGORY_META.other;
  const countdown = getCountdownBadge(plan);
  const startKey = toDateKey(plan.startDate);
  const endKey = toDateKey(plan.endDate || plan.startDate);
  const duration = formatDurationLabel(startKey, plan.startTime, endKey, plan.endTime);
  const phases = plan.schedule || [];
  const prep = plan.prepChecklist || [];
  const prepDone = prep.filter(i => i.done).length;

  return (
    <div className="mx-card plan-agenda-card" style={{ borderLeft: `3px solid ${cat.color}` }}>
      <div className="plan-agenda-card-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span className="plan-cat-badge" style={{ color: cat.color, background: cat.bg, borderColor: cat.border }}>
              ■ {cat.label}
            </span>
            <span className={`plan-countdown-badge tone-${countdown.tone}`}>{countdown.label}</span>
            <span className="plan-mono-badge">
              {formatShortDate(plan.startDate)} · {plan.startTime} → {formatShortDate(plan.endDate || plan.startDate)} · {plan.endTime} ({duration})
            </span>
          </div>
          <h3 className="plan-agenda-title">{plan.title}</h3>
          <div className="plan-inspector-meta-row" style={{ marginTop: '4px', marginBottom: 0 }}>
            {plan.platformOrVenue && <span><MapPin size={12} /> {plan.platformOrVenue}</span>}
            {plan.problemTrackOrTheme && <span><Target size={12} /> {plan.problemTrackOrTheme}</span>}
            {prep.length > 0 && <span><CheckSquare size={12} /> {prepDone}/{prep.length} Prep Ready</span>}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onInspect}>
            <CalendarIcon size={12} /> Open in Calendar
          </button>
          {plan.category === 'hackathon' && <Link className="btn btn-secondary btn-sm" to={'/hackathons/' + plan._id}>Team workspace</Link>}
          {plan.isOwner !== false && <><button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}>
            <Edit3 size={12} /> Edit
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onDelete} style={{ color: '#E03E2D' }}>
            <Trash2 size={12} />
          </button></>}
        </div>
      </div>

      {phases.length > 0 && (
        <div className="plan-agenda-phases">
          {phases.map((ph, idx) => (
            <div key={ph._id || idx} className={`plan-agenda-phase-pill ${ph.completed ? 'done' : ''}`}>
              <button type="button" onClick={() => onTogglePhase(plan, idx)} className="plan-check-btn">
                {ph.completed ? <CheckCircle2 size={13} color="#16A34A" /> : <Circle size={13} color="var(--color-text-tertiary)" />}
              </button>
              <span className="plan-agenda-phase-time">{ph.startTime}–{ph.endTime}</span>
              <span className="plan-agenda-phase-name">{ph.title}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
