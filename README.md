# FitGate — the agent says no, so returns don't have to

An AI shopping agent that screens **before** it tries on. Pick an occasion
and a budget: FitGate scores a 12-item catalog, applies hard flags
(over-budget, high fit-risk, high return-risk) that override the score, and
spends virtual try-on credits only on the top 3 survivors. Every verdict
card carries its reasons, size advice, budget left, and try-on latency.

Built for **HackTheFashion Global'26** (Devpost), submitted 27 Dec 2026,
editable until 22 Jan 2027 06:45 WIB.

## Live demo

**Live Worker demo: https://fitgate.charm-tip.workers.dev/** — real Clothsy
try-on (`GET /api/health` → `{"mode":"live"}`), verified 1 Jan 2027 with
exactly one test try-on (Linen Blazer on the built-in stock model,
3.44 s API latency, result photo returned). 200 try-ons granted; daily cap
30 + per-visitor cap 6 preserve credits for judging.

**Mirror: https://cyptnewbie.github.io/fitgate/** — GitHub Pages has no
`/api`, so the mirror runs the same screening logic client-side with
honestly-labelled mock try-on (0 credits spent there).

## Honest status: live

The organizer issued the key on 1 Jan 2027 (200 try-ons, double the
announced 100, as downtime compensation). The Worker uploads the built-in
adult stock-model photo server-side, then calls `POST /tryons/sync` with
`consent:true` and the catalog garment photo URL per item. The key lives
only as the `CLOTHSY_API_KEY` Worker secret.

## Architecture

- **Cloudflare Workers** (free tier) — the Clothsy API key lives
  server-side as the `CLOTHY_API_KEY` Worker secret, never in the browser
  or this repo. Per-visitor rate limit (6 try-ons/day) plus a global daily
  cap (20) protect the 200 hackathon credits so judges always have some left.
- `src/screening.js` — pure, unit-tested agent logic: hard flags beat the
  radar score, exactly like a scam gate. A flagged item is NO-GO no matter
  how good it looks.
- `src/worker.js` — API: `POST /api/screen`, `POST /api/tryon`
  (consent-gated, adults only; mock when no key or `MOCK=1`),
  `GET /api/credits`, `GET /api/health`. Serves `public/` as static assets.
- `public/index.html` — one-page UI: occasion + budget → verdict cards →
  before/after lookbook + per-look latency. Includes a client-side mock
  fallback with identical screening logic for static hosting (GitHub Pages).
- `test/screening.test.mjs` — screening + Worker tests.

## Run it

```bash
node test/screening.test.mjs        # tests
npx wrangler dev                    # local Worker + UI (mock mode)
```

## Deploy the Worker (live mode)

```bash
npx wrangler deploy
npx wrangler secret put CLOTHSY_API_KEY   # paste the organizer key; never commit it
# MOCK = "0" in wrangler.toml [vars] (already set for live)
```

The key must only ever exist as a Worker secret (and, locally, in a
git-ignored `api-key.json` with `chmod 600`). It is never committed,
printed, or shipped to the browser.

## Why a gate, not another try-on wrapper

Virtual try-on tools show you everything — that is the problem. Every
try-on costs a credit, and most items should never have been tried on at
all. FitGate flips the order: the agent decides first, then spends try-on
credits only where they can change the decision. In the work/$80 test run:
12 screened, 6 GO, 6 NO-GO, 9 try-on credits saved.

## License

MIT
