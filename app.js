/* =============================================
   BOARD EXAM PLANNER — app.js
   Vanilla JS, localStorage persistence
   ============================================= */

'use strict';

// ─── CONSTANTS ───────────────────────────────
const CBSE_PRESET = [
  { subject: 'English Core', notes: 'Paper Code: 301' },
  { subject: 'Mathematics', notes: 'Paper Code: 041' },
  { subject: 'Physics', notes: 'Paper Code: 042' },
  { subject: 'Chemistry', notes: 'Paper Code: 043' },
  { subject: 'Biology', notes: 'Paper Code: 044' },
  { subject: 'Computer Science', notes: 'Paper Code: 083' },
  { subject: 'Accountancy', notes: 'Paper Code: 055' },
  { subject: 'Business Studies', notes: 'Paper Code: 054' },
  { subject: 'Economics', notes: 'Paper Code: 030' },
  { subject: 'History', notes: 'Paper Code: 027' },
  { subject: 'Political Science', notes: 'Paper Code: 028' },
  { subject: 'Geography', notes: 'Paper Code: 029' },
];

const SUBJECT_COLORS = [
  '#6366f1','#f43f5e','#f59e0b','#10b981',
  '#3b82f6','#8b5cf6','#ec4899','#14b8a6',
  '#ef4444','#84cc16','#f97316','#06b6d4',
];

const EVENT_ICONS = {
  practical: '🔬',
  admit: '🪪',
  preboard: '📝',
  result: '🏆',
  holiday: '🎉',
  other: '📌',
};

const EVENT_BADGE_CLASSES = {
  practical: 'badge-green',
  admit: 'badge-blue',
  preboard: 'badge-yellow',
  result: 'badge-pink',
  holiday: 'badge-gray',
  other: 'badge-purple',
};

// ─── STATE ───────────────────────────────────
let state = {
  exams: [],       // { id, subject, date, time, notes, colorIndex }
  events: [],      // { id, type, desc, date, time }
  subjects: [],    // { id, name, color, chapters: [] }
  // chapters: { id, name, targetDate, priority, done }
  manualTasks: [], // { id, subject, chapter, desc, done, createdDate }
  demoDismissed: false,
};

// ─── UTILS ───────────────────────────────────
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function saveState() {
  try { localStorage.setItem('boardplanner_v3', JSON.stringify(state)); } catch(e) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem('boardplanner_v3');
    if (raw) {
      const parsed = JSON.parse(raw);
      state = Object.assign(state, parsed);
      // ensure arrays exist
      if (!Array.isArray(state.exams)) state.exams = [];
      if (!Array.isArray(state.events)) state.events = [];
      if (!Array.isArray(state.subjects)) state.subjects = [];
      if (!Array.isArray(state.manualTasks)) state.manualTasks = [];
    }
  } catch(e) {
    console.warn('Failed to load saved state:', e);
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr, timeStr) {
  if (!dateStr) return '';
  const str = timeStr ? `${dateStr}T${timeStr}` : `${dateStr}T00:00:00`;
  const d = new Date(str);
  const datePart = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const timePart = timeStr ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
  return timePart ? `${datePart} at ${timePart}` : datePart;
}

function getExamDateTime(exam) {
  if (!exam.date) return new Date(0); // treat undated exams as epoch so they sort to the past
  return new Date(`${exam.date}T${exam.time || '10:00'}`);
}

function isValidExam(exam) {
  return !!exam.date && !isNaN(getExamDateTime(exam).getTime());
}

