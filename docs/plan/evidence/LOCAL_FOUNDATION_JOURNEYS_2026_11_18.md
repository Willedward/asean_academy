# Priority 14 — local journeys and player recovery

Date: 18 November 2026 (Asia/Singapore).
Baseline: Priority 13 commit `f4024898`, branch `audit/reconcile-2026-11-16`.

## Player fixes

| Defect | Result |
| --- | --- |
| A wrong checkpoint answer was final on the server but left retry controls in the player. | Both player layouts now use `question_finished` to disable editing and show Continue. Final wrong checkpoint feedback says the answer was recorded and directs the learner to continue. Unreadable, uncounted submissions remain editable. |
| Reloading or using another browser lost opened hints and the already-unlocked Give up control. | The owned next-question response now includes `unlocked_hints`, containing only stages already opened. The player restores those hints and the server's solution availability. A later format error does not hide help that was already unlocked. Loading another question resets the previous question's local feedback/help. |

Four new component regression cases (two layouts for each defect) failed against
the old player, then passed after the fixes. Both old Playwright `test.fail(true)`
markers were removed. The browser tests now click Continue after a wrong final
checkpoint answer and restore help without reopening hints or submitting an extra
wrong answer. **All 26 Chromium journeys pass normally, with no expected failures,
skips or fixme markers in the E2E directory.**

The additive API field is defined in `practice_contracts.py`, exported OpenAPI and
generated TypeScript. PostgreSQL and SQLite use the same hint serializer. New
sessions return an empty list until a hint is opened; stage 1 does not reveal stage
2, and checkpoints return no hints. There is no schema migration or content
revision change. Deploy the matching API/web candidate together to get restored
help; the new UI tolerates an older response without the optional field.

## Local coverage map

| Layer | Journey actually exercised |
| --- | --- |
| Chromium + real local web/API/PostgreSQL | Invitation/onboarding, two-course navigation, Maths practice/mastery/checkpoints/retry scheduling, cross-year diagnostic, tutor fallback/quota, second-browser resume, English essay autosave/submission/self-review/fixture feedback, role boundaries and existing responsive/keyboard checks |
| Combined backend journey + real PostgreSQL | One synthetic learner completes Maths and English practice; verified completion delivery awards XP once; GAT preview responses survive a new repository instance and submission replay; league opt-out removes public access while private XP remains |
| Separate worker/import processes | The GAT draft importer CLI persists an original synthetic fixture. The fake essay-worker CLI consumes a real immutable submission, self-review, pinned rubric and allowance reservation; a second process finds no duplicate job. Validated fake feedback remains hidden from learner reports |
| Signed fake payment flow | Pending order has no synthetic access; a signed payment grants only the linked learner, restart/replay preserves one settlement, an outsider cannot read the order, and refund revokes the test pass without deleting learning evidence |

The combined backend case is
`services/learning_api/tests/test_foundation_journeys_postgres.py`. It is discovered
by the existing PostgreSQL CI job. It reuses synthetic fixtures and actual service
methods from the prior foundation tests rather than inventing learner routes or
opening generic XP/payment/provider endpoints. CLI subprocesses run with an
explicit disposable `TEST_DATABASE_URL` and local environment; their output is
captured without printing database connection strings on assertion failure.

GAT, leagues and fake payments still have **no connected learner browser flow**.
This is backend integration evidence for those modules. It does not demonstrate
production checkout, production entitlement enforcement, live essay marking or
GAT/league browser acceptance. The browser's essay fixture feedback and the
worker's validated fake output remain distinct test paths. No live provider or
payment integration was activated.

## Verification

Local logs: `/private/tmp/nextscholar-p14/` (not committed or portable CI evidence).

- Chromium: **26 passed**, including both repaired regressions and their serial
  follow-on mastery/resume journeys.
- Full PostgreSQL suite on a clean migrated/imported database: **118 passed**,
  including the new combined foundation journey and existing ownership, worker,
  payment, XP, erasure and populated-upgrade/import cases.
- Changed SQLite practice suite: **18 passed**. API support-flow assertions verify
  the read-only response restores exactly the already-opened hint content.
- Component regression suite: **13 passed** across the two player test files.
- Full web suite: **203 passed in 55 files** with `vitest run --maxWorkers=2`;
  OpenAPI/fixtures, ESLint and TypeScript passed. The production build passed with
  **204 generated pages**.
- Full API unit suite: **373 passed**. Python lint, whitespace and migration-safety
  checks passed. No GitHub candidate CI or hosted acceptance run is included.

An initial web type check caught unsupported selector options in the new tests;
those were corrected. A later full web unit run had eight simultaneous async
failures after a shared approximately 255-second pause. The bounded-worker rerun
uses unchanged timeouts and assertions; the unsuccessful attempt is not counted
as passing evidence. No test was disabled to make the suite green.

Reproduce using the existing CI setup: fresh local database with a name containing
`e2e`, migrations, Maths/course/English imports, then `seed_e2e.py` and
`E2E_DATABASE_URL=<disposable-url> corepack pnpm test:e2e`. Browser journeys are
one-shot and intentionally use zero retries because the serial tests mutate their
own learner state. Recreate the database before repeating them. Database journeys
use a separate fully imported `TEST_DATABASE_URL`; the fixtures create and remove
their own clones.

No question source, human review/approval, reward policy or hosted state changed.
Synthetic publication and release records exist only in disposable test fixtures.
The core API still requires migration 59; optional completion delivery requires
migration 60 as documented in [Priority 13](../platform/ENGAGEMENT_COMPLETION_DELIVERY.md).

## Next work

Priority 15 is authoritative database/candidate/freshness adapters for the launch
readiness report, preserving human approval gates. Start it when William requests
it. Hosted Google sign-in, provider/payment/reward decisions, publication and
calibration, connected foundation APIs/UI, weekly rollover, expanded recovery and
full accessibility acceptance remain in the launch roadmap.
