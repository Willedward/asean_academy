# Preparation follow-up 1 — complete English review coverage

Implemented locally on 25 November after the 17 preparation priorities and billing plan.
This closes Priority 15's technical review-catalogue gap. No actual human approval, source
publication, content rewrite or learner/provider activation is included.

26 November: [follow-up 5](REVIEW_REPORT_PRIVACY_2026_11_26.md) adds direct-API no-store
headers and database-backed outsider/staff/revocation tests for all three new kinds.

## Inventory and workflow

All **382 English records** are reviewable: 51 lessons, 214 objective questions, 78 passages,
20 existing checkpoint forms, **five new protected assessment forms, 13 essay prompts and
one rubric**. The new kinds are `english_assessment_form`, `english_essay_prompt` and
`english_essay_rubric`. Baseline/endline/reserve/mock source keys are unchanged. Checkpoint
kinds and the 121-item sprint route keep their existing fingerprint/packet contract.

The new kinds use the existing English academic and editorial dimensions, stale-target
checks, append-only records and academic-admin publication-request flow. Planned forms can
appear in the queue but cannot request publication. Draft content remains unreviewed until
humans act. Existing review/publication rows are never rewritten or deleted by this change.

New dependency fingerprints pin own revisions and dependency semantics/revisions:

- Essay prompt: exact referenced rubric and exam profile.
- Rubric: rubric semantics/revision and exam context.
- Protected assessment: question order, current question/passage revisions/content and exam context.

The profile's evidence status is included explicitly. Editing a dependency invalidates old
targets, decisions and publication requests via a changed fingerprint, preserving historical
evidence. Publication workflow metadata alone does not invalidate semantic review. The release
verifier rejects a published new prompt/form with an unpublished dependent rubric/question/passage.

For these new kinds, a status-only publication commit must preserve the reviewed content
revision. A new Git commit is distinct from a source content revision: changing content or
dependency revisions requires fresh review, while changing only workflow status preserves it.

## Previews, migration and release boundary

Protected reviewer previews include the actual dependencies. The UI supports kind filters,
essay instructions, all rubric bands and expandable rubric/question/passage/exam dependencies.
Student-view previews omit dependency payloads and protected question mappings/answers; all
admin preview endpoints remain staff-only, with direct student calls denied.

After deployment, open `/admin/content` and choose **English protected assessment form**,
**English essay prompt** or **English essay rubric** in the content-kind filter. Queue units
are `english-protected-forms`, `english-essay-prompts` and `english-essay-rubrics`. Open the
protected reviewer preview and expand each dependency before deciding. Academic reviewers
use the English dimension; editorial reviewers use Editorial. Corrections and publication
requests use the existing workflow. Approving a form or prompt does not approve its child
questions, passages or rubric: those records need their own human decisions too.

**Apply `202611250061_english_review_coverage.sql` before this API.** It transactionally widens
the review/lifecycle item-kind checks and inserts no approvals or publication requests.
The migration-safety allowlist explains the data-preserving constraint recreation. The
API required schema floor is now **61**; readiness also checks the actual widened constraints.
OpenAPI and generated web types are updated. Deploy the matched API/web candidate because
an older reviewer UI does not render the new kinds. No authored content revision was changed.

`english.database.review_coverage` now reports zero uncovered records. Academic/editorial
decisions, source publication, imports, calibration, privacy/consent and hosted acceptance
remain independent blockers. Reports retain `release_authorized: false`.

## Verification and remaining work

Local logs: `/private/tmp/nextscholar-p18/`; these are temporary engineering evidence, not
hosted release evidence. Synthetic review/publication records exist only in disposable tests.

- Initial targeted review/API/health suite: **43 passed**, followed by new staff-only API cases.
- Targeted real PostgreSQL review/readiness suite: **14 passed**, including new-kind persistence,
  dual review, stale dependencies, historical-row preservation, unpublished-dependency rejection
  and zero-gap coverage while draft approvals stay blocked.
- Reviewer UI regression: **11 passed**, including instructions, bands, form order and passage
  content. Initial UI type/selector issues were corrected.
- Generated contracts, migration safety, Python lint and whitespace checks pass.

Combined verification: **139 PostgreSQL tests**, **209 web tests**, **26 operations tests**,
lint, TypeScript checks and the **204-page production build** passed. The API unit run passed
419 tests and found one outdated schema-version expectation in the tutor status test; that
expectation was corrected and all **21 tutor tests passed** on rerun. All 420 selected API
unit tests are therefore covered by the full run plus the corrected targeted rerun.
The read-only readiness CLI confirms **382 required records and zero uncovered records**;
human approvals and source publication remain blocked, with `release_authorized: false`.
No commercial policy, actual academic approval, bank/provider integration or deployment is
included. The next proposed autonomous task is canonical read-only AI usage/cost extraction
in test mode, only when William requests it.
