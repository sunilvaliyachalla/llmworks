/* Nursing MCQ. All data lives in SQLite, which runs here as WebAssembly (engine.js, built from Rust).
   db/catalog.db   the list of sets and topics
   db/set-001.db   up to 500 questions with options, reasons and tricks; loaded only when needed
   "me"            the learner's own answers and exams, kept in this browser (IndexedDB) */
import init, { Db } from './engine.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const btn = (text, cls, onclick) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = onclick; return b; };
const MIN = 60000;
const MATHS = new Set(['Dose and Drip Maths', 'Arithmetic', 'Reasoning', 'Picture Questions']);

/* How many questions come from each group. The rest of the paper is nursing.
   `sections` are locked one after another, as in NORCET. */
const GROUPS = { news: ['Current Affairs'], gk: ['General Knowledge'], maths: ['Arithmetic', 'Reasoning'], science: ['General Science'] };
const EXAMS = {
  norcet: { name: 'AIIMS NORCET, Stage 1', nursing: 80, news: 4, gk: 4, maths: 8, science: 4, minutes: 90, plus: 1, minus: 1 / 3, sections: 5, text: '80 nursing and 20 general questions in 90 minutes. Five sections of 20 questions, 18 minutes each; a closed section cannot be opened again. A wrong answer loses 1/3 mark.' },
  rrb: { name: 'RRB (Railway) staff nurse', nursing: 70, news: 5, gk: 5, maths: 10, science: 10, minutes: 90, plus: 1, minus: 1 / 3, sections: 1, text: '70 nursing and 30 general questions in 90 minutes. A wrong answer loses 1/3 mark.' },
  jipmer: { name: 'JIPMER nursing officer', nursing: 70, news: 6, gk: 6, maths: 12, science: 6, minutes: 90, plus: 4, minus: 1, sections: 1, text: '70 nursing and 30 general questions in 90 minutes. A right answer gets 4 marks, a wrong answer loses 1.' },
  hour: { name: 'One-hour test', nursing: 42, news: 3, gk: 3, maths: 8, science: 4, minutes: 60, plus: 1, minus: 1 / 3, sections: 1, text: '42 nursing and 18 general questions in 60 minutes. A wrong answer loses 1/3 mark.' },
};

let catalog, me, setId;
const open = new Map();

/* One SQL statement in, an array of row objects out. */
const q = (db, sql, ...params) => {
  const r = JSON.parse(db.query(sql, JSON.stringify(params)));
  return r.rows.map(v => Object.fromEntries(r.columns.map((c, i) => [c, v[i]])));
};

/* ---------- Files and saving ---------- */
/* `size` is the length after unpacking. With it, the loader shows how much has really arrived. */
async function bytes(url, options, size) {
  const r = await fetch(url, options);
  if (!r.ok) throw new Error(`${url} did not load (${r.status})`);
  if (!size || !r.body) return new Uint8Array(await r.arrayBuffer());
  const parts = [], reader = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; loader.got(url, n, size); }
  const all = new Uint8Array(n); let at = 0;
  for (const x of parts) { all.set(x, at); at += x.length; }
  return all;
}

/* ---------- Loader: twenty bubbles that fill as the files arrive ---------- */
const ENGINE_SIZE = 1167849; /* tools/build_engine.sh keeps this right */
const loader = {
  files: new Map(), first: false, quiet: 0,
  start(expected, first) { this.files = new Map(Object.entries(expected).map(([u, size]) => [u, [0, size]])); this.first = first; $('loading').hidden = false; $('load-again').hidden = true; this.draw(); this.watch(); },
  got(url, n, size) { this.files.set(url.split('?')[0], [n, Math.max(n, size)]); this.draw(); this.watch(); },
  watch(slow) { clearTimeout(this.quiet); this.slow = slow; if (slow) this.draw(); else this.quiet = setTimeout(() => this.watch(true), 6000); },
  draw() {
    let n = 0, all = 0; for (const [a, b] of this.files.values()) { n += a; all += b; }
    const pc = Math.min(99, Math.floor(100 * n / (all || 1))), on = Math.floor(pc / 5);
    [...$('load-bar').children].forEach((d, i) => { d.className = i < on ? 'on' : i === on ? 'now' : ''; });
    $('load-bar').setAttribute('aria-valuenow', pc);
    $('load-text').textContent = `${pc}% done. ` + (this.slow ? 'The connection is slow. Please keep this page open.' : this.first ? 'Only the first visit takes this long.' : '');
  },
  end() { clearTimeout(this.quiet); $('loading').hidden = true; },
  fail(e) { clearTimeout(this.quiet); $('load-title').textContent = 'The questions did not load'; $('load-text').textContent = `${e?.message ?? e}. Check the connection and try again.`; $('load-again').hidden = false; },
};
$('load-again').onclick = () => location.reload();
/* A set file is kept in this browser with its hash. The small catalog names the newest hash:
   same hash, no download; new hash, download once, check it and replace the old file. */
