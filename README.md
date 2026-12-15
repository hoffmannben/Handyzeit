# Handyzeit – wir zwei

Kleine Web-App für zwei Personen: Handyzeit eintragen, gewonnene Lebenszeit sehen, Alternativen planen.
Hosting: Cloudflare Pages + Pages Functions. Speicher: Workers KV.

## Lokal testen

```bash
npx wrangler pages dev
```

Läuft mit lokalem, simuliertem KV (Binding `PHONE_KV`), die ID in `wrangler.toml` ist dafür egal.

## Deployen

```bash
npx wrangler login
npx wrangler kv namespace create PHONE_KV      # gibt eine id aus -> in wrangler.toml eintragen
npx wrangler pages project create handyzeit --production-branch main
npx wrangler pages deploy
```

Falls das KV-Binding im Dashboard nicht automatisch greift: Pages-Projekt -> Settings -> Bindings -> KV namespace -> Variable `PHONE_KV`.

## Aufbau

- `public/index.html`: komplette Oberfläche (Start, Eintragen, Lebenszeit, Aktivitäten, Einstellungen)
- `functions/api/[[path]].js`: API (`GET /api/state`, `POST /api/join|login|entry|settings`)
- KV-Keys: `user:a` und `user:b` (je Person: Name, PIN-Hash, Ausgangswert, Ziel, Einträge, Aktivitäten)

## Hinweise

- Jede Person schreibt nur in ihren eigenen Key, daher keine Sync-Konflikte. Die Seite lädt alle 30 Sekunden neu.
- Die PIN schützt nur das Schreiben. Beide sehen die Daten des anderen, die Seite selbst ist aber öffentlich erreichbar (`/api/state` liefert Namen und Zeiten). Für mehr Schutz: Cloudflare Access davorschalten.
- Kein Rate-Limit auf PIN-Versuche. Bei Bedarf eine WAF-Regel für `/api/login` setzen.
- Bildschirmzeit kann eine Webseite nicht automatisch auslesen, deshalb wird sie manuell eingetragen.