function daysUntil(dateStr) {
  const now = new Date();
  const target = new Date(dateStr + 'T00:00:00');
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

function isPast(dateStr, timeStr) {
  if (!dateStr) return false;
  const str = timeStr ? `${dateStr}T${timeStr}` : `${dateStr}T23:59:00`;
  return new Date(str) < new Date();
}

function msUntil(dateStr, timeStr) {
  if (!dateStr) return Infinity;
  const str = timeStr ? `${dateStr}T${timeStr}` : `${dateStr}T10:00:00`;
  return new Date(str) - new Date();
}

function getSubjectColor(subjectName) {
  const idx = state.subjects.findIndex(s => s.name === subjectName);
  if (idx !== -1 && state.subjects[idx].color) return state.subjects[idx].color;
  return SUBJECT_COLORS[Math.abs(hashStr(subjectName)) % SUBJECT_COLORS.length];
}

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function el(id) { return document.getElementById(id); }
function qs(sel, ctx) { return (ctx || document).querySelector(sel); }

// ─── NAVIGATION ──────────────────────────────
let currentSection = 'dashboard';

function showSection(name) {
  currentSection = name;
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(a => a.classList.remove('active'));
  const sec = el(name);
  if (sec) sec.classList.add('active');
  document.querySelectorAll(`[data-section="${name}"]`).forEach(a => a.classList.add('active'));
  const titles = { dashboard: 'Dashboard', exams: 'Exams', events: 'Events', subjects: 'Subjects & Chapters', today: "Today's Plan" };
  el('topbarTitle').textContent = titles[name] || name;
  closeSidebar();
  renderSection(name);
}

function renderSection(name) {
  if (name === 'dashboard') renderDashboard();
  else if (name === 'exams') renderExams();
  else if (name === 'events') renderEvents();
  else if (name === 'subjects') renderSubjects();
  else if (name === 'today') renderToday();
}

function openSidebar() {
  el('sidebar').classList.add('open');
  el('overlay').classList.add('show');
}
function closeSidebar() {
  el('sidebar').classList.remove('open');
  el('overlay').classList.remove('show');
}

// ─── MODALS ──────────────────────────────────
function openModal(id) {
  el(id).classList.add('open');
}
function closeModal(id) {
  el(id).classList.remove('open');
}

// ─── CONFIRM DIALOG ──────────────────────────
let confirmCallback = null;
function showConfirm(msg, cb) {
  el('confirmMessage').textContent = msg;
  confirmCallback = cb;
  openModal('confirmModalBackdrop');
}

// ─── DASHBOARD ───────────────────────────────
let countdownInterval = null;

function renderDashboard() {
  renderHeroCountdown();
  renderWarnings();
  renderStats();
  renderReadiness();
  renderUpcomingEvents();
}

function getNextExam() {
  const now = new Date();
  const future = state.exams
    .filter(e => isValidExam(e) && getExamDateTime(e) > now)
    .sort((a, b) => getExamDateTime(a) - getExamDateTime(b));
  return future[0] || null;
}

function renderHeroCountdown() {
  if (countdownInterval) clearInterval(countdownInterval);
  const next = getNextExam();
  if (!next) {
    el('heroExamName').textContent = 'No upcoming exams';
    el('heroDate').textContent = 'Add your exams to start the countdown';
    el('cd-days').textContent = '--';
    el('cd-hours').textContent = '--';
    el('cd-mins').textContent = '--';
    return;
  }
  el('heroExamName').textContent = next.subject;
  el('heroDate').textContent = formatDateTime(next.date, next.time);

  function update() {
    const ms = msUntil(next.date, next.time);
    if (ms <= 0) {
      el('cd-days').textContent = '0';
      el('cd-hours').textContent = '0';
      el('cd-mins').textContent = '0';
      clearInterval(countdownInterval);
      return;
    }
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    el('cd-days').textContent = String(days).padStart(2, '0');
    el('cd-hours').textContent = String(hours).padStart(2, '0');
    el('cd-mins').textContent = String(mins).padStart(2, '0');
  }
  update();
  countdownInterval = setInterval(update, 30000);
}

function renderWarnings() {
  const container = el('warningsContainer');
  container.innerHTML = '';
  const now = new Date();
  const future = state.exams
    .filter(e => isValidExam(e) && getExamDateTime(e) > now)
    .sort((a, b) => getExamDateTime(a) - getExamDateTime(b));

  // Exams close together (within 1 day)
  for (let i = 0; i < future.length - 1; i++) {
    const diff = (getExamDateTime(future[i + 1]) - getExamDateTime(future[i])) / (1000 * 60 * 60 * 24);
    if (diff < 1.5) {
      container.innerHTML += `<div class="warning-banner warn-danger">⚡ <div><strong>${future[i].subject}</strong> and <strong>${future[i + 1].subject}</strong> are less than 24 hours apart — plan accordingly!</div></div>`;
    }
  }

  // Exams within 3 days
  future.filter(e => msUntil(e.date, e.time) < 3 * 24 * 60 * 60 * 1000).forEach(e => {
    const hrs = Math.floor(msUntil(e.date, e.time) / (1000 * 60 * 60));
    container.innerHTML += `<div class="warning-banner warn-warning">🚨 <div><strong>${e.subject}</strong> exam is in <strong>${hrs} hours</strong> — final revision time!</div></div>`;
  });

  // Overdue chapters
  let overdueCount = 0;
  state.subjects.forEach(sub => {
    sub.chapters.forEach(ch => {
      if (!ch.done && ch.targetDate && new Date(ch.targetDate + 'T23:59') < now) overdueCount++;
    });
  });
  if (overdueCount > 0) {
    container.innerHTML += `<div class="warning-banner warn-info">📋 <div><strong>${overdueCount} chapter${overdueCount > 1 ? 's are' : ' is'} past target date</strong> — head to Subjects to catch up.</div></div>`;
  }
}

function renderStats() {
  el('statExams').textContent = state.exams.length;
  el('statSubjects').textContent = state.subjects.length;

  let totalChapters = 0, doneChapters = 0;
  state.subjects.forEach(sub => {
    totalChapters += sub.chapters.length;
    doneChapters += sub.chapters.filter(c => c.done).length;
  });
  const pct = totalChapters > 0 ? Math.round((doneChapters / totalChapters) * 100) : 0;
  el('statOverallPct').textContent = `${pct}%`;

  const next = getNextExam();
  el('statDaysLeft').textContent = next ? `${Math.max(0, Math.floor(msUntil(next.date, next.time) / (1000 * 60 * 60 * 24)))}d` : '—';
}

function renderReadiness() {
  const grid = el('readinessGrid');
  if (state.subjects.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="es-icon">📖</div><div class="es-title">No subjects yet</div><div class="es-text">Add subjects in the Subjects section to track readiness.</div></div>`;
    return;
  }
  grid.innerHTML = state.subjects.map(sub => {
    const total = sub.chapters.length;
    const done = sub.chapters.filter(c => c.done).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const color = sub.color || '#6366f1';
    return `<div class="readiness-item">
      <div class="readiness-row">
        <span class="readiness-name">${esc(sub.name)}</span>
        <span class="readiness-pct">${done}/${total} chapters · ${pct}%</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pct}%;background:${color}"></div>
      </div>
    </div>`;
  }).join('');
}

function renderUpcomingEvents() {
  const container = el('upcomingEventsList');
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Merge exams + events for next 30 days
  const items = [];

  state.exams.forEach(e => {
    if (!isValidExam(e)) return;
    const dt = getExamDateTime(e);
    if (dt > now && dt <= thirtyDays) {
      items.push({ type: 'exam', label: `${e.subject} Exam`, date: e.date, time: e.time, dt });
    }
  });

  state.events.forEach(e => {
    const dt = new Date(e.date + 'T' + (e.time || '00:00'));
    if (dt > now && dt <= thirtyDays) {
      items.push({ type: 'event', label: e.desc, eventType: e.type, date: e.date, time: e.time, dt });
    }
  });

  items.sort((a, b) => a.dt - b.dt);

  if (items.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">🗓️</div><div class="es-title">Nothing in the next 30 days</div><div class="es-text">Add exams and events to see them here.</div></div>`;
    return;
  }

  container.innerHTML = `<div class="event-timeline">${items.map(item => {
    const icon = item.type === 'exam' ? '📝' : (EVENT_ICONS[item.eventType] || '📌');
    const badgeClass = item.type === 'exam' ? 'badge-purple' : (EVENT_BADGE_CLASSES[item.eventType] || 'badge-purple');
    const badgeText = item.type === 'exam' ? 'EXAM' : (item.eventType || 'EVENT').toUpperCase();
    const typeClass = item.type === 'exam' ? 'type-other' : `type-${item.eventType || 'other'}`;
    const d = daysUntil(item.date);
    const daysStr = d === 0 ? 'Today!' : d === 1 ? 'Tomorrow' : `${d} days`;
    return `<div class="event-row ${typeClass}">
      <span class="event-icon">${icon}</span>
      <div>
        <div class="event-desc">${esc(item.label)}</div>
        <div class="event-date-str">${formatDateTime(item.date, item.time)} · ${daysStr}</div>
      </div>
      <span class="event-badge ${badgeClass}">${badgeText}</span>
    </div>`;
  }).join('')}</div>`;
}

