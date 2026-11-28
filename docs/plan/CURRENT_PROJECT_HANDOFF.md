# Current project handoff

Updated: 28 November 2026 (Asia/Singapore)

This is the short restart file for a new session or collaborator. Read it before loading
the larger plans; do not use the full chat transcript as project state.

## Start here: state on 28 November 2026

This is the current operating summary. For evidence and the full delivery sequence, read
[`REPOSITORY_RECONCILIATION_AUDIT_2026_11_16.md`](REPOSITORY_RECONCILIATION_AUDIT_2026_11_16.md)
and [`LAUNCH_EXECUTION_ROADMAP_2026_11_16.md`](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md). Older notes
below are archival and must not be used as the active queue without checking the current repository.

### Product and schedule

- The requested pilot includes Mathematics (Sec 1 and Sec 2), English, GAT, leagues and automated
  essay marking. The tutor also remains in scope.
- Target: invited free beta at the end of December 2026; small paid pilot in early January 2027.
  These are gated planning targets, not release promises.
- General feature work is paused through 27 November for finals. William separately authorised
  preparation priorities 1–17: baseline reconciliation, diagnostic packet exports, handoff refresh,
  populated-database upgrade/import regressions, cross-subject readiness reporting and locked-lesson
  navigation/error states, the GAT schema/persistence/assessment foundation, and the XP/streak/league
  foundation, the offline essay worker with a fake provider, fake orders/payments/access, and
  consolidation with combined verification, security/ownership regressions, and verified completion
  delivery to XP, local foundation journeys plus the two player fixes, and direct database/API
  readiness observations, expanded recovery/rollback tooling with aggregate diagnostics, and
  targeted keyboard/responsive-navigation improvements.
  These are complete locally within their stated scopes;
  release and hosted acceptance requirements remain outstanding.
- The CTO expects 30–40 hours/week after finals; reviewer and Alvaro availability remains to be
  confirmed. Multiple Claude and Codex subscriptions can support parallel implementation sessions,
  but do not add human academic approval capacity.
- William requested the detailed payments, accounting/reporting and automatic activation plan
  on 24 November. Read
  [`BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md`](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md).
  **No bank, gateway, agency or collection channel is selected.** Bank transfer can use a
  direct trusted bank integration or a third-party collector; ordinary transfers without a
  trusted feed require an explicit manual process. Planning is complete; implementation and
  commercial/finance decisions are scheduled from 28 November onward.

### Current Git and local changes

- Work on `audit/reconcile-2026-11-16`. The latest checkpoint follows the billing/finance
  plan (`fcb3bb81`), English review coverage (`a67fab64`), cost extraction (`8cda66d2`)
  and startup profiling (`ae250c0c`), then browser evidence (`a9d6ed8d`). Follow-up task 5
  adds review-cache/export privacy fixes and access regressions. The last complete browser
  run remains bound to `ae250c0c`; it predates these backend privacy changes.
  Follow-up task 6 builds on privacy checkpoint `519aae0e`, adding the offline restart audit
  and candidate/timestamp metadata in evidence producers.
  Use `git log -1` for the latest checkpoint's exact SHA.
  The reconciliation baseline is merge commit `2897e8e25d95f82e5f2ec9e499a51ec1d89cd78d`.
  This preserves local handover commit `5feff105` and merges integration `3e6bbade` without
  conflicts. No push or PR has been made.
- Before continuing after the pause, fetch and check whether GitHub integration has advanced. If it
  has, merge its new tip into this branch and rerun the affected checks.
- Priority 11 preserved the accumulated work in eight local commits plus the final documentation
  commit. See [`CONSOLIDATION_REVIEW_2026_11_17.md`](CONSOLIDATION_REVIEW_2026_11_17.md) for the
  commit map, exact verification and prepared draft PR. These have not been pushed or submitted.
  A fresh fetch on 17 November confirmed integration remains `3e6bbade`.
- Priority 12 follows the documentation checkpoint `141b5244`. See
  [`SECURITY_OWNERSHIP_REVIEW_2026_11_17.md`](SECURITY_OWNERSHIP_REVIEW_2026_11_17.md)
  for its security fixes, regression evidence and migration order. No hosted changes were made.
- Priority 13 follows `48ea08c4`; its optional migration 60, completion verifier,
  outbox worker, tests and configuration/recovery contract are documented in
  [`ENGAGEMENT_COMPLETION_DELIVERY.md`](ENGAGEMENT_COMPLETION_DELIVERY.md).
- Priority 14 follows `f4024898`. The two player expected failures recorded in
  Priority 11 are now fixed and pass normally. See
  [`LOCAL_FOUNDATION_JOURNEYS_2026_11_18.md`](LOCAL_FOUNDATION_JOURNEYS_2026_11_18.md)
  for current coverage and its local/backend-only limits.
- Priority 15 follows `3fc42d9e`. Read
  [`AUTHORITATIVE_LAUNCH_READINESS_2026_11_18.md`](AUTHORITATIVE_LAUNCH_READINESS_2026_11_18.md)
  and the report CLI guide before collecting explicit database/API observations.
  No new migration, source revision, approval, provider activation or deployment was added.
- Priority 16 follows `ef174cae`. Read
  [`RECOVERY_ROLLBACK_2026_11_19.md`](RECOVERY_ROLLBACK_2026_11_19.md) for expanded
  snapshot/ACL/RLS/sequence verification, aggregate diagnostics, worker restart order and
  rollback limits. The requested post-finals human checklist is preserved below.
- Priority 17 follows `f0c63bde`: the phone learner shell exposes sign-out, older learner
  pages have a focusable skip target, long desktop sidebars can scroll and the admin mobile
  menu closes when resizing to desktop. Local verification passed **206 web unit tests**,
  lint, type checks and the 204-page production build, plus **three selected Chromium journeys** covering 390/768/1440
  widths, skip-link activation, admin menu resize, phone sign-out and progress restoration.
  Real phone/screen-reader and full accessibility acceptance remain outstanding. See the
  [targeted accessibility report](ACCESSIBILITY_NAVIGATION_2026_11_23.md) and
  [`HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md`](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md)
  for William's requested consolidated human review and release work list. This is targeted
  preparation, not comprehensive accessibility or hosted release acceptance.
