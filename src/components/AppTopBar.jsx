import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useTimer } from '../context/TimerContext.jsx';
import { usePlanReminders } from '../context/PlanReminderContext.jsx';
import { CATEGORY_META } from '../data/planTemplates.js';
import { formatMinutesShort } from '../utils/planReminders.js';
import {
  Bell, BellRing, Clock, ArrowRight, CheckCircle2, Circle, Sparkles, Sun, Moon, Menu
} from 'lucide-react';

const ROUTE_LABELS = {
  '/today': 'Today Protocol',
  '/learning': 'Learning Paths',
  '/calendar': 'Calendar & Schedule',
  '/plan': 'Competition & Event Plan',
  '/hackathons': 'Hackathons',
  '/resources': 'Knowledge Vault',
  '/timer': 'Study Timer & Focus',
  '/analytics': 'Telemetry & Insights'
};

function formatSeconds(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function AppTopBar({ isCollapsed, onToggleCollapse }) {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { isActive, isRunning, displaySeconds } = useTimer();
  const {
    planSummaries,
    totalAttentionCount,
    hasUrgentTimeline,
    desktopPermission,
    requestDesktopPermission,
    triggerManualCheck,
    togglePrepItem,
    togglePhaseItem,
    snoozePlan
  } = usePlanReminders();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    if (!bellOpen) return undefined;
    const onDown = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setBellOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [bellOpen]);

  const currentLabel = pathname.startsWith('/hackathons/') ? 'Hackathons' : ROUTE_LABELS[pathname] || (pathname.startsWith('/learning/') ? 'Curriculum Roadmap' : 'Workspace');

  return (
    <header className="app-topbar">
      {/* Left: Breadcrumbs */}
      <div className="app-topbar-left">
        <button className="topbar-icon-btn nav-menu" aria-label="Open navigation" onClick={onToggleCollapse}><Menu size={18}/></button>

        <div className="topbar-breadcrumbs">
          <span className="breadcrumb-root">ARCSTEP</span>
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-section">Workspace</span>
          {currentLabel && (
            <>
              <span className="breadcrumb-separator">/</span>
              <span className="breadcrumb-current">{currentLabel}</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Timer indicator, Reminder Bell and profile */}
      <div className="app-topbar-right">
        {/* Live timer capsule */}
        {isActive ? (
          <button
            className="topbar-timer-capsule active"
            onClick={() => navigate('/timer')}
            title="Active session - click to view"
          >
            <Clock size={13} className="timer-spin-subtle" />
            <span>{formatSeconds(displaySeconds)} {isRunning ? 'Active' : 'Paused'}</span>
          </button>
        ) : (
          <button
            className="topbar-timer-capsule"
            onClick={() => navigate('/timer')}
            title="Start timer"
          >
            <Clock size={13} />
            <span>00:00 Idle</span>
          </button>
        )}

        {/* Light / Dark Mode Toggle */}
        <button
          type="button"
          className="topbar-theme-btn"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun size={13} /> : <Moon size={13} />}
          <span>{isDark ? 'LIGHT' : 'DARK'}</span>
        </button>

        {/* Mission Reminder Bell */}
        <div className="topbar-bell-wrap" ref={bellRef}>
          <button
            type="button"
            className={`topbar-icon-btn topbar-bell-btn ${hasUrgentTimeline ? 'urgent' : ''}`}
            onClick={() => setBellOpen(prev => !prev)}
            title="Event & Schedule Reminders"
            aria-label="Event & Schedule Reminders"
          >
            {hasUrgentTimeline ? <BellRing size={15} /> : <Bell size={15} />}
            {totalAttentionCount > 0 && (
              <span className="topbar-bell-badge">{totalAttentionCount > 9 ? '9+' : totalAttentionCount}</span>
            )}
          </button>

          {bellOpen && (
            <div className="topbar-reminder-popover">
              <div className="topbar-reminder-head">
                <div>
                  <div className="topbar-reminder-eyebrow">■ MISSION REMINDER RADAR</div>
                  <div className="topbar-reminder-sub">
                    {planSummaries.length === 0
                      ? 'No upcoming planned events'
                      : `${totalAttentionCount} active event${totalAttentionCount === 1 ? '' : 's'} with pending items or timelines`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  {desktopPermission === 'default' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={requestDesktopPermission}
                      title="Enable browser desktop notifications"
                    >
                      Enable Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      triggerManualCheck();
                      setBellOpen(false);
                    }}
                    title="Trigger reminder popup check now"
                  >
                    <Sparkles size={11} /> Check Now
                  </button>
                </div>
              </div>

              <div className="topbar-reminder-list">
                {planSummaries.length === 0 ? (
                  <div className="topbar-reminder-empty">
                    <p>Schedule a Hackathon, DSA Sprint, or CP Contest on the Plan page to get interval & timeline reminders.</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setBellOpen(false);
                        navigate('/plan');
                      }}
                    >
                      Go to Plan Page <ArrowRight size={11} />
                    </button>
                  </div>
                ) : (
                  planSummaries.map(({ plan, analysis }) => {
                    const cat = CATEGORY_META[plan.category] || CATEGORY_META.other;
                    const snoozed = analysis.cfg.snoozedUntil && new Date(analysis.cfg.snoozedUntil) > new Date();
                    return (
                      <div key={plan._id} className="topbar-reminder-card">
                        <div className="topbar-reminder-card-top">
                          <span className="topbar-reminder-cat">
                            <span className="plan-cat-dot" style={{ background: cat.color }} />
                            {cat.shortLabel}
                          </span>
                          <span className={`plan-countdown-badge tone-${analysis.countdown.tone}`}>
                            {analysis.countdown.label}
                          </span>
                        </div>

                        <div className="topbar-reminder-title-row">
                          <button
                            type="button"
                            className="topbar-reminder-title-btn"
                            onClick={() => {
                              setBellOpen(false);
                              navigate(`/plan?event=${plan._id}`);
                            }}
                          >
                            {plan.title}
                          </button>
                          <span className="topbar-reminder-interval">
                            {!analysis.cfg.enabled
                              ? 'OFF'
                              : snoozed
                                ? 'SNOOZED'
                                : `EVERY ${formatMinutesShort(analysis.cfg.intervalMinutes).toUpperCase()}`}
                          </span>
                        </div>

                        {analysis.nextMilestoneLabel && (
                          <div className={`topbar-reminder-milestone ${analysis.isTimelineNear ? 'near' : ''}`}>
                            <span>Next timeline: <strong>{analysis.nextMilestoneLabel}</strong></span>
                            <span>
                              {analysis.nextMilestoneMins <= 0
                                ? 'NOW'
                                : `in ${formatMinutesShort(analysis.nextMilestoneMins)}`}
                            </span>
                          </div>
                        )}

                        {(analysis.pendingPhases.length > 0 || analysis.pendingPrep.length > 0) ? (
                          <div className="topbar-reminder-leftovers">
                            {analysis.pendingPhases.slice(0, 2).map(ph => (
                              <button
                                key={`p-${ph.index}`}
                                type="button"
                                className="plan-reminder-item-btn"
                                onClick={() => togglePhaseItem(plan, ph.index)}
                              >
                                <Circle size={11} />
                                <span className="plan-reminder-item-text">{ph.startTime} · {ph.title}</span>
                                <span className="plan-reminder-item-tag">PHASE</span>
                              </button>
                            ))}
                            {analysis.pendingPrep.slice(0, 3).map(item => (
                              <button
                                key={`c-${item.index}`}
                                type="button"
                                className="plan-reminder-item-btn"
                                onClick={() => togglePrepItem(plan, item.index)}
                              >
                                <CheckCircle2 size={11} style={{ opacity: 0.45 }} />
                                <span className="plan-reminder-item-text">{item.label}</span>
                                <span className="plan-reminder-item-tag">LEFT</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="topbar-reminder-all-clear">
                            All checklist & schedule items completed.
                          </div>
                        )}

                        <div className="topbar-reminder-card-foot">
                          <button
                            type="button"
                            className="plan-reminder-mini-btn"
                            onClick={() => snoozePlan(plan._id, 30)}
                          >
                            Snooze 30m
                          </button>
                          <button
                            type="button"
                            className="plan-inline-link-btn"
                            onClick={() => {
                              setBellOpen(false);
                              navigate(`/plan?event=${plan._id}`);
                            }}
                          >
                            Inspect Plan →
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div
          className="topbar-user-avatar"
          onClick={() => navigate('/today')}
          title={`Signed in as ${user?.name || 'Het Shah'}`}
        >
          {user?.name?.charAt(0)?.toUpperCase() || 'H'}
        </div>
      </div>
    </header>
  );
}
