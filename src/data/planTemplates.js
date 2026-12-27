export const CATEGORY_META = {
  hackathon: {
    key: 'hackathon',
    label: 'HACKATHON',
    shortLabel: 'HACK',
    color: '#E03E2D',
    bg: '#FEECE9',
    border: '#FCA5A5',
    titlePlaceholder: 'e.g. ETHIndia 2026 / Smart India Hackathon',
    platformPlaceholder: 'e.g. Devfolio · Bengaluru / Discord',
    trackPlaceholder: 'e.g. AI Agents & Developer Tooling Track',
    goalPlaceholder: 'e.g. Ship working MVP, 3-min demo & pitch deck',
    prizePlaceholder: 'e.g. $5,000 Track Prize / Top 5 Finalist',
    defaultTech: ['React', 'Node.js', 'Python', 'MongoDB'],
    defaultChecklist: [
      { label: 'Check eligibility, team size, registration and check-in rules', done: false },
      { label: 'Review judging criteria, permitted tools and submission formats', done: false },
      { label: 'Choose a problem, define the MVP and assign roles', done: false },
      { label: 'Prepare wireframes and an architecture diagram', done: false },
      { label: 'Set up the repository, deployment and README', done: false },
      { label: 'Build and test the main demo flow', done: false },
      { label: 'Finish the pitch deck using the required template and slide limit', done: false },
      { label: 'Rehearse the pitch, record a backup demo and check sharing permissions', done: false },
      { label: 'Submit on the organizer portal and save the confirmation', done: false }
    ]
  },
  dsa: {
    key: 'dsa',
    label: 'DSA SPRINT',
    shortLabel: 'DSA',
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#93C5FD',
    titlePlaceholder: 'e.g. Graph & DP Mastery Sprint / Mock OA #4',
    platformPlaceholder: 'e.g. LeetCode / NeetCode / InterviewBit',
    trackPlaceholder: 'e.g. Dynamic Programming, Trees & Sliding Window',
    goalPlaceholder: 'e.g. Solve 12 medium/hard problems under 90m each',
    prizePlaceholder: 'e.g. 95%+ Accuracy / Zero TLEs',
    defaultTech: ['C++20', 'Python'],
    defaultChecklist: [
      { label: 'Review core pattern cheat-sheet (DP / Graphs / Binary Search)', done: false },
      { label: 'Set up clean local runner & edge-case test harness', done: false },
      { label: 'Silence distractions & launch Focus Timer', done: false },
      { label: 'Log time/space complexity for every solved problem', done: false }
    ]
  },
  cp: {
    key: 'cp',
    label: 'CP CONTEST',
    shortLabel: 'CP',
    color: '#7C3AED',
    bg: '#F5F3FF',
    border: '#C4B5FD',
    titlePlaceholder: 'e.g. Codeforces Round #995 (Div. 2) / AtCoder ABC',
    platformPlaceholder: 'e.g. Codeforces / AtCoder / CodeChef',
    trackPlaceholder: 'e.g. Div. 2 (Problems A–E)',
    goalPlaceholder: 'e.g. Solve A–D cleanly & upsolve E within 24h',
    prizePlaceholder: 'e.g. +50 Rating / Reach Specialist',
    defaultTech: ['C++20', 'Fast I/O'],
    defaultChecklist: [
      { label: 'Register on contest platform before lock window', done: false },
      { label: 'Test C++ template, debug macro & stress-test script', done: false },
      { label: 'Check timezone & contest start countdown', done: false },
      { label: 'Schedule post-contest editorial & upsolve block', done: false }
    ]
  },
  other: {
    key: 'other',
    label: 'TECH EVENT',
    shortLabel: 'EVENT',
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FCD34D',
    titlePlaceholder: 'e.g. System Design Workshop / CTF Qualifier',
    platformPlaceholder: 'e.g. University Auditorium / Zoom',
    trackPlaceholder: 'e.g. Distributed Systems / Security',
    goalPlaceholder: 'e.g. Complete all milestones & publish notes',
    prizePlaceholder: 'e.g. Top 10 Leaderboard',
    defaultTech: ['TypeScript', 'Linux'],
    defaultChecklist: [
      { label: 'Verify event invite & schedule', done: false },
      { label: 'Prepare local environment & notes template', done: false }
    ]
  }
};

export const PHASE_TYPES = [
  { value: 'registration', label: 'Registration deadline', color: '#D97706' },
  { value: 'opening', label: 'Opening / Brief', color: '#5C5B56' },
  { value: 'hacking', label: 'Build / Hack', color: '#E03E2D' },
  { value: 'checkpoint', label: 'Checkpoint / Eval', color: '#D97706' },
  { value: 'contest_window', label: 'Contest Window', color: '#7C3AED' },
  { value: 'submission', label: 'Submission / PPT deadline', color: '#DC2626' },
  { value: 'pitch', label: 'Demo / Pitch', color: '#2563EB' },
  { value: 'upsolve', label: 'Editorial / Upsolve', color: '#16A34A' },
  { value: 'break', label: 'Rest / Sync', color: '#8C8A82' },
  { value: 'other', label: 'Milestone', color: '#141413' }
];

