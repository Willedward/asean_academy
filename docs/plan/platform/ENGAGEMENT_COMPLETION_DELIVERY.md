# Priority 13 — verified completion delivery

Implemented locally on 18 November 2026, following Priority 12 commit `48ea08c4`.
This extends the [engagement foundation](ENGAGEMENT_FOUNDATION.md). It supplies
durable delivery for the existing Maths/English completion paths, with explicit
exclusion of GAT previews. Production reward rules, learner APIs/UI and hosted
acceptance remain W4 work.

## Reward identities and eligibility

| Source | Test delivery semantics | Canonical identity |
| --- | --- | --- |
| Maths guided practice | Full configured lesson pool, every assigned item correctly resolved with owned attempt evidence; published question/lesson/course snapshots and active pinned enrolment | `maths / practice_completed / lesson:<stable-key>` |
| Maths checkpoint | Full configured checkpoint, owned attempts, score meets the pinned mastery policy and a persisted `checkpoint_passed` mastery event exists | `maths / checkpoint_passed / unit:<stable-key>` |
| English guided practice | Every configured lesson question resolved with owned attempt evidence; correct profile/revision, published curriculum/lesson/questions/passages and active enrolment | `english / practice_completed / lesson:<stable-key>` |
| English checkpoint | Published ordinary checkpoint form, full owned evidence, server-recorded pass and the exact mastered lesson scope | `english / checkpoint_passed / module:<module-code>` |
| GAT | All current GAT sessions are previews; record `gat_preview_only`, including practice/baseline/endline, and award no XP | No award |

The ledger's uniqueness key excludes session IDs, request IDs, content revisions,
form variants and reward policy versions. Retakes cannot mint another reward for
the same semantic activity. Different delivery rows may link to the same award.
Shortened Maths sessions, give-up-only progress, retry-review, hints, tutor use,
essays, baseline/endline and full mocks do not create eligible reward identities.
Reading a section does not automatically create a `lesson_completed` reward.

New Maths sessions persist a server-owned `engagement_preview` marker and lesson
revision in their scope. A missing marker on a legacy session is ineligible.
English preview sessions now retain preview status even when the selected
questions happen to be published. None of these checks publishes draft content.

Missing or mismatched serving snapshots stay retryable; they do not consume an
award identity. Confirmed preview, ownership, completion, publication, enrolment,
pool, eligibility or configured-rule failures receive final ignored receipts.
An ignored receipt is immutable; repair and start a new eligible completion
rather than rewriting evidence. Once awarded, content changes do not silently
remove XP; use the existing compensating-event mechanism for corrections.

## Transaction and recovery contract

Migration **`202611180060_engagement_completion_delivery.sql`** creates two tables,
a private candidate view and capture triggers. It creates **no enabled account,
reward policy, learner route, scheduled worker or league member**.

1. A trusted operator explicitly registers an engagement policy/account, then
   enables delivery for that account. The database pins its first activation time.
   Sessions started before activation are excluded; this avoids retroactive
   rewards for historical previews or old learning records.
2. Completion writes an outbox row in the source transaction. Maths checkpoint
   capture occurs when the pass mastery event is persisted, since practice and
   mastery synchronization use separate transactions. A rolled-back completion
   leaves no outbox row. A source commit survives a later request/process failure.
3. A bounded worker locks one pending row with `SKIP LOCKED`, verifies persisted
   ownership/content/evidence and locks the learner account for the ledger cap.
   The award and final delivery receipt commit in **one transaction**. A crash
   before commit rolls both back; after commit, both survive. No external calls or
   expiring worker leases are required inside this short transaction.
4. The credit timestamp is the persisted server completion time carried into
   `captured_at`; `created_at` records actual award insertion time. A delayed
   worker or repaired missed capture does not move activity into a later day/week.
   There is no browser-supplied time, timezone, points or source-key parameter.
5. Reconciliation compares persisted candidates against outbox rows and inserts
   at most 100 missing captures per invocation. It uses the same activation gate
   and original completion time. Replaying capture or award is harmless.
