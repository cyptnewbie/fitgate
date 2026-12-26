# FitGate — the agent says no, so returns don't have to

An AI shopping agent that screens **before** it tries on. Pick an occasion
and a budget: FitGate scores a 12-item catalog, applies hard flags
(over-budget, high fit-risk, high return-risk) that override the score, and
spends virtual try-on credits only on the top 3 survivors. Every verdict
card carries its reasons, size advice, budget left, and try-on latency.

Built for **HackTheFashion Global'26** (Devpost). Submission not yet sent —
this repo is the public interim demo.

## Live demo

**https://cyptnewbie.github.io/fitgate/** — GitHub Pages, client-side
**mock fallback** (Pages has no `/api`, so the same screening logic runs in
the browser and try-on results are labelled mock; 0 credits spent).

## Honest status: mock mode

The organizer's Clothsy try-on API is halted and our hackathon API key has
not been issued yet, so the demo runs in honestly-labelled **mock mode**
end-to-end: screening → verdict → sequential try-on with displayed latency.
Mock results are marked in the UI wherever they appear. The moment the key
lands, one server-side secret flips the Worker to live Clothsy calls
(upload → `POST /tryons` with `consent:true` → poll). No credits were
burned while waiting.

## Architecture

- **Cloudflare Workers** (free tier) — the Clothsy API key lives
  server-side as the `CLOTHY_API_KEY` Worker secret, never in the browser
  or this repo. Per-visitor rate limit (6 try-ons/day) plus a global daily
  cap (20) protect the 100 hackathon credits so judges always have some left.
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
npx wrangler secret put CLOTHY_API_KEY   # paste the organizer key; never commit it
# then set MOCK = "0" in wrangler.toml [vars] and redeploy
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
