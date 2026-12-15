'use strict';
// Handyzeit – wir zwei. Komplette Oberfläche (Hash-Routing, kein Build-Schritt).

// ---------- Katalog (grobe Richtwerte in Stunden) ----------
const CATEGORIES = [
  { id: 'lernen', name: '📚 Lernen & Wissen', items: [
    { id: 'book',     name: 'Ein Buch lesen',                         hours: 6 },
    { id: 'sql',      name: 'SQL-Grundlagen',                         hours: 30 },
    { id: 'python',   name: 'Python-Grundlagen',                      hours: 60 },
    { id: 'excel',    name: 'Excel für Fortgeschrittene',             hours: 20 },
    { id: 'finance',  name: 'Grundlagen Finanzen & Börse',            hours: 25 },
    { id: 'a2',       name: 'Fremdsprache bis ca. A2',                hours: 150 },
    { id: 'touch',    name: '10-Finger-System',                       hours: 20 },
    { id: 'course',   name: 'Einen Online-Kurs abschließen',          hours: 20 },
    { id: 'history',  name: 'Geschichte/Doku-Reihe durcharbeiten',    hours: 12 },
  ] },
  { id: 'sport', name: '🏃 Sport & Gesundheit', items: [
    { id: 'run5k',    name: 'Vom Sofa auf 5 km laufen',               hours: 15 },
    { id: 'run10k',   name: '10 km laufen können',                    hours: 35 },
    { id: 'fitness',  name: 'Kraftsport-Routine aufbauen',            hours: 40 },
    { id: 'yoga',     name: 'Yoga-Grundlagen',                        hours: 20 },
    { id: 'swim',     name: 'Schwimmtechnik verbessern',              hours: 15 },
    { id: 'stretch',  name: '30 Tage Dehnen (je 10 min)',             hours: 5 },
    { id: 'walk',     name: '30 Tage Spaziergang (je 30 min)',        hours: 15 },
    { id: 'meditate', name: '30 Tage Meditation (je 20 min)',         hours: 10 },
  ] },
  { id: 'kreativ', name: '🎨 Kreativ & Hobbys', items: [
    { id: 'guitar',   name: 'Gitarre: erste Songs spielen',           hours: 50 },
    { id: 'piano',    name: 'Klavier: erste Stücke spielen',          hours: 50 },
    { id: 'draw',     name: 'Zeichnen: Grundlagen',                   hours: 40 },
    { id: 'photo',    name: 'Fotografie-Grundlagen',                  hours: 20 },
    { id: 'video',    name: 'Videoschnitt lernen',                    hours: 25 },
    { id: 'chess',    name: 'Schach: solide Grundlagen',              hours: 30 },
    { id: 'writing',  name: 'Eine Kurzgeschichte schreiben',          hours: 15 },
    { id: 'diy',      name: 'Ein DIY-/Bastelprojekt umsetzen',        hours: 10 },
  ] },
  { id: 'karriere', name: '💼 Karriere & Projekte', items: [
    { id: 'project',  name: 'Eigenes Programmierprojekt bauen',       hours: 40 },
    { id: 'website',  name: 'Portfolio-Website erstellen',            hours: 20 },
    { id: 'cert',     name: 'Zertifikat vorbereiten (z. B. Cloud)',   hours: 60 },
    { id: 'exam',     name: 'Für eine Klausur lernen',                hours: 30 },
    { id: 'cv',       name: 'Lebenslauf & Bewerbung überarbeiten',    hours: 5 },
    { id: 'network',  name: 'Netzwerken (Events, Kontakte pflegen)',  hours: 10 },
  ] },
  { id: 'sozial', name: '🤝 Soziales & Alltag', items: [
    { id: 'friends',  name: 'Zeit mit Freunden (Treffen)',            hours: 2 },
    { id: 'family',   name: 'Familie besuchen oder anrufen',          hours: 2 },
    { id: 'games',    name: 'Spieleabend',                            hours: 3 },
    { id: 'cook',     name: '20 neue Rezepte kochen',                 hours: 25 },
    { id: 'mealprep', name: 'Meal-Prep für eine Woche',               hours: 3 },
    { id: 'declutter',name: 'Wohnung ausmisten',                      hours: 10 },
    { id: 'volunteer',name: 'Ehrenamt (ein Einsatz)',                 hours: 3 },
  ] },
];
const CATALOG = CATEGORIES.flatMap((c) => c.items);
const AWAKE_MIN = 16 * 60;

// ---------- Zustand ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let auth = null;
try { auth = JSON.parse(localStorage.getItem('ht_auth')); } catch (e) {}
let data = { a: null, b: null, shared: { stake: '', teamGoal: null } };
let calcMin = null;
let entryDate = null;
let logDate = null;
let mgMonth = null;
let mgDraft = null; // Formularwerte beim Umschalten der Zielart
const openCats = new Set();
const nameOf = (slot) => (data[slot] ? data[slot].name : slot === 'a' ? 'Platz 1' : 'Platz 2');