const hash = async file => [...new Uint8Array(await crypto.subtle.digest('SHA-1', file))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 8);
async function setFile(id) {
  const [s] = q(catalog, 'SELECT * FROM sets WHERE id = ?', id), key = `set-${id}`, url = `db/${s.file}?v=${s.version}`;
  const have = await store('readonly', f => f.get(key)).catch(() => null);
  if (have?.version === s.version) return have.file;
  try {
    let file = await bytes(url, undefined, s.bytes);
    if (await hash(file) !== s.version) file = await bytes(url, { cache: 'reload' }, s.bytes);
    if (await hash(file) === s.version) await store('readwrite', f => f.put({ version: s.version, file }, key)).catch(() => {});
    else if (have) return have.file; /* the server is still sending the older file; try again next time */
    return file;
  } catch (e) { if (have) return have.file; throw e; }
}
async function questions(id) {
  if (!open.has(id)) {
    const file = await setFile(id);
    try { open.set(id, Db.open(file)); }
    catch (e) { await store('readwrite', f => f.delete(`set-${id}`)).catch(() => {}); throw e; }
  }
  return open.get(id);
}
async function catalogFile() {
  try {
    const file = await bytes('db/catalog.db', { cache: 'no-cache' });
    store('readwrite', f => f.put(file, 'catalog')).catch(() => {});
    return file;
  } catch (e) { const old = await store('readonly', f => f.get('catalog')).catch(() => null); if (old) return old; throw e; }
}
const store = (mode, work) => new Promise((ok, no) => {
  const o = indexedDB.open('nursing-mcq-site', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('files');
  o.onerror = () => no(o.error);
  o.onsuccess = () => {
    const tx = o.result.transaction('files', mode), req = work(tx.objectStore('files'));
    tx.oncomplete = () => { o.result.close(); ok(req.result); };
    tx.onerror = tx.onabort = () => no(tx.error);
  };
});
let saving;
const saveNow = () => { clearTimeout(saving); saving = 0; return store('readwrite', s => s.put(me.save(), 'me.db')).catch(() => {}); };
const keep = () => { clearTimeout(saving); saving = setTimeout(saveNow, 150); };
addEventListener('visibilitychange', () => { if (saving) saveNow(); });

const SCHEMA = `
CREATE TABLE IF NOT EXISTS me (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS answers (uid TEXT PRIMARY KEY, set_id INTEGER NOT NULL, topic_id INTEGER NOT NULL, chosen TEXT NOT NULL, is_correct INTEGER NOT NULL, answered_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS exams (id INTEGER PRIMARY KEY, set_id INTEGER NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, started_at INTEGER NOT NULL,
  section INTEGER NOT NULL, section_at INTEGER NOT NULL, ended_at INTEGER, right INTEGER, wrong INTEGER, blank INTEGER, score REAL, best REAL);
CREATE TABLE IF NOT EXISTS exam_answers (exam_id INTEGER NOT NULL, seq INTEGER NOT NULL, uid TEXT NOT NULL, chosen TEXT, is_correct INTEGER NOT NULL DEFAULT 0, flagged INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (exam_id, seq)) WITHOUT ROWID;`;
const setMe = (key, value) => { q(me, 'INSERT INTO me VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2', key, String(value)); keep(); };
const getMe = key => q(me, 'SELECT value FROM me WHERE key = ?', key)[0]?.value;

/* ---------- Small dialogs ---------- */
function confirmBox(text, yes, no) {
  const d = $('ask'), [a, b] = d.querySelectorAll('button');
  d.querySelector('p').textContent = text; a.textContent = yes; b.textContent = no;
  d.returnValue = 'no'; d.showModal();
  return new Promise(done => { a.onclick = () => d.close('yes'); b.onclick = () => d.close('no'); d.onclose = () => done(d.returnValue === 'yes'); });
}
$('zoom').querySelector('button').onclick = () => $('zoom').close();
function zoom(x) { const i = $('zoom').querySelector('img'); i.src = `img/${x.image}`; i.alt = x.image_alt; $('zoom').showModal(); }

/* ---------- Study menu ---------- */
async function drawStudy() {
  const db = await questions(setId);
  const all = q(db, 'SELECT uid, topic_id FROM questions ORDER BY id');
  const mine = new Map(q(me, 'SELECT uid, is_correct FROM answers WHERE set_id = ?', setId).map(a => [a.uid, a.is_correct]));
  const done = all.filter(x => mine.has(x.uid)).length, wrong = all.filter(x => mine.get(x.uid) === 0);
  const full = done === all.length;
  $('study-title').textContent = full ? `Set ${setId} is finished` : `Set ${setId}: ${all.length} questions`;
  $('study-count').textContent = full ? `${done - wrong.length} right and ${wrong.length} wrong. Now take the exam on these ${all.length} questions.`
    : done ? `${done} studied, ${done - wrong.length} right. ${all.length - done} to go.` : 'Pick an answer and see at once why it is right. The exam comes after you finish the set.';
  $('dots').replaceChildren(...all.map(x => el('i', null, mine.has(x.uid) ? (mine.get(x.uid) ? 'right' : 'wrong') : '')));
  $('continue').textContent = full ? 'Enter the exam' : done ? 'Continue studying' : 'Start studying';
  $('continue').onclick = () => full ? (location.hash = 'exam') : study(all.map(x => x.uid), mine);
  $('again').hidden = !wrong.length;
  $('again').textContent = `Practise ${wrong.length} wrong again`;
  $('again').onclick = () => play({ mode: 'again', title: 'Wrong answers', uids: wrong.map(x => x.uid), answers: new Map() });
  $('topics').replaceChildren(...q(db, 'SELECT id, name FROM topics ORDER BY id').map(t => {
    const list = all.filter(x => x.topic_id === t.id), n = list.filter(x => mine.has(x.uid)).length;
    const b = btn(null, '', () => study(list.map(x => x.uid), mine, t.name)), bar = el('i');
    bar.style.setProperty('--w', `${100 * n / list.length}%`);
    b.append(el('b', t.name), el('span', `${n} of ${list.length}`), bar);
    return b;
  }));
}
function study(uids, mine, title = `Set ${setId}`) {
  const answers = new Map(q(me, 'SELECT uid, chosen FROM answers WHERE set_id = ?', setId).map(a => [a.uid, a.chosen]));
  play({ mode: 'study', title, uids, answers, at: Math.max(0, uids.findIndex(u => !mine.has(u))) });
}
$('forget').onclick = async () => {
  if (await confirmBox(`Clear all your study answers for set ${setId}? Your exam results stay.`, 'Clear answers', 'Keep them')) { q(me, 'DELETE FROM answers WHERE set_id = ?', setId); keep(); drawStudy(); }
};

/* ---------- Exam menu ---------- */
const running = () => q(me, 'SELECT * FROM exams WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1')[0];
const mark = n => String(Math.round(n * 100) / 100);
function drawExam() {
  const run = tick() ? running() : null;
  $('running').hidden = !run; $('enter').hidden = !!run;
  if (run) $('running-title').textContent = `${EXAMS[run.kind].name} is running, ${run.name}`;
  const [{ total }] = q(catalog, 'SELECT questions total FROM sets WHERE id = ?', setId), inSet = new Set(q(open.get(setId), 'SELECT uid FROM questions').map(x => x.uid));
  const n = q(me, 'SELECT uid FROM answers').filter(a => inSet.has(a.uid)).length;
  $('exam-lead').textContent = n >= total ? `You have studied all ${total} questions of set ${setId}. The exam is made from them.`
    : `The exam is made from the ${total} questions of set ${setId}. You have studied ${n} so far, so finishing the set first is better.`;
  if (!$('name').value) $('name').value = getMe('name') ?? '';
  if (!$('kinds').querySelector('input')) $('kinds').append(...Object.entries(EXAMS).map(([key, e], i) => {
    const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'kind'; r.value = key; r.checked = !i;
    l.append(r, el('b', e.name), el('span', e.text)); return l;
  }));
  const past = q(me, 'SELECT * FROM exams WHERE ended_at IS NOT NULL ORDER BY id DESC LIMIT 20');
  $('past').hidden = !past.length;
  $('past-list').replaceChildren(...past.map(x => {
    const b = btn(null, '', () => showResult(x.id));
    b.append(el('div', EXAMS[x.kind].name), el('span', `${x.name}, ${new Date(x.started_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`), el('b', `${mark(x.score)} of ${x.best}`));
    return b;
  }));
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
$('enter').onsubmit = async e => {
  e.preventDefault();
  const name = $('name').value.trim(), kind = new FormData(e.target).get('kind'), x = EXAMS[kind];
  if (!name) { $('name').value = ''; $('name').reportValidity(); return; }
  setMe('name', name);
  /* Questions that have not been in an exam yet come first, so a few exams cover the whole set. */
  const db = await questions(setId), used = new Map(q(me, 'SELECT uid, count(*) n FROM exam_answers GROUP BY uid').map(r => [r.uid, r.n]));
  const all = q(db, 'SELECT q.uid, t.name, t.is_general FROM questions q JOIN topics t ON t.id = q.topic_id');
  const draw = (test, n) => shuffle(all.filter(test)).sort((a, b) => (used.get(a.uid) ?? 0) - (used.get(b.uid) ?? 0)).slice(0, n).map(r => r.uid);
  const parts = [draw(r => !r.is_general, x.nursing), ...Object.entries(GROUPS).map(([g, names]) => draw(r => names.includes(r.name), x[g]))], paper = [];
  for (let s = 0; s < x.sections; s++) {
    const size = (x.nursing + x.news + x.gk + x.maths + x.science) / x.sections, general = parts.slice(1).flat(), g = general.length / x.sections;
    paper.push(...shuffle([...parts[0].slice(s * (size - g), (s + 1) * (size - g)), ...general.filter((_, i) => i % x.sections === s)]));
  }
  const now = Date.now();
  q(me, 'INSERT INTO exams (set_id, kind, name, started_at, section, section_at) VALUES (?, ?, ?, ?, 0, ?)', setId, kind, name, now, now);
  const { id } = running();
  paper.forEach((uid, i) => q(me, 'INSERT INTO exam_answers (exam_id, seq, uid) VALUES (?, ?, ?)', id, i, uid));
  await saveNow(); enterExam();
};
$('resume').onclick = () => enterExam();
async function enterExam() {
  if (!tick()) return drawExam();
  const run = running(); await questions(run.set_id);
  const rows = q(me, 'SELECT * FROM exam_answers WHERE exam_id = ? ORDER BY seq', run.id), x = EXAMS[run.kind], size = rows.length / x.sections;
  const part = rows.slice(run.section * size, (run.section + 1) * size), first = part.findIndex(r => !r.chosen);
  play({ mode: 'exam', exam: run, set: run.set_id, base: run.section * size, title: x.sections > 1 ? `Section ${run.section + 1}, question` : 'Question',
    uids: part.map(r => r.uid), answers: new Map(part.filter(r => r.chosen).map(r => [r.uid, r.chosen])), flags: new Set(part.filter(r => r.flagged).map(r => r.uid)), at: Math.max(0, first) });
}
const lastSection = run => run.section === EXAMS[run.kind].sections - 1;
const partMs = run => EXAMS[run.kind].minutes / EXAMS[run.kind].sections * MIN;

/* Moves the clock on. Returns the milliseconds left, or 0 when no exam is running. */
function tick() {
  let run = running();
  while (run) {
    const left = run.section_at + partMs(run) - Date.now();
    if (left > 0) return left;
    closeSection(run, run.section_at + partMs(run));
    run = running();
  }
  return 0;
}
function closeSection(run, when) {
  if (lastSection(run)) return finish(run, when);
  q(me, 'UPDATE exams SET section = section + 1, section_at = ? WHERE id = ?', when, run.id); keep();
}
function finish(run, when) {
  const x = EXAMS[run.kind], [r] = q(me, 'SELECT count(*) n, coalesce(sum(is_correct), 0) good, count(chosen) done FROM exam_answers WHERE exam_id = ?', run.id), bad = r.done - r.good;
  q(me, 'UPDATE exams SET ended_at = ?, right = ?, wrong = ?, blank = ?, score = ?, best = ? WHERE id = ?', when, r.good, bad, r.n - r.done, r.good * x.plus - bad * x.minus, r.n * x.plus, run.id);
  saveNow();
}
const clock = ms => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => {
  if (!me) return;
  const before = running(); if (!before) return;
  const left = tick(), now = running();
  if ($('player').hidden) { if (!$('exam').hidden) { if (now) $('running-time').textContent = `${clock(left)} left`; else drawExam(); } return; }
  if (P?.mode !== 'exam') return;
  if (!now) { closeDialogs(); leave(); showResult(before.id); return; }
  if (now.section !== P.exam.section) { closeDialogs(); enterExam(); return; }
  $('timer').textContent = clock(left); $('timer').classList.toggle('late', left < 5 * MIN);
}, 250);
const closeDialogs = () => document.querySelectorAll('dialog[open]').forEach(d => d.close('no'));

async function endPart() {
  const run = running(); if (!run) return;
  const blank = P.uids.filter(u => !P.answers.has(u)).length, last = lastSection(run);
  const text = (blank ? `${blank} ${blank === 1 ? 'question has' : 'questions have'} no answer. ` : 'Every question has an answer. ') + (last ? 'Submit the exam now?' : `Close section ${run.section + 1}? You cannot open it again.`);
  if (!await confirmBox(text, last ? 'Submit the exam' : 'Close this section', 'Keep working')) return;
  const still = running(); if (!still || still.id !== run.id || still.section !== run.section) return;
  closeSection(run, Date.now());
  if (last) { leave(); showResult(run.id); } else enterExam();
}

/* ---------- Result ---------- */
async function showResult(id) {
  const [x] = q(me, 'SELECT * FROM exams WHERE id = ?', id), kind = EXAMS[x.kind], db = await questions(x.set_id), box = el('div', null, 'in');
  const rows = q(me, 'SELECT * FROM exam_answers WHERE exam_id = ? ORDER BY seq', id), topic = new Map(q(db, 'SELECT q.uid, t.name FROM questions q JOIN topics t ON t.id = q.topic_id').map(r => [r.uid, r.name])), by = new Map();
  for (const r of rows) { const t = by.get(topic.get(r.uid)) ?? [0, 0]; t[0] += r.is_correct; t[1]++; by.set(topic.get(r.uid), t); }
  const score = el('p', mark(x.score), 'score'); score.append(el('small', ` of ${x.best} marks`));
  const dl = el('dl');
  for (const [k, v] of [['Right', x.right], ['Wrong', x.wrong], ['No answer', x.blank], ['Time', clock(Math.max(0, x.ended_at - x.started_at))]]) { const d = el('div'); d.append(el('dt', k), el('dd', v)); dl.append(d); }
  const answers = new Map(rows.filter(r => r.chosen).map(r => [r.uid, r.chosen])), review = (title, list) => play({ mode: 'review', set: x.set_id, title, uids: list.map(r => r.uid), answers });
  const missed = rows.filter(r => !r.is_correct), row = el('div', null, 'row');
  if (missed.length) row.append(btn(`See the ${missed.length} you missed`, 'act', () => review('Missed questions', missed)));
  row.append(btn('See all answers', missed.length ? 'quiet' : 'act', () => review('All answers', rows)), btn('Back to exams', 'quiet', () => show('exam')));
  const t = el('table'); [...by].sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).forEach(([name, [good, n]]) => { const tr = el('tr'); tr.append(el('td', name), el('td', `${good} of ${n}`)); t.append(tr); });
  const h = el('h2', 'By topic, weakest first'); h.style.marginTop = '30px';
  box.append(el('h2', `${x.name}, here is your result`), el('p', `${kind.name}, ${new Date(x.started_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`), score, dl, row, h, t);
  $('result').replaceChildren(box); show('result');
}