- Follow-up preparation task 1 (25 November) closes the 19-item English review gap: all
  382 records now support review, including 13 essay prompts, one rubric and five protected
  assessment forms. New kinds pin dependency fingerprints and have protected reviewer UI;
  draft content remains unapproved. Migration `202611250061` introduced this change; the current API also requires migration 62;
  required schema floor is now 61. Verification: 419 API unit tests initially passed, then
  the one stale schema expectation was corrected and all 21 tutor tests passed on rerun;
  all 420 selected API tests are covered. Also passed: **139 PostgreSQL tests, 209 web tests,
  26 operations tests**, lint, TypeScript and the 204-page build. The read-only readiness CLI
  confirms 382 required English records with zero uncovered; approvals/publication stay blocked
  and release remains unauthorised. Read
  [`ENGLISH_REVIEW_COVERAGE_2026_11_25.md`](ENGLISH_REVIEW_COVERAGE_2026_11_25.md).
- Follow-up preparation task 2 (25 November) adds canonical read-only tutor/essay execution
  valuations and private JSON/CSV exports in test mode. It deduplicates corroborating events,
  separates reserved budget/unknown released charges, preserves micro-SGD and flags missing
  supplier-call/invoice evidence. No production extraction, finance writes or provider calls
  are enabled. **57 targeted unit/regression tests, three real PostgreSQL cases (including
  actual CLI export), 26 operations/workflow checks**, Python lint/format and whitespace
  checks passed. See [usage/cost extraction](AI_USAGE_COST_EXTRACTION_2026_11_25.md).
- Follow-up preparation task 3 (25 November) profiles cold/warm/concurrent readiness and
  removes duplicate first-time Maths/English snapshot validation with a per-catalogue lock.
  Four cold test-mode requests changed from four five-second timeouts to four 200s in
  3.906–3.908 s locally. Preview startup already warmed content before traffic; no production
  defect or hosted performance budget is asserted. All per-request live schema/ACL/content
  checks and the probe timeout remain unchanged. See
  [startup/readiness performance](STARTUP_READINESS_PERFORMANCE_2026_11_25.md).
  Verification: **439 full API unit tests**, two additional profiler-target guards tested
  separately, **21 PostgreSQL regression cases**, **26 operations/workflow checks**, Python
  lint/format and documentation/evidence/whitespace checks passed. All 46 post-fix loopback
  HTTP probes passed; hosted timing remains unverified.
- Follow-up preparation task 4 (26 November) runs the complete current browser suite:
  **27 Chromium journeys passed in 2.2 minutes**, first run, with zero failures/skips/retries.
  Fresh database, two synthetic administrators/eight learners and a cleared E2E build cache;
  no product/test changes were required. Two renderer stream-close messages during one
  navigation/reload were inspected and retained in the report; no console-clean claim is made.
  See [complete browser regression](BROWSER_REGRESSION_2026_11_26.md) for exact-candidate
  evidence, coverage and hosted/live-provider limits. Temporary servers are stopped and
  the disposable database was removed.
- Follow-up preparation task 5 (26 November) tests the new review/reporting boundaries.
  Direct review API responses now explicitly use `private, no-store`; CSV escaping covers
  control/full-width formula prefixes and quotes every cell without changing canonical JSON.
  Outsider/forged-role/revoked-staff checks, editorial-versus-academic permissions, raw-table
  denial and persisted private-data omission pass in disposable databases. Targeted results:
  **58 unit cases, five PostgreSQL cases, three web proxy checks and 26 operations checks**.
  Full verification passed: **484 API unit tests and 152 PostgreSQL tests**, plus lint/format,
  document links and whitespace checks. Temporary databases/server were removed/stopped. Read
  [review/report privacy](REVIEW_REPORT_PRIVACY_2026_11_26.md).
- Follow-up preparation task 6 (26 November) adds an automated offline restart audit for
  local links/anchors, required files, artifact formats, candidate/source identity and freshness.
  Run `python3 scripts/check_restart_evidence.py --output-dir /private/tmp/restart-audit-new`
  from the intended candidate. **66 targeted tests**, web lint/TypeScript and Python lint/format
  passed. CI gates structural defects but retains all freshness/candidate blockers in its report;
  its green structural step never means current evidence or release is ready. The real checkout
  correctly flags the old browser SHA/harness, unbound/outdated startup comparison and missing
  fresh launch observations. Regenerate evidence honestly on the chosen clean candidate at
  restart; do not edit historical dates/SHAs. See [restart evidence guide](RESTART_EVIDENCE_CHECK_2026_11_26.md).
- Follow-up preparation task 7 (26 November), separately authorised, adds durable provider-call
  receipts and per-dispatch cost reporting. Tutor HTTP retries have distinct IDs; essay failures
  retain reported usage before allowance release. Unknown charges remain null, and receipt replay
  cannot duplicate costs. Apply **migration `202611260062`** before this API/worker (the current
  schema floor; 63 migration files). Final verification on 27 November passed **505 API unit
  tests, 158 PostgreSQL tests, 86 final focused cases and 62 operations/evidence tests**, plus
  lint/migration/structural checks. Read [call receipt contract and validation](AI_CALL_RECEIPTS_2026_11_26.md).
  This extends B4 groundwork without activating a provider or changing finance/retention policy.
  Follow-ups 9 through 11 are described below.
  This follow-up queue is separate from the earlier completed priorities 1–17.
