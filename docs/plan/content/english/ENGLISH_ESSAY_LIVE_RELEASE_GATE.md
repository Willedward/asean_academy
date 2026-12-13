# English essay live-provider release gate

**Milestone:** ENG-T3.10

**Required schema revision:** `202611020047`

**Default hosted state:** live provider disabled

ENG-T3.10 separates evidence collection from activation. A provider becomes available to a
learner only when all of these independent controls are current:

1. the latest report for the configured provider, model and policy passes the bounded ENG-T3.9
   calibration;
2. the latest privacy and safeguarding review for that exact report passes every check;
3. an academic administrator records an explicit release for that exact report and review;
4. the deployment environment switch is enabled; and
5. the learner has an unexpired guardian-consent grant for the configured consent policy.

Any missing or failed layer keeps live feedback unavailable. A newer calibration report or
privacy review invalidates an older release, so an approval cannot silently carry forward to
changed evidence. A suspension is immediate at the application gate. The environment switch
remains a separate operational circuit breaker.

## Bounded evidence

The administrator imports only the privacy-safe JSON produced by the offline T3.9 evaluator.
The API contract cannot accept raw essays, educator notes or provider responses. The stored
review contains booleans and opaque references for:

- guardian-consent process;
- retention and deletion policy;
- exclusion of raw essays from logs and analytics;
- provider agreement, subprocessor review and regional privacy review;
- provider data region and provider retention period;
- automated safety classification; and
- a named safeguarding contact held behind an opaque reference.

The application stores no guardian name, email or document. A learner consent event contains
only the learner ID, policy version, expiry, decision, audit reason and a SHA-256 reference to
the private consent record. Revocation is append-only and overrides the prior grant.

## Administrator workflow

The academic-administrator page at `/admin/essay-feedback` shows the current blockers and
privacy-safe aggregate. It supports four deliberate actions:

1. import an offline calibration report;
2. record the privacy and safeguarding review;
3. type the exact release or suspension phrase and an audit reason; and
4. record an opaque learner consent grant or revocation.

All writes are rate-limited and audited. Evidence, decisions and consent history are immutable.
The new tables are service-role only with row-level security enabled. Account-deletion preview
counts learner consent events, which are deleted with the learner account; administrative audit
records retain only their existing opaque references.

## Current operational state

No educator report, privacy approval, release decision or learner consent was fabricated while
implementing this milestone. No provider adapter was invoked and no paid token was spent.
Render must continue to set `ASEAN_ACADEMY_ENGLISH_ESSAY_FEEDBACK_ENABLED=false` until a
qualified educator and the responsible privacy/safeguarding owners complete the private work.

Changing the environment flag alone cannot open feedback. A configured provider/model identity,
PostgreSQL evidence, a current explicit release and current learner consent are also required.

## Live feedback worker (December 2026)

`learning_api/english_essay_live_worker.py` processes queued provider-candidate attempts with the
OpenAI adapter. It uses the existing lease queue (`claim_next`, `recover_expired`), validator,
allowance commit/release and AI call ledger, exactly as the fake worker does. It refuses to run
unless **all** of these hold, and re-checks them before every batch:

1. `ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED=true` (default `false`);
2. `ASEAN_ACADEMY_ENGLISH_ESSAY_FEEDBACK_ENABLED=true`, the learner-facing switch;
3. `ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_NAME=openai`;
4. `OPENAI_API_KEY` is set; and
5. this gate's latest decision for the configured provider, model and policy is `released`.

A suspension therefore stops the worker at its next poll. Turning the learner-facing switch off
both stops new requests being queued and pauses essays already in the queue.

- **Hosting:** when the flag is on, the API starts a daemon thread in its FastAPI lifespan. It
  polls every `ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_POLL_SECONDS` (default 30), processes one
  attempt at a time and stops cleanly on shutdown. No paid Render worker is needed. An attempt cut
  short by a restart is failed and its reservation released by the lease sweep.
- **Locally:** `uv run python scripts/run_essay_worker.py --once` runs one batch with the same
  environment and gates and prints a JSON line of counts or a refusal code.
- **Prompt:** the claim joins the submission's pinned prompt version, so the provider receives
  the prompt title, text, instructions and word guidance. Without a database row the prompt is
  resolved from `backend_resources/english/v1/prompts` by prompt key and revision.
- **Failures:** the adapter retries one transient transport error and calls the fallback model
  once when the primary output fails validation. Any remaining failure permanently fails the
  attempt and releases the reservation; a learner retry creates a fresh attempt.
- **Cost:** each call pins the primary prices on its ledger row. A configured token estimate is
  recorded when the ledger can re-derive it; a cached-input discount or a differently priced
  fallback is recorded as the adapter's estimate. Tokens and cost are kept in both cases.
- **Logs:** counts and safe codes only; never essays, prompts, learner IDs or provider payloads.