/* ---------- Question pages: slide sideways, only the pages near you are drawn ---------- */
let P = null;
const track = $('track');
function play(p) {
  P = { at: 0, set: setId, flags: new Set(), ...p }; P.db = open.get(P.set);
  track.replaceChildren(...P.uids.map(() => el('article', null, 'slide')));
  if ($('player').hidden) { $('player').hidden = false; document.body.style.overflow = 'hidden'; history.pushState({ player: true }, ''); }
  $('timer').textContent = ''; $('timer').hidden = $('submit').hidden = P.mode !== 'exam';
  if (P.mode === 'exam') $('submit').textContent = lastSection(P.exam) ? 'Submit' : 'Finish';
  board(false); go(P.at, false); near(); track.focus({ preventScroll: true });
}
let ownBack = false;
function leave() {
  if ($('player').hidden) return;
  hidePlayer(); if (history.state?.player) { ownBack = true; history.back(); }
  if ($('result').hidden) route();
}
function hidePlayer() { $('player').hidden = true; document.body.style.overflow = ''; track.replaceChildren(); board(false); P = null; }
const seq = i => (P.base ?? 0) + i + 1;
function near() {
  [...track.children].forEach((s, i) => {
    const want = Math.abs(i - P.at) <= 1;
    if (want && !s.firstChild) drawSlide(i); else if (!want && s.firstChild) s.replaceChildren();
    s.inert = i !== P.at;
  });
  const topic = P.topics?.[P.at] ?? q(P.db, 'SELECT t.name FROM questions q JOIN topics t ON t.id = q.topic_id WHERE uid = ?', P.uids[P.at])[0].name;
  $('where').textContent = P.mode === 'exam' ? `${P.title} ${seq(P.at)}` : `${P.title}: ${P.at + 1} of ${P.uids.length}`;
  $('line').firstChild.style.width = `${100 * (P.mode === 'exam' ? P.answers.size : P.at + 1) / P.uids.length}%`;
  $('prev').disabled = !P.at; $('next').textContent = P.at < P.uids.length - 1 ? 'Next' : P.mode === 'exam' ? (lastSection(P.exam) ? 'Submit' : 'Finish') : 'Done';
  P.maths = MATHS.has(topic);
  if (!P.maths) board(false); else if (!$('board').hidden) drawInk();
  foot();
}
function foot() { const m = $('mid'); m.hidden = P.mode !== 'exam'; m.textContent = `Answers ${P.answers.size}/${P.uids.length}`; }
function drawSlide(i) {
  const uid = P.uids[i], [x] = q(P.db, 'SELECT q.*, t.name topic FROM questions q JOIN topics t ON t.id = q.topic_id WHERE uid = ?', uid), s = track.children[i], box = el('div');
  const chosen = P.answers.get(uid), exam = P.mode === 'exam', shown = P.mode === 'review' || (!exam && chosen);
  box.append(el('p', x.topic, 'topic'), el('h2', x.question));
  if (x.image) { const b = btn(null, 'pic', () => zoom(x)), im = el('img'); im.src = `img/${x.image}`; im.alt = x.image_alt; b.title = 'Tap to enlarge'; b.append(im); box.append(b); }
  const opts = el('div', null, 'opts');
  for (const o of q(P.db, 'SELECT * FROM options WHERE question_id = ? ORDER BY label', x.id)) {
    const mine = chosen === o.label, b = btn(null, shown && o.is_correct ? 'key' : mine ? 'pen' : '', () => choose(i, x, o));
    b.append(el('i', o.label), el('span', o.text));
    if (shown && o.is_correct) b.append(el('em', mine ? 'Right' : 'Answer')); else if (shown && mine) b.append(el('em', 'You chose'));
    if (exam) b.setAttribute('aria-pressed', mine);
    b.disabled = !!shown; opts.append(b);
  }
  box.append(opts);
  const under = el('div', null, 'under');
  if (MATHS.has(x.topic) && P.mode !== 'review') under.append(btn('Rough work board', 'quiet', () => board(true)));
  if (exam) under.append(btn(P.flags.has(uid) ? 'Marked to check later' : 'Mark to check later', `quiet${P.flags.has(uid) ? ' on' : ''}`, () => {
    P.flags.has(uid) ? P.flags.delete(uid) : P.flags.add(uid);
    q(me, 'UPDATE exam_answers SET flagged = ? WHERE exam_id = ? AND uid = ?', +P.flags.has(uid), P.exam.id, uid); keep(); drawSlide(i);
  }));
  if (P.mode === 'study' && chosen) under.append(btn('Try this one again', 'quiet', () => { P.answers.delete(uid); drawSlide(i); }));
  if (shown) {
    const why = el('section', null, 'why'); why.setAttribute('role', 'status');
    if (P.mode === 'review' && !chosen) why.append(el('p', 'You gave no answer.'));
    why.append(el('h3', 'Why'), el('p', x.why));
    if (x.trick) { const t = el('div', null, 'trick'); t.append(el('h3', MATHS.has(x.topic) ? 'Easy way' : 'Easy way to remember'), el('p', x.trick)); why.append(t); }
    if (x.source_url) { const p = el('p', 'Source: ', 'source'), a = el('a', x.source); a.href = x.source_url; a.target = '_blank'; a.rel = 'noopener'; p.append(a); why.append(p); }
    box.append(why);
  }
  if (under.firstChild) box.append(under);
  s.replaceChildren(box);
}
function choose(i, x, o) {
  if (i !== P.at) return;
  if (P.mode === 'exam') {
    const off = P.answers.get(x.uid) === o.label;
    off ? P.answers.delete(x.uid) : P.answers.set(x.uid, o.label);
    q(me, 'UPDATE exam_answers SET chosen = ?, is_correct = ? WHERE exam_id = ? AND uid = ?', off ? null : o.label, off ? 0 : o.is_correct, P.exam.id, x.uid);
    keep(); drawSlide(i); near(); return;
  }
  P.answers.set(x.uid, o.label);
  q(me, `INSERT INTO answers VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(uid) DO UPDATE SET chosen = ?4, is_correct = ?5, answered_at = ?6`, x.uid, P.set, x.topic_id, o.label, o.is_correct, Date.now());
  keep(); drawSlide(i); board(false);
  const s = track.children[i], why = s.querySelector('.why'), over = why.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom + 16;
  if (over > 0) s.scrollBy({ top: Math.min(over, why.getBoundingClientRect().top - s.getBoundingClientRect().top - 90), behavior: 'smooth' });
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function go(i, smooth = true) {
  i = Math.max(0, Math.min(P.uids.length - 1, i));
  const far = Math.abs(i - P.at) > 1 || !smooth || calm.matches;
  if (far) { P.at = i; near(); }
  track.scrollTo({ left: i * track.clientWidth, behavior: far ? 'instant' : 'smooth' });
}
track.addEventListener('scroll', () => {
  if (!P || !track.clientWidth) return;
  const i = Math.round(track.scrollLeft / track.clientWidth);
  if (i !== P.at && i >= 0 && i < P.uids.length) { P.at = i; near(); }
}, { passive: true });
new ResizeObserver(() => { if (P) { track.scrollTo({ left: P.at * track.clientWidth, behavior: 'instant' }); if (!$('board').hidden) drawInk(); } }).observe(track);
const onward = () => P.at < P.uids.length - 1 ? go(P.at + 1) : P.mode === 'exam' ? endPart() : leave();
$('next').onclick = onward;
$('prev').onclick = () => go(P.at - 1);
$('submit').onclick = endPart;
$('close').onclick = async () => { if (P.mode !== 'exam' || await confirmBox('Leave the question pages? The timer keeps running and your answers are saved.', 'Leave for now', 'Stay')) leave(); };
addEventListener('keydown', e => {
  if (!P || $('player').hidden || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); if (P.at < P.uids.length - 1) go(P.at + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(P.at - 1); }
  else if (/^[a-d]$/i.test(e.key)) track.children[P.at].querySelectorAll('.opts button')['abcd'.indexOf(e.key.toLowerCase())]?.click();
});

$('mid').onclick = () => {
  $('sheet-key').textContent = 'Filled numbers have an answer. A ring means you marked it to check later.';
  $('sheet-grid').replaceChildren(...P.uids.map((u, i) => { const b = btn(seq(i), `${P.answers.has(u) ? 'pen' : ''}${P.flags.has(u) ? ' flag' : ''}`, () => { $('sheet').close(); go(i, false); }); b.setAttribute('aria-label', `Question ${seq(i)}, ${P.answers.has(u) ? 'answered' : 'no answer'}${P.flags.has(u) ? ', marked' : ''}`); return b; }));
  $('sheet-done').textContent = lastSection(P.exam) ? 'Submit the exam' : `Finish section ${P.exam.section + 1}`;
  $('sheet').showModal();
};
$('sheet-close').onclick = () => $('sheet').close();
$('sheet-done').onclick = () => { $('sheet').close(); endPart(); };

/* ---------- Rough work board: finger, mouse or pencil ---------- */
const cv = document.querySelector('#board canvas'), pen = cv.getContext('2d'), ink = new Map();
let tool = 'pen', stroke = null;
const strokes = () => { const u = P.uids[P.at]; if (!ink.has(u)) ink.set(u, []); return ink.get(u); };
function board(on) { $('board').hidden = !on; if (on) drawInk(); }
function line(s, from = 0) {
  pen.globalCompositeOperation = s.rub ? 'destination-out' : 'source-over'; pen.lineCap = pen.lineJoin = 'round'; pen.lineWidth = s.rub ? 26 : 2.6;
  pen.strokeStyle = getComputedStyle(cv).getPropertyValue('color'); pen.beginPath();
  const p = s.pts, a = p[Math.max(0, from - 1)]; pen.moveTo(a[0], a[1]);
  if (p.length === 1) pen.lineTo(a[0] + .1, a[1]);
  for (let i = Math.max(1, from); i < p.length; i++) pen.lineTo(p[i][0], p[i][1]);
  pen.stroke();
}
function drawInk() {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); pen.setTransform(d, 0, 0, d, 0, 0);
  strokes().forEach(s => line(s));
}
const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.onpointerdown = e => { if (stroke || e.button) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); stroke = { id: e.pointerId, rub: tool === 'rub', pts: [spot(e)] }; strokes().push(stroke); line(stroke); };
cv.onpointermove = e => { if (stroke?.id !== e.pointerId) return; const n = stroke.pts.length; for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) stroke.pts.push(spot(m)); line(stroke, n); };
cv.onpointerup = cv.onpointercancel = e => { if (stroke?.id === e.pointerId) stroke = null; };
document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; document.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
$('undo').onclick = () => { strokes().pop(); drawInk(); };
$('wipe').onclick = () => { ink.set(P.uids[P.at], []); drawInk(); };
$('board-close').onclick = () => board(false);