- Follow-up preparation task 8 (27 November) adds **Admin → GAT inventory** and privacy-limited
  GAT activity on student detail, clearer erasure labels and GAT fingerprints in signed deletion
  previews. Existing counts/cascades were reused; same-count answer edits and submissions now
  invalidate the preview. Database-resolved staff roles gate all reads, and academic-only erasure
  remains enforced. No migration/content revision/approval was added; schema floor remains 62.
  Verification passed **514 API unit tests, 23 affected PostgreSQL tests, 215 web tests and two
  new Chromium journeys**, plus lint/types/build and 36 evidence-tool tests. Disposable databases
  were removed and PostgreSQL stopped. The preceding receipt checkpoint is `69dfb6ec`; use
  `git log -1` for this follow-up's local commit. No push or deployment was made.
  Read [GAT administration coverage](GAT_ADMINISTRATION_2026_11_27.md).
- Follow-up preparation task 9 (28 November), explicitly authorised, connects the fixed synthetic
  GAT fixture to authenticated/rate-limited test-only endpoints and `/gat-test` screens. Autosave,
  exact-key retries, conflict recovery, countdown, resume, submission and results are implemented.
  Each transaction verifies the exact fixture and schema; production/preview/development gates
  stay closed. No live eligibility/retake/publication policy or academic approval was introduced.
  CI opts into the synthetic fixture and two new browser journeys. Verification: **536 full API
  unit cases plus 35 final guard/workflow checks, 16 PostgreSQL cases, 220 full web tests plus
  11 final preview/layout cases, all 31 Chromium journeys**, lint/types/build and 36 evidence tests. See
  [GAT test learner flow](GAT_TEST_LEARNER_FLOW_2026_11_28.md) for setup, verification and limits.
  No new migration; schema floor remains 62. GitHub fetch on 28 November confirms integration
  remains `3e6bbade`, already contained in this branch; there is no incoming reconciliation work.
- Follow-up preparation task 10 (28 November) connects private XP and streaks, league opt-in
  and current standings in the local `/engagement-test` preview. It uses a fixed synthetic
  policy, signed test identities and the existing reward ledger. Verified Maths and English
  completion delivery reaches the learner API in disposable PostgreSQL tests.
  [Setup, privacy behaviour and verification](ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md).
- Follow-up preparation task 11 (29 November) connects the English essay self-review screen to the
  local simulated worker. A request queues one job and reserves allowance in the same database
  transaction. Learners can reopen the essay to check its status and explicitly retry a failed job.
  Chromium exercised a timeout followed by a successful retry. Production marking still needs a
  real provider, educator calibration, consent and hosted acceptance.
  [Essay job setup and recovery evidence](ESSAY_JOB_ORCHESTRATION_2026_11_29.md).
- Committed preparation includes the six generated diagnostic reviewer packets, November 16
  planning documents, this refreshed handoff, the populated-database regression tests and their CI
  step/documentation, the cross-subject report CLI/tests/CI artifacts, learner navigation/error fixes,
  draft-only GAT source contracts/importer/repository/tests with additive migration 55, and engagement
  policy/ledger/streak/league repository/tests with additive migration 56, plus fake essay-worker
  polling/expiry recovery, CLI/tests and additive migration 57, plus isolated fake-payment
  contracts/gateway/repository/tests and additive migration 58, plus deletion preview compatibility
  and integration regressions.
  Preserve these files. The old
  `.n6-b002-chart-requests.json` and `CODEX_TO_CLAUDE_HANDOFF_2026_11_09.md` are historical; they are
  not the active work queue.

### Verified content and technical state

- Mathematics: 38 banks, 19 topic groups, 2,052 questions; `catalogue-validate` and
  `authoring-validate` pass with 0 errors and 0 duplicate errors. There are 45 lint warnings to
  triage, including possible answer/solution mismatches, hint leaks, near-duplicates and notation.
- Review readiness including diagnostics: 94 batches; 90 ready, 4 complete, 0 blocked, 0 in progress,
  0 pending assets. All 19 diagnostic batches have reviewer packets. Readiness means review can be
  assigned; it is not academic approval or publication.
- English: 51 lessons, 214 question records / 882 scored parts, 78 passages, 25 forms, 13 essay
  prompts and 1 rubric. Foundation and authoring validators pass; recorded decisions remain pending.
- Maths and English source content remains draft. The content and test results do not establish a
  hosted end-to-end release. Hosted API readiness/authenticated learner flows still need fresh
  verification.
- Baseline checks on this merged commit: question-bank tests 1,029 passed; API tests 318 passed and
  34 PostgreSQL-dependent tests skipped; web lint/typecheck passed; 189 web tests passed; production
  web build passed. See the audit for command/environment details.
- Priority 4 adds four real PostgreSQL upgrade/import regressions, all passing on a disposable local
  database. CI now runs them in a named step. See
  [`POPULATED_DATABASE_UPGRADE_TESTS.md`](POPULATED_DATABASE_UPGRADE_TESTS.md) for scenarios and commands.
- Priority 5 adds source-only Maths/English inventory and explicit unverified GAT, essay, league,
  tutor, hosted/operations and paid-pilot evidence checks. See
  [`CROSS_SUBJECT_LAUNCH_READINESS.md`](CROSS_SUBJECT_LAUNCH_READINESS.md). Reports remain blocked;
  Priority 15 supplies named database/API adapters; uncovered domains, hosted acceptance and
  human decisions remain required.
- Priority 6 handles locked lesson starts explicitly, preserves lesson content after a failed practice
  start and offers manual recovery from unexpected page errors. Diagnostic suggestions explain that
  prerequisites may apply. Local tests do not replace a hosted learner walkthrough.
- Priority 7 adds GAT's own source schema, transactional revisioned imports, protected inventory roles
  and PostgreSQL assessment sessions with autosave, timing, deterministic scoring and concurrency
  checks. All content contracts are draft-only; no learner endpoint or release is enabled. See
  [`GAT_ASSESSMENT_FOUNDATION.md`](GAT_ASSESSMENT_FOUNDATION.md) for commands and remaining integration.
  The 30 distinct GAT/upgrade regression checks passed locally, including 9 GAT PostgreSQL cases;
  normal bootstrap also applied optional migration 55 and verified existing Maths/English content.
