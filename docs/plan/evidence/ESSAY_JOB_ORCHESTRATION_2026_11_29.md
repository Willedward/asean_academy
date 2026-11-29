# Follow-up 11 · Simulated essay marking and recovery

A signed test learner can open a submitted English essay, complete self-review, and choose
**Start simulation**. Reopening the essay or choosing **Refresh simulation status** reads the
latest job from PostgreSQL. The panel shows when processing finishes and offers **Retry
simulation** after failure. The ordinary learner report continues to exclude simulated feedback.

## Run the rehearsal

1. Prepare the disposable loopback database and synthetic learner with the normal browser-test
   migration, catalogue, course, English import and seed steps. Both servers need
   `ASEAN_ACADEMY_ENV=test`, signed E2E authentication and
   `ASEAN_ACADEMY_ESSAY_JOB_TEST_PREVIEW_ENABLED=true`. The API also checks the loopback address,
   the test/E2E database name and the absence of a development learner override.
2. Sign in as the synthetic learner, go to English, choose **Write or resume**, submit the draft
   and complete self-review. In **Essay marking simulation**, start a job.
3. Set `TEST_DATABASE_URL` in the worker shell to the same disposable database. From the repo root
   run the command below. Refresh the simulation status to see the result.

```sh
ASEAN_ACADEMY_ENV=test uv run --project services/learning_api --locked python \
  services/learning_api/scripts/essay_fake_worker.py --max-jobs 1 --scenario success
```

Use `--scenario timeout` to exercise a failure on a queued job. The command returns status 1
when an attempt fails or an expired lease is recovered. Its JSON counters distinguish the two.
After a worker interruption, rerun the command after the lease expires, then refresh the essay.
The failed job releases its reservation. The learner can explicitly retry it, then the operator
can run a success batch. An empty queue returns zero claims.

For the automated browser rehearsal set `E2E_ESSAY_JOB_PREVIEW=true` and `E2E_DATABASE_URL` on
the Playwright runner. The existing essay journey exercises the self-review, queue, page reload,
simulated timeout, explicit retry, successful completion and the separate fixture feedback
screen. The normal onboarding journey establishes its signed learner on a fresh database.

## Persistence and verification

The test API accepts a submission ID and an optional failed job ID for a retry. The server chooses
the provider, model, schema, policy and quota. The test allowance permits ten successful jobs per
learner per UTC month, reserves one micro-SGD per pending job and records zero actual cost.
These numbers exist to exercise the ledger. Commercial pricing remains a business decision.

The API locks the owned submission while starting a job and uses the submission's pinned rubric.
The queue row, idempotency key and allowance reservation commit in a single transaction.
An interruption before commit leaves all three absent. If the response is lost after commit, the
next request finds the existing job. Duplicate retry requests for the same failed job return the
current attempt. A signed learner can read only their own jobs. The response contains job ID and
state. Public responses carry private, no-store cache controls.

On 29 November the focused worker, provider and request suites passed 42 tests. PostgreSQL
coverage includes two simultaneous starts, interrupted enqueue with ledger rollback, expired
lease recovery, duplicate retry, and a single successful commit with zero-cost simulated output.
The onboarding and essay Chromium journeys both passed using the real local API, PostgreSQL and
the worker CLI.

Live operation still needs the chosen provider, calibrated outputs, release and guardian consent
checks, reconciliation of uncertain provider charges, supervised worker scheduling and hosted
acceptance. The simulation requires no provider credentials and records no academic approvals.
