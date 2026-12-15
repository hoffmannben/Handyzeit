# Handyzeit – wir zwei

Kleine Web-App für zwei Personen: Handyzeit eintragen, gewonnene Lebenszeit sehen, Alternativen planen.
Hosting: Cloudflare Worker mit statischen Dateien (Workers Assets). Speicher: Workers KV.

## Lokal testen

```bash
npx wrangler dev
```

Läuft mit lokalem, simuliertem KV (Binding `PHONE_KV`), die ID in `wrangler.toml` ist dafür egal.

## Deployen

Mit GitHub verbunden (Workers Builds): jeder Push auf `main` deployt automatisch mit `npx wrangler deploy`.
Manuell: `npx wrangler login` und dann `npx wrangler deploy`.
Die KV-ID steht in `wrangler.toml`; neu anlegen mit `npx wrangler kv namespace create PHONE_KV`.

## Aufbau

- `public/index.html`: komplette Oberfläche (Start, Eintragen, Lebenszeit, Aktivitäten, Einstellungen)
- `src/worker.js`: Einstieg, leitet `/api/*` an die API weiter
- `src/api.js`: API (`GET /api/state`, `POST /api/join|login|entry|settings`)
- KV-Keys: `user:a` und `user:b` (je Person: Name, PIN-Hash, Ausgangswert, Ziel, Einträge, Aktivitäten)

## Hinweise

- Jede Person schreibt nur in ihren eigenen Key, daher keine Sync-Konflikte. Die Seite lädt alle 30 Sekunden neu.
- Die PIN schützt nur das Schreiben. Beide sehen die Daten des anderen, die Seite selbst ist aber öffentlich erreichbar (`/api/state` liefert Namen und Zeiten). Für mehr Schutz: Cloudflare Access davorschalten.
- Kein Rate-Limit auf PIN-Versuche. Bei Bedarf eine WAF-Regel für `/api/login` setzen.
- Bildschirmzeit kann eine Webseite nicht automatisch auslesen, deshalb wird sie manuell eingetragen.
