import { useEffect, useState } from 'react';
import HackathonImport from './HackathonImport.jsx';
import {
  X, Plus, Trash2, ArrowUp, ArrowDown, Sparkles,
  Calendar, Clock, Users, Code2, CheckSquare, Link2, Layers, Bell
} from 'lucide-react';
import {
  CATEGORY_META,
  PHASE_TYPES,
  SUGGESTED_TECH_TAGS,
  generateScheduleBlueprint,
  formatDurationLabel
} from '../data/planTemplates.js';
import {
  DEFAULT_REMINDER_CONFIG,
  INTERVAL_OPTIONS,
  LEAD_OPTIONS,
  normalizeReminderConfig
} from '../utils/planReminders.js';

const TABS = [
  { id: 'basics', label: '01 // BASICS & WINDOW' },
  { id: 'schedule', label: '02 // EVENT SCHEDULE' },
  { id: 'team', label: '03 // TEAM & STACK' },
  { id: 'prep', label: '04 // CHECKLIST & NOTES' }
];

const emptyFormState = (defaultDate = new Date().toISOString().slice(0, 10), defaultCategory = 'hackathon') => {
  const meta = CATEGORY_META[defaultCategory] || CATEGORY_META.hackathon;
  return {
    title: '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    category: defaultCategory,
    platformOrVenue: '',
    mode: 'online',
    eventUrl: '',
    startDate: defaultDate,
    startTime: defaultCategory === 'cp' ? '20:05' : '09:00',
    endDate: defaultDate,
    endTime: defaultCategory === 'cp' ? '22:05' : '21:00',
    status: 'planned',
    priority: 'high',
    participationType: defaultCategory === 'hackathon' ? 'team' : 'solo',
    teamName: '',
    teamMembers: [],
    registrationStatus: defaultCategory === 'hackathon' ? 'not_registered' : 'registered',
    problemTrackOrTheme: '',
    techStackOrLanguages: [...meta.defaultTech],
    targetGoal: '',
    prizeOrRatingTarget: '',
    schedule: [],
    prepChecklist: meta.defaultChecklist.map(item => ({ ...item })),
    links: [],
    notes: '',
    reminderConfig: { ...DEFAULT_REMINDER_CONFIG }
  };
};

