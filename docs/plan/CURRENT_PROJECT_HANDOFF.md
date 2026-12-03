# Current project handoff

Updated 1 December 2026, Asia/Singapore. [Planning index](README.md).

## Start here

- **Review-service reliability** — hosted PR #707 (`a9b39d4c`) moves blocking
  review and diagram work into worker threads and coalesces cold catalogue validation.
  Render still reported five-second health-check failures during review. Follow-up
  PR #708 reuses the immutable readiness hashes and reviewer catalogue. All CI
  checks passed and Render deployed `51fb4b64`. The first hosted G1 preview
  succeeded in 49 seconds and a repeat took 26 ms at the API. Cold loads can
  still take about a minute on Free compute.
  [Evidence and rollout steps](operations/CONTENT_SYNC_ADMIN_DASHBOARD.md#review-service-reliability--1-december-2026).
- **Living Islands port** — the beta uses Alvaro's new learner UI. Most slices are built as stacked
  draft PRs; none are merged or tested together yet. Continue from the
  [Codex handover](platform/LIVING_ISLANDS_CODEX_HANDOVER_2026_12.md), which lists every branch,
  what is left, the checks and the open decisions.
- **Working branch** — `audit/reconcile-2026-11-16` is on GitHub. It contains the local handover
  `5feff105` and integration snapshot `3e6bbade` through merge `2897e8e2`.
  The last verified integration fetch was 28 November. Refresh refs before choosing the release
  candidate and reconcile any new integration changes. The pushed checklist checkpoint is
  `c6c07409`. [Reconciliation audit](evidence/REPOSITORY_RECONCILIATION_AUDIT_2026_11_16.md).
- **Scope change, 3 December** — league in January; GAT stays in the December beta; no parent consent
  needed for the AI tutor. This overrides the release scope below where they differ.
- **Release scope** — Maths, English, GAT, leagues, real automated essay feedback and the
  tutor. Late December invited free beta and early January paid pilot are planning targets.
  The paid gate includes at least 14 meaningful beta days. It no longer waits for a league week (3 December).
  William has 30–40 hours per week. Confirm reviewer and business-owner capacity.
  [Launch roadmap](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md).
- **Next actions** — William confirms staging and Google sign-in, names reviewers and
  approves the open scope and operating decisions. Review stable diagnostics and
  foundation batches alongside engineering. The checklist sets the order and effort
  dependencies for both people and agents. [Ordered checklist and engineering backlog](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md).

## Latest verified preparation

Preparation priorities 1–17 and follow-up tasks 1–11 are locally complete within their
documented scopes. The latest implementation checkpoint `bd22d4e6` passed all **32
Chromium journeys**, 558 API unit tests, 227 web tests, 42 focused essay worker/provider/API
tests and the web production build. This run used disposable test data. Its browser
evidence passed the exact-candidate restart check. The selected release candidate still
needs fresh startup and launch-readiness observations, GitHub CI and hosted acceptance.
The current API schema floor is `202611260062`. [Restart evidence procedure](operations/RESTART_EVIDENCE_CHECK_2026_11_26.md),
[Latest essay and browser verification](evidence/ESSAY_JOB_ORCHESTRATION_2026_11_29.md).

| Area | Verified groundwork | What remains |
| --- | --- | --- |
| Maths | Earlier inventory had 2,052 questions, including 76 across two 38-item diagnostics. All 19 diagnostic batches have packets. Earlier readiness showed 90 of 94 batches technically ready and four complete. | Refresh readiness, resolve the N2/legacy seed/diagnostic metadata decisions, review lessons and exact question revisions, then publish through the approved workflow. Decide whether a production full mock is in scope. [Maths reviewer guide](MATH_REVIEWER_GUIDE.md) |
| English | Three 43-part, 60-minute diagnostic forms and supported review of all 382 catalogue records. | Select the learner route, triage known findings, review dependencies and publish approved revisions. [Diagnostic specification](content/english/ENGLISH_DIAGNOSTIC_60_MINUTE_V2.md), [Review coverage](evidence/ENGLISH_REVIEW_COVERAGE_2026_11_25.md) |
| GAT | Draft assessment persistence, staff inventory and synthetic learner start, resume and result paths. | Approve the blueprint, author and review real material, implement publication and learner access, then rehearse on the hosted candidate. [GAT rehearsal](evidence/GAT_TEST_LEARNER_FLOW_2026_11_28.md) |
| Leagues and streaks | Durable verified Maths/English completion delivery and test learner opt-in and standings. | Approve reward and privacy rules, connect eligible production activity, supervise delivery and observe a beta rollover. [Completion delivery](platform/ENGAGEMENT_COMPLETION_DELIVERY.md), [League rehearsal](evidence/ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md) |
| Essay feedback | Simulated self-review, request, status and retry with atomic allowance reservation and recovery. | Implement real provider dispatch and reconciliation. Capture authorised calibration examples, record privacy and academic release decisions, obtain current guardian consent and verify hosted behaviour. [Essay orchestration](evidence/ESSAY_JOB_ORCHESTRATION_2026_11_29.md), [Live release gates](content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md) |
| Tutor | Quotas, safety controls, durable provider call receipts and structured response rendering. | Confirm the hosted pilot configuration, review real teaching/safety outcomes and measure spend and latency. Structured math renders with KaTeX. Plain-text dollar-delimited strings stay text. [Tutor integration](platform/AI_TUTOR_FRONTEND_BACKEND_HANDOFF.md), [AI call receipts](billing/AI_CALL_RECEIPTS_2026_11_26.md) |
| Payments and finance | Synthetic orders, trusted-event test flows, synthetic access grants and nonproduction cost extraction. | Select an eligible bank or collector, set commercial and accounting rules, implement production access and finance, then witness real transactions and reconciliation. [Billing and finance plan](billing/BILLING_FINANCE_OPERATIONS_PLAN_2026_11_24.md) |
| Hosted operations | Local accessibility, migration/import, browser and recovery rehearsals. | Confirm deployment identities, learner/reviewer isolation, real-device and accessibility acceptance, backup/restore, rollback and support coverage. [Release operations](operations/RELEASE_OPERATIONS.md), [Recovery runbook](operations/RECOVERY_ROLLBACK_2026_11_19.md) |

## Content and change control

- Keep source content draft through human review. For question changes, use one claimed
  batch per PR, bump changed revisions and regenerate the packet through the exporter.
  Preserve prior figure assets and validate both accepted and plausible incorrect forms.
  [Authoring workflow](content/BULK_QUESTION_AUTHORING_PIPELINE.md).
- Actual reviewers record academic and editorial decisions on the current revision. An
  academic administrator handles the publication request. Human owners record their own
  privacy, calibration, consent, and release decisions through the supported workflows.
  [Content review and publication](content/CONTENT_REVIEW_PUBLICATION.md).
- Apply new schema changes with additive migration files and test the populated upgrade.
  Keep secrets and private essays or learner data in the approved systems.
  [Deployment and observability](operations/DEPLOYMENT_AUTOMATION_OBSERVABILITY.md).

Earlier preparation notes and the pre-cleanup handoff are indexed in the [archive](archive/README.md).
