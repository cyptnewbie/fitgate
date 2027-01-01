// FitGate Worker — Clothsy key stays server-side (secret CLOTHSY_API_KEY).
// Mock mode when key absent or MOCK=1, so build/video flow works pre-key.
// Guard rails: consent gate, per-IP rate limit, daily cap (credits for judges).
import { screenCatalog, CATALOG } from './screening.js';

const CLOTHSY = 'https://api.clothsyai.fabricvton.com/api/v1';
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
  const cap = Number(env.DAILY_TRYON_CAP || 20); // preserve credits for judges
  if (dayCount >= cap) return 'daily try-on cap reached — credits preserved for judging';
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const hits = (ipHits.get(ip) || 0) + 1; ipHits.set(ip, hits);
  if (hits > 6) return 'rate limit: max 6 try-ons per visitor per day';
  return null;
}

// Live API per organiser email 1 Jan 2027: upload person photo -> img_ id,
// POST /tryons/sync camelCase, garment as image URL, Idempotency-Key required.
// One finished picture = 1 try-on (200 granted, verified live 1 Jan 2027).
let personCache = { id: null, expiresAt: 0 };
async function stockPersonId(request, env) {
  if (personCache.id && Date.now() < personCache.expiresAt - 3600e3) return personCache.id;
  const origin = new URL(request.url).origin;
  const imgRes = env.ASSETS
    ? await env.ASSETS.fetch(new Request(origin + '/model.jpg'))
    : await fetch(origin + '/model.jpg');
  if (!imgRes.ok) throw new Error('stock model photo unavailable');
  const form = new FormData();
  form.append('file', new Blob([await imgRes.arrayBuffer()], { type: 'image/jpeg' }), 'model.jpg');
  const up = await fetch(`${CLOTHSY}/images`, {
    method: 'POST', headers: { authorization: `Bearer ${env.CLOTHSY_API_KEY}` }, body: form,
  });
  if (!up.ok) throw new Error(`clothsy upload ${up.status}`);
  const j = await up.json();
  personCache = { id: j.id, expiresAt: Date.parse(j.expiresAt || '') || Date.now() + 12 * 3600e3 };
  return j.id;
}
async function clothsyTryOn(request, env, item) {
  const t0 = Date.now();
  const personImageId = await stockPersonId(request, env);
  const garmentImageUrl = new URL(request.url).origin + '/garments/' + item.id + '.jpg';
  const res = await fetch(`${CLOTHSY}/tryons/sync`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.CLOTHSY_API_KEY}`,
      'content-type': 'application/json',
      'idempotency-key': crypto.randomUUID(),
    },
    body: JSON.stringify({ personImageId, garmentImageUrl, consent: true, title: item.name }),
  });
  if (!res.ok) throw new Error(`clothsy ${res.status}`);
  const job = await res.json();
  return {
    status: job.status || 'succeeded',
    resultUrl: job.resultUrl || job.result_url || job.outputUrl || job.output_url || job.imageUrl || null,
    latencyMs: Date.now() - t0,
  };
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const live = Boolean(env.CLOTHSY_API_KEY) && env.MOCK !== '1';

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
          note: 'mock mode — static fallback, live demo on the Worker URL',
        });
      }
      try {
        return json({ mock: false, itemId: item.id, ...(await clothsyTryOn(request, env, item)) });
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