- Priority 8 adds explicit versioned XP policies, an append-only ledger with compensating events,
  derived streaks, opt-in pseudonymous cohort leagues, deterministic ties and local-week rollover.
  Policies/accounts/cohorts are not seeded and no completion hooks or learner endpoints are enabled.
  See [`ENGAGEMENT_FOUNDATION.md`](ENGAGEMENT_FOUNDATION.md) for provisional semantics and remaining W4 work.
  All 25 targeted policy/engagement/upgrade checks passed; normal bootstrap applied optional migration 56
  and verified existing Maths/English content in the disposable database.
- Priority 9 adds a bounded offline worker for `development-fake`/`deterministic-fake-v1`, persisted
  leases, expired-attempt recovery, safe failure messages and explicit-reservation retries. Fake
  output is excluded from learner feedback reports. No live provider, learner request endpoint or
  release/consent/calibration decision is enabled. See [`ESSAY_FAKE_WORKER.md`](ESSAY_FAKE_WORKER.md).
  Verification passed: 351 API tests, 13 worker PostgreSQL cases, 4 populated-upgrade/import cases
  and the existing non-fake essay submission/provider/report PostgreSQL regression. Normal bootstrap
  applied optional migration 57 and verified existing content. The development database server is stopped.
- Priority 10 adds server-priced synthetic orders, signed fake notifications, durable replay handling,
  atomic order-scoped access grants/revocations and missing-notification reconciliation. No real
  gateway, checkout route or production access enforcement is enabled. See
  [`FAKE_PAYMENT_FOUNDATION.md`](FAKE_PAYMENT_FOUNDATION.md) for the explicit test policies and W5 work.
  All 35 targeted checks passed: 11 contract, 20 payment PostgreSQL and 4 populated-upgrade/import
  tests. Normal bootstrap applied migration 58 and verified existing Maths/English content.
- Priority 11's combined checks passed: 1,044 question-bank, 362 API unit, 95 distinct PostgreSQL
  checks (94 in the full run plus the additional minimum-schema case), 196 web tests, web contracts/
  types/lint and the 204-page production build. Fixed erasure-preview coverage/freshness for the new
  foundations, refetching page retry and linting generated E2E builds. The existing restore drill
  verified its 33 listed tables; expanding recovery coverage remains Priority 16.
  Browser expectations were met with 24 ordinary passes and **two existing expected failures**:
  checkpoint progression after a wrong answer and restoration of unlocked help on resume. Repair
  these in Priority 14; a green runner does not establish that these journeys work.
  Local databases were cleaned up and the temporary server stopped. See the consolidation report.
- Priority 12 restricts protected diagram access, removes browser reads of raw assessment/essay
  feedback evidence, checks tutor ownership at reservation time, and covers suggested replies and
  next-action text in the answer-leakage guard. **Apply migration `202611170059` before deploying
  this candidate**; readiness rejects restored browser read permissions. All content remains draft.
  Local verification: 100 PostgreSQL cases, 363 API unit cases plus the final targeted tutor suite,
  199 web tests, contracts/lint/types and the 204-page production build. See the security report
  for precise scope and remaining limits. Chat already renders structured LaTeX using KaTeX;
  raw `$...$` inside a plain-text reply remains plain text.
- Priority 13 adds optional migration `202611180060`: completion capture, a durable outbox,
  verified Maths/English reward identities, atomic XP/receipt delivery, bounded reconciliation
  and safe retries. GAT previews, protected diagnostics/mocks and shortened/unsupported activity
  earn no XP. No reward policy/account/worker is enabled automatically. **373 API unit and
  117 PostgreSQL tests passed**, plus the final 34-case delivery/ledger/worker regression run and
  fresh migration chain. Read [`ENGAGEMENT_COMPLETION_DELIVERY.md`](ENGAGEMENT_COMPLETION_DELIVERY.md)
  before enabling or extending delivery. Source content remains draft; production reward decisions,
  live GAT, engagement endpoints/UI and hosted rollout evidence remain outstanding.
- Priority 14 fixes final wrong checkpoint progression in both player layouts and restores
  previously opened hints/Give up state from a read-only `unlocked_hints` response. **26 Chromium
  journeys pass normally, with zero expected failures**; the two Priority 11 defects are closed
  locally. The combined backend journey checks real persistence/CLI workers, payment replay/refund,
  GAT resume, XP and league opt-out. API unit: **373 passed**; PostgreSQL: **118 passed**;
  web: **203 passed** with bounded
  workers, contracts/lint/types and the 204-page production build; changed SQLite practice: **18
  passed**. No new migration, source approval, production policy or hosted activation was added.
- Priority 15 adds opt-in read-only repeatable-read database observations, complete candidate SHA
  matching, direct uncached API health/readiness probes and bounded freshness/snapshot checks.
  It checks imported/current identities, all Maths hashes/bank roles, the existing human review/
  publication workflow, exact protected diagnostic plans, English protected pools and review
  coverage, browser column/table SELECT grants and completion-delivery integrity. **402 API unit
  tests pass**, as do **129 full PostgreSQL cases** (including the **11 new isolated cases**)
  and **19 workflow/deployment tests**.
  Reports retain `release_authorized: false` and remain blocked for draft content and missing
  release evidence. Priority 15 identified **19 English items outside the sanctioned
  review catalogue: 13 essay prompts, 1 rubric and 5 non-checkpoint assessment forms**. Follow-up
  task 1 closes this technical gap; human review/publication is still required. The schema
  comparison covers the migration ledger, not every DDL object; API SHA is self-reported and
  operators still verify the selected database/API configuration. See the implementation report.
  Final local CLI observations pass all candidate checks on clean implementation commit
  `fe669fe3`; reports remain blocked (16 free-beta / 17 paid-pilot grouped gates).
  Initial concurrent cold API readiness exceeded the five-second probe timeout; warm probes
  passed without relaxing it. Measure cold-start/readiness latency on the intended host.
