# Preparation follow-up 8 — GAT administration coverage

Implemented locally on **27 November 2026** (Asia/Singapore), explicitly authorised during the
finals pause. This is follow-up 8 in the new preparation sequence, after
[durable AI receipts](../billing/AI_CALL_RECEIPTS_2026_11_26.md). The earlier preparation priority 8 was the
engagement foundation; the two numbering sequences are distinct.

## Delivered behaviour and where to inspect it

- **Admin → GAT inventory (`/admin/gat`)** shows practice/baseline/endline counts for current
  questions, all question revisions, current forms, all form revisions and current form items.
  An expandable database inventory fingerprint changes with revision/current-pointer/mapping
  identity. Staff can refresh it without changing content or publication state.
- **Admin → Students → student detail** includes GAT assessment activity: started, submitted,
  in-progress, expired-but-unsubmitted sessions, saved-answer counts and latest start/submit dates,
  grouped by purpose. This is activity evidence, not an educational readiness classification.
- **Academic administrator → student detail → Preview account deletion** uses explicit GAT labels
  for sessions, saved answers and both replay-record categories. The screen explains that authored
  questions/forms remain and a later GAT save/submission requires a fresh deletion preview.

Both established and beta administrator navigation expose the inventory link. Unavailable GAT
schema, an available-but-empty imported catalogue, no learner sessions and request errors have
distinct states. Existing scrollable/focusable table regions cover narrow screens and keyboard
access. Learner navigation, assessment endpoints and access activation are not part of this task.

## Existing coverage preserved and gaps fixed

GAT cascade deletion and four deletion-preview count categories already existed. They were reused.
The prior snapshot signed only account/count information: changing a saved answer or submitting a
session could leave counts unchanged and evade preview freshness checks.

Deletion previews now read counts and a server-only GAT row fingerprint in one repeatable-read,
read-only transaction. The signed snapshot includes that fingerprint. It covers sessions, start
replay keys, saved responses and save replay keys for the selected learner. The raw source rows
never enter preview responses or logs; the signed token contains only the combined digest.
A changed answer, session state or replay identity invalidates the preview even if counts match.
Another learner's changes do not invalidate it.

Execution takes the existing per-account deletion lock, the GAT repository's learner start lock,
then locks the profile, auth account and existing GAT sessions before comparing the fingerprint
and deleting. These locks coordinate the check with normal GAT start/save/submit paths. The existing
whole-account stale-count check, email confirmation, reason, expiry and audit requirements remain.
Pre-change preview tokens must be regenerated because their snapshot format differs.

## API, permission and data boundaries

| Read-only endpoint | Access | Returned data |
| --- | --- | --- |
| `GET /api/v1/admin/gat/inventory` | Existing content or academic administrator resolved from database profile | Aggregate revision counts, availability, fingerprint, `draft_only: true`, `release_authorized: false` |
| `GET /api/v1/admin/students/{learner_id}/gat-progress` | Same existing administrator roles; target must be a student profile | Purpose-level activity counts/dates, `draft_preview_only: true` |
| Existing deletion preview/execution | Academic administrator only | Existing signed erasure contract, now including GAT freshness |

Inventory/progress queries use repeatable-read read-only transactions, a ten-second statement
limit and explicit selected columns. Protected prompts, choices, answers, explanations, result
payloads, learner response values, replay keys and provenance are omitted. Progress does not expose
form identities, per-item results or scores. Private student contacts continue to follow the existing
student-detail permissions; this task adds none to GAT responses.

API models reject unexpected fields. Missing/forged/revoked staff roles are denied through the
existing database role resolver. No new roles or database grants are created. The configured
trusted API database role needs unfiltered read access to GAT tables; a permission error remains
an error, and an RLS-filtered view is explicitly rejected rather than returning misleading zeros.

All new GAT responses, student GAT progress and deletion responses set `Cache-Control: private,
no-store`, including safe error responses. The existing authenticated same-origin web proxy and
server administrator guard are used. OpenAPI and TypeScript contracts were regenerated.

No migration was added; the API floor remains **`202611260062`** with 63 migration files. All GAT
foundation tables absent is an explicit unavailable state for compatibility checks. A partial
GAT schema fails closed for inventory/progress/deletion preview. This absence handling is not
permission to deploy the current API below its required schema floor.

The inventory fingerprint identifies this database observation, including database version UUIDs;
it is not a portable source manifest hash, human approval or release attestation. Every displayed
GAT record is still in the existing draft-preview foundation. No authored content, revision,
claim, reviewer decision, consent, publication or entitlement was changed.

## Validation

Local verification passed:

- **514 API unit tests** across the full non-PostgreSQL suite.
- **23 affected PostgreSQL cases**: 22 GAT administration/assessment/foundation-deletion cases
  plus the populated cross-subject account-erasure regression. The full database suite was not
  rerun for this task; its previous full run is documented under follow-up 7.
- **215 web unit tests** across 58 files; the final 13 focused panel/deletion tests also passed
  after formatting the new panel code.
- **Two Chromium GAT inventory journeys**, covering both staff roles, desktop/mobile navigation,
  refresh and private API responses. These ran against uncommitted working-tree changes and are
  task verification, not clean-candidate release evidence.
- ESLint, TypeScript, Python lint/format, regenerated contracts, **204-page production build**,
  **36 restart-evidence tests**, structural document audit and whitespace checks.

The disposable browser database and fixture-created test databases were removed; the local
PostgreSQL cluster was stopped. The structural audit passes; overall release-evidence readiness
remains blocked by old candidate/source identities and missing fresh launch observations.
Historical evidence was preserved rather than rewritten. No push, hosted migration or deployment
was performed.

The new tests cover:

- Both staff roles; outsider/invalid tokens; actual database profiles, forged token role and revoked
  staff; safe errors/no-store; strict response fields and private-data omission.
- Repeatable read-only inventory, historical/current revision counts, fingerprint changes,
  unavailable/partial schema and rejection of an RLS-filtered snapshot.
- Two learners' isolated activity, submitted/saved/expired states and no response/checker leakage.
- Same-count answer changes and submissions invalidating signed previews, unrelated learner changes
  remaining valid, fresh preview erasure removing owned GAT rows while retaining authored content.
- Web inventory/refresh, empty/unavailable/error states, draft labels, activity and deletion labels.

The first browser attempt used a migrated but unimported database. Both journeys were blocked
by the application's existing readiness gate because required course imports were absent. The
fixture was corrected with the normal draft Maths/course/English/diagnostic imports; both new
Chromium journeys then passed with no retries. Neither application readiness nor access checks
were relaxed. These tests used two synthetic staff accounts and no academic approvals. They are
targeted browser coverage, not a rerun of the full browser suite or hosted acceptance.

The sandboxed production build stalled and was stopped; the same build passed with local process
permissions. No source workaround or dependency change was made for that environment limitation.

## Remaining work and next queue

This completes administrative visibility/erasure coverage for the current GAT foundation, not
GAT academic review or production integration. The educator blueprint, original/licensed inventory,
item review/publication workflow, learner access/retake rules, scoring calibration and hosted
acceptance still require the post-finals work described in the
[GAT foundation](../platform/GAT_ASSESSMENT_FOUNDATION.md) and
[human checklist](../HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md).

Proposed next follow-up: **9 — test-mode GAT API and learner flow**. Follow-ups 10 (test-mode
leagues/streaks) and 11 (essay orchestration) remain proposed. No subsequent task was started.