/* ---------- Pages ---------- */
let ready = false;
function show(name) {
  for (const id of ['study', 'exam']) $(`tab-${id}`).toggleAttribute('aria-current', id === name || (id === 'exam' && name === 'result'));
  if (!ready) return;
  for (const id of ['study', 'exam', 'result']) $(id).hidden = id !== name;
  if (name === 'study') drawStudy(); else if (name === 'exam') drawExam();
  scrollTo(0, 0);
}
const route = () => show(location.hash === '#exam' ? 'exam' : 'study');
addEventListener('popstate', () => {
  if (ownBack) { ownBack = false; return; }
  if (!$('player').hidden) { closeDialogs(); hidePlayer(); if (!$('result').hidden) return; }
  route();
});
$('tab-exam').onclick = $('tab-study').onclick = e => { if (location.hash === e.currentTarget.hash) { e.preventDefault(); route(); } };

async function start() {
  try {
    if (typeof WebAssembly !== 'object') throw new Error('this browser has WebAssembly turned off');
    route(); /* marks the open tab; the page itself waits until everything is here */
    loader.start({ 'engine_bg.wasm': ENGINE_SIZE, 'db/set-001.db': 230000 }, !(await store('readonly', s => s.get('catalog')).catch(() => null)));
    const [, list, mine] = await Promise.all([bytes('engine_bg.wasm', undefined, ENGINE_SIZE).then(file => init({ module_or_path: file })), catalogFile(), store('readonly', s => s.get('me.db')).catch(() => null)]);
    catalog = Db.open(list);
    try { me = mine ? Db.open(mine) : Db.empty(); me.run_all(SCHEMA); } catch { me = Db.empty(); me.run_all(SCHEMA); }
    const sets = q(catalog, 'SELECT id, questions FROM sets ORDER BY id');
    setId = sets.find(s => s.id === +getMe('set'))?.id ?? sets[0].id;
    $('set-pick').hidden = sets.length < 2;
    $('set').replaceChildren(...sets.map(s => { const o = el('option', `${s.id}: ${s.questions} questions`); o.value = s.id; o.selected = s.id === setId; return o; }));
    $('set').onchange = async () => { setId = +$('set').value; setMe('set', setId); $('study').hidden = true; loader.start({}, false); try { await questions(setId); loader.end(); show('study'); } catch (e) { loader.fail(e); } };
    await questions(setId);
    loader.end(); ready = true; route();
  } catch (e) {
    loader.fail(e);
    console.error(e);
  }
}
start();