const toDateInput = (val) => {
  if (!val) return new Date().toISOString().slice(0, 10);
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
  const d = new Date(val);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function PlanEventModal({
  isOpen,
  onClose,
  onSave,
  initialEvent = null,
  defaultDate,
  defaultCategory = 'hackathon',
  hackathonOnly = false,
  saveError = '',
  saving = false
}) {
  const [activeTab, setActiveTab] = useState('basics');
  const [form, setForm] = useState(() => emptyFormState(defaultDate, defaultCategory));
  const [error, setError] = useState('');
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState('');

  // Inline add inputs
  const [newTech, setNewTech] = useState('');
  const [newPrepText, setNewPrepText] = useState('');
  const [newMember, setNewMember] = useState({ name: '', role: '', handle: '' });
  const [newLink, setNewLink] = useState({ label: '', url: '' });
  const [notifPerm, setNotifPerm] = useState(() => (
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  ));

  const updateReminderField = (field, val) => {
    setForm(prev => ({
      ...prev,
      reminderConfig: {
        ...normalizeReminderConfig(prev.reminderConfig),
        [field]: val
      }
    }));
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const res = await Notification.requestPermission();
    setNotifPerm(res);
  };

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('basics');
    setReview(null);
    setBusy('');
    setError('');
    if (initialEvent) {
      setForm({
        title: initialEvent.title || '',
        __v: initialEvent.__v,
        timeZone: initialEvent.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        category: initialEvent.category || 'hackathon',
        platformOrVenue: initialEvent.platformOrVenue || '',
        mode: initialEvent.mode || 'online',
        eventUrl: initialEvent.eventUrl || '',
        startDate: toDateInput(initialEvent.startDate),
        startTime: initialEvent.startTime || '09:00',
        endDate: toDateInput(initialEvent.endDate || initialEvent.startDate),
        endTime: initialEvent.endTime || '21:00',
        status: initialEvent.status || 'planned',
        priority: initialEvent.priority || 'high',
        participationType: initialEvent.participationType || 'solo',
        teamName: initialEvent.teamName || '',
        teamMembers: Array.isArray(initialEvent.teamMembers) ? initialEvent.teamMembers.map(m => ({ ...m })) : [],
        registrationStatus: initialEvent.registrationStatus || 'registered',
        problemTrackOrTheme: initialEvent.problemTrackOrTheme || '',
        techStackOrLanguages: Array.isArray(initialEvent.techStackOrLanguages) ? [...initialEvent.techStackOrLanguages] : [],
        targetGoal: initialEvent.targetGoal || '',
        prizeOrRatingTarget: initialEvent.prizeOrRatingTarget || '',
        schedule: Array.isArray(initialEvent.schedule) ? initialEvent.schedule.map(s => ({ ...s })) : [],
        prepChecklist: Array.isArray(initialEvent.prepChecklist) ? initialEvent.prepChecklist.map(c => ({ ...c })) : [],
        links: Array.isArray(initialEvent.links) ? initialEvent.links.map(l => ({ ...l })) : [],
        notes: initialEvent.notes || '',
        reminderConfig: normalizeReminderConfig(initialEvent.reminderConfig)
      });
    } else {
      setForm(emptyFormState(defaultDate, defaultCategory));
    }
  }, [isOpen, initialEvent, defaultDate, defaultCategory]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const meta = CATEGORY_META[form.category] || CATEGORY_META.hackathon;
  const durationLabel = formatDurationLabel(form.startDate, form.startTime, form.endDate, form.endTime);

  const handleCategorySwitch = (nextCat) => {
    const nextMeta = CATEGORY_META[nextCat] || CATEGORY_META.hackathon;
    setForm(prev => ({
      ...prev,
      category: nextCat,
      participationType: !initialEvent && nextCat === 'hackathon' ? 'team' : prev.participationType,
      techStackOrLanguages: prev.techStackOrLanguages.length === 0 ? [...nextMeta.defaultTech] : prev.techStackOrLanguages,
      prepChecklist: !initialEvent && prev.prepChecklist.length === 0
        ? nextMeta.defaultChecklist.map(c => ({ ...c }))
        : prev.prepChecklist
    }));
  };

  // Schedule phase handlers
  const addSchedulePhase = () => {
    setForm(prev => ({
      ...prev,
      schedule: [
        ...prev.schedule,
        {
          title: '',
          date: prev.startDate,
          endDate: prev.category === 'hackathon' ? prev.startDate : '',
          startTime: prev.startTime || '09:00',
          endTime: prev.category === 'hackathon' ? '23:59' : '11:00',
          type: prev.category === 'hackathon' ? 'submission' : 'contest_window',
          notes: '',
          completed: false
        }
      ]
    }));
  };

  const applyBlueprint = (blueprintKey) => {
    if (form.schedule.length && !window.confirm('Replace the current schedule and its completion history?')) return;
    const generated = generateScheduleBlueprint(blueprintKey, form.startDate, form.startTime);
    const last = generated.at(-1);
    setForm(prev => ({
      ...prev, schedule: generated,
      ...(blueprintKey.startsWith('hack_') && last ? { endDate: last.endDate, endTime: last.endTime } : {})
    }));
  };

  const updatePhase = (idx, field, val) => {
    setForm(prev => ({
      ...prev,
      schedule: prev.schedule.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'date' && item.endDate === item.date) return { ...item, date: val, endDate: val };
        return { ...item, [field]: val };
      })
    }));
  };

  const movePhase = (idx, dir) => {
    setForm(prev => {
      const next = [...prev.schedule];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, schedule: next };
    });
  };

  const sortScheduleChronologically = () => {
    setForm(prev => ({
      ...prev,
      schedule: [...prev.schedule].sort((a, b) => {
        const keyA = `${a.date || prev.startDate} ${a.startTime || '00:00'}`;
        const keyB = `${b.date || prev.startDate} ${b.startTime || '00:00'}`;
        return keyA.localeCompare(keyB);
      })
    }));
  };

  const removePhase = (idx) => {
    setForm(prev => ({
      ...prev,
      schedule: prev.schedule.filter((_, i) => i !== idx)
    }));
  };

  // Tech tags
  const toggleTechTag = (tag) => {
    setForm(prev => {
      const exists = prev.techStackOrLanguages.includes(tag);
      return {
        ...prev,
        techStackOrLanguages: exists
          ? prev.techStackOrLanguages.filter(t => t !== tag)
          : [...prev.techStackOrLanguages, tag]
      };
    });
  };

  const addCustomTech = () => {
    const trimmed = newTech.trim();
    if (!trimmed) return;
    if (!form.techStackOrLanguages.includes(trimmed)) {
      setForm(prev => ({ ...prev, techStackOrLanguages: [...prev.techStackOrLanguages, trimmed] }));
    }
    setNewTech('');
  };

  // Team members
  const addTeamMember = () => {
    if (!newMember.name.trim()) return;
    setForm(prev => ({
      ...prev,
      teamMembers: [...prev.teamMembers, { ...newMember, name: newMember.name.trim() }]
    }));
    setNewMember({ name: '', role: '', handle: '' });
  };

  // Prep checklist
  const addPrepItem = () => {
    if (!newPrepText.trim()) return;
    setForm(prev => ({
      ...prev,
      prepChecklist: [...prev.prepChecklist, { label: newPrepText.trim(), done: false }]
    }));
    setNewPrepText('');
  };

  // Links
  const addLinkItem = () => {
    if (!newLink.label.trim() || !newLink.url.trim()) return;
    setForm(prev => ({
      ...prev,
      links: [...prev.links, { label: newLink.label.trim(), url: newLink.url.trim() }]
    }));
    setNewLink({ label: '', url: '' });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || saving) return;
    setError('');
    if ([form.eventUrl, ...form.links.map(l => l.url)].some(url => url && !/^https?:\/\//i.test(url))) {
      setError('Use http or https links for the organizer and project resources.');
      return;
    }
    if (!form.title.trim()) {
      setActiveTab('basics');
      setError('Event title is required.');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setActiveTab('basics');
      setError('Start and end dates are required.');
      return;
    }
    if (form.endDate < form.startDate || (form.endDate === form.startDate && form.endTime < form.startTime)) {
      setActiveTab('basics');
      setError('End date/time must be after start date/time.');
      return;
    }

    const cleanSchedule = form.schedule
      .filter(p => p.title && p.title.trim())
      .map(p => ({ ...p, title: p.title.trim(), date: p.date || form.startDate }));
    if (cleanSchedule.length !== form.schedule.length) {
      setActiveTab('schedule');
      setError('Give each round a title or remove empty rows.');
      return;
    }

    if (cleanSchedule.some(p => !p.startTime || !p.endTime || (p.endDate && (p.endDate < p.date || (p.endDate === p.date && p.endTime < p.startTime))))) {
      setActiveTab('schedule');
      setError('Check the end date and time of each round.');
      return;
    }

    const [sy, sm, sd] = form.startDate.split('-').map(Number);
    const [ey, em, ed] = form.endDate.split('-').map(Number);

    onSave({
      ...form,
      title: form.title.trim(),
      startDate: new Date(Date.UTC(sy, sm - 1, sd, 12)).toISOString(),
      endDate: new Date(Date.UTC(ey, em - 1, ed, 12)).toISOString(),
      schedule: cleanSchedule
    });
  };

  return (
    <div className="plan-modal-backdrop" onClick={onClose}>
      <div className="plan-modal-shell" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="plan-modal-header">
          <div>
            <div className="plan-modal-eyebrow">
              <span>■ MISSION DISPATCH // EVENT PLANNER</span>
              <span className="plan-duration-pill">WINDOW: {durationLabel}</span>
            </div>
            <h2 className="plan-modal-title">
              {hackathonOnly ? (initialEvent ? 'Edit hackathon' : 'New hackathon') :
                initialEvent ? 'EDIT COMPETITION / HACKATHON PLAN' : 'SCHEDULE HACKATHON / DSA / CP EVENT'}
            </h2>
          </div>
          <button type="button" className="topbar-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="plan-modal-tabs">
          {TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`plan-modal-tab ${activeTab === tab.id ? 'active' : ''}`}
              disabled={!!busy}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{hackathonOnly ? { basics: 'Details', schedule: 'Rounds', team: 'Team', prep: 'Checklist' }[tab.id] : tab.label}</span>
              {tab.id === 'schedule' && form.schedule.length > 0 && (
                <span className="plan-tab-count">{form.schedule.length}</span>
              )}
              {tab.id === 'prep' && form.prepChecklist.length > 0 && (
                <span className="plan-tab-count">{form.prepChecklist.length}</span>
              )}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="plan-modal-body">
          {/* TAB 1: BASICS & WINDOW */}
          {activeTab === 'basics' && (
            <div className="plan-form-stack">
              {form.category === 'hackathon' && !initialEvent && <HackathonImport
                review={review} busy={busy} setBusy={setBusy} showRounds={() => setActiveTab('schedule')}
                apply={data => {
                  setReview(data);
                  setForm(prev => ({ ...prev, ...data.draft, techStackOrLanguages: [] }));
                }}
              />}
              {!hackathonOnly && initialEvent?.category !== 'hackathon' && <div>
                <label className="plan-field-label">COMPETITION CATEGORY</label>
                <div className="plan-category-grid">
                  {Object.values(CATEGORY_META).map(cat => {
                    const selected = form.category === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => handleCategorySwitch(cat.key)}
                        disabled={!!busy}
                        className={`plan-cat-choice ${selected ? 'selected' : ''}`}
                        style={{
                          borderColor: selected ? cat.color : undefined,
                          background: selected ? cat.bg : undefined
                        }}
                      >
                        <span className="plan-cat-dot" style={{ background: cat.color }} />
                        <span style={{ color: selected ? cat.color : undefined }}>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>}

              <div className="plan-form-grid-2">
                {form.category === 'hackathon' && <label className="plan-field-label">EVENT TIME ZONE
                  <select className="form-input" value={form.timeZone} onChange={e => setForm({ ...form, timeZone: e.target.value })}>
                    {[...new Set([form.timeZone, 'UTC', 'Asia/Kolkata', ...(Intl.supportedValuesOf?.('timeZone') || [])])].map(z => <option key={z}>{z}</option>)}
                  </select>
                </label>}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="plan-field-label">EVENT / COMPETITION NAME *</label>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder={meta.titlePlaceholder}
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>

                <div>
                  <label className="plan-field-label">PLATFORM / VENUE</label>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder={meta.platformPlaceholder}
                    value={form.platformOrVenue}
                    onChange={e => setForm({ ...form, platformOrVenue: e.target.value })}
                  />
                </div>

                <div>
                  <label className="plan-field-label">EVENT / CONTEST LINK</label>
                  <input
                    type="url"
                    className="form-input plan-input-lg"
                    placeholder="https://..."
                    value={form.eventUrl}
                    onChange={e => setForm({ ...form, eventUrl: e.target.value })}
                  />
                </div>
              </div>

              {/* Date & Time Window Card */}
              <div className="plan-window-box">
                <div className="plan-window-box-head">
                  <span><Calendar size={12} /> DATE & TIME WINDOW</span>
                  <span className="plan-mono-badge">TOTAL DURATION: {durationLabel}</span>
                </div>
                <div className="plan-form-grid-4">
                  <div>
                    <label className="plan-field-label">START DATE *</label>
                    <input
                      type="date"
                      className="form-input plan-input-mono"
                      value={form.startDate}
                      onChange={e => {
                        const val = e.target.value;
                        setForm(prev => ({
                          ...prev,
                          startDate: val,
                          endDate: prev.endDate < val ? val : prev.endDate
                        }));
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label className="plan-field-label">START TIME</label>
                    <input
                      type="time"
                      className="form-input plan-input-mono"
                      value={form.startTime}
                      onChange={e => setForm({ ...form, startTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="plan-field-label">END DATE *</label>
                    <input
                      type="date"
                      className="form-input plan-input-mono"
                      min={form.startDate}
                      value={form.endDate}
                      onChange={e => setForm({ ...form, endDate: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="plan-field-label">END TIME</label>
                    <input
                      type="time"
                      className="form-input plan-input-mono"
                      value={form.endTime}
                      onChange={e => setForm({ ...form, endTime: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Mode, Registration, Status, Priority */}
              <div className="plan-form-grid-4">
                <div>
                  <label className="plan-field-label">MODE</label>
                  <select
                    className="form-input plan-input-lg"
                    value={form.mode}
                    onChange={e => setForm({ ...form, mode: e.target.value })}
                  >
                    <option value="online">Online / Remote</option>
                    <option value="in-person">In-Person</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="plan-field-label">REGISTRATION</label>
                  <select
                    className="form-input plan-input-lg"
                    value={form.registrationStatus}
                    onChange={e => setForm({ ...form, registrationStatus: e.target.value })}
                  >
                    <option value="registered">Registered</option>
                    <option value="not_registered">Not Registered</option>
                    <option value="waitlisted">Waitlisted</option>
                    <option value="qualified">Qualified / Shortlisted</option>
                  </select>
                </div>
                <div>
                  <label className="plan-field-label">STATUS</label>
                  <select
                    className="form-input plan-input-lg"
                    value={form.status}
                    onChange={e => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="planned">Planned</option>
                    <option value="registered">Registered</option>
                    <option value="in_progress">Live / In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <div>
                  <label className="plan-field-label">PRIORITY</label>
                  <select
                    className="form-input plan-input-lg"
                    value={form.priority}
                    onChange={e => setForm({ ...form, priority: e.target.value })}
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {/* Regular Interval Reminders & Timeline Alerts */}
              <div className="plan-window-box">
                <div className="plan-window-box-head">
                  <span><Bell size={12} /> REGULAR INTERVAL & TIMELINE REMINDERS</span>
                  <label className="plan-toggle-inline">
                    <input
                      type="checkbox"
                      checked={Boolean(form.reminderConfig?.enabled)}
                      onChange={e => updateReminderField('enabled', e.target.checked)}
                    />
                    <span>{form.reminderConfig?.enabled ? 'ACTIVE' : 'PAUSED'}</span>
                  </label>
                </div>

                {form.reminderConfig?.enabled ? (
                  <div className="plan-form-stack" style={{ gap: '10px' }}>
                    <div className="plan-form-grid-2">
                      <div>
                        <label className="plan-field-label">REMIND ABOUT ITEMS LEFT EVERY</label>
                        <div className="plan-pill-select-row">
                          {INTERVAL_OPTIONS.map(opt => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`plan-tech-chip ${Number(form.reminderConfig.intervalMinutes) === opt.value ? 'active' : ''}`}
                              onClick={() => updateReminderField('intervalMinutes', opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="plan-field-label">ALERT BEFORE TIMELINE PHASE / START</label>
                        <div className="plan-pill-select-row">
                          {LEAD_OPTIONS.map(opt => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`plan-tech-chip ${Number(form.reminderConfig.leadMinutes) === opt.value ? 'active' : ''}`}
                              onClick={() => updateReminderField('leadMinutes', opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="plan-reminder-channels">
                      <label className="plan-channel-check">
                        <input
                          type="checkbox"
                          checked={Boolean(form.reminderConfig.notifyDesktop)}
                          onChange={e => updateReminderField('notifyDesktop', e.target.checked)}
                        />
                        <span>Desktop Browser Alert</span>
                      </label>
                      <label className="plan-channel-check">
                        <input
                          type="checkbox"
                          checked={Boolean(form.reminderConfig.notifySound)}
                          onChange={e => updateReminderField('notifySound', e.target.checked)}
                        />
                        <span>Sound Chime</span>
                      </label>
                      <label className="plan-channel-check">
                        <input
                          type="checkbox"
                          checked={Boolean(form.reminderConfig.notifyEmail)}
                          onChange={e => updateReminderField('notifyEmail', e.target.checked)}
                        />
                        <span>{form.category === 'hackathon' ? 'Deadline emails' : 'Email Digest'}</span>
                      </label>
                      {form.reminderConfig.notifyDesktop && notifPerm === 'default' && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleEnableBrowserAlerts}>
                          Allow Browser Notifications
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', margin: 0 }}>
                    Automatic reminders are paused for this event. Enable anytime to get regular check-ins on remaining tasks and approaching phases.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: FULL EVENT SCHEDULE */}
          {activeTab === 'schedule' && (
            <div className="plan-form-stack">
              {form.category === 'hackathon' && <div className="hack-import">
                Use a submission round for each PPT, prototype or other deliverable. The end time is the deadline in {form.timeZone}. Reminders for open rounds start 3 days before the deadline.
              </div>}
              {form.reminderConfig?.enabled && (
                <div className="plan-reminder-hint-bar">
                  <Bell size={12} color="#E03E2D" />
                  <span>
                    Reminders active: we will alert you every <strong>{form.reminderConfig.intervalMinutes}m</strong> about unfinished phases/prep and <strong>{form.reminderConfig.leadMinutes}m</strong> before any timeline block starts.
                  </span>
                </div>
              )}
              <div className="plan-blueprint-bar">
                <div className="plan-blueprint-label">
                  <Sparkles size={13} color="#E03E2D" />
                  <span>1-CLICK SCHEDULE BLUEPRINTS:</span>
                </div>
                <div className="plan-blueprint-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyBlueprint('hack_24')}>
                    24H Hackathon
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyBlueprint('hack_36')}>
                    36H Hackathon
                  </button>
                  {!hackathonOnly && <><button type="button" className="btn btn-secondary btn-sm" onClick={() => applyBlueprint('cp_contest')}>
                    CP Contest + Upsolve
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyBlueprint('dsa_sprint')}>
                    DSA Mock Sprint
                  </button></>}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="plan-field-label" style={{ margin: 0 }}>
                  EVENT TIMELINE PHASES ({form.schedule.length})
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {form.schedule.length > 1 && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={sortScheduleChronologically}>
                      <Clock size={12} /> Sort by Time
                    </button>
                  )}
                  <button type="button" className="btn btn-primary btn-sm" onClick={addSchedulePhase}>
                    <Plus size={12} /> {form.category === 'hackathon' ? 'Add round' : 'Add Phase'}
                  </button>
                </div>
              </div>

              {form.schedule.length === 0 ? (
                <div className="plan-empty-inset">
                  <Layers size={20} style={{ color: 'var(--color-text-tertiary)' }} />
                  <p>No phases added yet. Pick a blueprint above or add your first event milestone (e.g., Opening Ceremony, Round 1, Submission Deadline, Pitch).</p>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addSchedulePhase}>
                    <Plus size={12} /> Add First Phase
                  </button>
                </div>
              ) : (
                <div className="plan-phase-editor-list">
                  {form.schedule.map((phase, idx) => (
                    <div key={idx} className="plan-phase-editor-row">
                      <div className="plan-phase-editor-top">
                        <span className="plan-phase-index">#{String(idx + 1).padStart(2, '0')}</span>
                        <input
                          type="text"
                          className="form-input plan-phase-title-input"
                          placeholder={form.category === 'hackathon' ? 'Round 1 · PPT submission' : 'Phase title'}
                          value={phase.title}
                          onChange={e => updatePhase(idx, 'title', e.target.value)}
                        />
                        <select
                          className="form-input plan-phase-type-select"
                          value={phase.type || 'hacking'}
                          onChange={e => updatePhase(idx, 'type', e.target.value)}
                        >
                          {PHASE_TYPES.map(pt => (
                            <option key={pt.value} value={pt.value}>{pt.label}</option>
                          ))}
                        </select>
                        <div className="plan-phase-row-btns">
                          <button type="button" className="topbar-icon-btn" onClick={() => movePhase(idx, -1)} disabled={idx === 0} title="Move up">
                            <ArrowUp size={12} />
                          </button>
                          <button type="button" className="topbar-icon-btn" onClick={() => movePhase(idx, 1)} disabled={idx === form.schedule.length - 1} title="Move down">
                            <ArrowDown size={12} />
                          </button>
                          <button type="button" className="topbar-icon-btn" onClick={() => removePhase(idx)} title="Remove phase" style={{ color: 'var(--color-accent)' }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>

                      <div className="plan-phase-editor-bottom hack-phase">
                        <label>Start date
                        <input
                          type="date"
                          className="form-input plan-input-mono"
                          value={phase.date || form.startDate}
                          onChange={e => updatePhase(idx, 'date', e.target.value)}
                        /></label>
                        <label>Start
                        <input
                          type="time"
                          className="form-input plan-input-mono"
                          value={phase.startTime || '09:00'}
                          onChange={e => updatePhase(idx, 'startTime', e.target.value)}
                        /></label>
                        <label>End date
                          <input type="date" className="form-input plan-input-mono"
                            value={phase.endDate || phase.date || form.startDate}
                            onChange={e => updatePhase(idx, 'endDate', e.target.value)}/>
                        </label>
                        <label>Deadline
                        <input
                          type="time"
                          className="form-input plan-input-mono"
                          value={phase.endTime || '10:00'}
                          onChange={e => updatePhase(idx, 'endTime', e.target.value)}
                        /></label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Deliverable or notes..."
                          value={phase.notes || ''}
                          onChange={e => updatePhase(idx, 'notes', e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TEAM, TRACK & TECH STACK */}
          {activeTab === 'team' && (
            <div className="plan-form-stack">
              <div className="plan-form-grid-2">
                <div>
                  <label className="plan-field-label">TRACK / THEME / DIVISION</label>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder={meta.trackPlaceholder}
                    value={form.problemTrackOrTheme}
                    onChange={e => setForm({ ...form, problemTrackOrTheme: e.target.value })}
                  />
                </div>
                <div>
                  <label className="plan-field-label">PRIZE / RATING TARGET</label>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder={meta.prizePlaceholder}
                    value={form.prizeOrRatingTarget}
                    onChange={e => setForm({ ...form, prizeOrRatingTarget: e.target.value })}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label className="plan-field-label">PRIMARY OBJECTIVE / WIN CONDITION</label>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder={meta.goalPlaceholder}
                    value={form.targetGoal}
                    onChange={e => setForm({ ...form, targetGoal: e.target.value })}
                  />
                </div>
              </div>

              {/* Tech Stack / Contest Languages */}
              <div>
                <label className="plan-field-label"><Code2 size={12} /> TECH STACK / LANGUAGES</label>
                <div className="plan-tag-picker">
                  {SUGGESTED_TECH_TAGS.map(tag => {
                    const active = form.techStackOrLanguages.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTechTag(tag)}
                        className={`plan-tech-chip ${active ? 'active' : ''}`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder="Add custom tool or language (e.g. LangGraph, Segment Tree)..."
                    value={newTech}
                    onChange={e => setNewTech(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTech();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addCustomTech}>Add</button>
                </div>
                {form.techStackOrLanguages.length > 0 && (
                  <div className="plan-selected-tags">
                    {form.techStackOrLanguages.map(tag => (
                      <span key={tag} className="plan-selected-tag">
                        {tag}
                        <button type="button" onClick={() => toggleTechTag(tag)} aria-label={`Remove ${tag}`}>×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Participation & Team Roster */}
              <div className="plan-window-box">
                <div className="plan-window-box-head">
                  <span><Users size={12} /> PARTICIPATION & TEAM ROSTER</span>
                  <div className="plan-segmented">
                    {['solo', 'team'].map(mode => (
                      <button
                        key={mode}
                        type="button"
                        className={form.participationType === mode ? 'active' : ''}
                        onClick={() => setForm({ ...form, participationType: mode })}
                      >
                        {mode.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {form.participationType === 'team' ? (
                  <div className="plan-form-stack" style={{ marginTop: '10px' }}>
                    <div>
                      <label className="plan-field-label">TEAM NAME</label>
                      <input
                        type="text"
                        className="form-input plan-input-lg"
                        placeholder="e.g. Team Arcstep / NullPointers"
                        value={form.teamName}
                        onChange={e => setForm({ ...form, teamName: e.target.value })}
                      />
                    </div>
                    <div className="plan-member-add-row">
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Member name"
                        value={newMember.name}
                        onChange={e => setNewMember({ ...newMember, name: e.target.value })}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Role (Backend, ML, Pitch)"
                        value={newMember.role}
                        onChange={e => setNewMember({ ...newMember, role: e.target.value })}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="GitHub / CF handle"
                        value={newMember.handle}
                        onChange={e => setNewMember({ ...newMember, handle: e.target.value })}
                      />
                      <button type="button" className="btn btn-secondary" onClick={addTeamMember}>
                        <Plus size={12} /> Add
                      </button>
                    </div>
                    {form.teamMembers.length > 0 && (
                      <div className="plan-member-list">
                        {form.teamMembers.map((m, idx) => (
                          <div key={idx} className="plan-member-pill">
                            <strong>{m.name}</strong>
                            {m.role && <span>· {m.role}</span>}
                            {m.handle && <code>@{m.handle.replace(/^@/, '')}</code>}
                            <button
                              type="button"
                              onClick={() => setForm(prev => ({ ...prev, teamMembers: prev.teamMembers.filter((_, i) => i !== idx) }))}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
                    Solo competitor mode active. Switch to TEAM anytime if collaborating.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CHECKLIST, LINKS & NOTES */}
          {activeTab === 'prep' && (
            <div className="plan-form-stack">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label className="plan-field-label" style={{ margin: 0 }}>
                    <CheckSquare size={12} /> READINESS & PREP CHECKLIST
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setForm(prev => ({
                      ...prev,
                      prepChecklist: meta.defaultChecklist.map(c => ({ ...c }))
                    }))}
                  >
                    Reset to {meta.shortLabel} Defaults
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="form-input plan-input-lg"
                    placeholder="Add checklist item (e.g. Prepare slide deck, Test stress script)..."
                    value={newPrepText}
                    onChange={e => setNewPrepText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPrepItem();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addPrepItem}>
                    <Plus size={12} /> Add
                  </button>
                </div>

                <div className="plan-prep-editor-list">
                  {form.prepChecklist.map((item, idx) => (
                    <div key={idx} className="plan-prep-editor-item">
                      <input
                        type="checkbox"
                        checked={!!item.done}
                        onChange={() => setForm(prev => ({
                          ...prev,
                          prepChecklist: prev.prepChecklist.map((p, i) => (i === idx ? { ...p, done: !p.done } : p))
                        }))}
                      />
                      <span style={{ flex: 1, textDecoration: item.done ? 'line-through' : 'none', opacity: item.done ? 0.6 : 1 }}>
                        {item.label}
                      </span>
                      <button
                        type="button"
                        className="topbar-icon-btn"
                        onClick={() => setForm(prev => ({ ...prev, prepChecklist: prev.prepChecklist.filter((_, i) => i !== idx) }))}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Useful Resource Links */}
              <div>
                <label className="plan-field-label"><Link2 size={12} /> REPOSITORY / SUBMISSION / EDITORIAL LINKS</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr auto', gap: '8px', marginBottom: '8px' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Label (e.g. GitHub Repo)"
                    value={newLink.label}
                    onChange={e => setNewLink({ ...newLink, label: e.target.value })}
                  />
                  <input
                    type="url"
                    className="form-input"
                    placeholder="https://github.com/..."
                    value={newLink.url}
                    onChange={e => setNewLink({ ...newLink, url: e.target.value })}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addLinkItem}>
                    <Plus size={12} /> Add
                  </button>
                </div>
                {form.links.length > 0 && (
                  <div className="plan-member-list">
                    {form.links.map((lk, idx) => (
                      <div key={idx} className="plan-member-pill">
                        <strong>{lk.label}</strong>
                        <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lk.url}</span>
                        <button type="button" onClick={() => setForm(prev => ({ ...prev, links: prev.links.filter((_, i) => i !== idx) }))}>×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Strategy Notes */}
              <div>
                <label className="plan-field-label">STRATEGY, ARCHITECTURE & CONTEST NOTES</label>
                <textarea
                  className="form-input plan-textarea"
                  rows={4}
                  placeholder="Write pitch angle, judging criteria, problem-solving order, or rules to remember..."
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>
          )}

          {saveError && <div className="plan-error-banner" role="alert">{saveError}</div>}
          {error && (
            <div className="plan-error-banner">{error}</div>
          )}

          {/* Footer */}
          <div className="plan-modal-footer">
            <div style={{ display: 'flex', gap: '8px' }}>
              {activeTab !== 'basics' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const idx = TABS.findIndex(t => t.id === activeTab);
                    if (idx > 0) setActiveTab(TABS[idx - 1].id);
                  }}
                >
                  ← Back
                </button>
              )}
              {activeTab !== 'prep' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    const idx = TABS.findIndex(t => t.id === activeTab);
                    if (idx < TABS.length - 1) setActiveTab(TABS[idx + 1].id);
                  }}
                >
                  Next Section →
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving || !!busy}>
                {saving ? 'Saving…' : initialEvent ? 'Save changes' : hackathonOnly ? 'Create workspace' : 'Save event plan'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
