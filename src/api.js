// Cloudflare Pages Function: /api/*
// Speicher: Workers KV (Binding "PHONE_KV"). Pro Person ein Key: user:a / user:b

const SLOTS = ['a', 'b'];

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

// Nur diese Felder sind für die andere Person sichtbar (kein PIN-Hash!)
const pub = (u) =>
  u && {
    name: u.name,
    baselineMin: u.baselineMin,
    goalMin: u.goalMin,
    entries: u.entries,
    activities: u.activities,
    log: u.log || {},
  };

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const cleanStr = (s, max) => (typeof s === 'string' ? s.trim().slice(0, max) : '');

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
    // ---- Lesen: beide Personen (öffentlicher Teil) ----
    if (request.method === 'GET' && action === 'state') {
      const [a, b] = await Promise.all(SLOTS.map((s) => load(env, s)));
      return json({ a: pub(a), b: pub(b) });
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
      const user = {
        name,
        salt,
        pinHash: await sha(salt + pin),
        baselineMin: 240,
        goalMin: 120,
        entries: {},
        activities: [],
        log: {},
      };
      await save(env, slot, user);
      return json({ ok: true });
    }

    // ---- Alles ab hier braucht PIN ----
    const user = await authenticate(env, body);
    if (!user) return json({ error: 'PIN falsch' }, 401);
    const slot = body.slot;

    if (action === 'login') return json({ ok: true });

    if (action === 'entry') {
      const { date, minutes } = body;
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date))
        return json({ error: 'Ungültiges Datum' }, 400);
      if (minutes === null) {
        delete user.entries[date];
      } else {
        if (!isInt(minutes, 0, 1440)) return json({ error: 'Minuten müssen zwischen 0 und 1440 liegen' }, 400);
        user.entries[date] = minutes;
      }
      await save(env, slot, user);
      return json({ ok: true });
    }

    // Eigene PIN ändern (alte PIN nötig) oder PIN der anderen Person zurücksetzen (eigene PIN nötig)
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
      if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Ungültiges Datum' }, 400);
      user.log = user.log || {};
      if (!user.log[id]) {
        if (Object.keys(user.log).length >= 60) return json({ error: 'Zu viele Aktivitäten' }, 400);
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

    if (action === 'settings') {
      const p = body.patch || {};
      if ('name' in p) {
        const n = cleanStr(p.name, 30);
        if (!n) return json({ error: 'Name darf nicht leer sein' }, 400);
        user.name = n;
      }
      if ('baselineMin' in p) {
        if (!isInt(p.baselineMin, 0, 1440)) return json({ error: 'Ausgangswert ungültig' }, 400);
        user.baselineMin = p.baselineMin;
      }
      if ('goalMin' in p) {
        if (!isInt(p.goalMin, 0, 1440)) return json({ error: 'Ziel ungültig' }, 400);
        user.goalMin = p.goalMin;
      }
      if ('activities' in p) {
        if (!Array.isArray(p.activities) || p.activities.length > 30)
          return json({ error: 'Aktivitäten ungültig' }, 400);
        user.activities = p.activities.map((a) => ({
          id: cleanStr(a.id, 40),
          name: cleanStr(a.name, 60),
          hours: Number.isFinite(a.hours) ? Math.min(Math.max(a.hours, 0.1), 5000) : 1,
        }));
      }
      await save(env, slot, user);
      return json({ ok: true });
    }

    return json({ error: 'Unbekannte Aktion' }, 404);
  } catch (e) {
    return json({ error: 'Serverfehler' }, 500);
  }
}
