# Priority 8 — XP ledger, streak and league foundation

Implemented locally on 17 November 2026. This completes the persistence and
calculation foundation. Priority 13 now adds
[verified completion delivery](ENGAGEMENT_COMPLETION_DELIVERY.md). W4 still needs
approved reward/access policy, learner/admin endpoints, UI integration and hosted acceptance.

## Implemented contract

| Area | Behaviour |
| --- | --- |
| Policy | Explicit version/key, IANA timezone, Monday local midnight week, server-receipt time assignment, daily XP cap and subject/action rules; no seeded production values |
| Event identity | One award per learner + subject + action + canonical source key, across requests/processes; policy version is deliberately excluded from reward identity |
| Awarding | Learner-row transaction lock; configured rule; net daily cap; partial/zero-point events when capped; duplicate delivery returns the original receipt |
| Evidence | Append-only ledger; derived totals; correction adds one owned full compensating event; database rejects edits/deletion while the auth account exists |
| Streak | Distinct qualifying local calendar days, including a qualifying zero-XP capped completion; repeats on one day do not add days; no freeze or purchasable protection |
| Calendar | Account policy/timezone permanently pinned; UTC timestamps; DST-aware local midnights; no client-supplied event time or device timezone |
| Cohorts | Trusted server assignment; opt-in off by default; policy must match; no learner-controlled cohort join method |
| Public identity | Generated `Hornbill <12 random hex characters>` alias and independent entry ID; no profile name, email, school or learner UUID in standings |
| Ranking | Weekly net XP, descending; equal XP shares competition rank (1,1,3); UUID entry ordering gives a stable display order inside a tie |
| Privacy | Only an eligible opted-in member can view their assigned league; opt-out/exclusion removes rows from current and historical views; private progress remains |
| Rejoining | Starts a new public scoring window; XP from before that opt-in stays private; repeating an already-enabled opt-in does not reset the window |
| Reset | Recompute the next local-week window; no deletion or destructive reset job; past periods remain queryable under current privacy settings |
| Database access | RLS on every new table; no `anon`/`authenticated`/public table grants; server repository only |

Migration `202611170056_engagement_foundation.sql` adds five tables. It creates no
policies, accounts, rewards or league members. No HTTP route, feature flag,
completion hook, job or learner UI is enabled by migration 56. Optional migration 60
adds completion capture gated by explicit account configuration; it enables no account.
The existing core API schema floor
is unchanged; future engagement endpoints must check migration 56 and their
configuration before serving data.

## Deliberate calendar and correction semantics

The pilot timezone remains a product decision: the roadmap proposes
`Asia/Jakarta`, and the synthetic tests exercise it. A caller must explicitly
supply a policy; reward amounts/caps have no production defaults. Registered
policy bodies cannot change under their key. Accounts cannot switch policy or
timezone through this repository, which prevents timezone changes from creating
extra daily rewards. A future policy migration requires a separate tested design.

Delayed activity delivery is credited when the server first receives the valid
completion. Replaying that completion later never moves its award into another
day/week. There is no API parameter for backdating an award. The optional Python
clock seam is for tests only; real adapters use PostgreSQL's clock.

A correction retains the original credited day/week but records its own creation
time and a safe reason code. It cancels the full original award once, including
the activity's streak qualification. It can therefore restate historical scores
and longest/current streaks. This foundation has no finalised prize standings or
cash rewards. Correcting an earlier award does not increase previously capped
awards; new distinct valid completions can use remaining daily capacity.

A streak remains current through the day after the last active day, giving the
learner the full current day to continue it. It resets after a full missing local
day. A compensation is not a qualifying activity. Account exclusion stops new XP
and public league access while preserving private ledger evidence.

## Server-side development use

Apply the additive migration through the normal bootstrap to a disposable
development database, then explicitly register a test policy/account/cohort:

