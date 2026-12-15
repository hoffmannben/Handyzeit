// API für /api/*
// Speicher: Workers KV (Binding "PHONE_KV")
//   user:a / user:b  – je Person (jeder schreibt nur seinen eigenen Key)
//   shared           – Gemeinsames: Einsatz der Wochen-Challenge, Teamziel
//   vapid            – Schlüssel für Push-Benachrichtigungen

import { getVapid, sendPush } from './push.js';

const SLOTS = ['a', 'b'];
const TZ = 'Europe/Berlin';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const randomSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));

const load = async (env, slot) => {
  const raw = await env.PHONE_KV.get('user:' + slot);
  return raw ? JSON.parse(raw) : null;
};
const save = (env, slot, user) => env.PHONE_KV.put('user:' + slot, JSON.stringify(user));
const loadShared = async (env) => JSON.parse((await env.PHONE_KV.get('shared')) || '{"stake":"","teamGoal":null}');

// Nur diese Felder sind für die andere Person sichtbar (kein PIN-Hash, kein Push-Abo)
const pub = (u) =>
  u && {
    name: u.name,
    baselineMin: u.baselineMin,
    goalMin: u.goalMin,
    pickupGoal: u.pickupGoal ?? 150,
    entries: u.entries || {},
    pickups: u.pickups || {},
    notes: u.notes || {},
    activities: u.activities || [],
    log: u.log || {},
    cheers: u.cheers || [],
    reminderHour: u.push ? u.push.hour : null,
  };

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const cleanStr = (s, max) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

export const berlinDate = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: TZ });
export const berlinHour = (d = new Date()) => Number(d.toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false })) % 24;

async function authenticate(env, body) {
  const { slot, pin } = body || {};
  if (!SLOTS.includes(slot) || typeof pin !== 'string') return null;
  const user = await load(env, slot);
  if (!user) return null;
  const check = await sha(user.salt + pin);
  return check === user.pinHash ? user : null;
}

