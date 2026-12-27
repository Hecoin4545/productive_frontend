import { useNavigate } from 'react-router-dom';
import { Bell, Clock, X, ArrowRight, CheckCircle2, Circle, AlertTriangle } from 'lucide-react';
import { usePlanReminders } from '../context/PlanReminderContext.jsx';
import { CATEGORY_META } from '../data/planTemplates.js';
import { formatMinutesShort } from '../utils/planReminders.js';

export default function PlanReminderToast() {
  const {
    activeAlerts,
    dismissAlert,
    snoozePlan,
    togglePrepItem,
    togglePhaseItem
  } = usePlanReminders();
  const navigate = useNavigate();

  if (!activeAlerts || activeAlerts.length === 0) return null;

  return (
    <div className="plan-reminder-toast-stack" role="region" aria-label="Event & Schedule Reminders">
      {activeAlerts.map(alert => {
        const { plan, analysis, reason, headline, detail } = alert;
        const cat = CATEGORY_META[plan.category] || CATEGORY_META.other;
        const isTimeline = reason === 'timeline' || analysis.isTimelineNear;
        const visiblePrep = analysis.pendingPrep.slice(0, 3);
        const visiblePhases = alert.phaseKey ? analysis.pendingPhases.filter(p => p.phaseKey === alert.phaseKey) : analysis.pendingPhases.slice(0, 2);
        const hiddenCount = Math.max(0, (analysis.pendingPrep.length - visiblePrep.length) + (analysis.pendingPhases.length - visiblePhases.length));

        return (
          <div
            key={plan._id}
            className={`plan-reminder-toast ${isTimeline ? 'urgent' : ''}`}
            style={{ borderLeftColor: isTimeline ? '#E03E2D' : cat.color }}
          >
            <div className="plan-reminder-toast-head">
              <span className="plan-reminder-eyebrow">
                {isTimeline ? <AlertTriangle size={12} color="#E03E2D" /> : <Bell size={12} color={cat.color} />}
                <span>{headline}</span>
              </span>
              <button
                type="button"
                className="plan-reminder-close"
                onClick={() => dismissAlert(plan._id)}
                title="Dismiss until next interval"
                aria-label="Dismiss reminder"
              >
                <X size={14} />
              </button>
            </div>

            <div className="plan-reminder-title-row">
              <strong className="plan-reminder-title">{plan.title}</strong>
              <span className={`plan-countdown-badge tone-${analysis.countdown.tone}`}>
                {analysis.countdown.label}
              </span>
            </div>

            <div className="plan-reminder-detail">{detail}</div>

            {(visiblePhases.length > 0 || visiblePrep.length > 0) && (
              <div className="plan-reminder-items">
                {visiblePhases.map(ph => {
                  const mins = Math.round(((alert.phaseKey ? ph.endDt : ph.startDt) - new Date()) / 60000);
                  return (
                    <button
                      key={`ph-${ph.index}`}
                      type="button"
                      className="plan-reminder-item-btn"
                      onClick={() => togglePhaseItem(plan, ph.index)}
                      title="Mark timeline phase complete"
                    >
                      <Circle size={12} />
                      <span className="plan-reminder-item-text">
                        <strong>{alert.phaseKey ? ph.endTime : ph.startTime}</strong> · {ph.title}
                      </span>
                      <span className="plan-reminder-item-tag">
                        {mins > 0 ? `in ${formatMinutesShort(mins)}` : 'NOW'}
                      </span>
                    </button>
                  );
                })}
                {visiblePrep.map(item => (
                  <button
                    key={`prep-${item.index}`}
                    type="button"
                    className="plan-reminder-item-btn"
                    onClick={() => togglePrepItem(plan, item.index)}
                    title="Mark prep task done"
                  >
                    <CheckCircle2 size={12} style={{ opacity: 0.45 }} />
                    <span className="plan-reminder-item-text">{item.label}</span>
                    <span className="plan-reminder-item-tag">PREP</span>
                  </button>
                ))}
                {hiddenCount > 0 && (
                  <div className="plan-reminder-more">+{hiddenCount} more item{hiddenCount === 1 ? '' : 's'} remaining</div>
                )}
              </div>
            )}

            <div className="plan-reminder-actions">
              <div className="plan-reminder-snooze-group">
                <button
                  type="button"
                  className="plan-reminder-mini-btn"
                  onClick={() => snoozePlan(plan._id, 15)}
                >
                  <Clock size={11} /> 15m
                </button>
                <button
                  type="button"
                  className="plan-reminder-mini-btn"
                  onClick={() => snoozePlan(plan._id, 60)}
                >
                  1h
                </button>
              </div>
              <button
                type="button"
                className="plan-reminder-open-btn"
                onClick={() => {
                  dismissAlert(plan._id);
                  navigate(plan.category === 'hackathon' ? `/hackathons/${plan._id}` : `/plan?event=${plan._id}`);
                }}
              >
                Open Plan <ArrowRight size={11} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
