# Priority 11 — consolidation review and verification

Completed locally on 17 November 2026, Asia/Singapore. William authorised this
preparation work during the general finals pause. The checkpoint consolidates
priorities 1–10 and fixes integration regressions; it does not authorise release.

## Candidate and review boundary

- Branch: `audit/reconcile-2026-11-16`.
- Reconciled baseline: `2897e8e25d95f82e5f2ec9e499a51ec1d89cd78d`.
- Verified code checkpoint: `33e25c0f7a9e21f859dcc671807dad06e547e5f4`.
- The final documentation commit adds this report, the roadmap and refreshed
  handoff/audit. It does not change the verified application, test or content code.
- `git fetch origin` confirmed integration still at `3e6bbade` and main still at
  `bd9f5c6b`. No upstream merge was needed. Refresh again before eventual submission.
- Work is preserved in separate local commits. No branch was pushed, PR submitted,
  cloud configuration changed or deployment performed. GitHub Actions has not run
  this candidate. The prepared PR text below can be used when submitting it.
- No source question/lesson revisions or human review decisions changed. Six
  existing-draft diagnostic packet exports are included; the authoring checker
  accepts this as an evidence-only refresh with no active claims.

## Reviewable commits

| Commit | Scope |
| --- | --- |
| `48da97cc` | Priority 2: six diagnostic reviewer packets |
| `c8656ced` | Priorities 4–5: populated upgrades, readiness reporting and CI |
| `25c6c803` | Priority 6 plus consolidation fixes: learner recovery, actual Next.js refetching retry and generated-output lint exclusions |
| `286180f2` | Priority 7: draft-only GAT models, import and persisted assessments; migration 55 |
| `53cd2ef7` | Priority 8: XP ledger, streaks and opt-in leagues; migration 56 |
| `b84c6f8a` | Priority 9: bounded fake essay worker and lease recovery; migration 57 |
| `3d5bd1db` | Priority 10: isolated fake orders/events/access; migration 58 |
| `33e25c0f` | Priority 11: deletion preview integration, freshness and schema compatibility |

Priorities 1 and 3 supply the reconciled history and updated planning/handoff
documents. This is a consolidation series targeting integration, not a set of new
question-authoring batches. Existing draft status and publication gates remain.

## Integration findings fixed

1. **Account erasure previews missed optional foundations.** The full PostgreSQL
   suite failed on the missing `engagement_accounts` count. Previews now include
   owned GAT sessions/save receipts/responses and XP/accounts/memberships when
   installed, with zero counts on older supported schemas. New XP activity makes a
   preview stale. Real persisted GAT and append-only XP/compensation records are
   removed by the normal account-erasure cascade. Tests exercise schema floor 47,
   pre-foundation schema 54 and the current schema.
2. **Synthetic payment records restricted deletion without a useful outcome.**
   Previews now count both learner and payer relationships and related test receipts.
   Execution returns `deletion_payment_records_present` before any deletion/audit
   mutation when test orders exist. Synthetic receipts remain immutable; discard
   their disposable database after testing. This does not decide production
   financial retention or guardian-account erasure policy.
3. **Page recovery used state reset without refetching.** Installed Next.js 16.3.6
   documentation/runtime distinguish `reset()` from `retry()`. The manual recovery
   button now calls the refetching `retry()` prop and its test verifies that action.
4. **Lint failed after browser tests generated a separate build.** ESLint now
   excludes `.next-e2e`, Playwright reports and test output, alongside the existing
   `.next` exclusion. Source lint remains enabled. The complete web pipeline passed
   with browser artifacts still present.

## Verification and its limits

| Check | Final result |
| --- | --- |
| Question-bank suite | **1,044 passed** |
| API non-PostgreSQL suite | **362 passed**; PostgreSQL cases deliberately run separately |
| Complete PostgreSQL suite after the erasure fix | **94 passed**, including four populated upgrade/import regressions |
| Minimum-schema supplementary check | **1 additional distinct passing PostgreSQL case** at revision 47; the four-case compatibility rerun also reconfirmed the three overlapping cases |
| Web contract export, source lint and type checking | Passed; committed OpenAPI/types/fixtures unchanged |
| Web unit tests | **196 passed**, 55 files |
| Production web build | Passed; **204 pages** generated |
| Existing authenticated Chromium journeys | Expectations met: **24 normal passes and 2 pre-existing expected failures**, detailed below; retries disabled |
| Deployment/smoke script regressions | **19 passed** |
| Python lint, migration safety and diff checks | Passed; no new destructive-migration allowance |
| Authoring PR check | Passed: six evidence-only batches, **0 errors/duplicates**, 45 existing Maths warnings |
| Course registry, Maths authoring/claims and English authoring | Passed; 0 active Maths claims; English 112 batches/214 records, 0 errors |
| Readiness including Maths diagnostics | **94 batches: 90 ready, 4 complete, 0 blocked/in progress, 0 pending assets** |
| English Sprint packet export | Passed using the normal supported exporter |
| Existing backup/restore drill | Passed for its **33 explicitly listed tables** using synthetic learner data |

There are **95 distinct passing PostgreSQL checks** across the complete run and
the additional minimum-schema case. Do not add the overlapping targeted reruns
again. The full unit suite preceded the final erasure change; the relevant account
unit test and full PostgreSQL suite were rerun after that change. The supplementary
schema-floor test was added afterward without changing application code.