// ---------- Datum & Format ----------
const todayStr = () => new Date().toLocaleDateString('sv-SE');
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const weekday = (d) => (new Date(d + 'T12:00:00').getDay() + 6) % 7; // 0 = Montag
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montags', 'Dienstags', 'Mittwochs', 'Donnerstags', 'Freitags', 'Samstags', 'Sonntags'];
const weekStart = (d) => addDays(d, -weekday(d));
const dmy = (d) => d.split('-').reverse().slice(0, 2).join('.') + '.';
const dayLabel = (d) => d === todayStr() ? 'heute' : d === addDays(todayStr(), -1) ? 'gestern' : `${WD[weekday(d)]} ${dmy(d)}`;
function isoWeek(d) {
  const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + 3 - ((x.getDay() + 6) % 7));
  const w1 = new Date(x.getFullYear(), 0, 4);
  return 1 + Math.round(((x - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}
const fmt = (m) => { m = Math.round(m); const s = m < 0 ? '−' : ''; m = Math.abs(m); return m >= 60 ? `${s}${Math.floor(m / 60)} h ${m % 60} min` : `${s}${m} min`; };
const fmtShort = (m) => { m = Math.round(m); return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h` : `${m} min`; };
const fmtLong = (m) => { const neg = m < 0; m = Math.abs(Math.round(m)); const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return (neg ? '−' : '') + (d > 0 ? `${d} T ${h} h` : fmt(m)); };
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.round(m / 60)} h` : `vor ${Math.round(m / 1440)} T`; };
const other = () => (auth.slot === 'a' ? 'b' : 'a');
const me = () => data[auth.slot];
const op = () => data[other()];

// ---------- Server ----------
async function post(action, body) {
  const r = await fetch('/api/' + action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Fehler');
  return j;
}
async function refresh() {
  try {
    const r = await fetch('/api/state', { cache: 'no-store' });
    const j = await r.json();
    for (const s of ['a', 'b']) if (j[s]) { j[s].pickups ||= {}; j[s].notes ||= {}; j[s].log ||= {}; j[s].cheers ||= []; j[s].pickupGoal ??= 150; }
    j.shared ||= { stake: '', teamGoal: null };
    j.shared.monthGoals ||= {};
    data = j;
  } catch (e) {}
}
const authed = (extra) => ({ slot: auth.slot, pin: auth.pin, ...extra });
let toastTimer;
function toast(text, err) {
  const t = $('#toast'); t.textContent = text; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast' + (err ? ' err' : ''); }, err ? 4000 : 2500);
}

// ---------- Handyzeit-Berechnungen ----------
const entryDates = (u) => Object.keys(u.entries).sort();
const gainedRange = (u, from = '0000', to = '9999') => Object.entries(u.entries).filter(([d]) => d >= from && d <= to).reduce((s, [, m]) => s + (u.baselineMin - m), 0);
const gained = (u) => gainedRange(u);
function lastDays(u, n) { const t = todayStr(); return Array.from({ length: n }, (_, i) => { const d = addDays(t, i - (n - 1)); return { d, m: u.entries[d] }; }); }
function avg(u, n) { const v = lastDays(u, n).filter((x) => x.m !== undefined); return v.length ? v.reduce((s, x) => s + x.m, 0) / v.length : null; }
function avgRange(obj, from, to) { const v = Object.entries(obj).filter(([d]) => d >= from && d <= to).map(([, m]) => m); return v.length ? { avg: v.reduce((s, m) => s + m, 0) / v.length, n: v.length } : { avg: null, n: 0 }; }
function streak(u) { let t = todayStr(), n = 0; if (u.entries[t] === undefined) t = addDays(t, -1); while (u.entries[t] !== undefined && u.entries[t] <= u.goalMin) { n++; t = addDays(t, -1); } return n; }
// längste Serie aufeinanderfolgender Tage, an denen ok(datum) gilt
function maxRun(dates, ok) {
  let best = 0, cur = 0, prev = null;
  for (const d of [...dates].sort()) {
    if (!ok(d)) { cur = 0; prev = d; continue; }
    cur = prev && daysBetween(prev, d) === 1 && cur > 0 ? cur + 1 : 1; prev = d; best = Math.max(best, cur);
  }
  return best;
}
const maxGoalRun = (u) => maxRun(entryDates(u), (d) => u.entries[d] <= u.goalMin);
const maxLoggedRun = (u) => maxRun(entryDates(u), () => true);
const maxPickupRun = (u) => maxRun(Object.keys(u.pickups), (d) => u.pickups[d] <= u.pickupGoal);
function pickupAvg(u, n) { const from = addDays(todayStr(), -(n - 1)); return avgRange(u.pickups, from, todayStr()).avg; }

// ---------- Aktivitäten ----------
const logOf = (u) => u.log || {};
const daysOf = (u, id) => (logOf(u)[id] || {}).days || {};
const actTotal = (u, id) => Object.values(daysOf(u, id)).reduce((s, m) => s + m, 0);
function actSince(u, id, n) { const from = addDays(todayStr(), -(n - 1)); return Object.entries(daysOf(u, id)).filter(([d]) => d >= from).reduce((s, [, m]) => s + m, 0); }
const actLast = (u, id) => Object.keys(daysOf(u, id)).sort().pop() || null;
const investedAll = (u) => Object.keys(logOf(u)).reduce((s, id) => s + actTotal(u, id), 0);
const investedSince = (u, n) => Object.keys(logOf(u)).reduce((s, id) => s + actSince(u, id, n), 0);
function actInfo(u, id) {
  const own = u.activities.find((x) => x.id === id), cat = CATALOG.find((x) => x.id === id);
  const a = own || cat;
  return { id, name: a ? a.name : (logOf(u)[id] || {}).name || 'Aktivität', hours: a ? a.hours : null, planned: !!own, deadline: own ? own.deadline || null : null };
}
const allActIds = (u) => [...new Set([...u.activities.map((a) => a.id), ...Object.keys(logOf(u))])];
const progBar = (done, hours) => hours ? `<div class="prog"><div style="width:${Math.min(100, (done / (hours * 60)) * 100).toFixed(1)}%"></div></div>` : '';
function deadlineInfo(a, done) {
  if (!a.deadline || !a.hours) return '';
  const rest = a.hours * 60 - done;
  if (rest <= 0) return '<span class="good">Geschafft 🎉</span>';
  const left = daysBetween(todayStr(), a.deadline) + 1;
  if (left <= 0) return `<span class="bad">Ziel (${dmy(a.deadline)}) verpasst, noch ${fmt(rest)} offen</span>`;
  return `Ziel bis ${dmy(a.deadline)}: noch ${left} ${left === 1 ? 'Tag' : 'Tage'}, <b>${fmt(rest / left)} pro Tag</b> nötig`;
}

// ---------- Anfeuern ----------
const cheersFor = (from, to) => (from ? from.cheers.filter((c) => c.to === to) : []);
function cheerTarget(c, owner) {
  if (c.to === 'msg') return '';
  if (c.to.startsWith('day:')) return ` zu ${dayLabel(c.to.slice(4)) === 'heute' ? 'heute' : dayLabel(c.to.slice(4))}`;
  return ` zu „${esc(actInfo(owner, c.to.slice(4)).name)}“`;
}
function cheerLine(c, fromName, owner) {
  return `<div class="item"><b>${esc(fromName)}</b>${cheerTarget(c, owner)}: ${esc(c.e)} ${esc(c.t)} <span class="muted">· ${ago(c.at)}</span></div>`;
}

// ---------- Wochen-Challenge ----------
function weekResult(ws) {
  const we = addDays(ws, 6), res = {};
  for (const s of ['a', 'b']) res[s] = data[s] ? avgRange(data[s].entries, ws, we) : { avg: null, n: 0 };
  const finished = we < todayStr();
  const valid = res.a.n >= (finished ? 3 : 1) && res.b.n >= (finished ? 3 : 1);
  let winner = null;
  if (valid) winner = Math.abs(res.a.avg - res.b.avg) < 1 ? 'tie' : res.a.avg < res.b.avg ? 'a' : 'b';
  return { ws, we, finished, res, valid, winner };
}
function challengeHistory() {
  const all = ['a', 'b'].flatMap((s) => (data[s] ? entryDates(data[s]) : []));
  if (!all.length) return [];
  const first = weekStart(all.sort()[0]), cur = weekStart(todayStr()), out = [];
  for (let w = cur; w >= first; w = addDays(w, -7)) out.push(weekResult(w));
  return out;
}
function tally() {
  const t = { a: 0, b: 0, tie: 0 };
  for (const r of challengeHistory()) if (r.finished && r.winner) t[r.winner]++;
  return t;
}

// ---------- Abzeichen ----------
function badgesFor(slot) {
  const u = data[slot]; if (!u) return [];
  const wins = tally()[slot];
  const acts = allActIds(u).map((id) => ({ ...actInfo(u, id), done: actTotal(u, id) })).filter((a) => a.hours);
  const bestShare = acts.reduce((m, a) => Math.max(m, a.done / (a.hours * 60)), 0);
  const B = (icon, name, desc, cur, need) => ({ icon, name, desc, cur: Math.min(cur, need), need, ok: cur >= need });
  return [
    B('🌱', 'Erster Schritt', 'Den ersten Tag eingetragen', entryDates(u).length, 1),
    B('📅', 'Dranbleiber', '14 Tage am Stück eingetragen', maxLoggedRun(u), 14),
    B('🔥', '3er-Serie', '3 Tage am Stück im Ziel', maxGoalRun(u), 3),
    B('⚡', 'Wochen-Serie', '7 Tage am Stück im Ziel', maxGoalRun(u), 7),
    B('👑', 'Monats-Serie', '30 Tage am Stück im Ziel', maxGoalRun(u), 30),
    B('⏳', '10 Stunden', '10 h Lebenszeit gewonnen', Math.floor(gained(u) / 60), 10),
    B('🕰️', '50 Stunden', '50 h Lebenszeit gewonnen', Math.floor(gained(u) / 60), 50),
    B('💎', '100 Stunden', '100 h Lebenszeit gewonnen', Math.floor(gained(u) / 60), 100),
    B('🎯', 'Investor', '10 h in Aktivitäten gesteckt', Math.floor(investedAll(u) / 60), 10),
    B('🚀', 'Macher', '50 h in Aktivitäten gesteckt', Math.floor(investedAll(u) / 60), 50),
    B('🌗', 'Halbzeit', 'Eine Aktivität zur Hälfte geschafft', Math.floor(bestShare * 100), 50),
    B('🏁', 'Geschafft', 'Eine Aktivität komplett abgeschlossen', Math.floor(bestShare * 100), 100),
    B('🥇', 'Wochensieger', 'Eine Wochen-Challenge gewonnen', wins, 1),
    B('🏆', 'Seriensieger', '5 Wochen-Challenges gewonnen', wins, 5),
    B('🎡', 'Belohnung verdient', 'Ein gemeinsames Monatsziel erreicht', Object.keys(data.shared.monthGoals).filter((m) => monthGoalStatus(m).reached).length, 1),
    B('🤚', 'Finger weg', '7 Tage am Stück unter dem Pickup-Ziel', maxPickupRun(u), 7),
    B('📣', 'Motivator', '10-mal den anderen angefeuert', u.cheers.length, 10),
  ];
}

// =====================================================================
// Views
// =====================================================================
function viewLogin() {
  const slotBtn = (s) => data[s]
    ? `<button class="ghost" data-act="pick" data-slot="${s}">Ich bin ${esc(data[s].name)}</button>`
    : `<button data-act="pick" data-slot="${s}">Neu anlegen (Platz ${s === 'a' ? 1 : 2})</button>`;
  const picked = window._pick;
  let form = '';
  if (picked) {
    const isNew = !data[picked], o = data[picked === 'a' ? 'b' : 'a'];
    form = `<div class="card stack"><div>${isNew ? 'Lege dich an:' : 'Anmelden als <b>' + esc(data[picked].name) + '</b>'}</div>
      ${isNew ? '<label>Dein Name</label><input id="in-name" maxlength="30">' : ''}
      <label>PIN (mind. 4 Zeichen)</label><input id="in-pin" type="password" autocomplete="off">
      <button data-act="${isNew ? 'join' : 'login'}">${isNew ? 'Anlegen' : 'Anmelden'}</button>
      ${!isNew && o ? `<div class="muted">PIN vergessen? ${esc(o.name)} kann sie unter Profil → PIN zurücksetzen.</div>` : ''}</div>`;
  }
  return `<div class="center stack"><h2>Wer bist du?</h2>
    <p class="muted">Ihr seid zu zweit. Jeder legt sich einmal mit Name und PIN an – danach seht ihr gegenseitig eure Handyzeit.</p>
    <div class="flex">${slotBtn('a')}${slotBtn('b')}</div>${form}</div>`;
}

function personCard(slot) {
  const u = data[slot];
  if (!u) return `<div class="card ${slot}"><h3>Platz ${slot === 'a' ? 1 : 2}</h3><div class="muted">Noch nicht angelegt.</div></div>`;
  const t = todayStr(), today = u.entries[t], a7 = avg(u, 7), g = gained(u), pu = u.pickups[t];
  const days = lastDays(u, 7);
  const max = Math.max(u.baselineMin, ...days.map((x) => x.m || 0), 1);
  const bars = days.map((x) => `<div class="bar ${x.m !== undefined ? 'has' : ''}" style="height:${x.m !== undefined ? Math.max(4, (x.m / max) * 100) : 4}%" title="${dayLabel(x.d)}: ${x.m !== undefined ? fmt(x.m) : '–'}"></div>`).join('');
  const labels = days.map((x) => `<span>${WD[weekday(x.d)]}</span>`).join('');
  const mine = auth.slot === slot;
  const cheersToday = cheersFor(data[slot === 'a' ? 'b' : 'a'], 'day:' + t);
  return `<div class="card ${slot}">
    <h3><span>${esc(u.name)}${mine ? ' <span class="tag">du</span>' : ''}</span></h3>
    <div class="muted">Heute</div>
    <div class="big ${today !== undefined && today <= u.goalMin ? 'good' : ''}">${today !== undefined ? fmt(today) : '–'}</div>
    ${u.notes[t] ? `<div class="muted">„${esc(u.notes[t])}“</div>` : ''}
    <div class="bars">${bars}</div><div class="bar-labels">${labels}</div>
    <div style="margin-top:10px">
      <div class="row"><span>Ø 7 Tage</span><b>${a7 !== null ? fmt(a7) : '–'}</b></div>
      <div class="row"><span>Ausgangswert</span><b>${fmt(u.baselineMin)}</b></div>
      <div class="row"><span>Ziel / Tag</span><b>${fmt(u.goalMin)}</b></div>
      <div class="row"><span>Heute vs. Ziel</span><b class="${today === undefined ? '' : today <= u.goalMin ? 'good' : 'bad'}">${today === undefined ? '–' : (today > u.goalMin ? '+' : '') + fmt(today - u.goalMin)}</b></div>
      ${goalProgress(u, a7)}
      <div class="row"><span>Pickups heute</span><b class="${pu !== undefined ? (pu <= u.pickupGoal ? 'good' : 'bad') : ''}">${pu !== undefined ? pu : '–'} <span class="muted">/ ${u.pickupGoal}</span></b></div>
      <div class="row"><span>Gewonnen</span><b class="${g >= 0 ? 'good' : 'bad'}">${fmtLong(g)}</b></div>
      <div class="row"><span>Serie im Ziel</span><b>${streak(u)} 🔥</b></div>
      <div class="row"><span>Aktivitäten 7 T.</span><b>${fmtShort(investedSince(u, 7))}</b></div>
    </div>
    ${mine
      ? (cheersToday.length ? `<div class="muted" style="margin-top:8px">${cheersToday.map((c) => esc(c.e)).join(' ')} von ${esc(nameOf(other()))}</div>` : '')
      : `<div class="emo" style="margin-top:10px">${['👍', '🔥', '💪'].map((e) => `<button data-act="cheer" data-to="day:${t}" data-emoji="${e}" title="Anfeuern">${e}</button>`).join('')}</div>`}
  </div>`;
}

// Wie weit vom Ausgangswert Richtung Ziel (auf Basis Ø 7 Tage)
function goalProgress(u, a7) {
  const span = u.baselineMin - u.goalMin;
  if (span <= 0 || a7 === null) return '';
  const pct = Math.round(((u.baselineMin - a7) / span) * 100);
  const bar = Math.max(0, Math.min(100, pct));
  const rest = a7 - u.goalMin;
  return `<div class="row" style="display:block">
    <div style="display:flex;justify-content:space-between;gap:8px"><span>Weg zum Ziel</span><b class="${pct >= 100 ? 'good' : pct < 0 ? 'bad' : ''}">${pct} %</b></div>
    <div class="prog"><div style="width:${bar}%"></div></div>
    <div class="muted" style="font-size:11.5px">${rest > 0 ? `Ø 7 T. noch ${fmt(rest)} über dem Ziel` : 'Ø 7 T. im Ziel 🎉'}</div></div>`;
}

// ---------- Monatsziel ----------
const monthOf = (d) => d.slice(0, 7);
const monthStart = (m) => m + '-01';
const monthEnd = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).toLocaleDateString('sv-SE'); };
const monthName = (m, withYear) => new Date(m + '-15T12:00:00').toLocaleDateString('de-DE', withYear ? { month: 'long', year: 'numeric' } : { month: 'long' });
const nextMonth = (m) => monthOf(addDays(monthEnd(m), 1));
const MG_TYPES = { gained: 'Stunden zusammen gewinnen', goaldays: 'Tage im Ziel (zusammen)' };
function monthGoalStatus(m) {
  const g = data.shared.monthGoals[m]; if (!g) return null;
  const from = monthStart(m), to = monthEnd(m);
  const part = {};
  for (const s of ['a', 'b']) {
    const u = data[s];
    part[s] = !u ? 0 : g.type === 'gained'
      ? gainedRange(u, from, to) / 60
      : Object.entries(u.entries).filter(([d, v]) => d >= from && d <= to && v <= u.goalMin).length;
  }
  const done = part.a + part.b;
  const t = todayStr(), ended = to < t;
  const left = ended ? 0 : daysBetween(t < from ? from : t, to) + 1;
  return { g, m, part, done, reached: done >= g.target, ended, left, rest: Math.max(0, g.target - done) };
}
const mgUnit = (g, v) => g.type === 'gained' ? `${Math.floor(v)} h` : `${v} ${v === 1 ? 'Tag' : 'Tage'}`;

function monthGoalCard() {
  if (!data.a || !data.b) return '';
  const m = monthOf(todayStr()), st = monthGoalStatus(m);
  if (!st) return `<div class="card" style="margin-top:10px"><b>🎡 Monatsziel ${monthName(m)}</b>
    <div class="muted" style="margin-top:4px">Noch kein gemeinsames Ziel für diesen Monat. Legt eins mit Belohnung fest, z. B. zusammen ins Phantasialand.</div>
    <a href="#/einstellungen" style="color:var(--a);font-size:14px">Monatsziel festlegen →</a></div>`;
  const { g, part, done, reached, left, rest } = st;
  let info;
  if (reached) info = `<div class="good" style="font-weight:600">Geschafft! 🎉 ${g.reward ? 'Ab zur Belohnung: ' + esc(g.reward) : ''}</div>`;
  else if (g.type === 'gained') info = `Noch ${left} Tage · zusammen <b>${fmt((rest * 60) / Math.max(1, left))} pro Tag</b> unter dem Ausgangswert bleiben`;
  else info = `Noch ${left} Tage · ihr braucht noch <b>${mgUnit(g, Math.ceil(rest))} im Ziel</b>${Math.ceil(rest) > left * 2 ? ' <span class="bad">(kaum noch machbar)</span>' : ''}`;
  const pct = Math.max(0, Math.min(100, (done / g.target) * 100));
  const share = (s) => done > 0 ? Math.max(0, part[s]) / Math.max(0.0001, Math.max(0, part.a) + Math.max(0, part.b)) * pct : 0;
  return `<div class="card" style="margin-top:10px${reached ? ';border-color:var(--good)' : ''}">
    <div style="display:flex;justify-content:space-between;gap:8px"><b>🎡 Monatsziel ${monthName(m)}</b><a href="#/einstellungen" class="muted">ändern</a></div>
    ${g.reward ? `<div style="margin-top:4px">Belohnung: <b>${esc(g.reward)}</b></div>` : ''}
    <div class="muted">${MG_TYPES[g.type]}: ${mgUnit(g, g.target)}</div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:6px"><span class="big" style="font-size:22px">${mgUnit(g, Math.max(0, g.type === 'gained' ? Math.floor(done) : done))}</span><span class="muted">von ${mgUnit(g, g.target)} · ${Math.round(pct)} %</span></div>
    <div class="prog" style="display:flex;height:10px"><div style="width:${share('a').toFixed(1)}%;background:var(--a);border-radius:0"></div><div style="width:${share('b').toFixed(1)}%;background:var(--b);border-radius:0"></div></div>
    <div class="muted" style="display:flex;gap:14px;margin:2px 0 4px"><span><span class="dot-a"></span>${esc(nameOf('a'))}: ${mgUnit(g, g.type === 'gained' ? Math.floor(part.a) : part.a)}</span><span><span class="dot-b"></span>${esc(nameOf('b'))}: ${mgUnit(g, g.type === 'gained' ? Math.floor(part.b) : part.b)}</span></div>
    <div class="muted">${info}</div>
  </div>`;
}

function challengeCard() {
  if (!data.a || !data.b) return '';
  const r = weekResult(weekStart(todayStr())), tl = tally();
  const stake = data.shared.stake;
  const val = (s) => r.res[s].avg !== null ? fmt(r.res[s].avg) : '–';
  const missing = ['a', 'b'].filter((s) => r.res[s].n === 0);
  let status = missing.length === 2 ? 'Noch keine Einträge diese Woche.' : `${esc(nameOf(missing[0]))} hat diese Woche noch nichts eingetragen.`;
  if (r.valid) status = r.winner === 'tie' ? 'Gleichstand!' : `<b>${esc(nameOf(r.winner))}</b> führt mit ${fmt(Math.abs(r.res.a.avg - r.res.b.avg))} weniger pro Tag`;
  return `<div class="card section" style="margin-top:10px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><b>🏁 Wochen-Challenge</b><a href="#/erfolge" class="muted">Bilanz ${tl.a} : ${tl.b} →</a></div>
    <div class="muted">KW ${isoWeek(r.ws)} · ${dmy(r.ws)}–${dmy(r.we)} · Ø Handyzeit, weniger gewinnt</div>
    <div class="vs" style="margin-top:10px">
      <div><div class="muted"><span class="dot-a"></span>${esc(nameOf('a'))}</div><div class="big">${val('a')}</div></div>
      <div class="muted">vs</div>
      <div><div class="muted"><span class="dot-b"></span>${esc(nameOf('b'))}</div><div class="big">${val('b')}</div></div>
    </div>
    <div style="margin-top:8px;text-align:center">${status}</div>
    ${stake ? `<div class="muted" style="text-align:center;margin-top:4px">Einsatz: ${esc(stake)}</div>` : ''}
  </div>`;
}

function teamGoalCard() {
  const g = data.shared.teamGoal;
  if (!g || !data.a || !data.b) return '';
  const done = gainedRange(data.a, g.from, g.until) + gainedRange(data.b, g.from, g.until);
  const target = g.hours * 60, rest = target - done;
  const left = daysBetween(todayStr(), g.until) + 1;
  let info;
  if (rest <= 0) info = '<span class="good">Ziel erreicht 🎉</span>';
  else if (left <= 0) info = `<span class="bad">Zeit abgelaufen, ${fmt(rest)} haben gefehlt</span>`;
  else info = `Noch ${left} Tage · zusammen <b>${fmt(rest / left)} pro Tag</b> sparen`;
  return `<div class="card" style="margin-top:10px">
    <div style="display:flex;justify-content:space-between"><b>🤝 Gemeinsames Ziel</b><span class="muted">bis ${dmy(g.until)}</span></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:6px"><span class="big" style="font-size:22px">${Math.max(0, Math.floor(done / 60))} h</span><span class="muted">von ${g.hours} h</span></div>
    <div class="prog"><div style="width:${Math.max(0, Math.min(100, (done / target) * 100)).toFixed(1)}%"></div></div>
    <div class="muted" style="margin-top:4px">${info}</div>
  </div>`;
}

function viewStart() {
  const o = op(), recv = o ? o.cheers.slice(-4).reverse().filter((c) => Date.now() - new Date(c.at) < 7 * 864e5) : [];
  const hint = me().entries[todayStr()] === undefined ? `<div class="msg">Heute noch nichts eingetragen. <a href="#/eintragen" style="color:var(--a)">Jetzt eintragen →</a></div>` : '';
  return `<h2>Wir zwei</h2><div class="grid2">${personCard('a')}${personCard('b')}</div>
    ${hint}${challengeCard()}${monthGoalCard()}${teamGoalCard()}
    ${recv.length ? `<div class="card feed" style="margin-top:10px"><b>💬 Neu von ${esc(o.name)}</b>${recv.map((c) => cheerLine(c, o.name, me())).join('')}</div>` : ''}`;
}

function viewEntry() {
  const u = me(), t = todayStr();
  entryDate ||= t;
  const d = entryDate, cur = u.entries[d];
  const recent = entryDates(u).reverse().slice(0, 21).map((x) => `<div class="row" style="align-items:center">
      <span>${dayLabel(x)}${u.notes[x] ? `<br><span class="muted">„${esc(u.notes[x])}“</span>` : ''}</span>
      <span style="text-align:right;white-space:nowrap">${fmt(u.entries[x])}${u.pickups[x] !== undefined ? `<br><span class="muted">${u.pickups[x]} Pickups</span>` : ''}</span>
      <span style="white-space:nowrap"><button class="ghost small" data-act="edit-day" data-date="${x}">✎</button> <button class="ghost small" data-act="del" data-date="${x}">✕</button></span></div>`).join('');
  return `<h2>Eintragen</h2>
    <div class="card stack">
      <p class="muted" style="margin:0">Werte aus iPhone („Bildschirmzeit“) oder Android („Digitales Wohlbefinden“) ablesen. Die Pickups heißen dort „Aktivierungen“ bzw. „Entsperrungen“.</p>
      <div><label>Datum</label><input id="e-date" type="date" value="${d}" max="${t}"></div>
      <div class="flex end"><div><label>Stunden</label><input id="e-h" type="number" inputmode="numeric" min="0" max="24" value="${cur !== undefined ? Math.floor(cur / 60) : ''}" placeholder="0"></div>
      <div><label>Minuten</label><input id="e-m" type="number" inputmode="numeric" min="0" max="59" value="${cur !== undefined ? cur % 60 : ''}" placeholder="0"></div></div>
      <div><label>Pickups (Ziel: unter ${u.pickupGoal})</label><input id="e-p" type="number" inputmode="numeric" min="0" max="5000" value="${u.pickups[d] ?? ''}" placeholder="optional"></div>
      <div><label>Notiz</label><input id="e-n" maxlength="200" value="${esc(u.notes[d] || '')}" placeholder="optional, z. B. lange Zugfahrt"></div>
      <button data-act="save-entry">${cur !== undefined ? 'Aktualisieren' : 'Speichern'}</button>
    </div>
    <h2 class="section">Letzte Einträge</h2><div class="card">${recent || '<span class="muted">Noch keine Einträge.</span>'}</div>`;
}

// ---------- Statistik ----------
function weeklyChart() {
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(weekStart(todayStr()), -7 * (11 - i)));
  const series = ['a', 'b'].filter((s) => data[s]).map((s) => ({ s, name: data[s].name, color: s === 'a' ? 'var(--ca)' : 'var(--cb)', vals: weeks.map((w) => avgRange(data[s].entries, w, addDays(w, 6)).avg) }));
  const all = series.flatMap((x) => x.vals).filter((v) => v !== null);
  if (!all.length) return '<div class="muted">Noch keine Daten.</div>';
  const W = Math.round(Math.max(300, Math.min(600, (document.querySelector('#app')?.clientWidth || 600) - 40))), H = W < 450 ? 200 : 220, L = 34, R = 46, T = 12, B = 24;
  const every = W < 450 ? 3 : 2;
  const maxV = Math.max(60, ...all) * 1.1, stepH = maxV > 360 ? 120 : 60;
  const x = (i) => L + (i * (W - L - R)) / (weeks.length - 1), y = (v) => T + (1 - v / maxV) * (H - T - B);
  let g = '';
  for (let v = 0; v <= maxV; v += stepH) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v / 60} h</text>`;
  weeks.forEach((w, i) => { if ((weeks.length - 1 - i) % every === 0) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">KW ${isoWeek(w)}</text>`; });
  const lastPts = [];
  for (const sr of series) {
    let path = '', pen = false;
    sr.vals.forEach((v, i) => { if (v === null) { pen = false; return; } path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    g += `<path d="${path}" fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    sr.vals.forEach((v, i) => {
      if (v === null) return;
      g += `<g><title>${esc(sr.name)} · KW ${isoWeek(weeks[i])}: Ø ${fmt(v)}</title><circle class="hit" cx="${x(i)}" cy="${y(v)}" r="12"/><circle class="dot" cx="${x(i)}" cy="${y(v)}" r="4" fill="${sr.color}" stroke="var(--card)" stroke-width="2"/></g>`;
    });
    const li = sr.vals.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop();
    if (li !== undefined) lastPts.push({ name: sr.name, yy: y(sr.vals[li]), xx: x(li) });
  }
  // Direktlabels am Linienende, bei Überlappung auseinanderschieben
  lastPts.sort((p, q) => p.yy - q.yy);
  if (lastPts.length === 2 && lastPts[1].yy - lastPts[0].yy < 16) { const m = (lastPts[0].yy + lastPts[1].yy) / 2; lastPts[0].yy = m - 8; lastPts[1].yy = m + 8; }
  for (const p of lastPts) g += `<text class="lbl" x="${p.xx + 10}" y="${p.yy + 4}">${esc(p.name)}</text>`;
  const legend = series.map((sr) => `<span><i style="background:${sr.color}"></i>${esc(sr.name)}</span>`).join('');
  const table = `<details class="more"><summary>Als Tabelle</summary><table class="tbl"><tr><th>Woche</th>${series.map((sr) => `<th>${esc(sr.name)}</th>`).join('')}</tr>
    ${weeks.map((w, i) => `<tr><td>KW ${isoWeek(w)}</td>${series.map((sr) => `<td>${sr.vals[i] !== null ? fmt(sr.vals[i]) : '–'}</td>`).join('')}</tr>`).reverse().join('')}</table></details>`;
  return `<div class="chart"><div class="legend">${legend}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Wöchentlicher Durchschnitt der Handyzeit">${g}</svg>${table}</div>`;
}

function weekdayBlock(u, slot) {
  const from = addDays(todayStr(), -89), sums = Array(7).fill(0), cnt = Array(7).fill(0);
  for (const [d, m] of Object.entries(u.entries)) if (d >= from) { sums[weekday(d)] += m; cnt[weekday(d)]++; }
  const av = sums.map((s, i) => (cnt[i] ? s / cnt[i] : null));
  const vals = av.filter((v) => v !== null);
  if (vals.length < 2) return '<div class="muted">Sobald ein paar Wochentage eingetragen sind, siehst du hier dein Muster.</div>';
  const overall = Object.entries(u.entries).filter(([d]) => d >= from).reduce((s, [, m]) => s + m, 0) / cnt.reduce((s, n) => s + n, 0);
  const max = Math.max(...vals), min = Math.min(...vals), wi = av.indexOf(max), bi = av.indexOf(min);
  const bars = av.map((v, i) => `<div class="wbar ${slot === 'b' ? 'b' : ''} ${v === null ? 'dim' : ''}" style="height:${v === null ? 3 : Math.max(4, (v / max) * 100)}%" title="${WD_LONG[i]}: ${v === null ? 'keine Daten' : 'Ø ' + fmt(v)}">${i === wi || i === bi ? `<span>${fmtShort(v)}</span>` : ''}</div>`).join('');
  const diff = max - overall;
  return `<div class="wbars">${bars}</div><div class="bar-labels" style="gap:6px">${WD.map((d) => `<span>${d}</span>`).join('')}</div>
    <p style="margin:10px 0 0">${WD_LONG[wi]} bist du im Schnitt <b>${fmt(diff)} länger</b> am Handy als sonst. Am besten klappt es ${WD_LONG[bi].toLowerCase()} (Ø ${fmt(min)}).</p>
    <div class="muted">Basis: letzte 90 Tage</div>`;
}

function monthBlock(u) {
  const t = todayStr(), m0 = t.slice(0, 8) + '01';
  const prevEnd = addDays(m0, -1), m1 = prevEnd.slice(0, 8) + '01';
  const cur = avgRange(u.entries, m0, t), prev = avgRange(u.entries, m1, prevEnd);
  const inMonth = Object.entries(u.entries).filter(([d]) => d >= m0);
  const best = inMonth.sort((a, b) => a[1] - b[1])[0], worst = inMonth[inMonth.length - 1];
  const delta = cur.avg !== null && prev.avg !== null ? cur.avg - prev.avg : null;
  const monthName = (d) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { month: 'long' });
  return `<div class="grid2">
      <div class="card kpi"><div class="muted">Ø ${monthName(m0)}</div><div class="big">${cur.avg !== null ? fmt(cur.avg) : '–'}</div>
        ${delta !== null ? `<div class="${delta <= 0 ? 'good' : 'bad'}" style="font-size:13px">${delta <= 0 ? '▼' : '▲'} ${fmt(Math.abs(delta))} ggü. ${monthName(m1)}</div>` : `<div class="muted">${monthName(m1)}: ${prev.avg !== null ? fmt(prev.avg) : 'keine Daten'}</div>`}</div>
      <div class="card kpi"><div class="muted">Pickups Ø 7 Tage</div><div class="big">${pickupAvg(u, 7) !== null ? Math.round(pickupAvg(u, 7)) : '–'}</div>
        <div class="muted">Ziel: unter ${u.pickupGoal}</div></div>
    </div>
    ${best ? `<div class="card" style="margin-top:8px">
      <div class="row"><span>🌟 Bester Tag im Monat</span><b>${dayLabel(best[0])} · ${fmt(best[1])}</b></div>
      ${u.notes[best[0]] ? `<div class="muted">„${esc(u.notes[best[0]])}“</div>` : ''}
      ${worst && worst[0] !== best[0] ? `<div class="row"><span>🌧️ Schlechtester Tag</span><b>${dayLabel(worst[0])} · ${fmt(worst[1])}</b></div>${u.notes[worst[0]] ? `<div class="muted">„${esc(u.notes[worst[0]])}“</div>` : ''}` : ''}
      <div class="row"><span>Pickup-Ziel eingehalten (30 T.)</span><b>${Object.entries(u.pickups).filter(([d, n]) => d >= addDays(t, -29) && n <= u.pickupGoal).length} von ${Object.keys(u.pickups).filter((d) => d >= addDays(t, -29)).length} Tagen</b></div>
    </div>` : ''}`;
}

function viewStats() {
  const u = me(), o = op(), g = gained(u);
  const recent = lastDays(u, 14).filter((x) => x.m !== undefined);
  const dailySave = recent.length ? recent.reduce((s, x) => s + (u.baselineMin - x.m), 0) / recent.length : u.baselineMin - u.goalMin;
  const perYear = dailySave * 365, goalYear = (u.baselineMin - u.goalMin) * 365;
  const hours = Math.max(0, Math.floor(g / 60)), per = hours > 400 ? 5 : 1;
  const squares = Array.from({ length: Math.min(400, Math.floor(hours / per)) }, () => '<div class="sq"></div>').join('');
  const inv = investedAll(u);
  return `<h2>Statistik</h2>
    <div class="card stack">
      <div class="muted">Gewonnene Lebenszeit (Ausgangswert ${fmt(u.baselineMin)} − tatsächlich)</div>
      <div class="big ${g >= 0 ? 'good' : 'bad'}">${fmtLong(g)}</div>
      ${squares ? `<div class="raster" title="Ein Kästchen = ${per} h">${squares}</div><div class="muted">Ein Kästchen = ${per === 1 ? 'eine Stunde' : per + ' Stunden'} gewonnene Zeit</div>` : ''}
      <div class="row"><span>Ø Ersparnis (14 Tage)</span><b>${fmt(dailySave)} / Tag</b></div>
      <div class="row"><span>Hochgerechnet aufs Jahr</span><b>${Math.round(perYear / 60)} h ≈ ${(perYear / AWAKE_MIN).toFixed(1)} wache Tage</b></div>
      <div class="row"><span>Wenn du dein Ziel hältst</span><b>${Math.round(goalYear / 60)} h pro Jahr</b></div>
      <div class="row"><span>Davon in Aktivitäten investiert</span><b>${fmtLong(inv)}${g > 0 ? ` (${Math.round((inv / g) * 100)} %)` : ''}</b></div>
    </div>
    ${o ? `<div class="card" style="margin-top:8px"><div class="row"><span>${esc(o.name)} hat gewonnen</span><b class="${gained(o) >= 0 ? 'good' : 'bad'}">${fmtLong(gained(o))}</b></div></div>` : ''}
    <h2 class="section">Verlauf (Ø pro Woche)</h2><div class="card">${weeklyChart()}</div>
    <h2 class="section">Dieser Monat</h2>${monthBlock(u)}
    <h2 class="section">Dein Wochentags-Muster</h2><div class="card">${weekdayBlock(u, auth.slot)}</div>`;
}

// ---------- Aktivitäten ----------
function viewActivities() {
  const u = me(), t = todayStr();
  logDate ||= t;
  if (calcMin === null) calcMin = Math.max(15, Math.min(240, u.baselineMin - u.goalMin || 60));
  const chosen = new Set(u.activities.map((a) => a.id));
  const own = u.activities.filter((a) => !CATALOG.some((c) => c.id === a.id));
  const row = (a) => {
    const weeks = (a.hours * 60) / calcMin / 7;
    const when = weeks < 1 ? `${Math.max(1, Math.ceil((a.hours * 60) / calcMin))} Tage` : `${weeks.toFixed(1)} Wochen`;
    return `<div class="act"><input type="checkbox" data-act="toggle" data-id="${esc(a.id)}" ${chosen.has(a.id) ? 'checked' : ''}>
      <div class="info"><div>${esc(a.name)}</div><div class="muted">ca. ${a.hours} h Aufwand</div></div>
      <div class="when">${when}</div></div>`;
  };
  const group = (id, name, items, extra = '') => {
    const n = items.filter((a) => chosen.has(a.id)).length;
    return `<details class="cat" data-cat="${id}" ${openCats.has(id) ? 'open' : ''}>
      <summary><span>${name}</span><span class="muted">${n ? n + ' gewählt · ' : ''}${items.length}</span></summary>
      <div class="cat-body">${items.map(row).join('') || '<div class="muted" style="padding:8px 0">Noch keine eigenen Aktivitäten.</div>'}${extra}</div></details>`;
  };
  const ownForm = `<div class="stack" style="padding:10px 0 4px;border-top:1px solid var(--line)">
      <div class="flex"><input id="c-name" placeholder="z. B. Podcast starten" maxlength="60"><input id="c-h" type="number" min="1" placeholder="Stunden"></div>
      <button class="ghost" data-act="add-custom">Eigene Aktivität hinzufügen</button></div>`;
  const rows = CATEGORIES.map((c) => group(c.id, c.name, c.items)).join('') + group('eigene', '⭐ Eigene Aktivitäten', own, ownForm);
  const picked = u.activities.reduce((s, a) => s + a.hours, 0);

  const plan = allActIds(u).map((id) => actInfo(u, id)).filter((a) => a.planned || actTotal(u, a.id) > 0);
  const planHtml = plan.length ? plan.map((a) => {
    const done = actTotal(u, a.id), onDay = daysOf(u, a.id)[logDate];
    const cheers = cheersFor(op(), 'act:' + a.id);
    return `<div class="act" style="display:block">
      <div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(a.name)}${a.planned ? '' : ' <span class="tag">nicht mehr im Plan</span>'}</span>
        <span class="muted">${fmt(done)}${a.hours ? ' von ' + a.hours + ' h' : ''}</span></div>
      ${progBar(done, a.hours)}
      ${a.deadline ? `<div class="muted">${deadlineInfo(a, done)}</div>` : ''}
      ${cheers.length ? `<div class="muted">${cheers.slice(-6).map((c) => esc(c.e)).join(' ')} von ${esc(nameOf(other()))}${cheers.filter((c) => c.t).slice(-1).map((c) => ` · „${esc(c.t)}“`).join('')}</div>` : ''}
      <div class="logrow"><input type="number" inputmode="numeric" min="1" max="1440" placeholder="Min." data-log-input="${esc(a.id)}">
        <button class="small" data-act="log-add" data-id="${esc(a.id)}">+ buchen</button>
        ${onDay !== undefined ? `<span class="muted">${dayLabel(logDate)}: ${fmt(onDay)}</span> <button class="ghost small" data-act="log-clear" data-id="${esc(a.id)}">✕</button>` : ''}
      </div>
      ${a.planned && a.hours ? `<div class="logrow"><span class="muted">Zieldatum:</span><input type="date" style="width:auto" min="${t}" value="${a.deadline || ''}" data-deadline="${esc(a.id)}">${a.deadline ? `<button class="ghost small" data-act="deadline-clear" data-id="${esc(a.id)}">✕</button>` : ''}</div>` : ''}
    </div>`;
  }).join('') : '<span class="muted">Hake unten Aktivitäten an, dann kannst du hier Zeit darauf buchen.</span>';

  return `<h2>Mein Plan</h2>
    ${plan.length ? `<div class="inline" style="margin:0 2px 8px"><span class="muted">Buchen für</span><input id="log-date" type="date" value="${logDate}" max="${t}">${logDate !== t ? `<button class="ghost small" data-act="log-today">heute</button>` : ''}</div>` : ''}
    <div class="card">${planHtml}</div>
    <h2 class="section">Was könnte ich stattdessen tun?</h2>
    <div class="card stack">
      <label style="margin-top:0">Täglich gesparte Zeit: <b>${fmt(calcMin)}</b></label>
      <input id="calc" type="range" min="15" max="240" step="15" value="${calcMin}">
      <div class="muted">Pro Jahr sind das ca. <b>${Math.round((calcMin * 365) / 60)} h</b>. Mein Plan (angehakt): ${Math.round(picked)} h = ca. ${((picked * 60) / calcMin / 7).toFixed(1)} Wochen.</div>
    </div>
    <div style="margin-top:10px">${rows}</div>
    <p class="muted">Aufwände sind grobe Richtwerte und je nach Person sehr unterschiedlich.</p>`;
}

// ---------- Der andere ----------
function viewPartner() {
  const o = op(), u = me();
  if (!o) return `<h2>Der andere</h2><div class="card muted">Platz ${other() === 'a' ? 1 : 2} ist noch nicht angelegt.</div>`;
  const items = allActIds(o).map((id) => ({ ...actInfo(o, id), total: actTotal(o, id), week: actSince(o, id, 7), last: actLast(o, id) }))
    .sort((x, y) => y.week - x.week || (y.last || '').localeCompare(x.last || '') || y.total - x.total);
  const list = items.length ? items.map((a) => `<div class="act" style="display:block">
      <div style="display:flex;justify-content:space-between;gap:8px"><span>${esc(a.name)} ${a.week > 0 ? '<span class="pill">aktiv</span>' : ''}${a.planned ? '' : ' <span class="tag">nicht mehr im Plan</span>'}</span>
        <span class="muted">${fmt(a.total)}${a.hours ? ' von ' + a.hours + ' h' : ''}</span></div>
      ${progBar(a.total, a.hours)}
      <div class="muted">Letzte 7 Tage: ${fmt(a.week)} · zuletzt: ${a.last ? dayLabel(a.last) : '–'}</div>
      ${a.deadline ? `<div class="muted">${deadlineInfo(a, a.total)}</div>` : ''}
      <div class="emo" style="margin-top:8px">${['👍', '💪', '🔥', '👏'].map((e) => `<button data-act="cheer" data-to="act:${esc(a.id)}" data-emoji="${e}">${e}</button>`).join('')}</div>
    </div>`).join('') : '<span class="muted">Noch keine Aktivitäten geplant.</span>';
  // Verlauf in beide Richtungen
  const feed = [...o.cheers.map((c) => ({ c, from: o.name, owner: u })), ...u.cheers.map((c) => ({ c, from: u.name, owner: o }))]
    .sort((x, y) => y.c.at.localeCompare(x.c.at)).slice(0, 12)
    .map(({ c, from, owner }) => cheerLine(c, from, owner)).join('');
  return `<h2>Woran arbeitet ${esc(o.name)}?</h2>
    <div class="grid2">
      <div class="card"><div class="muted">Investiert (7 Tage)</div><div class="big">${fmt(investedSince(o, 7))}</div></div>
      <div class="card"><div class="muted">Investiert gesamt</div><div class="big">${fmtLong(investedAll(o))}</div></div>
    </div>
    <div class="card" style="margin-top:10px">${list}</div>
    <h2 class="section">Nachricht an ${esc(o.name)}</h2>
    <div class="card stack">
      <div class="flex"><input id="msg-text" maxlength="140" placeholder="z. B. Stark heute, weiter so!"><button data-act="send-msg" style="flex:0 0 auto">Senden</button></div>
      ${feed ? `<div class="feed">${feed}</div>` : '<div class="muted">Noch keine Nachrichten.</div>'}
    </div>`;
}

// ---------- Erfolge ----------
function viewAwards() {
  const hist = challengeHistory(), tl = tally();
  const weeks = hist.map((r) => {
    const v = (s) => r.res[s].avg !== null ? fmtShort(r.res[s].avg) : '–';
    const result = !r.finished ? '<span class="muted">läuft</span>' : !r.valid ? '<span class="muted">keine Wertung</span>' : r.winner === 'tie' ? 'Unentschieden' : `🏆 ${esc(nameOf(r.winner))}`;
    return `<div class="week"><span>KW ${isoWeek(r.ws)}<br><span class="muted">${dmy(r.ws)}–${dmy(r.we)}</span></span>
      <span style="text-align:center"><span class="dot-a"></span>${v('a')}<br><span class="dot-b"></span>${v('b')}</span><span style="text-align:right">${result}</span></div>`;
  }).join('');
  const badgeGrid = (slot) => badgesFor(slot).map((b) => `<div class="badge ${b.ok ? '' : 'locked'}" title="${esc(b.desc)}">
      <div class="ic">${b.icon}</div><b>${esc(b.name)}</b><div class="muted">${esc(b.desc)}</div>
      ${b.ok ? '' : `<div class="prog"><div style="width:${((b.cur / b.need) * 100).toFixed(0)}%"></div></div><div class="muted">${b.cur} / ${b.need}</div>`}</div>`).join('');
  const myB = badgesFor(auth.slot), oB = badgesFor(other());
  return `<h2>Wochen-Challenge</h2>
    <div class="card">
      <div class="vs"><div><div class="muted"><span class="dot-a"></span>${esc(nameOf('a'))}</div><div class="big">${tl.a}</div></div>
        <div class="muted">Siege${tl.tie ? `<br>${tl.tie}× unentschieden` : ''}</div>
        <div><div class="muted"><span class="dot-b"></span>${esc(nameOf('b'))}</div><div class="big">${tl.b}</div></div></div>
      ${data.shared.stake ? `<div class="muted" style="text-align:center;margin-top:6px">Einsatz pro Woche: ${esc(data.shared.stake)}</div>` : ''}
      <div class="muted" style="text-align:center;margin-top:4px">Weniger Ø Handyzeit (Mo–So) gewinnt. Gewertet wird ab 3 eingetragenen Tagen pro Person.</div>
    </div>
    <div class="card" style="margin-top:8px">${weeks || '<span class="muted">Noch keine Wochen.</span>'}</div>
    ${(() => {
      const ms = Object.keys(data.shared.monthGoals).sort().reverse().filter((m) => m <= monthOf(todayStr()));
      if (!ms.length) return '';
      return `<h2 class="section">Monatsziele</h2><div class="card">${ms.map((m) => {
        const st = monthGoalStatus(m);
        const res = st.reached ? '<span class="good">✓ geschafft</span>' : st.ended ? '<span class="bad">✗ verpasst</span>' : '<span class="muted">läuft</span>';
        return `<div class="week"><span>${monthName(m, true)}<br><span class="muted">${esc(st.g.reward || 'ohne Belohnung')}</span></span>
          <span style="text-align:right">${mgUnit(st.g, st.g.type === 'gained' ? Math.floor(Math.max(0, st.done)) : st.done)} / ${mgUnit(st.g, st.g.target)}<br>${res}</span></div>`;
      }).join('')}</div>`;
    })()}
    <h2 class="section">Deine Abzeichen <span class="muted">${myB.filter((b) => b.ok).length} / ${myB.length}</span></h2>
    <div class="badges">${badgeGrid(auth.slot)}</div>
    ${op() ? `<h2 class="section">${esc(op().name)}s Abzeichen <span class="muted">${oB.filter((b) => b.ok).length} / ${oB.length}</span></h2>
    <div class="badges">${oB.filter((b) => b.ok).map((b) => `<div class="badge"><div class="ic">${b.icon}</div><b>${esc(b.name)}</b></div>`).join('') || '<span class="muted">Noch keine.</span>'}</div>` : ''}`;
}

// ---------- Profil / Einstellungen ----------
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function viewSettings() {
  const u = me(), o = op(), sh = data.shared, tg = sh.teamGoal;
  const hour = u.reminderHour ?? 21;
  const hourOpts = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === hour ? 'selected' : ''}>${String(h).padStart(2, '0')}:00 Uhr</option>`).join('');
  let pushBlock;
  if (!pushSupported()) {
    pushBlock = isIOS() && !isStandalone()
      ? '<div class="muted">Auf dem iPhone geht das nur, wenn die Seite installiert ist: In Safari auf Teilen → „Zum Home-Bildschirm“, dann die App von dort öffnen und hier aktivieren.</div>'
      : '<div class="muted">Dieser Browser unterstützt keine Benachrichtigungen.</div>';
  } else {
    pushBlock = `<div class="muted">Wenn du bis zur gewählten Uhrzeit noch nichts eingetragen hast, bekommst du eine Benachrichtigung.</div>
      <div><label>Uhrzeit</label><select id="r-hour">${hourOpts}</select></div>
      ${u.reminderHour !== null && u.reminderHour !== undefined
        ? `<div class="good">✓ Aktiv um ${String(u.reminderHour).padStart(2, '0')}:00 Uhr</div>
           <div class="flex"><button class="ghost" data-act="push-on">Uhrzeit speichern</button><button class="ghost" data-act="push-test">Test senden</button></div>
           <button class="ghost" data-act="push-off">Erinnerung ausschalten</button>`
        : `<button data-act="push-on">Erinnerung einschalten</button>`}`;
  }
  return `<h2>Profil</h2><div class="card stack">
    <div><label style="margin-top:0">Name</label><input id="s-name" value="${esc(u.name)}" maxlength="30"></div>
    <div><label>Ausgangswert: Minuten pro Tag, die du bisher am Handy warst</label><input id="s-base" type="number" min="0" max="1440" value="${u.baselineMin}"></div>
    <div><label>Ziel: Minuten pro Tag</label><input id="s-goal" type="number" min="0" max="1440" value="${u.goalMin}"></div>
    <div><label>Pickup-Ziel: höchstens so oft am Tag entsperren</label><input id="s-pick" type="number" min="0" max="5000" value="${u.pickupGoal}"></div>
    <button data-act="save-settings">Speichern</button></div>

    <h2 class="section">Gemeinsam</h2><div class="card stack">
    <div><label style="margin-top:0">Einsatz der Wochen-Challenge</label><input id="sh-stake" maxlength="80" value="${esc(sh.stake || '')}" placeholder="z. B. Verlierer gibt einen Kaffee aus"></div>
    <div class="flex end"><div><label>Teamziel: Stunden zusammen sparen</label><input id="tg-h" type="number" min="1" value="${tg ? tg.hours : ''}" placeholder="z. B. 100"></div>
    <div><label>bis</label><input id="tg-until" type="date" min="${todayStr()}" value="${tg ? tg.until : ''}"></div></div>
    ${tg ? `<div class="muted">Läuft seit ${dmy(tg.from)}. Beim Speichern bleibt der Start gleich.</div>` : ''}
    <div class="flex"><button data-act="save-shared">Speichern</button>${tg ? '<button class="ghost" data-act="del-teamgoal">Teamziel löschen</button>' : ''}</div></div>

    <h2 class="section">Monatsziel mit Belohnung</h2><div class="card stack">
      ${(() => {
        const cur = monthOf(todayStr()); mgMonth ||= cur;
        const saved = data.shared.monthGoals[mgMonth], g = mgDraft ? { ...saved, ...mgDraft } : saved;
        const opts = [cur, nextMonth(cur)].map((m) => `<option value="${m}" ${m === mgMonth ? 'selected' : ''}>${monthName(m, true)}${data.shared.monthGoals[m] ? ' ✓' : ''}</option>`).join('');
        const type = g ? g.type : 'gained';
        return `<div class="muted">Ein Ziel für euch beide zusammen. Wenn ihr es schafft, gibt's die Belohnung.</div>
        <div><label>Monat</label><select id="mg-month">${opts}</select></div>
        <div><label>Zielart</label><select id="mg-type">${Object.entries(MG_TYPES).map(([k, v]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div><label>Ziel (${type === 'gained' ? 'Stunden zusammen' : 'Tage im Ziel, zusammengezählt'})</label><input id="mg-target" type="number" inputmode="numeric" min="1" value="${g ? g.target : ''}" placeholder="${type === 'gained' ? 'z. B. 40' : 'z. B. 30'}"></div>
        <div><label>Belohnung</label><input id="mg-reward" maxlength="80" value="${esc(g ? g.reward : '')}" placeholder="z. B. Zusammen ins Phantasialand"></div>
        <div class="muted">${type === 'gained' ? 'Gezählt wird die gewonnene Zeit gegenüber eurem Ausgangswert, beide zusammen.' : 'Gezählt wird jeder Tag, an dem jemand unter seinem Tagesziel bleibt. Bei 31 Tagen sind zusammen höchstens 62 möglich.'}</div>
        <div class="flex"><button data-act="save-mg">Speichern</button>${saved ? '<button class="ghost" data-act="del-mg">Löschen</button>' : ''}</div>`;
      })()}
    </div>

    <h2 class="section">Erinnerung am Abend</h2><div class="card stack">${pushBlock}</div>

    <h2 class="section">Daten exportieren</h2><div class="card stack">
      <div class="muted">CSV-Dateien, z. B. für Excel. Getrennt mit Semikolon.</div>
      <div class="flex"><button class="ghost" data-act="csv-days">Tage (Handyzeit, Pickups, Notizen)</button><button class="ghost" data-act="csv-acts">Aktivitäten-Buchungen</button></div>
    </div>

    <h2 class="section">PIN</h2>
    <div class="card stack">
      <div><label style="margin-top:0">Eigene PIN ändern: neue PIN (mind. 4 Zeichen)</label><input id="p-new" type="password" autocomplete="new-password"></div>
      <button class="ghost" data-act="change-pin">PIN ändern</button>
    </div>
    ${o ? `<div class="card stack" style="margin-top:10px">
      <div class="muted">${esc(o.name)} hat die PIN vergessen? Hier eine neue PIN setzen und Bescheid sagen. Danach kann ${esc(o.name)} sie selbst wieder ändern.</div>
      <div><label>Neue PIN für ${esc(o.name)}</label><input id="p-partner" type="password" autocomplete="off"></div>
      <button class="ghost" data-act="reset-partner">PIN von ${esc(o.name)} zurücksetzen</button>
    </div>` : ''}
    <div class="section"><button class="ghost" data-act="logout" style="width:100%">Abmelden</button></div>`;
}

// ---------- Push ----------
async function enablePush() {
  const hour = parseInt($('#r-hour').value, 10);
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Benachrichtigungen wurden nicht erlaubt');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { publicKey } = await (await fetch('/api/push-key')).json();
    const raw = atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((publicKey.length + 3) % 4));
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
  }
  await post('push-subscribe', authed({ subscription: sub.toJSON(), hour }));
  toast(`Erinnerung um ${String(hour).padStart(2, '0')}:00 Uhr aktiv ✓`);
}
async function disablePush() {
  if (pushSupported()) {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && (await reg.pushManager.getSubscription());
    if (sub) await sub.unsubscribe();
  }
  await post('push-unsubscribe', authed({}));
  toast('Erinnerung ausgeschaltet');
}

// ---------- CSV ----------
function downloadCsv(name, rows) {
  const q = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csvDays() {
  const u = me();
  const dates = [...new Set([...Object.keys(u.entries), ...Object.keys(u.pickups), ...Object.keys(u.notes)])].sort();
  const actOn = (d) => Object.keys(logOf(u)).reduce((s, id) => s + (daysOf(u, id)[d] || 0), 0);
  downloadCsv(`handyzeit-${u.name}-tage.csv`, [['Datum', 'Handyzeit (min)', 'Gewonnen (min)', 'Pickups', 'Aktivitäten (min)', 'Notiz'],
    ...dates.map((d) => [d, u.entries[d] ?? '', u.entries[d] !== undefined ? u.baselineMin - u.entries[d] : '', u.pickups[d] ?? '', actOn(d) || '', u.notes[d] || ''])]);
}
function csvActs() {
  const u = me(), rows = [];
  for (const id of Object.keys(logOf(u))) for (const [d, m] of Object.entries(daysOf(u, id))) rows.push([d, actInfo(u, id).name, m]);
  rows.sort((x, y) => x[0].localeCompare(y[0]));
  downloadCsv(`handyzeit-${u.name}-aktivitaeten.csv`, [['Datum', 'Aktivität', 'Minuten'], ...rows]);
}

// =====================================================================
// Rendering & Routing
// =====================================================================
const ICONS = {
  '': '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  eintragen: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  statistik: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  aktivitaeten: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  partner: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2c2 .7 3.5 2.7 3.5 5.8"/>',
  erfolge: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
};
const ROUTES = {
  '': ['Start', 'Start', viewStart],
  eintragen: ['Eintragen', 'Eintragen', viewEntry],
  statistik: ['Statistik', 'Statistik', viewStats],
  aktivitaeten: ['Aktivitäten', 'Aktivitäten', viewActivities],
  partner: [null, null, viewPartner],
  erfolge: ['Erfolge', 'Erfolge', viewAwards],
  einstellungen: ['Profil', null, viewSettings],
};
const ALIAS = { lebenszeit: 'statistik' };
const partnerName = () => (op() ? op().name : 'Der andere');
const route = () => { const r = location.hash.replace(/^#\/?/, '') || ''; return ALIAS[r] || r; };

function render() {
  if (!auth || !data[auth.slot]) {
    $('#nav').innerHTML = ''; $('#tabbar').innerHTML = ''; $('#gear').hidden = true;
    $('#app').innerHTML = viewLogin(); return;
  }
  const r = route(), cur = ROUTES[r] ? r : '';
  $('#gear').hidden = false;
  $('#nav').innerHTML = Object.entries(ROUTES).map(([k, [label]]) => `<a href="#/${k}" class="${k === cur ? 'active' : ''}">${esc(label || partnerName())}</a>`).join('');
  $('#tabbar').innerHTML = Object.entries(ROUTES).filter(([k]) => ICONS[k] !== undefined)
    .map(([k, [, short]]) => `<a href="#/${k}" class="${k === cur ? 'active' : ''}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg><span>${esc(short || partnerName())}</span></a>`).join('');
  // Eingaben nicht beim Hintergrund-Sync überschreiben
  const ae = document.activeElement;
  if (window._syncing && ae && /INPUT|SELECT/.test(ae.tagName) && ae.type !== 'checkbox') return;
  const openDetails = [...document.querySelectorAll('details.more[open]')].length;
  $('#app').innerHTML = ROUTES[cur][2]();
  if (openDetails) document.querySelectorAll('details.more').forEach((d) => (d.open = true));
}