// ─── EXAMS ───────────────────────────────────
function renderExams() {
  renderExamCountdowns();
  renderExamList();
}

function renderExamCountdowns() {
  const grid = el('examCountdownGrid');
  if (state.exams.length === 0) { grid.innerHTML = ''; return; }
  const sorted = [...state.exams].sort((a, b) => {
    // undated exams sort after dated ones
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return getExamDateTime(a) - getExamDateTime(b);
  });
  grid.innerHTML = sorted.map(e => {
    const color = getExamColorDirect(e);
    // Undated exam — show a prompt card
    if (!e.date) {
      return `<div class="exam-cd-card exam-cd-past" style="--subject-color:${color}">
        <div class="exam-cd-subject">${esc(e.subject)}</div>
        <div style="font-size:.78rem;color:var(--accent);margin-top:4px">⚠️ Date not set</div>
        <button class="btn btn-sm btn-outline" style="margin-top:8px;font-size:.72rem" onclick="editExam('${e.id}')">Set Date</button>
      </div>`;
    }
    const ms = msUntil(e.date, e.time);
    const past = ms <= 0;
    if (past) {
      return `<div class="exam-cd-card exam-cd-past" style="--subject-color:${color}">
        <div class="exam-cd-subject">${esc(e.subject)}</div>
        <div class="exam-cd-num" style="font-size:.85rem;color:var(--text-muted)">Completed</div>
        <div class="exam-cd-date">${formatDate(e.date)}</div>
      </div>`;
    }
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `<div class="exam-cd-card" style="--subject-color:${color}">
      <div class="exam-cd-subject">${esc(e.subject)}</div>
      <div class="exam-cd-mini">
        <span class="exam-cd-num">${days}</span><span class="exam-cd-unit">d</span>
        <span class="exam-cd-num" style="font-size:1.1rem">${String(hours).padStart(2,'0')}</span><span class="exam-cd-unit">h</span>
      </div>
      <div class="exam-cd-date">${formatDateTime(e.date, e.time)}</div>
    </div>`;
  }).join('');
}

function getExamColorDirect(exam) {
  const sub = state.subjects.find(s => s.name === exam.subject);
  if (sub && sub.color) return sub.color;
  return SUBJECT_COLORS[Math.abs(hashStr(exam.subject)) % SUBJECT_COLORS.length];
}

function renderExamList() {
  const container = el('examListContainer');
  if (state.exams.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">📅</div><div class="es-title">No exams added yet</div><div class="es-text">Click "Add Exam" or load the CBSE Class 12 preset to get started.</div></div>`;
    return;
  }
  const sorted = [...state.exams].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return getExamDateTime(a) - getExamDateTime(b);
  });
  container.innerHTML = `<div class="exam-list">${sorted.map(e => {
    const color = getExamColorDirect(e);
    const past = isValidExam(e) && isPast(e.date, e.time);
    const dateDisplay = e.date ? formatDateTime(e.date, e.time) : '<span style="color:var(--accent)">⚠️ Date not set — click Edit to add</span>';
    return `<div class="exam-item${past ? ' past' : ''}">
      <div class="exam-dot" style="background:${color}"></div>
      <div class="exam-info">
        <div class="exam-name">${esc(e.subject)} ${past ? '<span class="past-badge">Past</span>' : ''}</div>
        <div class="exam-datetime">${dateDisplay}</div>
        ${e.notes ? `<div class="exam-notes">${esc(e.notes)}</div>` : ''}
      </div>
      <div class="exam-actions">
        <button class="btn-icon" onclick="editExam('${e.id}')" title="Edit">✏️</button>
        <button class="btn-icon" onclick="deleteExam('${e.id}')" title="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('')}</div>`;
}

