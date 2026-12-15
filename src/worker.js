// Worker-Einstieg: /api/* geht an die API, alles andere liefert Cloudflare aus ./public
import { onRequest, sendReminders } from './api.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const path = url.pathname.slice(5).split('/').filter(Boolean);
      return onRequest({ request, env, params: { path } });
    }
    return env.ASSETS.fetch(request);
  },
  // Cron (siehe wrangler.toml): jede volle Stunde Erinnerungen prüfen
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendReminders(env));
  },
};
