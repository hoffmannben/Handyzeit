# Handyzeit – wir zwei

Web-App für zwei Personen: Handyzeit und Pickups eintragen, gewonnene Lebenszeit sehen, die Zeit in Aktivitäten stecken und sich gegenseitig anfeuern.
Hosting: Cloudflare Worker mit statischen Dateien (Workers Assets). Speicher: Workers KV.

## Funktionen

- **Start:** beide nebeneinander, Wochen-Challenge, gemeinsames Ziel, neue Nachrichten
- **Eintragen:** Handyzeit, Pickups und Notiz pro Tag, auch rückwirkend und zum Bearbeiten
- **Statistik:** gewonnene Lebenszeit als Kästchen-Raster, Wochenverlauf, Monatsvergleich, Wochentags-Muster
- **Aktivitäten:** Katalog in Kategorien, Zeit buchen (auch rückwirkend), Fortschritt, Zieldatum mit „so viel pro Tag nötig“
- **Der andere:** seine Aktivitäten, anfeuern mit Emojis, Nachrichten
- **Erfolge:** Bilanz und Verlauf der Wochen-Challenge, 16 Abzeichen
- **Profil:** Ziele, Einsatz, Teamziel, Erinnerung am Abend (Push), CSV-Export, PIN

## Lokal testen

```bash
npx wrangler dev
```

## Deployen

Mit GitHub verbunden (Workers Builds): jeder Push auf `main` deployt automatisch mit `npx wrangler deploy`.

## Aufbau

- `public/index.html`, `public/style.css`, `public/app.js`: Oberfläche
- `public/sw.js`: Service Worker für Push-Benachrichtigungen
- `src/worker.js`: Einstieg, leitet `/api/*` an die API weiter, Cron für Erinnerungen
- `src/api.js`: API
- `src/push.js`: Web Push (VAPID + Verschlüsselung) ohne externe Bibliothek
- KV-Keys: `user:a`, `user:b` (je Person), `shared` (Einsatz, Teamziel), `vapid` (Push-Schlüssel, wird automatisch erzeugt)

## Hinweise

- Jede Person schreibt nur in ihren eigenen Key, dadurch gibt es keine Sync-Konflikte. Anfeuern wird beim Absender gespeichert.
- Die Erinnerung prüft jede volle Stunde (Cron), wer zu seiner eingestellten Uhrzeit noch nichts eingetragen hat. Auf dem iPhone funktioniert Push nur, wenn die Seite über „Zum Home-Bildschirm“ installiert wurde.
- Die PIN schützt nur das Schreiben. Die Daten sind über `/api/state` öffentlich lesbar. Für mehr Schutz: Cloudflare Access davorschalten.