- Priority 16 replaces fixed-list restore comparison with discovery of non-system tables and
  materialized views, an exported shared row snapshot, streaming hashes, sequence and table/
  column ACL/RLS checks. Source and target must be explicit and different; the target must be
  empty. Errors do not print raw database-tool output or connection details. The diagnostic CLI
  reads only aggregate schema/queue/delivery/GAT/synthetic-payment/privacy counts and performs no
  recovery actions. **408 API unit tests and 136 full PostgreSQL cases** pass, plus the final **20-case recovery/CLI
  regression** and **26 backup/deployment/workflow unit checks**. The direct CLI restored and
  verified **133 tables** in the synthetic full-suite database; separately populated foundation
  fixtures verify payments, worker leases, pending XP, GAT replay and fake-feedback isolation.
  Actual hosted rollback, PITR, object-storage bytes, global roles/secrets, live-provider/payment
  reconciliation and production RPO/RTO remain human/operator acceptance tasks after finals.
  No new migration, source approval, reward policy, live provider or deployment was added.

### Work order when project execution resumes

Priorities 1–17 are locally complete within their documented scopes. General execution remains
paused for finals until 28 November. Use the consolidated
[human-action checklist](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md) and the following
post-finals release sequence; outstanding product and hosted release work remains.

William separately authorised follow-up preparation tasks 1–3 on 25 November and tasks 4–6 on
26 November. English review coverage, nonproduction read-only AI usage/cost extraction,
measured startup/readiness initialization and the complete configured browser regression are
complete locally within their documented scopes. Task 5's privacy fixes and targeted checks
also pass full API/PostgreSQL verification. Wait for his next task. Live billing/provider
implementation and human decisions remain pending, including B0–B5 production work.

Task 6's restart/evidence automation is also locally complete. Its strict result remains
blocked by genuinely missing/stale current-candidate evidence; this is the expected audit
finding, not permission to relabel old results. Run it after the planned Git reconciliation
on 28 November, refresh the named evidence and keep independent release gates intact.

The [billing/finance plan](BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md) adds proposed B0–B5
packages: route/policy decisions, production billing/access core, one selected verified rail,
refund/settlement/bank reconciliation, cost/expense/FX reporting and monthly close, then actual
acceptance. These are **not completed priorities 18–20** and do not select a provider. The
92–166-hour preliminary envelope overlaps old W5/W3/W6/W7 and adds finance/reporting work;
reconcile remaining tasks and reforecast on 6 December rather than adding it wholesale to
the historical project totals. Never relabel current micro-SGD usage valuations as IDR bills.

1. Refresh Git and hosted status; confirm exact candidate SHA, API/web readiness and Google sign-in
   journey. Human sign-in and staging walkthrough are required.
2. Resolve the M0 decisions in the roadmap: reviewer roster/hours, GAT blueprint/content owner,
   English route, N2 reopening, five legacy seed questions, diagnostic outcome-tag metadata path,
   `n5-l1-515` intent, Maths full-mock promise, payment entity/provider and release environment.
3. Begin Mathematics review from `docs/plan/MATH_REVIEWER_GUIDE.md`; prepare the English reviewer
   route with its educator. Start with technically ready material, while reviewers return corrections
   in the normal workflow. Keep every source `draft` until humans record their decisions.
4. Continue technical foundations in the roadmap: remaining cross-subject release evidence adapters,
   human review through the now-complete English review catalogue,
   hosted acceptance of learner error states, GAT blueprint/content and HTTP/learner/review integration,
   live essay provider,
   verified XP completion adapters and league API/UI integration, and real payment/entitlement paths
   built from the isolated fake-payment foundation (not by treating test grants as live access),
   plus the detailed business metrics, cost/expense capture and monthly-finance workflow.
5. Reforecast the beta and paid-pilot windows from accepted PR throughput, reviewer hours, essay
   calibration, merchant activation and hosted evidence. If a gate misses, move the date.

### Requested final human-action checklist

William requested this on 19 November. The consolidated
[human-action checklist](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md) was prepared after
Priority 17 for the post-finals period, from 28 November 2026 onward. Refresh it against
completed work and remaining blockers when work resumes; technical preparation is not
release readiness.

It covers Maths/English/GAT academic and editorial review, diagnostic/mock calibration, unresolved
content and product decisions, live AI essay/tutor evaluation, reward/league policies, merchant
and payment setup, privacy/guardian processes, hosted sign-in and acceptance, recovery rehearsals,
support/marketing preparation and beta/paid-pilot go/no-go. Distinguish tasks humans must perform
from implementation that can proceed after their decisions. For each action, give the proposed
owner, prerequisites, review order, relevant files or screens, expected output and acceptance
criteria. Mark unconfirmed ownership and effort explicitly. Do not assign human work before
28 November or record decisions/approvals on their behalf. Preparing this checklist does not
authorise starting another technical priority.

### Content and change-control rules

- Keep authored content `draft`; bump question revisions when question content changes. Never write
  human Mathematics/editorial approvals, essay calibration results, guardian consent or release
  evidence on anyone's behalf.
- For a question-content change, follow the current one-claimed-batch-per-PR workflow and regenerate
  that batch's reviewer packet with the supported exporter. Do not hand-edit exported packets as the
  source of truth.
- Preserve prior SVGs and use the checked diagram generators and revisioned asset paths when a
  figure changes. Validate answers against accepted and plausible incorrect forms.
- Do not edit existing migrations, force-push shared branches, or commit secrets or learner data.
  Keep production provider credentials and costs separate from coding-subscription accounts.

## Historical implementation notes (11 November and earlier)

The following detailed notes were accurate for earlier implementation stages. Their counts, pending
lists, branch tips, environment names and deployment statements may now be stale. Use the current
Start here, audit and roadmap above for today's decisions; verify repository and hosting state before
reusing any operational instruction below.

### Switching tutor models

Provider and model are chosen by GitHub Actions variables, read by both deploy workflows through
`services/learning_api/scripts/tutor_deploy_settings.py`. Set them on the `staging` or `production`
environment (or the repository for both), then redeploy. With none set, deploys stay on today's pilot:
Gemini `gemini-3.5-flash-lite`, premium routing off.

