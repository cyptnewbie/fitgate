// FitGate Worker — Clothsy key stays server-side (secret CLOTHY_API_KEY).
// Mock mode when key absent or MOCK=1, so build/video flow works pre-key.
// Guard rails: consent gate, per-IP rate limit, daily cap (credits for judges).
import { screenCatalog, CATALOG } from './screening.js';

const CLOTHY = 'https://api.clothsyai.fabricvton.com/api/v1';
let dayCount = 0, dayStamp = '';
const ipHits = new Map();

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function rollDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayStamp) { dayStamp = today; dayCount = 0; ipHits.clear(); }
}

function guard(request, env) {
  rollDay();
  const cap = Number(env.DAILY_TRYON_CAP || 20); // preserve 100 credits for judges
  if (dayCount >= cap) return 'daily try-on cap reached — credits preserved for judging';
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const hits = (ipHits.get(ip) || 0) + 1; ipHits.set(ip, hits);
  if (hits > 6) return 'rate limit: max 6 try-ons per visitor per day';
  return null;
}

async function clothsyTryOn(env, { personImageId, garmentImageId, title }) {
  const t0 = Date.now();
  const auth = { authorization: `Bearer ${env.CLOTHY_API_KEY}` };
  const res = await fetch(`${CLOTHY}/tryons`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ person_image_id: personImageId, garment_image_id: garmentImageId, consent: true, title }),
  });
  if (!res.ok) throw new Error(`clothsy ${res.status}`);
  let job = await res.json();
  while (job.status !== 'succeeded' && job.status !== 'failed' && Date.now() - t0 < 55000) {
    await new Promise(r => setTimeout(r, 2500));
    job = await (await fetch(`${CLOTHY}/tryons/${job.id}`, { headers: auth })).json();
  }
  return { status: job.status, resultUrl: job.result_url || job.output_url || null, latencyMs: Date.now() - t0 };
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const live = Boolean(env.CLOTHY_API_KEY) && env.MOCK !== '1';

    if (url.pathname === '/api/health') return json({ ok: true, mode: live ? 'live' : 'mock' });

    if (url.pathname === '/api/screen' && request.method === 'POST') {
      const t0 = Date.now();
      const { occasion, budget } = await request.json().catch(() => ({}));
      return json({ ...screenCatalog({ occasion, budget }), screenLatencyMs: Date.now() - t0 });
    }

    if (url.pathname === '/api/tryon' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      if (body.consent !== true) {
        return json({ error: 'consent required: only try on photos of consenting adults' }, 400);
      }
      const item = CATALOG.find(i => i.id === body.itemId);
      if (!item) return json({ error: 'unknown item' }, 400);
      const blocked = guard(request, env);
      if (blocked) return json({ error: blocked }, 429);
      dayCount++;
      const t0 = Date.now();
      if (!live) {
        // Mock: deterministic-ish latency so the UI/video flow is honest about mode.
        await new Promise(r => setTimeout(r, 700 + (item.price % 5) * 120));
        return json({
          mock: true, status: 'succeeded', itemId: item.id, category: item.category,
          color: item.color, latencyMs: Date.now() - t0,
          note: 'mock mode — live Clothsy key pending',
        });
      }
      try {
        return json({ mock: false, itemId: item.id, ...(await clothsyTryOn(env, body)) });
      } catch (e) {
        return json({ error: String(e.message || e) }, 502);
      }
    }

    if (url.pathname === '/api/credits') {
      rollDay();
      return json({
        mode: live ? 'live' : 'mock', tryOnsToday: dayCount,
        dailyCap: Number(env.DAILY_TRYON_CAP || 20), perVisitorCap: 6,
      });
    }

    return env.ASSETS ? env.ASSETS.fetch(request) : json({ error: 'not found' }, 404);
  },
};
