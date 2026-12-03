# Priority 9 — essay provider worker with a fake provider

Implemented locally on 17 November 2026. This exercises the provider-candidate
queue and real validation/allowance transactions without network calls. Live
essay delivery, calibration, consent and release acceptance remain W3 work.

## Behaviour

- A bounded batch polls only provider `development-fake`, model
  `deterministic-fake-v1`. Other providers/models remain queued. Jobs are ordered
  by creation/ID and claimed atomically with PostgreSQL `FOR UPDATE SKIP LOCKED`.
- Each claim has a persisted lease of 1–300 seconds. Expired workers cannot
  publish. An expiry sweep permanently fails abandoned attempts and releases
  reservations atomically. A legacy processing row without an expiry uses its
  last update plus five minutes. Live leases are not reclaimed.
- Fake scenarios cover success, timeout, malformed schema and incorrect evidence
  offsets. Output goes through the existing exact rubric/criterion/evidence-span
  validator. Claimed submission and rubric revisions remain pinned.
- Successful completion atomically stores immutable feedback, commits one
  feedback allowance at zero actual provider cost and updates usage/audit state.
  Failed validation/provider work releases the reservation with no feedback.
  A failed completion transaction rolls back its feedback and accounting first.
- A terminal attempt is never automatically called again. A retry needs a fresh
  explicit action/reservation and a new attempt. Enqueue replay now looks up the
  exact reservation, avoiding an older failed attempt for that submission.
- Stored worker failures use safe codes/static text, not raw provider exception
  messages. CLI output contains aggregate counts only; no essays, quotes, learner
  IDs, connection strings, keys or provider payloads are printed.
- Fake outputs are labelled as development data in their text and are excluded
  from learner feedback-report queries (including the in-memory path). They
  cannot appear there as `validated_ai`. The existing deterministic fixture
  marking route remains available through its existing workflow.

Migration `202611170057_essay_provider_worker_leases.sql` adds an optional expiry
column and queue indexes. Apply it before using the provider-candidate repository
or this worker. Existing learner fixture endpoints do not use the new polling
path. No provider credentials, live adapter, learner request endpoint, release
decision or scheduled/hosted worker is enabled by this change.

## Run locally

Use a disposable database containing the full migration chain, English imports
and synthetic essay submissions/self-reviews/reservations. The integration tests
create these entirely inside isolated databases.

```sh
ASEAN_ACADEMY_ENV=test TEST_DATABASE_URL=postgresql://localhost/disposable_test \
uv run --project services/learning_api --locked python services/learning_api/scripts/essay_fake_worker.py \
  --max-jobs 10 --lease-seconds 60 --scenario success
```

`ASEAN_ACADEMY_ENV` must explicitly be `development` or `test` and the command
requires `TEST_DATABASE_URL`; it does not load saved/cloud environment files or
fall back to `DATABASE_URL`. It drains at most the requested number of attempts
and recovers at most that many expired attempts, then exits. It does not sleep or
run forever. Exit 0 means the batch had no failures/recoveries, exit 1 flags
failed/recovered work, and exit 2 means an operational error. An empty queue
returns zero counts and exit 0. Use `timeout`, `malformed` or `evidence_mismatch`
to exercise failure handling against synthetic queued attempts.

Fake runs consume development allowance slots on success to test the real ledger;
they do not consume a paid-provider budget. Use synthetic accounts and discard the
database after testing. There is no public enqueue shortcut; tests use the
existing owned submission/self-review/reservation repository flow. No academic
approval, calibration or guardian-consent evidence is created.

## Verification

```sh
uv run --project services/learning_api --locked pytest -q \
  services/learning_api/tests/test_essay_fake_worker.py \
  services/learning_api/tests/test_english_essay_provider_feedback.py
# With disposable TEST_DATABASE_URL and CREATE DATABASE permission:
uv run --project services/learning_api --locked pytest -q \
  services/learning_api/tests/test_essay_fake_worker_postgres.py
```

PostgreSQL tests create one fully migrated/imported synthetic template and unique
`essay_worker_test_*` clones, then remove only their own databases. The existing
CI PostgreSQL marker job discovers these tests; the unit job runs the fake and
provider-validation checks. The normal bootstrap/upgrade regression path also
tests migration 57 against existing Maths/English content.

Local verification on 17 November: **351 API tests passed** with PostgreSQL cases
excluded from that run; **13 worker PostgreSQL cases, 4 populated-upgrade/import
regressions and the existing non-fake essay submission/provider/report regression
also passed**. The focused fake/validation unit run passed all 18 tests. Bootstrap
applied migration 57 and verified current Maths/English content. Ruff lint/format,
migration safety, CLI empty-queue smoke and `git diff --check` passed. All isolated
`essay_worker_*` and `content_upgrade_*` databases were removed. GitHub CI and
hosted/live-provider acceptance have not run these uncommitted changes.

## November 29 update

The signed local test learner can now request and check a simulated job after self-review.
Reservation and enqueue commit together. The operator can exercise an interrupted worker,
recovery and explicit retry on a disposable database. [Setup and evidence](../evidence/ESSAY_JOB_ORCHESTRATION_2026_11_29.md).

## Remaining live-delivery work

1. Add the selected real provider adapter and explicit network timeouts/output
   bounds. The fake timeout is deterministic failure simulation, not a mechanism
   for interrupting arbitrary blocking provider code. The batch bounds call count;
   leases prevent late publication but do not terminate a stalled external call.
2. Add an authorised learner request/status flow that checks current calibration,
   privacy release, deployment enablement, guardian consent, ownership, self-review,
   quotas and exact provider/model/prompt/rubric identities at dispatch/activation.
   This offline fake worker does not implement or replace those gates.
3. Define real-provider dispatch/reconciliation: an uncertain timeout/crash can
   still incur provider cost. Preserve/reconcile that charge and provider request
   identity before considering any new reservation/call. Failure release here
   exercises zero-cost fake work and does not prove paid-error accounting.
4. Add durable enqueue/reconciliation around reservation and attempt creation,
   worker supervision, polling/sweep cadence, monitoring and operational recovery.
   Batch failures do not grant permission to retry paid requests automatically.
5. Capture/review genuine candidate outputs against educator-scored anchors,
   complete privacy/release decisions and test hosted status/recovery/visibility.
   Fake outputs supply lifecycle evidence only and do not count toward calibration.
