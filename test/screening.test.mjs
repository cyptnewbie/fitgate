import assert from 'node:assert';
import { screenCatalog, screenItem, CATALOG } from '../src/screening.js';
import worker from '../src/worker.js';

// Hard flag beats score: evening gown over budget + high fit-risk = NO-GO
const gown = CATALOG.find(i => i.id === 'evening-gown');
const gownScreened = screenItem(gown, { occasion: 'event', budget: 100 });
assert.equal(gownScreened.verdict, 'NO-GO');
assert.ok(gownScreened.flags.length >= 2 && gownScreened.returnCostAvoided > 0);
// Top-3 are all GO, within budget, with reasons
const work = screenCatalog({ occasion: 'work', budget: 100 });
assert.equal(work.tryOnTop3.length, 3);
assert.ok(work.tryOnTop3.every(i => i.verdict === 'GO' && i.price <= 100 && i.reasons.length === 3));
// Sorted GO before NO-GO; summary adds up; credits saved = not tried on
const casual = screenCatalog({ occasion: 'casual', budget: 60 });
const firstNoGo = casual.results.findIndex(i => i.verdict === 'NO-GO');
assert.ok(casual.results.slice(firstNoGo).every(i => i.verdict === 'NO-GO'));
assert.equal(casual.summary.go + casual.summary.noGo, CATALOG.length);
assert.equal(casual.summary.creditsSaved, CATALOG.length - casual.tryOnTop3.length);
// Bad input is clamped, never crashes the agent
assert.equal(screenCatalog({ occasion: 'mars', budget: -5 }).occasion, 'casual');
assert.ok(screenCatalog({ budget: 99999 }).budget <= 1000);

// Worker: consent gate, mock try-on with latency, credits, health
const req = (path, body) => new Request('http://fitgate.test' + path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
});
let res = await worker.fetch(req('/api/tryon', { itemId: 'graphic-tee' }), { MOCK: '1' });
assert.equal(res.status, 400, 'no consent = no try-on');
res = await worker.fetch(req('/api/tryon', { itemId: 'nope', consent: true }), { MOCK: '1' });
assert.equal(res.status, 400, 'unknown item rejected');
res = await worker.fetch(req('/api/screen', { occasion: 'event', budget: 150 }), { MOCK: '1' });
const screened = await res.json();
assert.equal(screened.tryOnTop3.length, 3);
assert.ok(typeof screened.screenLatencyMs === 'number');
for (const item of screened.tryOnTop3) {
  res = await worker.fetch(req('/api/tryon', { itemId: item.id, consent: true }), { MOCK: '1' });
  const t = await res.json();
  assert.equal(t.mock, true); assert.equal(t.status, 'succeeded');
  assert.ok(t.latencyMs >= 700, 'mock latency reported');
}
res = await worker.fetch(new Request('http://fitgate.test/api/credits'), { MOCK: '1' });
const credits = await res.json();
assert.equal(credits.mode, 'mock'); assert.equal(credits.tryOnsToday, 3);
res = await worker.fetch(new Request('http://fitgate.test/api/health'), {});
assert.equal((await res.json()).ok, true);
console.log('screening + worker tests PASS');