async function guarded(fn) {
  try { await fn(); } catch (e) { toast(e.message, true); }
  await refresh(); render();
}

// ---------- Events ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  const saveAuth = (slot, pin) => { auth = { slot, pin }; localStorage.setItem('ht_auth', JSON.stringify(auth)); };

  if (act === 'pick') { window._pick = el.dataset.slot; render(); }
  if (act === 'join') guarded(async () => { const slot = window._pick, pin = $('#in-pin').value; await post('join', { slot, name: $('#in-name').value, pin }); saveAuth(slot, pin); });
  if (act === 'login') guarded(async () => { const slot = window._pick, pin = $('#in-pin').value; await post('login', { slot, pin }); saveAuth(slot, pin); });
  if (act === 'logout') { localStorage.removeItem('ht_auth'); auth = null; window._pick = null; render(); }

  if (act === 'save-entry') guarded(async () => {
    const h = $('#e-h').value, m = $('#e-m').value, p = $('#e-p').value;
    const body = { date: $('#e-date').value, note: $('#e-n').value, pickups: p === '' ? null : parseInt(p, 10) };
    if (h !== '' || m !== '') body.minutes = (parseInt(h, 10) || 0) * 60 + (parseInt(m, 10) || 0);
    else if (me().entries[body.date] === undefined) throw new Error('Bitte die Handyzeit eintragen');
    await post('entry', authed(body));
    toast(`${dayLabel(body.date) === 'heute' ? 'Heute' : dayLabel(body.date)} gespeichert ✓`);
  });
  if (act === 'edit-day') { entryDate = el.dataset.date; render(); window.scrollTo(0, 0); }
  if (act === 'del') guarded(async () => { await post('entry', authed({ date: el.dataset.date, clear: true })); toast('Eintrag gelöscht'); });

  if (act === 'save-settings') guarded(async () => {
    await post('settings', authed({ patch: { name: $('#s-name').value, baselineMin: parseInt($('#s-base').value, 10), goalMin: parseInt($('#s-goal').value, 10), pickupGoal: parseInt($('#s-pick').value, 10) } }));
    toast('Gespeichert ✓');
  });
  if (act === 'save-shared') guarded(async () => {
    const patch = { stake: $('#sh-stake').value };
    const h = parseFloat($('#tg-h').value), until = $('#tg-until').value;
    if (h > 0 || until) {
      if (!(h > 0) || !until) throw new Error('Für das Teamziel Stunden und Datum angeben');
      const old = data.shared.teamGoal;
      patch.teamGoal = { hours: h, until, from: old ? old.from : todayStr() };
    }
    await post('shared', authed({ patch }));
    toast('Gespeichert ✓');
  });
  if (act === 'save-mg') guarded(async () => {
    const target = parseInt($('#mg-target').value, 10);
    if (!(target > 0)) throw new Error('Bitte ein Ziel eingeben');
    await post('shared', authed({ patch: { monthGoal: { month: mgMonth, type: $('#mg-type').value, target, reward: $('#mg-reward').value } } }));
    mgDraft = null;
    toast(`Monatsziel ${monthName(mgMonth)} gespeichert ✓`);
  });
  if (act === 'del-mg') guarded(async () => { await post('shared', authed({ patch: { monthGoal: { month: mgMonth, delete: true } } })); mgDraft = null; toast('Monatsziel gelöscht'); });
  if (act === 'del-teamgoal') guarded(async () => { await post('shared', authed({ patch: { teamGoal: null } })); toast('Teamziel gelöscht'); });

  if (act === 'change-pin') guarded(async () => { const newPin = $('#p-new').value; await post('change-pin', authed({ newPin })); saveAuth(auth.slot, newPin); toast('PIN geändert ✓'); });
  if (act === 'reset-partner') guarded(async () => { await post('reset-partner', authed({ newPin: $('#p-partner').value })); toast('PIN zurückgesetzt ✓'); });

  if (act === 'add-custom') guarded(async () => {
    const name = $('#c-name').value.trim(), hours = parseFloat($('#c-h').value);
    if (!name || !(hours > 0)) throw new Error('Name und Stunden angeben');
    openCats.add('eigene');
    await post('settings', authed({ patch: { activities: [...me().activities, { id: 'c' + Date.now(), name, hours }] } }));
  });
  if (act === 'log-add') guarded(async () => {
    const id = el.dataset.id, u = me();
    const add = parseInt(document.querySelector(`[data-log-input="${CSS.escape(id)}"]`).value, 10);
    if (!(add > 0)) throw new Error('Bitte Minuten eingeben');
    const cur = daysOf(u, id)[logDate] || 0;
    await post('log', authed({ activityId: id, name: actInfo(u, id).name, date: logDate, minutes: Math.min(1440, cur + add) }));
    toast(`${fmt(add)} auf „${actInfo(u, id).name}“ gebucht (${dayLabel(logDate)}) ✓`);
  });
  if (act === 'log-clear') guarded(() => post('log', authed({ activityId: el.dataset.id, date: logDate, minutes: null })));
  if (act === 'log-today') { logDate = todayStr(); render(); }
  if (act === 'deadline-clear') guarded(() => setDeadline(el.dataset.id, null));

  if (act === 'cheer') guarded(async () => { await post('cheer', authed({ to: el.dataset.to, emoji: el.dataset.emoji })); toast(`${el.dataset.emoji} an ${partnerName()} geschickt`); });
  if (act === 'send-msg') guarded(async () => {
    const text = $('#msg-text').value.trim();
    if (!text) throw new Error('Nachricht ist leer');
    await post('cheer', authed({ to: 'msg', text, emoji: '💬' }));
    toast('Nachricht gesendet ✓');
  });

  if (act === 'push-on') guarded(enablePush);
  if (act === 'push-off') guarded(disablePush);
  if (act === 'push-test') guarded(async () => { await post('push-test', authed({})); toast('Test-Benachrichtigung gesendet'); });
  if (act === 'csv-days') csvDays();
  if (act === 'csv-acts') csvActs();
});