| Variable | Value |
| --- | --- |
| `TUTOR_PROVIDER` | `gemini` (default) or `openai` |
| `TUTOR_MODEL` | Model name; needed for `openai` or any Gemini model other than the default |
| `TUTOR_INPUT_COST_PER_MILLION_MICROS_SGD` | Price per million input tokens; needed unless on the default model |
| `TUTOR_OUTPUT_COST_PER_MILLION_MICROS_SGD` | Price per million output tokens; same rule |

Keys are secrets named `<STAGING|PRODUCTION>_<GEMINI|OPENAI>_API_KEY`, matching the provider.

1. Rerun tutor safety and calibration for the new provider or model before switching. The calibration
   lab at `/admin/tutor-evaluation` can only run Gemini or synthetic today, so OpenAI needs the lab extended
   or a manual review first.
2. Add the key secret for the new provider, then set the variables above and redeploy staging.
3. The deploy fails before changing anything if a combination is wrong: unknown provider, missing model,
   missing key, missing or non-numeric prices, or a model that doesn't belong to the provider. The API
   applies the same checks at start-up (`learning_api/config.py`).
4. Check a tutor turn on staging, then do the same for production.

Deploys always set hybrid and shadow routing off; turning those on is a separate release decision.
To add another company, add a provider class in `services/learning_api/src/learning_api/tutor_provider.py`,
allow it in `config.py` and add it to `_PROVIDERS` in the deploy script.

### Local setup notes

- CI order for the database: `check_migration_safety.py`, `validate_migrations.sh`,
  `catalogue-import-db`, `course-import-db`, `english-import-db`, `diagnostic-import-db`,
  `pytest -m postgres`.
- For web, run `corepack pnpm openapi:generate`, then `next typegen` before `tsc`, and delete
  `apps/web/.next-e2e` before lint.

## Product boundary

NextScholar prepares students in Indonesia and Southeast Asia for the ASEAN Scholarship
selection tests. Layer 1 is Mathematics and English. XP, streaks, leaderboards and a
personalised planner remain Layer 2. Draft content must not reach learners until the existing
review and publication gates pass.

## Git and working state

- Integration branch: `feature/bulk-question-authoring-pipeline`.
- ENG-T3.9 is merged there at integration commit `fd1448d` from PR #229.
- ENG-T3.10 is merged there at implementation commit `33b1d412` from PR #230.
- E9.2-E9.4 are merged through integration commit `1c3c49f` from PR #234.
- E1.2 is merged there at implementation commit `a382f84` from PR #235.
- E1.4 is merged there through integration commit `90379c2` from PR #237.
- The verified E1.5 starting baseline is integration commit `fe258595` from PR #256; hosted
  API and web reported that exact SHA with current schema/content before implementation.
- E1.5 is merged there at implementation commit `c3e6343` through integration commit
  `d2906581` from PR #262.
- The verified E2.3 starting baseline is integration commit `23490ca` from PR #263; hosted
  API and web reported that exact SHA with current schema/content before implementation.
- E2.3 is merged there at implementation commit `dd1bb5b` through integration commit
  `9ea8d059` from PR #269.
- Do not overwrite unrelated work in the user's main checkout.

## English essay milestones

- ENG-T3.1–T3.10: implemented as draft/fail-closed infrastructure.
- ENG-T3.8 adds schema revision `202611010045`, owned submission history, feedback pinned to
  the exact immutable submission and rubric, exact evidence quotes, and one immutable learner
  usefulness response.
- ENG-T3.9 adds schema revision `202611010046`, a source-controlled bounded-calibration
  policy, an offline evaluator for 12–16 private educator anchors with two captured runs each,
  explicit quality/safety/cost/latency thresholds and immutable privacy-safe aggregate gate
  reports. Raw essays and provider responses stay outside Git and the gate table.
- A passing calibration report is evidence only: it always records
  `live_provider_released=false`.
- ENG-T3.10 adds schema revision `202611020047`, an academic-admin evidence page, immutable
  privacy/safeguarding reviews, explicit release/suspension events and append-only guardian
  consent evidence using only an opaque SHA-256 reference.
- Provider availability requires current exact calibration, current privacy review, explicit
  release, environment enablement and unexpired learner consent. New evidence invalidates an
  older release. Missing or failed evidence keeps the provider off.
- No real educator/provider report, privacy approval, release or consent was fabricated or
  recorded. No provider call or paid token was used. Render remains explicitly disabled.
- The learner contract intentionally excludes provider/model names, token use and cost data.
- Preparation estimates are formative guidance, never official scores or selection outcomes.
- Live provider invocation and paid calls remain disabled; Render now states this explicitly.

## E9.2 narrative-writing milestone

- E9.2 is implemented as draft-only Full-route content with one seven-section lesson and one
  six-decision deterministic composition-planning exit ticket.
- The lesson teaches learners to confirm that a prompt permits a story, build a causal
  situation–conflict–pressure–turning-point–resolution route, select purposeful detail and end
  with a bounded consequence rather than a coincidence rescue or generic moral.
- The new source records are `e9-lesson-02`, `ex-l2-013` and review batch
  `english-ex-b035`. English and editorial decisions remain pending; nothing is published.
- E9.2 is Full-route only. It does not change the fixed 121-record Sprint review scope or any
  protected baseline, endline, checkpoint or mock form.

## E9.3 opinion-and-discursive-writing milestone

- E9.3 is implemented as draft-only Full-route content with one seven-section lesson and one
  six-decision deterministic composition-planning exit ticket.
- The lesson teaches precise task-form checking, a qualified defensible position, complete
  claim–detail–explanation–significance chains, fair counterargument and concession-response.
- The practice record is explicitly fictional and cannot be presented as research evidence.
  Unsupported statistics, universal outcomes, straw-man objections and false balance are
  rejected by the deterministic feedback.
- The new source records are `e9-lesson-03`, `ex-l3-004` and review batch
  `english-ex-b036`. English and editorial decisions remain pending; nothing is published.
- E9.3 is Full-route only and does not change the fixed 121-record Sprint review scope or any
  protected form.

## E9.4 process-compression milestone

