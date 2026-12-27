import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Copy, FileText, Plus, Trash2, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import PlanEventModal from '../components/PlanEventModal';
import TeamSection from '../components/TeamSection';
import HackathonCalendar from '../components/HackathonCalendar';
import { usePlanReminders } from '../context/PlanReminderContext';
import { useAuth } from '../context/AuthContext';
import { analyzePlan, formatMinutesShort, parsePlanDateTime, toDateKey } from '../utils/planReminders';
import api, { createPlan, updatePlan, updateWork, getPlans } from '../services/api';
import './hackathons.css';

const announce = plan => window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plan } }));
const message = e => e.response?.data?.message || 'Could not save changes. Check your connection and try again.';
const dateLabel = date => parsePlanDateTime(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export default function Hackathons() {
  const { id } = useParams();
  return <div className="hack" key={id || 'list'}>{id ? <Workspace id={id}/> : <Directory/>}</div>;
}

function Editor({ plan, close, saved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function save(body) {
    setSaving(true);
    try {
      const response = await (plan ? updatePlan(plan._id, body) : createPlan(body));
      announce(response.data.data);
      saved(response.data.data);
    } catch (e) { setError(message(e)); }
    finally { setSaving(false); }
  }
  return <PlanEventModal isOpen hackathonOnly defaultDate={toDateKey(new Date())} saving={saving} saveError={error}
    initialEvent={plan} onSave={save} onClose={close}/>;
}

function Directory() {
  const { plans } = usePlanReminders();
  const [params, setParams] = useSearchParams();
  const calendar = params.get('view') === 'calendar';
  const [create, setCreate] = useState(false);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  useEffect(() => {
    getPlans().then(({ data }) => {
      window.dispatchEvent(new CustomEvent('plan-events-updated', { detail: { plans: data.data } }));
    }).catch(() => setError('Could not load your hackathons.')).finally(() => setLoading(false));
  }, []);
  const list = plans.filter(p => p.category === 'hackathon' &&
    [p.title, p.teamName, p.platformOrVenue, p.problemTrackOrTheme, ...p.schedule.map(s => s.title)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  async function join(e) {
    e.preventDefault();
    try {
      const { data } = await api.post('/hackathons/join', { code });
      announce(data);
      navigate('/hackathons/' + data._id);
    } catch (err) { setError(message(err)); }
  }
  return <>
    <PageHeader eyebrow="TEAM PLANNING" title="Hackathons" subtitle="Plan rounds, split the work and keep every submission in one place."
      actions={<div className="hack-row">
        <button className="btn btn-secondary" onClick={() => setJoining(!joining)}><Users size={15}/>Join with code</button>
        <button className="btn btn-primary" onClick={() => setCreate(true)}><Plus size={15}/>New hackathon</button>
      </div>}/>
    {joining && <form className="hack-panel hack-row" onSubmit={join}>
      <input className="form-input" placeholder="12-character invite code" autoFocus value={code} required maxLength={12} onChange={e => setCode(e.target.value.toUpperCase())}/>
      <button className="btn btn-primary">Join team</button>
    </form>}
    {error && <div role="alert">{error}</div>}
    <div className="hack-row hack-tools">
      <button className="btn btn-secondary" aria-pressed={!calendar} onClick={() => setParams({})}>All hackathons</button>
      <button className="btn btn-secondary" aria-pressed={calendar} onClick={() => setParams({ view: 'calendar' })}><CalendarDays size={15}/>Calendar</button>
      <input className="form-input" type="search" placeholder="Search events, teams or rounds" value={query} onChange={e => setQuery(e.target.value)}/>
    </div>
    {calendar ? <HackathonCalendar plans={list}/> : <>
      {!list.length && <section className="hack-panel hack-empty">
        <CalendarDays size={29}/>
        {loading ? 'Loading your hackathons…' : query ? 'No matching hackathons.' : <>
          <h3>Plan your first hackathon</h3>
          <p>Start with an event link, upload a poster or enter the details manually.</p>
          <button className="btn btn-primary" onClick={() => setCreate(true)}>Create a workspace <ArrowRight size={15}/></button>
        </>}
      </section>}
      <div className="hack-cards">
        {list.map(plan => {
          const { pendingPhases, countdown, isClosed, isEnded } = analyzePlan(plan);
          const next = pendingPhases.find(p => p.endDt >= new Date() && p.type !== 'break');
          const tasks = plan.prepChecklist;
          const done = tasks.filter(t => t.done).length;
          return <Link key={plan._id} className="hack-panel hack-card" to={'/hackathons/' + plan._id}>
            <div className="hack-row"><small>{dateLabel(plan.startDate)}</small><small>{isClosed ? plan.status : countdown.label}</small></div>
            <h3>{plan.title}</h3>
            <p>{plan.teamName || 'Team'} · {plan.memberCount} member{plan.memberCount === 1 ? '' : 's'} · {plan.schedule.length} milestones</p>
            <div className="hack-next">{next && !isClosed ? <><strong>{next.title}</strong> · {dateLabel(next.endDate || next.date)} {next.endTime} {plan.timeZone}</> :
              isEnded || isClosed ? 'Event closed' : 'No upcoming deadlines'}</div>
            <div className="hack-row"><small>{done}/{tasks.length} tasks done</small><ArrowRight size={16}/></div>
          </Link>;
        })}
      </div>
    </>}
    {create && <Editor close={() => setCreate(false)} saved={p => navigate('/hackathons/' + p._id)}/>}
  </>;
}

function Workspace({ id }) {
  const { user } = useAuth();
  const { refreshPlans, updateReminderConfig, requestDesktopPermission } = usePlanReminders();
  const navigate = useNavigate();
  const [data, setData] = useState();
  const [editing, setEditing] = useState(null);
  const [tab, setTab] = useState('');
  const [section, setSection] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const endpoint = '/hackathons/' + id;
  const sequence = useRef(0);
  async function refresh() {
    const n = ++sequence.current;
    try {
      const res = await api.get(endpoint);
      if (n !== sequence.current) return;
      setData(res.data);
      announce(res.data.plan);
    } catch (e) {
      if (e.response?.status === 404) { setData(null); refreshPlans(); }
      setError(message(e));
    }
  }
  useEffect(() => {
    refresh();
    const sync = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(sync, 12000);
    document.addEventListener('visibilitychange', sync);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', sync); sequence.current++; };
  }, [id]);
  async function run(action) {
    setError('');
    try { await action(); await refresh(); return true; }
    catch (e) { setError(message(e)); return false; }
  }
  const work = changes => run(() => updateWork(id, changes));
  const back = <Link className="hack-row hack-back" to="/hackathons"><ArrowLeft size={15}/> All hackathons</Link>;
  if (!data) return <>{back}{error || 'Loading team…'}</>;
  const { plan, code, sections, people } = data;
  const cfg = plan.reminderConfig;
  const owner = plan.isOwner;
  const { pendingPhases } = analyzePlan(plan);
  const rounds = [...plan.schedule].sort((a,b) => ((a.endDate || a.date) + a.endTime).localeCompare((b.endDate || b.date) + b.endTime));
  const invite = disable => run(async () => { await api.post(endpoint + '/invite', { disable }); setCopied(false); });
  const remove = person => run(async () => {
    if (!confirm(owner ? 'Remove this teammate and disable the current code?' : 'Leave this team? Your posts will remain.')) return;
    await api.delete(endpoint + '/members/' + person);
    if (!owner) { await refreshPlans(); navigate('/hackathons'); }
  });
  return <>
    {back}
    <PageHeader eyebrow={plan.teamName || 'HACKATHON WORKSPACE'} title={plan.title}
      subtitle={[dateLabel(plan.startDate) + ' – ' + dateLabel(plan.endDate), plan.timeZone, plan.platformOrVenue, plan.mode].filter(Boolean).join(' · ')}
      actions={<div className="hack-row">
        {plan.eventUrl && <a className="btn btn-secondary" href={plan.eventUrl} target="_blank" rel="noreferrer">Organizer site ↗</a>}
        {owner && <button className="btn btn-primary" onClick={() => setEditing(plan)}>Edit event & rounds</button>}
      </div>}/>
    <nav className="hack-row hack-tools" aria-label="Team sections">
      {['', ...sections].map(s => <button key={s} className="btn btn-secondary" aria-pressed={tab === s} onClick={() => setTab(s)}>{s || 'Overview'}</button>)}
      <button className="btn btn-secondary" onClick={() => setAdding(!adding)}><Plus size={14}/>Section</button>
    </nav>
    {adding && <form className="hack-row hack-tools" onSubmit={e => {
      e.preventDefault();
      run(async () => {
        const res = await api.post(endpoint + '/sections', { section });
        setSection(''); setAdding(false); setTab(res.data.section);
      });
    }}>
      <input className="form-input" required maxLength="36" value={section} onChange={e => setSection(e.target.value)} placeholder="Section name"/>
      <button className="btn btn-primary">Create section</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    <div className="hack-columns">
      <div className="hack-stack">
        {tab ? <TeamSection key={tab} plan={plan} section={tab}/> : <>
          <section className="hack-panel">
            <div className="hack-row"><h3>Rounds & deadlines</h3><small>{pendingPhases.length} open</small></div>
            {!rounds.length && <p>{owner ? 'Use Edit event & rounds to add registration, submission or demo deadlines.' : 'The owner can add deadlines here.'}</p>}
            {rounds.map(p => {
              const submission = p.type === 'submission';
              const due = pendingPhases.find(r => r._id === p._id)?.endDt;
              const mins = Math.ceil((due - Date.now()) / 60000);
              return <div key={p._id} className="hack-line">
                <div className="hack-row">
                  <strong>{p.title}</strong>
                  <small className={p.completed ? 'success' : mins <= 4320 ? 'urgent' : ''}>{p.completed ? (submission ? 'Submitted' : 'Done') :
                    (submission ? 'Not submitted · ' : '') + (mins < 0 ? 'Overdue' : 'Due in ' + formatMinutesShort(mins))}</small>
                </div>
                <p>{dateLabel(p.date || plan.startDate)} {p.startTime}
                  {(p.startTime !== p.endTime || (p.endDate && p.endDate !== p.date)) &&
                    <> → {p.endDate && p.endDate !== p.date && dateLabel(p.endDate)} {p.endTime}</>} {plan.timeZone}</p>
                {p.notes && <p>{p.notes}</p>}
                <div className="hack-row">
                  <button className="btn btn-secondary" onClick={() => work({ kind: 'round', item: p._id, done: !p.completed })}>
                    <CheckCircle2 size={14}/>{p.completed ? 'Reopen' : submission ? 'Mark submitted' : 'Mark done'}
                  </button>
                  {submission && <button className="btn btn-secondary" onClick={() => setTab('Presentations')}><FileText size={14}/>Decks & files</button>}
                </div>
              </div>;
            })}
          </section>
          <Tasks tasks={plan.prepChecklist} people={people} work={work}/>
          <section className="hack-panel">
            <h3>Project brief</h3>
            {[plan.problemTrackOrTheme, plan.targetGoal, plan.prizeOrRatingTarget, plan.techStackOrLanguages.join(' · '), plan.notes].filter(Boolean)
              .map((t,i) => <div className="hack-text" key={i}>{t}</div>)}
            {plan.links.map(l => <a href={l.url} key={l._id} target="_blank" rel="noreferrer">{l.label} ↗</a>)}
            <button className="btn btn-secondary" onClick={() => setTab('Ideas')}>Discuss ideas <ArrowRight size={14}/></button>
          </section>
        </>}
      </div>
      <aside className="hack-stack">
        <section className="hack-panel">
          <div className="hack-row"><h3>Team</h3><small>{people.length} joined</small></div>
          {people.map(person => <div className="hack-row" key={person._id}>
            <strong>{person.name}</strong>
            {person._id === plan.userId ? <small>Owner</small> : owner ?
              <button className="plan-inline-link-btn" onClick={() => remove(person._id)}>Remove</button> : null}
          </div>)}
          {plan.teamMembers.map(m => <p key={m._id}>{m.name} · {m.role || m.handle || 'Roster'}</p>)}
          {owner ? code ? <>
            <p>Anyone with this code can join and see all team content.</p>
            <button className="btn btn-secondary" onClick={async () => {
              try { await navigator.clipboard.writeText(code); setCopied(true); }
              catch { setError('Select the invite code and copy it manually.'); }
            }}><Copy size={14}/>{code} {copied ? '· Copied' : ''}</button>
            <div className="hack-row">
              <button className="plan-inline-link-btn" onClick={() => invite(false)}>Replace code</button>
              <button className="plan-inline-link-btn" onClick={() => invite(true)}>Disable code</button>
            </div>
          </> : <button className="btn btn-primary" onClick={() => invite(false)}><Users size={14}/>Create invite code</button>
            : <button className="btn btn-secondary" onClick={() => remove(user._id || user.id)}>Leave team</button>}
        </section>
        <section className="hack-panel">
          <h3>My reminders</h3>
          <p>Open milestones trigger alerts 3 days, 1 day and 1 hour before the deadline. Browser alerts need an open app. Email requires server setup.</p>
          {[['enabled', 'Reminders'], ['notifyDesktop', 'Desktop'], ['notifySound', 'Sound'], ['notifyEmail', 'Deadline emails']].map(([key, label]) =>
            <label className="hack-row" key={key}>{label}
              <input type="checkbox" checked={!!cfg[key]} disabled={key !== 'enabled' && !cfg.enabled} onChange={e => {
                const value = e.target.checked;
                run(async () => {
                  if (key === 'notifyDesktop' && value) await requestDesktopPermission();
                  await updateReminderConfig(id, { [key]: value });
                });
              }}/>
            </label>)}
          {cfg.notifyDesktop && typeof Notification !== 'undefined' && Notification.permission === 'default' &&
            <button className="btn btn-secondary" onClick={requestDesktopPermission}>Allow desktop alerts</button>}
          <Link to={'/plan?event=' + id}>More reminder settings →</Link>
        </section>
      </aside>
    </div>
    {editing && <Editor plan={editing} close={() => setEditing(null)} saved={() => { setEditing(null); refresh(); }}/>}
  </>;
}

function Tasks({ tasks, people, work }) {
  const [label, setLabel] = useState('');
  const done = tasks.filter(t => t.done).length;
  return <section className="hack-panel">
    <div className="hack-row"><h3>Team tasks</h3><small>{done}/{tasks.length} done</small></div>
    <progress value={done} max={tasks.length || 1}/>
    <form className="hack-row" onSubmit={async e => { e.preventDefault(); if (await work({ label })) setLabel(''); }}>
      <input className="form-input" required maxLength={240} placeholder="Add a task…" value={label} onChange={e => setLabel(e.target.value)}/>
      <button className="btn btn-primary" disabled={!label.trim()}><Plus size={15}/>Add</button>
    </form>
    {tasks.map(t => <div key={t._id} className="hack-line">
      <strong className={t.done ? 'done' : ''}>{t.label}</strong>
      <div className="hack-row hack-task">
        <select aria-label="Task status" value={t.done ? 'Done' : t.inProgress ? 'In progress' : 'To do'}
          onChange={e => work({ item: t._id, done: e.target.value === 'Done', inProgress: e.target.value === 'In progress' })}>
          <option>To do</option><option>In progress</option><option>Done</option>
        </select>
        <select aria-label="Assign teammate" value={t.assignee || ''} onChange={e => work({ item: t._id, assignee: e.target.value })}>
          <option value="">Unassigned</option>
          {people.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <input type="date" aria-label="Task due date" value={t.dueDate || ''} onChange={e => work({ item: t._id, dueDate: e.target.value })}/>
        <button className="topbar-icon-btn" aria-label="Delete task" onClick={() => confirm('Delete this task for everyone?') && work({ item: t._id, remove: true })}><Trash2 size={14}/></button>
      </div>
    </div>)}
  </section>;
}