function editExam(id) {
  const exam = state.exams.find(e => e.id === id);
  if (!exam) return;
  el('examModalTitle').textContent = 'Edit Exam';
  el('examId').value = exam.id;
  el('examSubject').value = exam.subject;
  el('examDate').value = exam.date;
  el('examTime').value = exam.time || '';
  el('examNotes').value = exam.notes || '';
  openModal('examModalBackdrop');
}

function deleteExam(id) {
  const exam = state.exams.find(e => e.id === id);
  if (!exam) return;
  showConfirm(`Delete the "${exam.subject}" exam? This cannot be undone.`, () => {
    state.exams = state.exams.filter(e => e.id !== id);
    saveState();
    renderExams();
    renderSection('dashboard');
  });
}

function openAddExam() {
  el('examModalTitle').textContent = 'Add Exam';
  el('examForm').reset();
  el('examId').value = '';
  openModal('examModalBackdrop');
}

el('addExamBtn').addEventListener('click', openAddExam);

el('examForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = el('examId').value;
  const exam = {
    id: id || uid(),
    subject: el('examSubject').value.trim(),
    date: el('examDate').value,
    time: el('examTime').value,
    notes: el('examNotes').value.trim(),
  };
  if (!exam.subject || !exam.date || !exam.time) { alert('Please fill in subject, date and time.'); return; }
  if (id) {
    const idx = state.exams.findIndex(e => e.id === id);
    if (idx !== -1) state.exams[idx] = exam;
  } else {
    state.exams.push(exam);
  }
  saveState();
  closeModal('examModalBackdrop');
  renderExams();
  renderSection('dashboard');
});

el('loadPresetBtn').addEventListener('click', () => {
  showConfirm('This adds the standard CBSE Class 12 subjects as exams with no date set. Edit each one to enter your actual board exam date and time. Existing exams are kept. Proceed?', () => {
    const added = [];
    CBSE_PRESET.forEach(p => {
      if (!state.exams.find(e => e.subject === p.subject)) {
        state.exams.push({ id: uid(), subject: p.subject, date: '', time: '', notes: p.notes });
        added.push(p.subject);
      }
    });
    if (added.length === 0) {
      alert('All preset subjects are already added.');
      return;
    }
    saveState();
    renderExams();
    alert(`Added ${added.length} subjects. Each shows "Date not set" — click ✏️ on any exam to enter your actual exam date and time.`);
  });
});

el('clearExamsBtn').addEventListener('click', () => {
  if (state.exams.length === 0) return;
  showConfirm('Delete all exams? This cannot be undone.', () => {
    state.exams = [];
    saveState();
    renderExams();
    renderSection('dashboard');
  });
});

// ─── EVENTS ──────────────────────────────────
function renderEvents() {
  const container = el('eventsListContainer');
  if (state.events.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">🗓️</div><div class="es-title">No events added yet</div><div class="es-text">Add practicals, pre-boards, admit card dates and result day.</div></div>`;
    return;
  }
  const sorted = [...state.events].sort((a, b) => new Date(a.date) - new Date(b.date));
  container.innerHTML = `<div class="events-list">${sorted.map(ev => {
    const past = isPast(ev.date, ev.time);
    const badgeClass = EVENT_BADGE_CLASSES[ev.type] || 'badge-purple';
    const icon = EVENT_ICONS[ev.type] || '📌';
    return `<div class="event-item${past ? ' past' : ''}">
      <span style="font-size:1.3rem">${icon}</span>
      <span class="event-type-badge ${badgeClass}">${ev.type || 'other'}</span>
      <div class="event-info">
        <div class="event-name">${esc(ev.desc)}</div>
        <div class="event-datestr">${formatDateTime(ev.date, ev.time)}${past ? ' · Past' : ''}</div>
      </div>
      <div class="event-actions">
        <button class="btn-icon" onclick="editEvent('${ev.id}')" title="Edit">✏️</button>
        <button class="btn-icon" onclick="deleteEvent('${ev.id}')" title="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('')}</div>`;
}

function editEvent(id) {
  const ev = state.events.find(e => e.id === id);
  if (!ev) return;
  el('eventModalTitle').textContent = 'Edit Event';
  el('eventId').value = ev.id;
  el('eventType').value = ev.type;
  el('eventDesc').value = ev.desc;
  el('eventDate').value = ev.date;
  el('eventTime').value = ev.time || '';
  openModal('eventModalBackdrop');
}

function deleteEvent(id) {
  const ev = state.events.find(e => e.id === id);
  if (!ev) return;
  showConfirm(`Delete "${ev.desc}"?`, () => {
    state.events = state.events.filter(e => e.id !== id);
    saveState();
    renderEvents();
    renderSection('dashboard');
  });
}

