# Follow-up 10 — synthetic XP, streaks and leagues

Implemented locally on 28 November 2026 after GAT learner preview checkpoint `599cfe09`.
The local `/engagement-test` page shows private total, weekly and daily XP, current and longest
streaks, and the assigned synthetic league. A test learner can opt in, see weekly standings,
and opt out. The launch's reward policy and production access decisions remain open.

## Test policy and data flow

The fixed policy uses Asia/Jakarta, Monday midnight rollover and a daily cap of 25 XP.
Maths practice and checkpoints award 10 and 15 XP. English practice and checkpoints award 5
and 10 XP. All four actions qualify for the streak. These are synthetic values chosen to
exercise the existing cap, credit calendar and different subject rules.

The preview reads the existing ledger and streak calculations. In a disposable test database,
eligible Maths and English completions reach the ledger through the existing completion outbox
and worker. GAT preview activity is excluded. The browser fixture instead seeds one example
award per test learner, so the browser journey can exercise the feature without publishing
content or completing a lesson. The PostgreSQL integration test separately exercises real source
completion, delivery and the learner HTTP response.

Private XP is independent of league visibility. Opt-in starts a new public scoring window
at database server time. Opting in again while already joined preserves that window.
Opt-out removes the alias and weekly score from other members' views. Rejoining uses a fresh
window. Excluded accounts can withdraw an existing opt-in and continue to read private progress.
Tied scores share competition rank. The page asks the learner to refresh if a write's response
is interrupted and hides the previously loaded standings until the server confirms the state.

## Test access and setup

Both web and API require `ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED=true` in test mode
with signed E2E authentication. The API additionally requires a loopback database named for
test or E2E use and an account with the exact synthetic policy. The routes use the caller's
verified identity and a fixed cohort. Learners can set only their own opt-in preference.

| Endpoint under `/api/v1/test/engagement` | Behaviour |
| --- | --- |
| `GET /progress` | Private XP/streak totals and own league status |
| `PUT /opt-in` | Set an explicit boolean preference on the assigned membership |
| `GET /standings` | Current week for eligible opted-in members, with alias, rank, XP and an own-row marker |

All three routes have learner rate limits and private, no-store responses. Standings omit
learner IDs, names, email addresses and activity identifiers. The membership and ranking
queries require the account's policy to match the assigned league. The API fails safely if
storage is unavailable or row security would filter results. Existing migrations 56 and 60
provide the ledger and delivery tables. There is no new migration.

Browser CI prepares its disposable database through the normal migration and course-import
steps. It seeds the engagement fixture and opts in through `E2E_ENGAGEMENT_PREVIEW=true`,
which Playwright passes as the feature flag to both local servers. From the repo root, with a
freshly prepared E2E database and the ordinary E2E setup completed:

```sh
E2E_ENGAGEMENT_PREVIEW=true TEST_DATABASE_URL="$E2E_DATABASE_URL" \
  uv run --project services/learning_api --locked python services/learning_api/scripts/seed_engagement_preview.py
E2E_ENGAGEMENT_PREVIEW=true corepack pnpm test:e2e e2e/engagement-preview.spec.ts
```

The fixture seeds `league.learner@example.test` (private) and `league.peer@example.test`
(opted in). Recreate the disposable database for a fresh fixture run. For a manual local
session, use the signed E2E login and open `/engagement-test`. The normal learner navigation
has no link to the preview.

## Verification

- 99 selected Python unit and workflow/evidence tests passed.
- 36 PostgreSQL cases passed, including ledger, completion delivery, the new private-progress
  and standings integration, and the existing GAT preview cases. The database fixture's name
  was corrected to match the test-only gate before the passing run.
- 226 web unit tests, lint, TypeScript and the production build passed.
- The combined Chromium run passed all 31 existing journeys. The new engagement case passed
  on a focused rerun after narrowing its error-message selector to exclude Next.js's route
  announcer. The new case covers test sign-in, keyboard opt-in, persistence after reload,
  peer visibility and recovery from a lost opt-out response at phone width.

The next follow-up is essay job orchestration and recovery with simulated providers.
Production engagement still requires approved rules, eligibility and consent wording, release
checks, hosted worker operations, and a witnessed weekly rollover. See the
[engagement foundation](../platform/ENGAGEMENT_FOUNDATION.md) and [completion delivery](../platform/ENGAGEMENT_COMPLETION_DELIVERY.md).