```python
repository = EngagementRepository(disposable_url)
repository.register_policy(validated_policy)
repository.register_account(learner_uuid, validated_policy.policy_key)
repository.create_league("development-cohort", policy_key=validated_policy.policy_key,
                         title="Development cohort")
repository.register_membership(learner_uuid, "development-cohort")  # starts opted out

# After the server verifies the source activity really completed:
receipt = repository.award(learner_uuid, subject="maths", action="practice_completed",
                           source_key="canonical-activity:first-completion")
progress = repository.progress(learner_uuid)

# After explicit learner opt-in and any required guardian/access checks:
repository.set_opt_in(learner_uuid, "development-cohort", True)
board = repository.leaderboard(learner_uuid, "development-cohort")
```

The caller supplies authenticated server-owned learner IDs. Administrative
configuration, eligibility and corrections are trusted server methods. They are
not learner APIs. Raw table access and generic award endpoints must remain private.

**Canonical source identity is essential:** the future adapter must use the actual
rewardable unit, such as first completion of a lesson/eligible practice activity,
not a random request ID or a fresh retake session ID. It must verify ownership,
persisted completion, eligible content, non-preview status and prior reward
eligibility. A valid database UUID alone does not prove a completed activity.
This foundation does not inspect Maths/English/GAT source tables and cannot prove
that an arbitrary caller's supplied source key represents real learning.

The allowed action vocabulary is `lesson_completed`, `practice_completed` and
`checkpoint_passed`, separately configured per Maths/English/GAT subject. Login,
hint/tutor use, answer speed and protected baseline/endline submissions have no
action type. The adapter must still distinguish ordinary checkpoints from
protected diagnostics and reject synthetic/draft/test activity.

## Verification and CI

```sh
uv run --project services/learning_api --locked pytest -q services/learning_api/tests/test_engagement_policy.py
uv run --project services/learning_api --locked pytest -q services/learning_api/tests/test_engagement_postgres.py
```

The second command requires a disposable `TEST_DATABASE_URL` with CREATE DATABASE
permission. Tests create unique `engagement_test_*` databases and remove only
their own databases. CI's existing unit/PostgreSQL jobs discover both test files;
the normal migration and populated-upgrade checks also exercise migration 56
against the full schema. Synthetic point values and cohorts stay inside tests.

Local results on 17 November: **25 targeted tests passed** (10 policy/calendar,
11 real PostgreSQL engagement and 4 populated-upgrade/import regressions).
Normal bootstrap applied migration 56 and verified existing Maths/English content.
API-tree Ruff lint, changed-file format checks, migration-safety checks and
`git diff --check` passed. GitHub CI and hosted acceptance have not run these
local changes.

## Synthetic learner preview

Follow-up 10 connects the ledger to authenticated test-only progress, opt-in and standings
endpoints and the local `/engagement-test` page. Production policy and release decisions
remain W4 work. [Setup and verification](../evidence/ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md).

## Remaining W4 work

1. Agree qualifying units, first-completion/retake rules, point values, caps,
   timezone, corrections, cohort eligibility and consent/opt-in wording. Bound
   farming opportunities across new session IDs/content revisions.
2. Priority 13 supplies verified Maths/English adapters, atomic capture/delivery,
   bounded reconciliation and crash/replay regressions; see the delivery document.
   GAT previews remain explicitly excluded. Agree production eligibility/rules,
   provide a published non-preview GAT path and configure hosted worker scheduling,
   retry/backoff/alerts before activating real learners. No production account is enabled.
3. Extend the test endpoints for production private progress, opt-in and standings; restrict policy/cohort/exclusion/correction operations to the
   appropriate admin roles. Do not accept arbitrary XP amounts or source IDs
   from the browser. Add schema/config readiness and safe unavailable behaviour.
4. Integrate private responses and eligible standings into production learner navigation. Cover empty/opted-out/
   excluded states, ties, reset and screen-reader announcements. Do not show
   fixture players as real or expose names/emails through analytics/logs.
5. Priorities 11 and 13 extended account-deletion preview counts/fingerprints to
   include engagement and delivery records. Auth-user deletion cascades the ledger,
   reversals and memberships; direct evidence deletion remains blocked.
6. Verify hosted reconciliation, restart/replay, opt-out and a real weekly
   rollover during beta; attach exact-candidate evidence to the release report.
   League readiness remains unverified until those requirements pass.