The first combined database run found one erasure-preview failure; it was fixed
and the entire database suite rerun. The first sandboxed Turbopack build stalled
and was stopped. Production builds completed outside that restricted process
sandbox. A subsequent lint run found generated browser output and was fixed;
the complete final web command passed afterward. These attempts are retained in
the local logs rather than counted as successful checks.

The restore script dumps the database but compares signatures only for its 33
listed tables. Populated English/GAT/engagement/essay-worker/payment recovery
coverage needs expansion in Priority 16. This run is not evidence for those
unlisted tables, hosted backups, credentials or operational recovery times.

All database work used disposable local databases and synthetic identities. The
existing E2E seed creates fixture release records solely in that isolated database;
they are neither human academic decisions nor release evidence. No paid provider,
real merchant, hosted learner sign-in or real learner data was used. The three
Priority 11 databases and per-test databases were dropped; the temporary server
was stopped after verification. Raw logs are local, not PR artifacts.

Local log directory: `/private/tmp/nextscholar-p11.5Ib4t2/`; `log-manifest.json`
records hashes of the main results. Temporary files are not durable release
evidence. This committed report preserves the findings and commands.

## Existing browser defects remain open

Playwright exits successfully because these tests already use `test.fail(true)`.
They must not be described as healthy learner journeys or silently counted as
26 ordinary passes:

| Existing expected failure | Learner effect | Source |
| --- | --- | --- |
| Wrong checkpoint answer does not advance normally | The API resolves the answer, but the player offers retry controls without Continue; reloading is needed | `apps/web/e2e/sec3-entry-checkpoint-mastery.spec.ts` |
| Resumed question loses unlocked help state | Opened hints and Give up availability are not restored from the server until another action | `apps/web/e2e/sec3-entry-support-resume.spec.ts` |

Repair these during Priority 14's journey work and remove each expected-failure
marker only when its regression passes normally. This consolidation records them;
it does not treat successful test-run exit as permission to release them.

## Reproduction

Use an isolated database with all migrations/imports; match the CI setup in
`.github/workflows/ci.yml`. Commands below do not configure cloud credentials.

```sh
uv run --project question_bank --locked pytest -q question_bank/tests
uv run --project services/learning_api --locked pytest -q services/learning_api/tests -m 'not postgres'
TEST_DATABASE_URL='<disposable migrated/imported database>' \
  uv run --project services/learning_api --locked pytest -q services/learning_api/tests -m postgres
uv run --project services/learning_api --locked pytest -q \
  scripts/test_smoke_deployment.py scripts/test_deploy_workflows.py
corepack pnpm ci:web
# Use a separate fresh local E2E database and the existing seed_e2e.py first.
E2E_DATABASE_URL='<fresh prepared local E2E database>' corepack pnpm test:e2e
python3 scripts/check_migration_safety.py
git diff --check
```

With the final test inventory, a fresh complete PostgreSQL run collects all 95
cases together. The original combined run had 94 before the minimum-schema case
was added. Read test annotations as well as process exit codes.

## Prepared draft PR

**Base:** `feature/bulk-question-authoring-pipeline`

**Title:** Consolidate technical foundations and verify their integration

**Body:**

The pre-finals preparation work had accumulated as uncommitted changes. This
series preserves the six diagnostic packet exports, upgrade/readiness tooling,
learner recovery fixes and isolated GAT, engagement, fake essay-worker and fake
payment foundations in reviewable commits. Full integration verification also
fixes account-deletion preview coverage/freshness, Next.js refetching retry and
linting of generated browser builds.

Validated locally: 1,044 question-bank tests, 362 API unit tests, 95 distinct
PostgreSQL cases, 196 web tests, contracts/types/lint, the 204-page production
build, authoring/readiness checks and the existing 33-table restore drill.
Chromium expectations are met with 24 ordinary passes and two documented,
pre-existing expected failures. See this report for the exact commands and limits.

All content remains draft. New subject/engagement modules have no learner route;
fake essay output is hidden from learner reports and fake grants never authorise
production access. Live providers, merchant integration, human review/calibration,
hosted acceptance and release approval remain outstanding. No deployment is included.

## Next authorised boundary

Priorities 1–11 are locally complete within the documented preparation scopes.
Priorities 12–17 are proposed follow-up work, to be started when William requests:

| Priority | Next deliverable |
| --- | --- |
| 12 | Security/ownership regressions and technical fixes, including protected-answer isolation |
| 13 | Reliable delivery from verified canonical learning completions to the XP ledger, using explicit test policies |
| 14 | Local end-to-end journeys for foundations; repair the two known player defects before normal acceptance |
| 15 | Authoritative database/candidate/freshness adapters for readiness, preserving human approval gates |
| 16 | Recovery coverage for all new persisted data, rollback and privacy-safe operator diagnostics |
| 17 | Keyboard/accessibility, responsive navigation, links and recovery improvements |

Human content/blueprint/reward/payment-policy decisions and hosted release evidence
remain separate dependencies in the launch roadmap. The next recommended task is
Priority 12; do not infer permission to deploy or activate live providers from this report.