el('addEventBtn').addEventListener('click', () => {
  el('eventModalTitle').textContent = 'Add Event';
  el('eventForm').reset();
  el('eventId').value = '';
  openModal('eventModalBackdrop');
});

el('eventForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = el('eventId').value;
  const ev = {
    id: id || uid(),
    type: el('eventType').value,
    desc: el('eventDesc').value.trim(),
    date: el('eventDate').value,
    time: el('eventTime').value,
  };
  if (!ev.type || !ev.desc || !ev.date) return;
  if (id) {
    const idx = state.events.findIndex(e => e.id === id);
    if (idx !== -1) state.events[idx] = ev;
  } else {
    state.events.push(ev);
  }
  saveState();
  closeModal('eventModalBackdrop');
  renderEvents();
  renderSection('dashboard');
});

// ─── SUBJECTS ────────────────────────────────
let selectedSubjectColor = '#6366f1';

function renderSubjects() {
  const container = el('subjectsContainer');
  if (state.subjects.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">📖</div><div class="es-title">No subjects yet</div><div class="es-text">Add a subject to start tracking your chapter preparation.</div></div>`;
    return;
  }
  container.innerHTML = state.subjects.map(sub => renderSubjectBlock(sub)).join('');
}

function renderSubjectBlock(sub) {
  const total = sub.chapters.length;
  const done = sub.chapters.filter(c => c.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const color = sub.color || '#6366f1';
  const sortedChapters = [...sub.chapters].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return new Date(a.targetDate) - new Date(b.targetDate);
  });
  const chaptersHTML = total === 0
    ? `<div style="padding:12px 0;color:var(--text-muted);font-size:.85rem">No chapters added yet.</div>`
    : sortedChapters.map(ch => renderChapterItem(sub.id, ch)).join('');

  return `<div class="subject-block" id="subject-${sub.id}">
    <div class="subject-header">
      <div class="subject-color-bar" style="background:${color}"></div>
      <div class="subject-title">${esc(sub.name)}</div>
      <div class="subject-progress-text">${done}/${total} · ${pct}%</div>
      <div class="subject-progress-bar">
        <div class="subject-progress-fill" style="width:${pct}%;background:${color}"></div>
      </div>
      <div class="subject-actions">
        <button class="btn btn-sm btn-outline" onclick="openAddChapter('${sub.id}')">+ Chapter</button>
        <button class="btn-icon" onclick="editSubject('${sub.id}')">✏️</button>
        <button class="btn-icon" onclick="deleteSubject('${sub.id}')">🗑️</button>
      </div>
    </div>
    <div class="chapters-list">${chaptersHTML}</div>
  </div>`;
}

function renderChapterItem(subId, ch) {
  const now = new Date();
  const target = ch.targetDate ? new Date(ch.targetDate + 'T23:59') : null;
  const overdue = !ch.done && target && target < now;
  const daysStr = ch.targetDate ? `Target: ${formatDate(ch.targetDate)}` : '';
  return `<div class="chapter-item" id="chapter-${ch.id}">
    <input type="checkbox" class="chapter-check" ${ch.done ? 'checked' : ''} onchange="toggleChapter('${subId}','${ch.id}',this.checked)" title="Mark complete">
    <span class="chapter-name${ch.done ? ' done' : ''}">${esc(ch.name)}</span>
    <span class="chapter-priority priority-${ch.priority || 'medium'}">${ch.priority || 'medium'}</span>
    <span class="chapter-target${overdue ? ' overdue' : ''}">${daysStr}${overdue ? ' ⚠️' : ''}</span>
    <div class="chapter-actions">
      <button class="btn-icon" onclick="editChapter('${subId}','${ch.id}')" title="Edit">✏️</button>
      <button class="btn-icon" onclick="deleteChapter('${subId}','${ch.id}')" title="Delete">🗑️</button>
    </div>
  </div>`;
}

function toggleChapter(subId, chId, checked) {
  const sub = state.subjects.find(s => s.id === subId);
  if (!sub) return;
  const ch = sub.chapters.find(c => c.id === chId);
  if (!ch) return;
  ch.done = checked;
  saveState();
  // Re-render the full subjects list (simple and reliable)
  renderSubjects();
  if (currentSection === 'dashboard') renderDashboard();
  if (currentSection === 'today') renderToday();
}

function editSubject(id) {
  const sub = state.subjects.find(s => s.id === id);
  if (!sub) return;
  el('subjectModalTitle').textContent = 'Edit Subject';
  el('subjectId').value = sub.id;
  el('subjectName').value = sub.name;
  selectedSubjectColor = sub.color || '#6366f1';
  el('subjectColor').value = selectedSubjectColor;
  updateColorSwatches();
  openModal('subjectModalBackdrop');
}

function deleteSubject(id) {
  const sub = state.subjects.find(s => s.id === id);
  if (!sub) return;
  showConfirm(`Delete subject "${sub.name}" and all its chapters?`, () => {
    state.subjects = state.subjects.filter(s => s.id !== id);
    saveState();
    renderSubjects();
    renderSection('dashboard');
  });
}

function openAddChapter(subId) {
  el('chapterModalTitle').textContent = 'Add Chapter';
  el('chapterForm').reset();
  el('chapterId').value = '';
  el('chapterSubjectId').value = subId;
  el('chapterTarget').value = todayStr();
  openModal('chapterModalBackdrop');
}