export async function onRequest({ request, env, params }) {
  if (!env.PHONE_KV) return json({ error: 'KV-Binding PHONE_KV fehlt' }, 500);

  const action = Array.isArray(params.path) ? params.path.join('/') : params.path || '';

  try {
    // ---- Lesen ----
    if (request.method === 'GET' && action === 'state') {
      const [a, b] = await Promise.all(SLOTS.map((s) => load(env, s)));
      return json({ a: pub(a), b: pub(b), shared: await loadShared(env) });
    }
    if (request.method === 'GET' && action === 'push-key') {
      return json({ publicKey: (await getVapid(env)).publicKey });
    }

    if (request.method !== 'POST') return json({ error: 'Nicht erlaubt' }, 405);
    const body = await request.json().catch(() => null);
    if (!body) return json({ error: 'Ungültiger Body' }, 400);

    // ---- Platz belegen ----
    if (action === 'join') {
      const { slot, pin } = body;
      const name = cleanStr(body.name, 30);
      if (!SLOTS.includes(slot)) return json({ error: 'Ungültiger Platz' }, 400);
      if (!name) return json({ error: 'Bitte einen Namen angeben' }, 400);
      if (typeof pin !== 'string' || pin.length < 4 || pin.length > 64)
        return json({ error: 'PIN muss mindestens 4 Zeichen haben' }, 400);
      if (await load(env, slot)) return json({ error: 'Dieser Platz ist schon vergeben' }, 409);
      const salt = randomSalt();
      await save(env, slot, {
        name, salt, pinHash: await sha(salt + pin),
        baselineMin: 240, goalMin: 120, pickupGoal: 150,
        entries: {}, pickups: {}, notes: {}, activities: [], log: {}, cheers: [],
      });
      return json({ ok: true });
    }

    // ---- Alles ab hier braucht PIN ----
    const user = await authenticate(env, body);
    if (!user) return json({ error: 'PIN falsch' }, 401);
    const slot = body.slot;
    user.pickups = user.pickups || {};
    user.notes = user.notes || {};
    user.log = user.log || {};
    user.cheers = user.cheers || [];

    if (action === 'login') return json({ ok: true });

    // Tageseintrag: Handyzeit, Pickups, Notiz (jedes Feld optional; clear löscht den ganzen Tag)
    if (action === 'entry') {
      const { date, minutes, pickups, note, clear } = body;
      if (!isDate(date)) return json({ error: 'Ungültiges Datum' }, 400);
      if (clear || minutes === null) {
        delete user.entries[date]; delete user.pickups[date]; delete user.notes[date];
      } else {
        if (minutes !== undefined) {
          if (!isInt(minutes, 0, 1440)) return json({ error: 'Minuten müssen zwischen 0 und 1440 liegen' }, 400);
          user.entries[date] = minutes;
        }
        if (pickups !== undefined) {
          if (pickups === null || pickups === '') delete user.pickups[date];
          else if (!isInt(pickups, 0, 5000)) return json({ error: 'Pickups müssen zwischen 0 und 5000 liegen' }, 400);
          else user.pickups[date] = pickups;
        }
        if (note !== undefined) {
          const n = cleanStr(note, 200);
          if (n) user.notes[date] = n; else delete user.notes[date];
        }
      }
      await save(env, slot, user);
      return json({ ok: true });
    }

    // Eigene PIN ändern oder PIN der anderen Person zurücksetzen
    if (action === 'change-pin' || action === 'reset-partner') {
      const { newPin } = body;
      if (typeof newPin !== 'string' || newPin.length < 4 || newPin.length > 64)
        return json({ error: 'Neue PIN muss mindestens 4 Zeichen haben' }, 400);
      const target = action === 'change-pin' ? slot : slot === 'a' ? 'b' : 'a';
      const tUser = action === 'change-pin' ? user : await load(env, target);
      if (!tUser) return json({ error: 'Die andere Person ist noch nicht angelegt' }, 404);
      tUser.salt = randomSalt();
      tUser.pinHash = await sha(tUser.salt + newPin);
      await save(env, target, tUser);
      return json({ ok: true });
    }

    // Zeit auf eine Aktivität buchen: log[id] = { name, days: { 'YYYY-MM-DD': minuten } }
    if (action === 'log') {
      const id = cleanStr(body.activityId, 40);
      const name = cleanStr(body.name, 60);
      const { date, minutes } = body;
      if (!id) return json({ error: 'Aktivität fehlt' }, 400);
      if (!isDate(date)) return json({ error: 'Ungültiges Datum' }, 400);
      if (!user.log[id]) {
        if (Object.keys(user.log).length >= 80) return json({ error: 'Zu viele Aktivitäten' }, 400);
        user.log[id] = { name: name || id, days: {} };
      }
      if (name) user.log[id].name = name;
      if (minutes === null) delete user.log[id].days[date];
      else {
        if (!isInt(minutes, 0, 1440)) return json({ error: 'Minuten müssen zwischen 0 und 1440 liegen' }, 400);
        user.log[id].days[date] = minutes;
      }
      if (!Object.keys(user.log[id].days).length) delete user.log[id];
      await save(env, slot, user);
      return json({ ok: true });
    }

    // Anfeuern: wird beim Absender gespeichert (keine Schreibkonflikte), der andere liest es mit
    if (action === 'cheer') {
      const to = cleanStr(body.to, 60);
      const e = cleanStr(body.emoji, 8);
      const t = cleanStr(body.text, 140);
      if (!/^(day:\d{4}-\d{2}-\d{2}|act:[\w-]+|msg)$/.test(to)) return json({ error: 'Ungültiges Ziel' }, 400);
      if (!e && !t) return json({ error: 'Leere Nachricht' }, 400);
      user.cheers.push({ id: randomSalt().slice(0, 10), to, e, t, at: new Date().toISOString() });
      user.cheers = user.cheers.slice(-200);
      await save(env, slot, user);
      return json({ ok: true });
    }

    if (action === 'settings') {
      const p = body.patch || {};
      if ('name' in p) {
        const n = cleanStr(p.name, 30);
        if (!n) return json({ error: 'Name darf nicht leer sein' }, 400);
        user.name = n;
      }
      for (const [k, label, max] of [['baselineMin', 'Ausgangswert', 1440], ['goalMin', 'Ziel', 1440], ['pickupGoal', 'Pickup-Ziel', 5000]]) {
        if (k in p) {
          if (!isInt(p[k], 0, max)) return json({ error: label + ' ungültig' }, 400);
          user[k] = p[k];
        }
      }
      if ('activities' in p) {
        if (!Array.isArray(p.activities) || p.activities.length > 40) return json({ error: 'Aktivitäten ungültig' }, 400);
        user.activities = p.activities.map((a) => {
          const out = {
            id: cleanStr(a.id, 40),
            name: cleanStr(a.name, 60),
            hours: Number.isFinite(a.hours) ? Math.min(Math.max(a.hours, 0.1), 5000) : 1,
          };
          if (isDate(a.deadline)) out.deadline = a.deadline;
          return out;
        });
      }
      await save(env, slot, user);
      return json({ ok: true });
    }

    // Gemeinsame Einstellungen (Einsatz, Teamziel)
    if (action === 'shared') {
      const p = body.patch || {};
      const shared = await loadShared(env);
      if ('stake' in p) shared.stake = cleanStr(p.stake, 80);
      if ('teamGoal' in p) {
        const g = p.teamGoal;
        if (g === null) shared.teamGoal = null;
        else {
          if (!g || !Number.isFinite(g.hours) || g.hours <= 0 || g.hours > 100000 || !isDate(g.from) || !isDate(g.until) || g.until < g.from)
            return json({ error: 'Teamziel ungültig' }, 400);
          shared.teamGoal = { hours: Math.round(g.hours), from: g.from, until: g.until };
        }
      }
      // Monatsziel: monthGoals['YYYY-MM'] = { type: 'gained' | 'goaldays', target, reward }
      if ('monthGoal' in p) {
        const g = p.monthGoal || {};
        if (typeof g.month !== 'string' || !/^\d{4}-\d{2}$/.test(g.month)) return json({ error: 'Ungültiger Monat' }, 400);
        shared.monthGoals = shared.monthGoals || {};
        if (g.delete) delete shared.monthGoals[g.month];
        else {
          if (!['gained', 'goaldays'].includes(g.type)) return json({ error: 'Ungültige Zielart' }, 400);
          if (!isInt(g.target, 1, 100000)) return json({ error: 'Ziel muss eine ganze Zahl über 0 sein' }, 400);
          shared.monthGoals[g.month] = { type: g.type, target: g.target, reward: cleanStr(g.reward, 80) };
          const keys = Object.keys(shared.monthGoals).sort();
          while (keys.length > 36) delete shared.monthGoals[keys.shift()];
        }
      }
      await env.PHONE_KV.put('shared', JSON.stringify(shared));
      return json({ ok: true });
    }

    // Erinnerung am Abend (Web Push)
    if (action === 'push-subscribe') {
      const s = body.subscription;
      if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth)
        return json({ error: 'Ungültiges Abo' }, 400);
      if (!isInt(body.hour, 0, 23)) return json({ error: 'Ungültige Uhrzeit' }, 400);
      user.push = { sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, hour: body.hour };
      await save(env, slot, user);
      return json({ ok: true });
    }
    if (action === 'push-unsubscribe') {
      delete user.push;
      await save(env, slot, user);
      return json({ ok: true });
    }
    if (action === 'push-test') {
      if (!user.push) return json({ error: 'Erinnerung ist nicht aktiviert' }, 400);
      const status = await sendPush(env, user.push.sub, { title: 'Handyzeit', body: 'Test: So sieht deine Erinnerung aus 👋', url: '/#/eintragen' });
      if (status === 404 || status === 410) { delete user.push; await save(env, slot, user); }
      return status < 300 ? json({ ok: true }) : json({ error: 'Push-Dienst antwortet mit ' + status }, 502);
    }

    return json({ error: 'Unbekannte Aktion' }, 404);
  } catch (e) {
    return json({ error: 'Serverfehler' }, 500);
  }
}

// Stündlich per Cron: Erinnerung an alle, deren Uhrzeit dran ist und die heute noch nichts eingetragen haben
export async function sendReminders(env, now = new Date()) {
  const hour = berlinHour(now), today = berlinDate(now);
  const sent = [];
  for (const slot of SLOTS) {
    const u = await load(env, slot);
    if (!u || !u.push || u.push.hour !== hour) continue;
    if (u.entries && u.entries[today] !== undefined) continue;
    const other = await load(env, slot === 'a' ? 'b' : 'a');
    const otherDone = other && other.entries && other.entries[today] !== undefined;
    const body = otherDone ? `${other.name} hat heute schon eingetragen – du bist dran!` : 'Trag deine Handyzeit von heute ein.';
    try {
      const status = await sendPush(env, u.push.sub, { title: 'Handyzeit 📵', body, url: '/#/eintragen' });
      if (status === 404 || status === 410) { delete u.push; await save(env, slot, u); }
      sent.push([slot, status]);
    } catch (e) { sent.push([slot, 'error']); }
  }
  return sent;
}
