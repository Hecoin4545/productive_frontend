import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toDateKey } from '../utils/planReminders';

export function entriesForDay(plans, date) {
  const entries = [];
  for (const plan of plans) {
    const start = toDateKey(plan.startDate);
    const end = toDateKey(plan.endDate);
    if (date >= start && date <= end) {
      entries.push({ plan, title: date === start ? 'Starts ' + plan.startTime : date === end ? 'Ends ' + plan.endTime : 'In progress' });
    }
    for (const p of plan.schedule) {
      if (date === p.date && p.endDate && p.endDate !== date) entries.push({ plan, title: p.title + ' opens ' + p.startTime });
      if (date === (p.endDate || p.date)) entries.push({ plan, title: p.title + ' · ' + p.endTime, done: p.completed, round: true });
    }
    for (const t of plan.prepChecklist) {
      if (date === t.dueDate) entries.push({ plan, title: t.label, done: t.done, round: true });
    }
  }
  return entries;
}

export default function HackathonCalendar({ plans }) {
  const [selected, select] = useState(new Date());
  const key = toDateKey(selected);
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const shift = n => select(new Date(first.getFullYear(), first.getMonth() + n, 1));
  const days = Array.from({ length: 42 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay() + i));
  const agenda = entriesForDay(plans, key);
  return <div className="hack-columns">
    <div className="hack-panel">
      <div className="hack-row">
        <h3>{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
        <button className="btn btn-secondary" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={15}/></button>
        <button className="btn btn-secondary" onClick={() => select(new Date())}>Today</button>
        <button className="btn btn-secondary" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={15}/></button>
      </div>
      <div className="hack-grid">
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <small key={d}>{d}</small>)}
        {days.map(day => {
          const date = toDateKey(day);
          const entries = entriesForDay(plans, date);
          return <button key={date} aria-label={date + ', ' + entries.length + ' events'} aria-pressed={date === key}
            className={day.getMonth() !== first.getMonth() ? 'outside' : ''} onClick={() => select(day)}>
            {day.getDate()}
            {entries.slice(0, 2).map(({ plan, round, title, done }, i) => <span key={i} className={done ? 'done' : round ? 'due' : ''}>{round ? title : plan.title}</span>)}
            {entries.length > 2 && <small>+{entries.length - 2}</small>}
          </button>;
        })}
      </div>
    </div>
    <section className="hack-panel">
      <h3>{selected.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
      {agenda.map(({ plan, title, done }, i) => <Link className="hack-line" key={i} to={'/hackathons/' + plan._id}>
        <small>{plan.title} · {plan.timeZone}</small>
        <strong className={done ? 'done' : ''}>{title}</strong>
      </Link>)}
      {!agenda.length && <p>No events or deadlines on this day.</p>}
    </section>
  </div>;
}