function editChapter(subId, chId) {
  const sub = state.subjects.find(s => s.id === subId);
  if (!sub) return;
  const ch = sub.chapters.find(c => c.id === chId);
  if (!ch) return;
  el('chapterModalTitle').textContent = 'Edit Chapter';
  el('chapterId').value = ch.id;
  el('chapterSubjectId').value = subId;
  el('chapterName').value = ch.name;
  el('chapterTarget').value = ch.targetDate || '';
  el('chapterPriority').value = ch.priority || 'medium';
  openModal('chapterModalBackdrop');
}

function deleteChapter(subId, chId) {
  const sub = state.subjects.find(s => s.id === subId);
  if (!sub) return;
  const ch = sub.chapters.find(c => c.id === chId);
  if (!ch) return;
  showConfirm(`Delete chapter "${ch.name}"?`, () => {
    sub.chapters = sub.chapters.filter(c => c.id !== chId);
    saveState();
    renderSubjects();
    renderSection('dashboard');
  });
}

el('addSubjectBtn').addEventListener('click', () => {
  el('subjectModalTitle').textContent = 'Add Subject';
  el('subjectForm').reset();
  el('subjectId').value = '';
  selectedSubjectColor = '#6366f1';
  el('subjectColor').value = selectedSubjectColor;
  updateColorSwatches();
  openModal('subjectModalBackdrop');
});

el('subjectForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = el('subjectId').value;
  const name = el('subjectName').value.trim();
  if (!name) return;
  if (id) {
    const sub = state.subjects.find(s => s.id === id);
    if (sub) { sub.name = name; sub.color = selectedSubjectColor; }
  } else {
    state.subjects.push({ id: uid(), name, color: selectedSubjectColor, chapters: [] });
  }
  saveState();
  closeModal('subjectModalBackdrop');
  renderSubjects();
  renderSection('dashboard');
});

el('chapterForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = el('chapterId').value;
  const subId = el('chapterSubjectId').value;
  const sub = state.subjects.find(s => s.id === subId);
  if (!sub) return;
  const chapter = {
    id: id || uid(),
    name: el('chapterName').value.trim(),
    targetDate: el('chapterTarget').value,
    priority: el('chapterPriority').value,
    done: false,
  };
  if (!chapter.name) return;
  if (id) {
    const idx = sub.chapters.findIndex(c => c.id === id);
    if (idx !== -1) {
      chapter.done = sub.chapters[idx].done; // preserve done status
      sub.chapters[idx] = chapter;
    }
  } else {
    sub.chapters.push(chapter);
  }
  saveState();
  closeModal('chapterModalBackdrop');
  renderSubjects();
  renderSection('dashboard');
});

// Color picker
document.querySelectorAll('.color-swatch').forEach(swatch => {
  swatch.addEventListener('click', () => {
    selectedSubjectColor = swatch.dataset.color;
    el('subjectColor').value = selectedSubjectColor;
    updateColorSwatches();
  });
});

function updateColorSwatches() {
  document.querySelectorAll('.color-swatch').forEach(s => {
    s.classList.toggle('selected', s.dataset.color === selectedSubjectColor);
  });
}

// ─── TODAY'S PLAN ─────────────────────────────
function renderToday() {
  const container = el('todayPlan');
  const now = new Date();
  const dateLabel = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  el('todayDateLabel').textContent = dateLabel;
  renderManualTasks();
  renderRescueMode();

  const tasks = buildDailyPlan();

  container.innerHTML = `<div class="regen-row">
    <button class="btn btn-outline btn-sm" onclick="renderToday()">🔄 Refresh Plan</button>
  </div>`;

  if (tasks.urgent.length === 0 && tasks.scheduled.length === 0 && tasks.review.length === 0) {
    container.innerHTML += `<div class="empty-state"><div class="es-icon">☀️</div><div class="es-title">Nothing planned today</div><div class="es-text">Add subjects with chapters and set target dates to generate a smart study plan.</div></div>`;
    return;
  }

  if (tasks.urgent.length > 0) {
    container.innerHTML += `<div class="today-card">
      <div class="today-section-title">🚨 Urgent — Do Today</div>
      ${tasks.urgent.map(t => taskHTML(t, true)).join('')}
    </div>`;
  }
  if (tasks.scheduled.length > 0) {
    container.innerHTML += `<div class="today-card">
      <div class="today-section-title">📚 Scheduled Study</div>
      ${tasks.scheduled.map(t => taskHTML(t, false)).join('')}
    </div>`;
  }
  if (tasks.review.length > 0) {
    container.innerHTML += `<div class="today-card">
      <div class="today-section-title">🔁 Suggested Review</div>
      ${tasks.review.map(t => taskHTML(t, false)).join('')}
    </div>`;
  }

  // Upcoming exams reminder
  const nextExams = state.exams
    .filter(e => isValidExam(e) && getExamDateTime(e) > now)
    .sort((a, b) => getExamDateTime(a) - getExamDateTime(b))
    .slice(0, 3);
  if (nextExams.length > 0) {
    container.innerHTML += `<div class="today-card">
      <div class="today-section-title">📅 Upcoming Exams</div>
      ${nextExams.map(e => {
        const days = Math.floor(msUntil(e.date, e.time) / (1000 * 60 * 60 * 24));
        return `<div class="today-task">
          <span class="today-task-icon">📝</span>
          <div class="today-task-info">
            <div class="today-task-name">${esc(e.subject)}</div>
            <div class="today-task-reason">${formatDateTime(e.date, e.time)} · ${days === 0 ? 'TODAY!' : days + ' days away'}</div>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }
}

