# Repository reconciliation and delivery audit — 16 November 2026

Snapshot date: 16 November 2026, Asia/Singapore. This is an engineering audit, not a content approval or release authorisation.

Execution plan: [Launch roadmap and acceptance benchmarks](../LAUNCH_EXECUTION_ROADMAP_2026_11_16.md).

## 1. Executive finding

Claude's work is substantially further along than the 9 November Codex handover. Most of the work William was concerned might be unpushed is already integrated on GitHub. After this audit, William authorised Priority 1 as an exception to the finals pause. The older local handover commit and fetched integration branch were reconciled without conflicts on `audit/reconcile-2026-11-16`; the verified merge commit is `2897e8e25d95f82e5f2ec9e499a51ec1d89cd78d`.

The remaining launch work is not primarily more Mathematics authoring. It is human approval and publication, several concrete content/release blockers, reliable hosting, a production GAT implementation, a production league implementation, a live English essay provider, and payments. GAT and leagues are present in designs/previews, which must not be mistaken for implemented learner services.

William clarified during this audit that all three subjects, leagues and automated essay marking are required. He wants an invited free beta at the end of December 2026 and a small paid pilot in early January 2027. General feature work remains paused until 28 November; the explicitly authorised baseline reconciliation was completed on 16 November. These dates are targets subject to gates and capacity; they are earlier than the screenshot's January beta/February deployment.

Resource clarification after the initial audit: William will have a Claude Max subscription, multiple ChatGPT Plus accounts with Codex access and multiple Claude Pro accounts. The linked roadmap now includes supervised parallel AI delivery and separates agent runtime from CTO integration/review time. This changes the capacity assumption, not the repository findings or human approval requirements. No agents were started for implementation as part of this planning update.

## 2. Git reconciliation

### Observed state before these two planning documents were added

| Item | Verified value |
| --- | --- |
| Main working checkout | `feature/bulk-question-authoring-pipeline` |
| Local HEAD | `5feff105c8887d462605b0595da6d14ed8084846` |
| Fetched integration HEAD | `3e6bbadeb74b7caafb150f8bdca997e2ebd6a5e5` |
| Common ancestor | `36824d4174a62679383542121981e44d47ce985c` |
| Divergence | Local ahead 1, behind 157 commit objects |
| Working files/index | Clean; no uncommitted tracked changes or ordinary untracked files |
| Stashes | None |
| Open GitHub PRs | None at the time of audit |
| GitHub `main` | `bd9f5c6be1ea7968c1b2b5b6504f573c6c4acfad`; ancestor of integration, 1,716 commits behind |
| Branch protection | Both `main` and integration reported `protected: false` |
| Current-branch merge simulation | Succeeded; resulting tree `5a94b0701373cdca828c5894895200232575cbab` |

The 157 remote commits include merges. They are not 157 separate unfinished tasks. The incoming change set is 298 files, 10,203 insertions and 1,532 deletions relative to the common ancestor.

The only local-only commit on the active branch is `5feff105` (`commiting for handover from claude to codex`). It adds:

- `.n6-b002-chart-requests.json` — an old preview request, not a pending requirement to regenerate those figures;
- `docs/plan/archive/CODEX_TO_CLAUDE_HANDOFF_2026_11_09.md` — a historical stop report whose pending-work list has since been overtaken by merged work.

Neither path overlaps the incoming remote change set. Preserve both as history; do not use either as today's work queue.

### Other local branches

There are 322 local branches. `git log --all --not --remotes=origin` found 15 local-only commit objects, including the active branch's one commit. Their original changes were also checked for patch equivalence or supersession:

| Branch/work | Finding | Recommended treatment |
| --- | --- | --- |
| `feature/english-e3-vertical-slice`, commit `b7d24490` | Patch-equivalent English sign-in destination fix is already remote (`e750b7c7`, PR #160) | Do not replay |
| `mathopen/combined-manifests`, 11 commits | Ten are patch-equivalent remotely. The remaining `59eb73aa` has different patch identity, but its two N1 B003 manifest files match remote exactly | Do not cherry-pick the combined branch |
| `graphs-old`, commits `d725f8db`, `2c445c0f` | Inline-maths change is patch-equivalent remotely. Graph-label implementation is present remotely with subsequent additions/fixes; the generator difference is an additional balance-scale template | Preserve branch; use current remote generator |
| Active branch `5feff105` | Two historical handover/preview files described above | Preserve during reconciliation |

Thus no additional unintegrated functional change was identified in reachable local Git history. This does not establish what exists in ignored scratch files, another machine, Claude's private coordinator notes or a hosted database. No `.patch`/`.diff` coordinator artifact was found in the repository search. In particular, the handoff mentions a diagnostic-tag patch in coordinator notes; its existence there is not proof it has landed.

### Safe reconciliation procedure after the pause

This procedure was authorised and completed early on 16 November. Codex created `audit/reconcile-2026-11-16` from local `5feff105` and merged fetched integration `3e6bbade` with `--no-ff`. The resulting merge commit is `2897e8e2`; both parent histories and the historical handover files are preserved. No rebase, reset, cherry-pick, push or pull-request operation was performed. The two 16 November planning documents remain uncommitted drafts for William's review.

```bash
git switch audit/reconcile-2026-11-16
git status --short --branch
git log --oneline --decorate -4
```

Before further work, fetch and confirm integration has not moved; if it has, merge the new integration tip into this reconciliation branch and rerun proportionate checks. Submit a normal PR to integration only when William authorises it. Do not push the old integration branch over newer remote history. Do not bulk merge the 322 topic branches or delete them as part of this audit.

## 3. What Claude has accomplished

Evidence combines merged Git history, source inspection and fresh validators against the fetched integration SHA in an isolated detached worktree.

### Mathematics

- The original Sec 2 S1 codename cleanup and three centre-code fixes are merged. The subsequent answer-key, diagram, scope, answer-leak, duplicate and notation cleanup is also merged across the other eligible batches. The four approved Sec 1 N2 batches were intentionally held.
- The 9 November pending chart queue has been completed or resolved. Fresh readiness reports zero planned pending assets, including diagnostics. This is narrower than claiming every possible useful diagram exists.
- Both Mathematics courses are implemented in the catalogue, with 19 level-specific topic groups, 87 populated lessons and 1,976 learning questions. An additional 76 diagnostic-only questions support two disjoint 38-question forms.
- The two-course runtime, diagnostic integration and release-source coverage are implemented. The old Sec 1-only audit is historical, not a list of work to rebuild.
- Checked figure templates now include tables/charts, balance scales, angle types, points-only coordinates, sine/cosine triangles and graph labels that avoid plotted lines. Subsequent N6 zero-label fixes are merged through PRs #703–#704.
- The second visual pass reports inspection of 380 practice questions and all 87 lessons at 390 and 1,440 pixels. It fixed equation overflow, punctuation, sentence spacing, recall messages, prompt/step layout and spaced-number wrapping. This is recorded human/browser evidence in the handoff, not a new full visual review performed by this audit.

### English

- The production domain, content pipeline, objective learning flow, diagnostics, protected mocks, essay drafts/submissions, self-review, fixture marking, feedback validation, quotas and release-evidence infrastructure already exist.
- The diagnostic request for 15 vocabulary parts, narrative/factual reading and about 60 minutes has been implemented. Fresh form comparison confirms 43 scored parts in each baseline/endline/reserve form: 15 vocabulary, 8 banked cloze, 8 open cloze and 12 reading parts. English full mocks remain a separate 38-part, 90-minute activity.
- Diagnostic reading passages now measure 302–339 words; cloze passages 202–227 words. Passage-length fixes and key-order/cue rules are merged. The remaining vocabulary/form difficulty difference requires educator judgement; a word-length proxy is not calibrated difficulty evidence.
- Editing-type and correct-a-given-text assessment items were replaced. Twelve additional composition prompts are merged, giving 13 prompts total.
- Known quality-baseline entries fell from the earlier 270 to 23. Current entries are 12 lesson/assessment overlap findings and 11 protected-word exposure findings. They are accepted by the validator as known findings, not academically approved.

### Application, review and operations

- Google invitation access, course enrolment, persistent learning/progress, retries, checkpoints, question reporting and the protected content-review dashboard are implemented.
- Mathematics diagnostic answers now save on Next and resume at the first unanswered item. Accessibility and mobile-rendering improvements are merged.
- Review readiness now checks explicit unresolved high-priority ledger findings and learner-visible generated codenames, while accounting for recorded resolutions. Finished claims have been released; the fresh report finds zero active claims.
- Tutor provider/model deployment settings exist, and the existing product decision keeps the Mathematics tutor on for the pilot, using Gemini without premium routing. Live safety, data-processing terms, cost limits and hosted acceptance still require evidence.
- The immutable-asset deploy failure was fixed in PR #648. Imports into an empty CI database had missed a conflict that appeared against existing hosted revisions. Revisioned asset paths and upgrade testing therefore matter for launch.
- Priority 4 adds four PostgreSQL regression cases for a populated predecessor upgrade, asset-path collision, conflicting question revision and partial course import rollback. All four pass locally; CI runs them in a named step. See [coverage and run instructions](POPULATED_DATABASE_UPGRADE_TESTS.md).
- Marketing components and `/marketing-preview`/`register` handoff exist. They still need final copy, production promotion, support ownership and actual registration/access-policy acceptance.

## 4. Fresh counts and checks

The following checks were rerun against reconciliation commit `2897e8e2` on 16 November. The first two sandboxed web-build attempts stalled during Turbopack compilation; the same production build completed successfully outside the restricted process sandbox. Lint, typecheck and web tests had already passed inside the sandbox, so this is recorded as a local execution-environment restriction rather than an application failure.

| Reconciliation check | Result |
| --- | --- |
| Question-bank Python suite | 1,029 passed |
| Learning API Python suite | 318 passed, 34 PostgreSQL-dependent tests skipped |
| Web lint and typecheck | Passed |
| Web unit suite | 189 passed across 54 files |
| Web production build | Passed; 204 static pages generated |
| Git working state after generated-file checks | No tracked working-tree changes; only the two new planning documents untracked |

| Content check | Result at reconciliation `2897e8e2` |
| --- | --- |
| `catalogue-validate` | Valid; 38 banks, 19 topic groups, 2,052 Maths questions, 0 errors, 45 warnings |
| `authoring-validate` | Valid; 94 batches, 2,052 questions, 0 errors, 0 cross-bank validator duplicates, 45 warnings |
| `review-readiness` learning batches | 75 total: 71 ready, 4 complete/approved, 0 blocked/in progress |
| `review-readiness --include-diagnostics` before packet export | 94 total: 84 ready, 4 complete/approved, 6 blocked |
| English foundation validation | Valid; 10 modules, 51 lessons, 214 question records / 882 scored parts, 78 passages, 25 forms, 13 essay prompts, 1 rubric; 0 errors/warnings |
| English authoring validation | Valid; 112 ready-for-review batches, 214 question records, 0 errors/warnings/duplicates; all recorded English/editorial decisions pending |
| Mathematics source release checks | Syllabus, volume, lesson materials, pool inventory and checkpoint/reserve capacity pass; publication status fails |
| Source publication | 0/1,976 Maths learning questions, 0/87 Maths lessons and 0/2 Maths courses published; all 2,052 Maths question files draft |
| Existing human source evidence | Four Sec 1 N2 batch manifests approved (104 questions), three N2 lesson files reviewed; not equivalent to current production publication |
| English source publication | All 214 question records, 51 lessons, 78 passages, 25 forms, 13 prompts and the rubric remain draft |

The 45 Mathematics lint warnings comprise 11 possible answer/solution mismatches, 3 possible hint leaks, 3 mathematical near-duplicates and 28 plain-text notation warnings. Some are recognisable parser false positives around mixed numbers. Triage them; do not report them as 45 proven mathematical defects, or silently treat a valid schema as proof they are harmless.

Current learning pools contain 1,081 practice, 408 checkpoint and 487 reserve questions, with complete, disjoint allocation. Existing approvals must be checked against current content fingerprints in the protected database before release. This audit did not inspect learner data or private review decisions.

### Diagnostic reviewer packets generated

Priority 2 exported packets for all six four-question diagnostic batches. Each export contains `index.html`, `manifest.json`, `questions.json`, `review.csv`, `review.md`, `validation.json` and the required local rendering assets. The source batch manifests remain `ready_for_review`, with Mathematics and editorial decisions still unset.

Generated under each matching `backend_resources/question_bank/g3_math/secondary_1/<topic>/v2/review_packets/<batch-id>/` directory:

- `g3-sec1-g5-diagnostic-b001`
- `g3-sec1-n1-diagnostic-b001`
- `g3-sec1-n3-diagnostic-b001`
- `g3-sec1-n4-diagnostic-b001`
- `g3-sec1-n5-diagnostic-b001`
- `g3-sec1-n7-diagnostic-b001`

After export, readiness reports all 94 batches ready or complete: 90 ready, 4 complete/approved, 0 blocked, 0 in progress and 0 pending assets. `authoring-validate` remains valid with 0 errors and 0 duplicates. Technical readiness allows assignment for human review; it is not content approval or permission to publish.

## 5. GitHub and hosted evidence

The latest integration [CI run](https://github.com/Willedward/asean_academy/actions/runs/42897653930) succeeded for PostgreSQL/migrations, web contracts/build/tests, authenticated browser journeys and learning/question-domain tests. The question ownership/evidence job was skipped on this documentation-only merge. This audit reran the content validators above; it did not rerun the entire CI suite or authenticated hosted journey.

GitHub records successful API/web review deployments of `3e6bbade` on 11 November Singapore time. During this audit:

- the review web `/login` returned HTTP 200 on the network-unrestricted retry;
- the review API `/api/v1/ready` timed out with no response in both a 30-second attempt and a 45-second unrestricted retry;
- consequently the API's running release/schema/content identity and a real Google-authenticated journey were not verified.

A successful deploy is not evidence of current application availability. The timeout's cause is unknown; cold starts, network reachability, a database issue and application failure must be distinguished with provider logs and a bounded retry on resumption.

GitHub repository, `staging` environment and `production` environment secret lists were all empty. This does not mean Render has no credentials; Render configuration is separate and was not inspected. It does establish that the current Railway/Supabase Actions release workflows lack their documented secrets. Production deployment also explicitly requires a commit on `main`, while all current product work is on integration. Resolve this before a release rehearsal.

## 6. Remaining technical gaps that affect dates

| Area | Evidence / remaining work |
| --- | --- |
| Human review/publication | 1,948 Maths questions still lack the earlier N2 source approval, plus 84 not-yet-reviewed Maths lessons, courses/forms and English review. Revisions require fresh decisions |
| Diagnostic metadata | B13, E13, B28, E27 and E28 outcome overrides and 19 manifest plan checksums need a sanctioned correction path; do not bypass one-batch ownership checks |
| Content decisions | N2 reopening, five old N1 seed questions outside batch ownership (including answer-revealing alt text), `n5-l1-515`, form balance and syllabus/difficulty judgements need owners |
| English quality/equivalence | Resolve or explicitly review the 23 known findings, vocabulary banding, acceptable alternate answers and matched-form difficulty |
| Live essay marking | Provider protocol, attempt validation and allowances exist; Priority 9 adds offline fake-provider queue polling, leases and recovery. No production network adapter/supervised live dispatch or learner live-request journey is enabled. Build/wire these, then calibrate and release. See [offline worker](../platform/ESSAY_FAKE_WORKER.md) |
| Essay release evidence | 12–16 private educator-scored anchors, exactly two outputs per anchor, human usefulness/safety observations, privacy/safeguarding review, explicit admin release and learner guardian consent are required |
| GAT | At audit baseline no production router/service/bank existed. Priority 7 now adds draft-only contracts/imports and a tested PostgreSQL assessment repository; blueprint, actual bank/lessons, HTTP/access, learner/admin/publication and release integration remain. See [GAT foundation](../platform/GAT_ASSESSMENT_FOUNDATION.md) |
| Leagues/XP | At audit baseline only previews existed. Priority 8 adds a server-only XP/policy/streak/opt-in league foundation. Verified completion adapters, enrolment/consent/admin/learner integration and hosted rollout remain. See [engagement foundation](../platform/ENGAGEMENT_FOUNDATION.md). Retry-policy review streak remains separate from daily qualifying-activity streak |
| Payments | No production gateway, order/payment lifecycle or paid entitlements found. Merchant/account approval and local/foreign-card channel activation are external dependencies |
| Full Maths mocks | Separate Maths full-mock delivery was not found in the API inspection. Do not infer backend readiness from preview screenshots. Define whether it is promised, then budget an assessment-form implementation if required |
| Release coverage | `beta_release.py` now covers both Maths courses, but remains Maths-specific. English, GAT, live essays, paid access and leagues need explicit acceptance evidence in the final release candidate |
| UX/communication | Locked-lesson actions, tutor plan sheet, final marketing/support links, transactional email and parent/payer links need actual hosted acceptance; a preview button is not a service |
| Operations | Stable hosting, secrets, branch/release policy, managed backups, restore/upgrade rehearsal, alerts, support/incident coverage, production domain/OAuth and cost controls |

The ledger currently contains 845 records: 486 `fixed_in_content`, 112 `left_open`, 247 without that resolution field. Original statuses deliberately remain historical. The 112 are not automatically 112 outstanding launch blockers; some narrative lists are stale after later fixes. Reconcile each relevant record with current source, ownership and release impact.

## 7. Documentation conflicts to correct at restart

- Before Priority 3, `CURRENT_PROJECT_HANDOFF.md` still had an 11 November Start here and obsolete pending lists for editing items, short passages, missing generators and test-pinned questions. Priority 3 replaced that operational summary on 16 November and relabelled the remaining detail as historical notes.
- The first staging item says rewritten content has never been viewed in the app, contradicting the later recorded visual pass. Hosted OAuth, the complete learner journey and screen-reader acceptance are still distinct missing evidence.
- The older roadmap and technical companion describe a December beta / January public release and in places an N1-only or unimplemented-English baseline. They do not represent the current code or William's full three-subject scope.
- The old 9 November report and `.n6-b002-chart-requests.json` must not trigger repeat authoring or regressions to newer figures.
- “71 ready” excludes diagnostics; report both denominators.
- “No GitHub secrets” describes Actions configuration, not all third-party hosting state.

The linked 16 November execution roadmap governs this planning proposal. Older files retain useful contracts and procedures, but their completion/date columns need reconciliation rather than blind execution.

## 8. Scope and limits of this audit

17 November continuation: Priority 11 preserved priorities 1–10 in local reviewable
commits and verified the combined stack. Code checkpoint is `33e25c0f`; the subsequent
documentation commit records the results. Fixed missing foundation erasure counts,
stale previews, Next.js refetching retry and linting of E2E build artifacts. Checks
passed: 1,044 question-bank tests, 362 API unit tests, 95 distinct PostgreSQL cases,
196 web tests, production build, authoring checks and the existing 33-table restore
drill. Chromium expectations are met with 24 normal passes and two pre-existing
expected failures, which remain product defects. No push, submitted PR or deployment
was made. The earlier “uncommitted” notes below describe prior checkpoints; the
[consolidation report](CONSOLIDATION_REVIEW_2026_11_17.md) is current.

17 November continuation: Priority 10 adds isolated fake-payment tables (migration 58),
immutable synthetic offers, server-priced/idempotent orders, signed test notifications,
atomic access grants/revocations and missing-notification reconciliation. All 35 targeted
checks passed (11 contract, 20 payment PostgreSQL, 4 populated-upgrade/import); normal
bootstrap applied migration 58 and verified existing content. No merchant connection,
real payment, production access enforcement or learner checkout was enabled. See
[fake payment scope and evidence](../billing/FAKE_PAYMENT_FOUNDATION.md). This work remains uncommitted.

17 November continuation: Priority 9 adds bounded fake-provider polling, persisted
worker leases/recovery, safe error handling, exact-reservation replay and fake-output
exclusion from learner reports, with optional migration 57. Verification passed
351 API tests and 18 PostgreSQL checks; bootstrap verified existing Maths/English
content. No real provider, release/consent/calibration decision or hosted worker
was enabled. See [offline worker scope and evidence](../platform/ESSAY_FAKE_WORKER.md).

Actions taken: fetched GitHub refs; inspected local branches/patch equivalence; reconciled local and integration histories on `audit/reconcile-2026-11-16`; ran Python, web, content-authoring and readiness checks; exported six diagnostic reviewer packets; refreshed this audit, the launch roadmap and `CURRENT_PROJECT_HANDOFF.md`. An isolated audit worktree is at `/private/tmp/nextscholar-audit-eUTFJU`, detached at `3e6bbade`; it has no learner data and may be removed after use.

No source questions, lessons, approvals, cloud configuration, payments or release state were changed. Reviewer packet artifacts were generated from existing draft source. Priority 4 adds regression tests, a CI step and supporting documentation; its data exists only in disposable local PostgreSQL databases. Priority 5 adds a read-only cross-subject planning report module/CLI, tests and CI artifacts; it keeps missing authoritative release evidence unverified and blocked. See [report scope and commands](../operations/CROSS_SUBJECT_LAUNCH_READINESS.md). Priority 6 changes learner locked/error/retry states. Priority 7 adds draft-only GAT contracts/imports, an additive optional migration and an assessment repository; it does not enable a learner route. Synthetic GAT items exist only in tests. Priority 8 adds a server-only engagement policy/XP/streak/league foundation and optional migration 56, with no seeded production rewards/accounts or completion hooks. See [engagement foundation](../platform/ENGAGEMENT_FOUNDATION.md). No paid LLM call or production question generation was made. These changes remain uncommitted for review. Fresh Git/hosting checks are required when work resumes on 28 November.