function setDeadline(id, deadline) {
  const list = me().activities.map((a) => {
    if (a.id !== id) return a;
    const n = { ...a }; if (deadline) n.deadline = deadline; else delete n.deadline; return n;
  });
  return post('settings', authed({ patch: { activities: list } }));
}

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.act === 'toggle') {
    const u = me(), id = el.dataset.id;
    const item = [...u.activities, ...CATALOG].find((a) => a.id === id);
    const list = el.checked ? [...u.activities.filter((a) => a.id !== id), { id: item.id, name: item.name, hours: item.hours }] : u.activities.filter((a) => a.id !== id);
    guarded(() => post('settings', authed({ patch: { activities: list } })));
  }
  if (el.id === 'e-date' && el.value) { entryDate = el.value; render(); }
  if (el.id === 'log-date' && el.value) { logDate = el.value; render(); }
  if (el.id === 'mg-month') { mgMonth = el.value; mgDraft = null; render(); }
  if (el.id === 'mg-type') { mgDraft = { type: el.value, target: $('#mg-target').value, reward: $('#mg-reward').value }; render(); }
  if (el.dataset && el.dataset.deadline !== undefined && el.value) {
    guarded(async () => { await setDeadline(el.dataset.deadline, el.value); toast('Zieldatum gespeichert ✓'); });
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'calc') { calcMin = parseInt(ev.target.value, 10); const v = ev.target.value; $('#app').innerHTML = viewActivities(); const r = $('#calc'); r.focus(); r.value = v; }
});
document.addEventListener('toggle', (ev) => {
  const d = ev.target; if (!d.dataset || !d.dataset.cat) return;
  if (d.open) openCats.add(d.dataset.cat); else openCats.delete(d.dataset.cat);
}, true);
let resizeT; window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (route() === 'statistik') render(); }, 200); });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

// ---------- Start + Sync ----------
(async function init() {
  await refresh();
  if (auth && !data[auth.slot]) { auth = null; localStorage.removeItem('ht_auth'); }
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  setInterval(async () => { window._syncing = true; await refresh(); render(); window._syncing = false; }, 30000);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden) { await refresh(); render(); } });
})();