function taskHTML(t, urgent) {
  return `<div class="today-task${urgent ? ' today-urgent' : ''}">
    <span class="today-task-icon">${t.icon}</span>
    <div class="today-task-info">
      <div class="today-task-name">${esc(t.name)}</div>
      <div class="today-task-reason">${esc(t.reason)}</div>
    </div>
  </div>`;
}

function buildDailyPlan() {
  const now = new Date();
  const urgent = [], scheduled = [], review = [];

  state.subjects.forEach(sub => {
    // Find the exam for this subject (must have a valid date)
    const exam = state.exams
      .filter(e => e.subject === sub.name && isValidExam(e) && getExamDateTime(e) > now)
      .sort((a, b) => getExamDateTime(a) - getExamDateTime(b))[0];
    const daysToExam = exam ? Math.floor(msUntil(exam.date, exam.time) / (1000 * 60 * 60 * 24)) : null;

    sub.chapters.forEach(ch => {
      if (ch.done) return;
      const targetDate = ch.targetDate ? new Date(ch.targetDate + 'T23:59') : null;
      const daysToTarget = targetDate ? Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24)) : null;
      const isOverdue = targetDate && targetDate < now;
      const isDueToday = daysToTarget === 0;
      const isDueSoon = daysToTarget !== null && daysToTarget <= 2 && daysToTarget > 0;
      const examSoon = daysToExam !== null && daysToExam <= 5;

      if (isOverdue) {
        urgent.push({ icon: '⚠️', name: `${sub.name}: ${ch.name}`, reason: `Target date overdue! ${ch.priority === 'high' ? '(High priority)' : ''}` });
      } else if (isDueToday || (examSoon && ch.priority === 'high')) {
        urgent.push({ icon: isDueToday ? '📌' : '🔥', name: `${sub.name}: ${ch.name}`, reason: isDueToday ? 'Target date is today' : `${exam.subject} exam in ${daysToExam} day${daysToExam === 1 ? '' : 's'}` });
      } else if (isDueSoon) {
        scheduled.push({ icon: '📖', name: `${sub.name}: ${ch.name}`, reason: `Target in ${daysToTarget} day${daysToTarget === 1 ? '' : 's'}` });
      } else if (daysToExam !== null && daysToExam <= 14) {
        scheduled.push({ icon: '📗', name: `${sub.name}: ${ch.name}`, reason: `Exam in ${daysToExam} days — work through this chapter` });
      }
    });

    // Suggest review of done chapters if exam is soon
    if (daysToExam !== null && daysToExam <= 7) {
      const doneChapters = sub.chapters.filter(c => c.done);
      if (doneChapters.length > 0) {
        const pick = doneChapters[Math.floor(Math.random() * doneChapters.length)];
        review.push({ icon: '🔁', name: `Review: ${sub.name} — ${pick.name}`, reason: `Exam in ${daysToExam} day${daysToExam === 1 ? '' : 's'} — revise completed chapters` });
      }
    }
  });

  // Limit lists to avoid overwhelming
  return {
    urgent: urgent.slice(0, 8),
    scheduled: scheduled.slice(0, 8),
    review: review.slice(0, 4),
  };
}