- E9.4 is implemented as draft-only Full-route content with one seven-section lesson and one
  six-decision deterministic composition-planning exit ticket.
- The lesson fades support from a 45-minute diagnostic rehearsal to a 35-minute reduced-support
  rehearsal and then a fresh 30-minute independent run. Every stage protects task fit, a compact
  plan, a complete ending and a meaning-first checking buffer.
- Advancement depends on complete, uncontaminated process evidence rather than speed or word
  count alone. Repeating an exposed prompt is not treated as proof of transfer, and a formative
  run is never presented as an official score or admission prediction.
- The new source records are `e9-lesson-04`, `ex-l4-007` and review batch
  `english-ex-b037`. English and editorial decisions remain pending; nothing is published.
- E9.4 is Full-route only and does not change the fixed 121-record Sprint review scope or any
  protected form.

## E1.2 word-class-and-family milestone

- E1.2 is implemented as draft-only Core-route content with one seven-section lesson, six
  deterministic guided/independent/exit-ticket questions and one disjoint parallel retry.
- The lesson teaches learners to identify a noun, verb, adjective or adverb slot before choosing
  among related forms, then confirm meaning and collocation in the complete sentence.
- Suffixes and sentence frames are treated as evidence rather than universal rules. The retry
  uses a fresh word family so an exposed answer is not mistaken for transfer.
- The new source records are `e1-lesson-02`, `ev-l2-001` through `ev-l2-007`, and review
  batches `english-ev-b009` and `english-ev-b010`. English and editorial decisions remain
  pending; nothing is published.
- E1.2 is Core-route but not Sprint-route content. It does not change the fixed 121-record
  Sprint review scope, existing E1 Sprint checkpoint mastery scope or any protected form.

## E1.4 synonym-precision milestone

- E1.4 is implemented as draft-only Core-route content with one seven-section lesson, six
  deterministic guided/independent/exit-ticket questions and one disjoint parallel retry.
- The lesson separates a near-synonym's core meaning, degree and attitude before requiring a
  complete-sentence check. A familiar or dramatic option is rejected when it changes the
  supported fact, exaggerates intensity or imports unsupported praise or criticism.
- The new source records are `e1-lesson-04`, `ev-l4-001` through `ev-l4-007`, and review
  batches `english-ev-b011` and `english-ev-b012`. English and editorial decisions remain
  pending; nothing is published.
- E1.4 is Core-route but not Sprint-route content. It does not change the fixed 121-record
  Sprint review scope, existing E1 Sprint checkpoint mastery scope or any protected form.

## E1.5 collocation-and-register milestone

- E1.5 is implemented as draft-only Core-route content with one seven-section lesson, six
  deterministic guided/independent/exit-ticket questions and one disjoint parallel retry.
- The lesson requires four checks: intended meaning, natural word partnership, audience and
  complete sentence. It treats neutral language as a valid register, rejects artificial
  formality and does not reward a familiar word when its grammatical partnership is wrong.
- The new source records are `e1-lesson-05`, `ev-l5-008` through `ev-l5-014`, and review
  batches `english-ev-b013` and `english-ev-b014`. English and editorial decisions remain
  pending; nothing is published.
- E1.5 is Core-route but not Sprint-route content. It does not change the fixed 121-record
  Sprint review scope, E1 checkpoint mastery scope or protected `ev-l5-006`/`ev-l5-007`
  records.

## Validation completed for E1.5

- English foundation and authoring validation: 42 authored lessons, 126 questions, 86 review
  batches and zero duplicate/template collisions. Full/Core/Sprint authored coverage is
  42/28/16, with 19/19/16 disjoint parallel-retry records respectively.
- Question-bank suite: 183 passed. Learning API suite: 278 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run. Ruff passed for both Python projects.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed across 204 generated static pages. The local Turbopack build stalled without an
  error and was stopped; both PR and exact post-merge CI passed the configured Turbopack build.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 126 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. All seven `EV1.5` questions remained
  draft and the two protected E1 checkpoint records were unchanged.
- Migration safety passed. No new schema migration was required because E1.5 uses the existing
  objective-question, learning-session and content-review contracts. No provider call or paid
  token was used.
- PR #262 and the exact post-merge integration run passed every reviewer, web, API, PostgreSQL
  and authenticated-browser gate. At milestone merge, Render API readiness and the web proxy
  reported integration SHA `d2906581ab37f02d82b54f68ab4e3c96c6981489`, required schema
  `202611020047`, and current database schema/content; the hosted login returned HTTP 200.

## E2.3 tense-and-aspect milestone

- E2.3 is implemented as draft-only Core-route content with one seven-section lesson, six
  deterministic guided/independent/exit-ticket questions and one disjoint parallel retry.
- The lesson uses an `Anchor -> Order -> View -> Verify` routine. Learners identify the time
  reference, order events, distinguish habit/completion/progress/continuing result, and reread
  the complete timeline rather than mechanically matching the nearest verb.
- The new source records are `e2-lesson-03`, `eg-l3-001` through `eg-l3-007`, and review
  batches `english-eg-b005` and `english-eg-b006`. English and editorial decisions remain
  pending; nothing is published.
- E2.3 is Core-route but not Sprint-route content. It does not change the fixed 121-record
  Sprint review scope, E2 checkpoint mastery scope or any protected form.

## Validation completed for E2.3

- English foundation and authoring validation: 43 authored lessons, 133 questions, 88 review
  batches and zero duplicate/template collisions. Full/Core/Sprint authored coverage is
  43/29/16, with 20/20/16 disjoint parallel-retry records respectively.
- Question-bank suite: 185 passed. Learning API suite: 279 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run. Ruff passed for both Python projects.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed across 204 generated static pages. The local Turbopack build stalled without an
  error and was stopped; both PR runs and a complete later integration run containing E2.3
  passed the configured Turbopack build.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 133 English questions and 37 passages,
  and passed repeated bootstrap idempotency. All seven `EG2.3` records remained current drafts
  in their intended guided, independent, exit and retry pools.
