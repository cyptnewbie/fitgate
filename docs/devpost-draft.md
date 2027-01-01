# FitGate — Devpost draft (HackTheFashion Global'26, submit target 28 Des 2026)

## Title
FitGate — the agent says no, so returns don't have to

## Tagline
An AI shopping agent that screens before it tries on: hard-flag verdicts first, Clothsy try-on only for the top 3.

## Inspiration
Virtual try-on tools show you everything. That is the problem: every try-on costs a credit, and most items should never have been tried on at all — over budget, wrong fit risk, high return risk. FitGate flips the order. The agent decides first, then spends try-on credits only where they can change the decision.

## What it does
Pick an occasion and a budget. FitGate's screening agent scores a 12-item catalog and applies hard flags — over-budget, high fit-risk, high return-risk — that override the score, exactly like a scam gate: a flagged item is NO-GO no matter how good it looks. Only the top 3 GO items go to sequential Clothsy try-on, each with a reasoned GO/NO-GO verdict card, size advice, budget left, and live API latency shown in the UI. In our office/$80 test run: 12 screened, 6 GO, 6 NO-GO, 9 try-on credits saved.

## How we built it
Cloudflare Workers (free tier): the Clothsy API key lives server-side as a Worker secret, never in the browser or repo. Per-visitor rate limit (6 try-ons/day) plus a global daily cap (20) protect the 200 hackathon credits so judges always have some left. Consent gate: try-on requires explicit consent, adults only. Screening logic is pure, unit-tested JavaScript; the Worker exposes /api/screen, /api/tryon, /api/credits, /api/health.

## Challenges
The organizer's API was halted mid-hackathon and the deadline extended, so FitGate first shipped with an honestly-labelled mock mode and zero credits burned. On 1 Jan 2027 the key landed (200 try-ons); the same day we flipped the Worker live, verified with exactly one test try-on (Linen Blazer, 3.44 s), and the demo now runs real Clothsy try-on on a built-in adult stock model with per-item garment photos.

## Accomplishments
A decision layer, not another try-on wrapper: hard flags beat scores, every verdict carries its reasons, latency is displayed not hidden, and credit guardrails are built in from day one.

## What's next
Real catalog feeds, your-own-photo upload with consent, and return-rate feedback to tune fit-risk thresholds.

## Built with
Cloudflare Workers, JavaScript, Clothsy AI Try-On API (live), HTML/CSS

## Try it out
- Live demo (real Clothsy try-on): https://fitgate.charm-tip.workers.dev/ · Mirror (labelled mock fallback): https://cyptnewbie.github.io/fitgate/ · Repo: https://github.com/cyptnewbie/fitgate
- Video: https://youtu.be/2iVTtW8MMSE

## Honest status note (keep in submission)
Live mode verified 1 Jan 2027 (health endpoint reports mode:live; one test try-on spent of 200). The GitHub Pages mirror is a labelled mock fallback because Pages has no API; the Worker URL is the real demo.