6. Retryable content/configuration failures retain pending state plus a safe error
   code, attempt count and attempt time. Each invocation tries a row at most once;
   previously untried work gets priority over failed work, preventing an older
   content issue from monopolising a bounded batch. Database/process failures can
   terminate an invocation; committed receipts remain safe for the next run.

Disabling delivery pauses draining. Sessions started after first activation during
an operator pause can be reconciled after re-enabling; that toggle is operational,
not learner consent or account exclusion. Excluded engagement accounts receive no
new XP. The existing daily cap, zero-point completion/streak behaviour, policy
pinning, opt-in privacy and reversals remain in the ledger.

The two tables have RLS and no browser/public grants. Outbox identity/final receipts
are immutable; an award reference must belong to the same learner. Erasure preview
counts include activation/outbox records, detect new captured work as stale, and
account deletion cascades remove pending/delivered rows and XP. Older database
compatibility for erasure tooling remains covered.

## Development operation

Apply migration 60 through the normal bootstrap before using the delivery module.
The core API schema requirement remains migration 59; the source APIs still work
without optional delivery tables. Migration 60's triggers are inert until an
account is explicitly configured. Do not enable it for real learners until reward
units, amounts, caps, timezone and rollout policy are agreed.

```python
ledger.register_policy(explicit_test_policy)
ledger.register_account(test_learner_uuid, explicit_test_policy.policy_key)
delivery = EngagementDeliveryRepository(disposable_url, validated_catalogue)
delivery.configure_account(test_learner_uuid, enabled=True)
# Complete real, eligible source activities through their server services.
delivery.reconcile(max_jobs=100)
delivery.drain(max_jobs=100)
delivery.status()  # Aggregate missing/pending/delivered/ignored counts only.
```

The command requires an explicit disposable URL and local environment, and does
not configure policies/accounts itself:

```sh
ASEAN_ACADEMY_ENV=test TEST_DATABASE_URL=<disposable-url> \
  uv run --project services/learning_api --locked \
  python services/learning_api/scripts/engagement_delivery.py --max-jobs 100
```

It prints aggregate counts only; failures print an exception class, never SQL,
connection strings, learner IDs, essays or answers. Exit 0 means the bounded run
completed, 1 indicates retryable work and 2 indicates configuration/database/run
failure. Check the queue counts: one successful bounded run need not empty it.
No daemon or production scheduler is installed. Schedule/retry/backoff ownership
and alerts must be configured before hosted activation.

## Verification and remaining acceptance

The targeted run passed **34 tests**: 17 real PostgreSQL delivery cases, 11 existing
ledger cases and 6 offline worker guards. It covers actual Maths/English completion,
concurrent retakes, source and award rollback, restart/replay, missed-capture repair,
preview/short/ownership/missing-evidence/publication/exclusion rejection, GAT
practice/baseline/endline exclusion, cap/calendar timing, retry fairness, immutable
receipts and erasure. Further combined verification is recorded in the handoff.
Local logs: `/private/tmp/nextscholar-p13/` (not portable CI evidence).

Combined verification: **373 API unit tests and 117 PostgreSQL tests passed**.
The final migration chain also passed from an empty database; the 34 targeted
cases were rerun after the timestamp/ownership changes; all 17 delivery cases
passed again after the final English score validation. Python lint,
format/whitespace and migration-safety checks passed. The CLI against the
unconfigured disposable database returned zero captures/awards and aggregate
queue counts. No web code or API response contract changed; the production build
was last verified in Priority 12. GitHub CI and hosted acceptance have not run.

No authored content or human approval records were changed. Synthetic publication,
mastery, reward policies and account configurations exist only in disposable test
fixtures. GAT needs published, non-preview runtime and content ownership before a
future adapter can earn XP. Learner/admin engagement routes, UI, live policy
activation, hosted reconciliation and a witnessed weekly rollover remain open.

Priority 14 is next: local end-to-end journeys and the two known player fixes.
Start it only when William requests it.