export const STATUS_META = {
  planned: { label: 'PLANNED', color: '#5C5B56', bg: '#F4F2EB', border: '#E5E2DA' },
  registered: { label: 'REGISTERED', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  in_progress: { label: 'LIVE NOW', color: '#E03E2D', bg: '#FEECE9', border: '#FCA5A5' },
  completed: { label: 'COMPLETED', color: '#166534', bg: '#ECFDF5', border: '#A7F3D0' },
  archived: { label: 'ARCHIVED', color: '#8C8A82', bg: '#F4F2EB', border: '#E5E2DA' }
};

export const SUGGESTED_TECH_TAGS = [
  'C++20', 'Python', 'TypeScript', 'React', 'Next.js', 'Node.js',
  'FastAPI', 'Go', 'Rust', 'MongoDB', 'PostgreSQL', 'PyTorch',
  'Docker', 'Tailwind', 'Fast I/O'
];

function addHoursToDateTime(dateStr, timeStr, offsetHours) {
  const [y, m, d] = (dateStr || new Date().toISOString().slice(0, 10)).split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  dt.setMinutes(dt.getMinutes() + Math.round(offsetHours * 60));
  const outDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  const outTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  return { date: outDate, time: outTime };
}

export function generateScheduleBlueprint(blueprintKey, startDate, startTime) {
  const build = (specs) => specs.map(([title, startOff, endOff, type, notes]) => {
    const s = addHoursToDateTime(startDate, startTime, startOff);
    const e = addHoursToDateTime(startDate, startTime, endOff);
    return {
      title,
      date: s.date,
      endDate: e.date,
      startTime: s.time,
      endTime: e.time,
      type,
      notes,
      completed: false
    };
  });

  if (blueprintKey === 'hack_24') {
    return build([
      ['Check-in & Opening Ceremony', 0, 1, 'opening', 'Track briefing, rules & API sponsor announcements'],
      ['Ideation, Scope & System Architecture', 1, 2.5, 'checkpoint', 'Lock MVP feature list, wireframes & task split'],
      ['Build Sprint I — Core Backend & Auth', 2.5, 8, 'hacking', 'Ship working API endpoints and data schema'],
      ['Mentor Checkpoint #1', 8, 9, 'checkpoint', 'Validate pitch angle and get technical feedback'],
      ['Overnight Build Sprint II — Frontend & AI', 9, 19, 'hacking', 'End-to-end integration and UI polish'],
      ['Code Freeze, Demo Video & Devpost Submit', 19, 22, 'submission', 'Record 3-min walkthrough, update README & submit'],
      ['Final Judging & Pitch Presentation', 22, 24, 'pitch', 'Live Q&A and product showcase']
    ]);
  }

  if (blueprintKey === 'hack_36') {
    return build([
      ['Kickoff, Team Sync & Problem Selection', 0, 2, 'opening', 'Finalize problem track & MVP user journey'],
      ['Architecture & Rapid Prototype Sprint', 2, 12, 'hacking', 'Core workflow working end-to-end'],
      ['Mid-Hackathon Mentor Evaluation', 12, 13.5, 'checkpoint', 'Demo prototype & refine edge cases'],
      ['Deep Build Sprint & Integration', 13.5, 28, 'hacking', 'Polish UX, reliability & deployment'],
      ['Pre-Freeze Testing & Pitch Deck', 28, 33, 'submission', 'Freeze main branch, record backup demo & submit'],
      ['Expo & Final Jury Pitch', 33, 36, 'pitch', 'Final stage presentation']
    ]);
  }

  if (blueprintKey === 'cp_contest') {
    return build([
      ['Pre-Contest Warmup & Template Check', -0.5, 0, 'opening', 'Verify C++20/Python template, fast I/O & standings tab'],
      ['Live Rated Contest Window', 0, 2, 'contest_window', 'Read A–C early, check constraints, avoid wrong-answer traps'],
      ['Cool-down & Editorial Reading', 2.25, 3, 'break', 'Review official editorial & top submissions'],
      ['Upsolve Next 2 Unsolved Problems', 3, 4.5, 'upsolve', 'Implement clean solutions & log key observations']
    ]);
  }

  if (blueprintKey === 'dsa_sprint') {
    return build([
      ['Pattern Warmup (1 Easy / Medium)', 0, 0.5, 'opening', 'Get into flow with quick invariants check'],
      ['Timed Problem Set Block', 0.5, 2.5, 'contest_window', 'Solve target problems without hints; track time per problem'],
      ['Complexity Audit & Edge-Case Review', 2.5, 3.25, 'upsolve', 'Optimize space/time and document recurring patterns']
    ]);
  }

  return [];
}

export function formatDurationLabel(startDateStr, startTimeStr, endDateStr, endTimeStr) {
  if (!startDateStr || !endDateStr) return '—';
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [sh, smin] = (startTimeStr || '09:00').split(':').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const [eh, emin] = (endTimeStr || '21:00').split(':').map(Number);

  const start = new Date(sy, (sm || 1) - 1, sd || 1, sh || 0, smin || 0);
  const end = new Date(ey, (em || 1) - 1, ed || 1, eh || 0, emin || 0);
  const diffMins = Math.max(0, Math.round((end - start) / 60000));
  if (diffMins === 0) return '0m';
  const days = Math.floor(diffMins / 1440);
  const hours = Math.floor((diffMins % 1440) / 60);
  const mins = diffMins % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);
  return parts.join(' ');
}