- Migration safety passed. No new schema migration was required because E2.3 uses the existing
  objective-question, learning-session and content-review contracts. No provider call or paid
  token was used.
- PR #269 passed every reviewer, web, API, PostgreSQL and authenticated-browser gate before
  merge. Integration run `41614042202` at `b303254f383e6033c7151ac5773fa297ee2f88c0`,
  which contains E2.3, then passed all four required post-merge jobs; later integration run
  `41615226913` at `7db46c48c588db94e2cd7bb4223604cb235249b1` also passed after one
  flaky web-test teardown rerun.
- Render API readiness and the web proxy reported exact containing integration SHA
  `7db46c48c588db94e2cd7bb4223604cb235249b1`, required schema `202611020047`, and
  current database schema/content; the hosted login returned HTTP 200.

## Validation completed for E1.4

- English foundation and authoring validation: 41 authored lessons, 119 questions, 84 review
  batches and zero duplicate/template collisions. Full/Core/Sprint authored coverage is
  41/27/16, with 18/18/16 disjoint parallel-retry records respectively.
- Question-bank suite: 181 passed. Learning API suite: 277 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed across 204 generated static pages. The local Turbopack build stalled without an
  error and was stopped; hosted CI must independently pass the configured build before merge.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 119 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. All seven `EV1.4` questions remained
  draft.
- Migration safety passed. No new schema migration was required because E1.4 uses the existing
  objective-question, learning-session and content-review contracts.

## Validation completed for E1.2

- English foundation and authoring validation: 40 authored lessons, 112 questions, 82 review
  batches and zero duplicate/template collisions. Full/Core/Sprint authored coverage is
  40/26/16, with 17/17/16 disjoint parallel-retry records respectively.
- Question-bank suite: 179 passed. Learning API suite: 276 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed across 204 generated static pages. The local Turbopack build stalled without an
  error and was stopped; both PR and post-merge CI passed the configured production build.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 112 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. All seven `EV1.2` questions remained
  draft.
- Migration safety passed. No new schema migration was required because E1.2 uses the existing
  objective-question, learning-session and content-review contracts.
- PR #235 and the exact post-merge integration CI run passed every web, API, PostgreSQL and
  authenticated-browser gate. At milestone merge, Render API readiness and the web API proxy
  reported integration SHA `e85b8e041d3f859886496038b43ea2f309564e96`, required schema
  `202611020047`, and current database schema/content; the hosted root and login returned 200.

## Validation completed for ENG-T3.10

- Learning API suite: 272 passed; 22 opt-in PostgreSQL tests skipped in the non-DB run.
- Web test suite: 150 passed; web lint, TypeScript and webpack production build passed.
- Full PostgreSQL migration chain and validated content import through `202611020047`: passed
  on a fresh disposable database (revision 21, 1,040 mathematics questions, 102 English
  questions, 37 passages).
- Existing essay-submission regression plus calibration and release-gate PostgreSQL tests:
  3 passed. They cover immutability, RLS grants, exact evidence coupling, consent expiry and
  account-deletion preview.
- Migration safety check: passed.
- PR #230 and the post-merge integration CI run passed every web, API, PostgreSQL and browser
  gate. Render API readiness and the web API proxy reported exact implementation SHA
  `33b1d412eaf2966cc6d2f953b2ebfa2eb2380296`, required schema `202611020047`, and current
  database schema/content; the hosted web login returned HTTP 200.

## Validation completed for E9.2

- English foundation and authoring validation: 37 authored lessons, 103 questions, 78 review
  batches and zero duplicate/template collisions.
- Question-bank suite: 173 passed. Learning API suite: 273 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 103 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. E9.2 and `ex-l2-013` remained draft.
- No new schema migration was required because E9.2 uses the existing composition-planning and
  content-review contracts.

## Validation completed for E9.3

- English foundation and authoring validation: 38 authored lessons, 104 questions, 79 review
  batches and zero duplicate/template collisions.
- Question-bank suite: 175 passed. Learning API suite: 274 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 104 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. E9.3 and `ex-l3-004` remained draft.
- No new schema migration was required because E9.3 uses the existing composition-planning and
  content-review contracts.

## Validation completed for E9.4

- English foundation and authoring validation: 39 authored lessons, 105 questions, 80 review
  batches and zero duplicate/template collisions.
- Question-bank suite: 177 passed. Learning API suite: 275 passed, with 22 opt-in PostgreSQL
  tests skipped in the non-DB run.
- Web generated-contract check, lint, TypeScript and 150 tests passed; the webpack production
  build passed.
- A fresh disposable PostgreSQL database accepted the complete migration chain through
  `202611020047`, imported 1,040 mathematics questions, 105 English questions and 37 passages,
  and passed bootstrap preview/apply/repeat idempotency. `EW9.4` and `ex-l4-007` remained draft.
- Migration safety passed. No new schema migration was required because E9.4 uses the existing
  composition-planning and content-review contracts.

## Essay-feedback next milestone (older note; overall order is under "Start here")

The next operational step requires people, not more provider code: a qualified English educator
must execute the private ENG-T3.9 package against already-captured outputs, and the responsible
privacy/safeguarding owners must record genuine T3.10 evidence. Do not enable Render or invoke a
paid provider until those gates pass.

The next independently executable content sequence now moves to the open audit findings; all 51
lessons and two Section 1 full mocks are authored as drafts, alongside the existing Sprint human
review and publication evidence. Human
English/editorial curriculum review is separate from essay-feedback calibration and is never
replaced by it.

## Authoritative references

- `docs/plan/LAYER_1_ENGLISH_FOUNDATION_EXECUTION.md`
- `docs/plan/LAYER_1_ENGLISH_V3_SCALABLE_PLAN.md`
- `docs/plan/LAYER_1_ENGLISH_V3B_ROUTE_BLUEPRINT.md`
- `docs/plan/ENGLISH_ESSAY_CALIBRATION_GATE.md`
- `docs/plan/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md`
- `docs/plan/CONTENT_REVIEW_PUBLICATION.md`
- `apps/web/src/beta-kit/HANDOFF.md`