// ─── LAST-MINUTE RESCUE MODE ─────────────────
function renderRescueMode() {
  const container = el('rescueModeContainer');
  if (!container) return;

  const now = new Date();

  // Find the subject whose exam is nearest (and in the future)
  let nearestExam = null;
  let nearestSub = null;

  state.subjects.forEach(sub => {
    const exam = state.exams
      .filter(e => e.subject === sub.name && isValidExam(e) && getExamDateTime(e) > now)
      .sort((a, b) => getExamDateTime(a) - getExamDateTime(b))[0];
    if (!exam) return;
    if (!nearestExam || getExamDateTime(exam) < getExamDateTime(nearestExam)) {
      nearestExam = exam;
      nearestSub = sub;
    }
  });

  if (!nearestExam || !nearestSub) {
    container.innerHTML = '';
    return;
  }

  const daysLeft = Math.ceil(msUntil(nearestExam.date, nearestExam.time) / (1000 * 60 * 60 * 24));

  // Score pending chapters: lower = more urgent
  // Scoring: overdue → score 0; due today → 1; high priority → subtract 0.5; days to target as base
  const scored = nearestSub.chapters
    .filter(ch => !ch.done)
    .map(ch => {
      const target = ch.targetDate ? new Date(ch.targetDate + 'T23:59') : null;
      const daysToTarget = target ? Math.ceil((target - now) / (1000 * 60 * 60 * 24)) : 999;
      const isOverdue = target && target < now;
      let score = isOverdue ? -100 + daysToTarget : daysToTarget; // overdue sorts first
      if (ch.priority === 'high')   score -= 10;
      if (ch.priority === 'medium') score -= 3;
      return { ch, score, daysToTarget, isOverdue };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const daysStr = daysLeft <= 0 ? 'TODAY' : daysLeft === 1 ? '1 day' : `${daysLeft} days`;

  let tasksHTML = '';
  if (scored.length === 0) {
    tasksHTML = `<div class="rescue-empty">
      <div class="rescue-empty-icon">🎉</div>
      All chapters for ${esc(nearestSub.name)} are marked done. You're ready!
    </div>`;
  } else {
    tasksHTML = scored.map((item, i) => {
      const { ch, daysToTarget, isOverdue } = item;
      const priorityClass = ch.priority === 'high' ? 'rescue-high' : ch.priority === 'low' ? 'rescue-low' : 'rescue-medium';
      const priorityLabel = ch.priority || 'medium';
      let reason = '';
      if (isOverdue) {
        reason = `Target was ${Math.abs(daysToTarget)} day${Math.abs(daysToTarget) === 1 ? '' : 's'} ago — overdue`;
      } else if (daysToTarget <= 0) {
        reason = 'Target date is today';
      } else if (daysToTarget <= 3) {
        reason = `Target in ${daysToTarget} day${daysToTarget === 1 ? '' : 's'}`;
      } else {
        reason = `Exam in ${daysStr} — fit this in now`;
      }
      return `<div class="rescue-task">
        <span class="rescue-rank">#${i + 1}</span>
        <div class="rescue-task-body">
          <div class="rescue-task-name">${esc(ch.name)}</div>
          <div class="rescue-task-reason">${reason}</div>
        </div>
        <span class="rescue-priority ${priorityClass}">${priorityLabel}</span>
      </div>`;
    }).join('');
  }

  container.innerHTML = `<div class="rescue-card">
    <div class="rescue-header">
      <span style="font-size:1.3rem">🚨</span>
      <span class="rescue-title">Last-Minute Rescue Mode</span>
      <span class="rescue-exam-badge">${esc(nearestSub.name)} · ${daysStr} left</span>
    </div>
    <div class="rescue-subtitle">Top ${scored.length > 0 ? scored.length : 0} urgent chapter${scored.length !== 1 ? 's' : ''} to cover before the exam</div>
    ${tasksHTML}
  </div>`;
}

// ─── MANUAL TASKS (Today's Plan) ─────────────
function renderManualTasks() {
  const container = el('manualTasksContainer');
  if (!container) return;
  if (state.manualTasks.length === 0) {
    container.innerHTML = '';
    return;
  }
  // Sort: pending first, then done
  const sorted = [...state.manualTasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return 0;
  });
  container.innerHTML = `<div class="today-card">
    <div class="today-section-title">✏️ My Tasks</div>
    ${sorted.map(t => `<div class="manual-task-item" id="mt-${t.id}">
      <input type="checkbox" class="manual-task-check" ${t.done ? 'checked' : ''}
        onchange="toggleManualTask('${t.id}', this.checked)" title="Mark done">
      <div class="manual-task-body">
        <div class="manual-task-name${t.done ? ' mt-done' : ''}">${esc(t.subject)}: ${esc(t.chapter)}</div>
        <div class="manual-task-meta">${esc(t.desc)}</div>
      </div>
      <button class="manual-task-delete" onclick="deleteManualTask('${t.id}')" title="Delete task">✕</button>
    </div>`).join('')}
  </div>`;
}

function toggleManualTask(id, checked) {
  const task = state.manualTasks.find(t => t.id === id);
  if (!task) return;
  task.done = checked;
  saveState();
  renderManualTasks();
}

function deleteManualTask(id) {
  state.manualTasks = state.manualTasks.filter(t => t.id !== id);
  saveState();
  renderManualTasks();
}

el('addManualTaskBtn').addEventListener('click', () => {
  el('manualTaskForm').reset();
  openModal('manualTaskModalBackdrop');
});

el('manualTaskForm').addEventListener('submit', e => {
  e.preventDefault();
  const subject = el('mtSubject').value.trim();
  const chapter = el('mtChapter').value.trim();
  const desc    = el('mtDesc').value.trim();
  if (!subject || !chapter || !desc) return;
  state.manualTasks.push({
    id: uid(),
    subject,
    chapter,
    desc,
    done: false,
    createdDate: todayStr(),
  });
  saveState();
  closeModal('manualTaskModalBackdrop');
  renderManualTasks();
});

// ─── MODAL CLOSE HANDLING ────────────────────
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeModal(backdrop.id);
  });
});

el('confirmOkBtn').addEventListener('click', () => {
  closeModal('confirmModalBackdrop');
  if (confirmCallback) { confirmCallback(); confirmCallback = null; }
});

// ─── TOPBAR DATE ─────────────────────────────
function updateTopbarDate() {
  const now = new Date();
  el('topbarDate').textContent = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

// ─── NAV LINKS ───────────────────────────────
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    showSection(link.dataset.section);
  });
});

el('hamburger').addEventListener('click', openSidebar);
el('sidebarClose').addEventListener('click', closeSidebar);
el('overlay').addEventListener('click', closeSidebar);

// ─── HTML ESCAPE ─────────────────────────────
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ─── INIT ────────────────────────────────────
function init() {
  loadState();
  updateTopbarDate();
  setInterval(updateTopbarDate, 60000);
  showSection('dashboard');

  // Set default color swatch
  updateColorSwatches();

  // Update countdown every minute
  setInterval(() => {
    if (currentSection === 'dashboard') renderHeroCountdown();
    if (currentSection === 'exams') renderExamCountdowns();
  }, 60000);
}

init();
