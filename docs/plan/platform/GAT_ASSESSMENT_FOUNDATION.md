# Priority 7 — GAT schema, persistence and assessment foundation

Implemented locally on 16–17 November 2026. This completes the foundation task, not
the W2 production-subject milestone. The GAT educator, blueprint, inventory,
learner access rules and release decisions remain pending.

## Implemented

| Component | Behaviour |
| --- | --- |
| Source schema | Own `GAT` identity and `gat-*` keys; draft-only questions/forms; one-answer text MCQ; reasoning family; marks; rights/provenance; explicit form duration |
| Source validation | Distinct choices, existing checker choice, exact revision references, no repeated form items, all items assigned, strict practice/baseline/endline separation and exact-clone detection |
| Import | One atomic full snapshot, serialised imports, immutable revision hashes, monotonic revisions, stable lifetime roles, historical protected-clone checks, idempotent replay and revisioned form mappings |
| Session persistence | PostgreSQL session/form/item pins, ordered resume, per-learner start lock, idempotency-key binding, one baseline and one endline attempt per learner |
| Autosave | Session row lock, validated item/option, optimistic session-wide response revision, replay receipts, conflict on changed key payload, no correctness before submission |
| Timing | Server start/deadline/time; expired sessions remain resumable and submittable, but new saves fail; late submission scores only previously saved answers |
| Scoring/results | Deterministic weighted marks, unanswered=0, family aggregates, frozen submitted result, repeat submit returns identical evidence; no psychometric bands or official equivalence claim |
| Isolation | Cross-learner operations return 404; no public/authenticated database table grants; RLS enabled; own-user progress only; no checker/explanation in session/result payloads |
| Deletion | Deleting `auth.users` cascades all GAT session/response/replay records while retaining authored content |

The foundation exports a Python repository, not an HTTP endpoint. The repository
defaults to `allow_draft_preview=False` and rejects every assessment operation.
Only an explicit server-side preview caller can exercise draft content in a disposable
development environment. Follow-up 9 adds the separately gated synthetic-only test router
and screens described below; no real learner access or hosted publication is enabled.

## Local validation/import

```sh
uv run --project services/learning_api --locked python services/learning_api/scripts/gat_content.py /path/to/draft-catalogue.json
```

Validation prints counts/status only. To import, first apply migration
`202611160055_gat_assessment_foundation.sql` using the normal bootstrap on a
disposable development database; supply `TEST_DATABASE_URL` and add
`--import-drafts`. This is a full current catalogue snapshot: omitted content
loses its current pointer, while prior revisions/session pins remain. A changed
item requires a new item revision, plus a new revision of every form referencing
its new hash. Rollback to an earlier revision is refused. No automatic source
discovery/import has been added to hosted bootstrap.

The optional migration adds new tables only. The core API's required schema floor
is unchanged because existing HTTP paths do not use them. A later GAT endpoint
must verify migration 55 availability and content identity before use.

For server-side development:

```python
repository = GatAssessmentRepository(disposable_url, allow_draft_preview=True)
session = repository.create_session(learner_uuid, "gat-form-practice", "unique-start-key")
receipt = repository.save(learner_uuid, session["session_id"], position=1, choice="B",
                          expected_revision=session["response_revision"], idempotency_key="unique-save-key")
result = repository.submit(learner_uuid, session["session_id"])
```

Callers must use authenticated server-owned learner IDs. This repository alone
does not establish authentication, enrolment, guardian consent or endline
eligibility. Save retries reuse the same key and input. On
`gat_response_conflict`, fetch the session again and show the other device's
change before resaving; do not blindly overwrite with the new revision.
Replaying an old save receipt never rewrites a newer answer. Successful receipts
can be replayed after expiry/submission because replay performs no mutation.
Submitting freezes all current answers, including an incomplete attempt.

Only one active practice session per learner is supported; starting another
practice form while one is active returns a conflict. Completed practice permits
a fresh session. Diagnostics resume their existing pinned attempt even when a
new current revision has been imported. Reset/retake and endline eligibility
policies must be designed before learner exposure.

## Verification

Run without PostgreSQL:

```sh
uv run --project services/learning_api --locked pytest -q question_bank/tests/test_gat_models.py services/learning_api/tests/test_gat_assessment.py -m 'not postgres'
```

Run persistence/concurrency tests with a disposable `TEST_DATABASE_URL` whose user
has CREATE DATABASE permission. Tests create uniquely named `gat_foundation_*`
databases and remove only those databases afterward. The existing CI PostgreSQL
job discovers the marked tests; the normal question-bank/API jobs run the unit
tests. The regular migration and populated-upgrade checks also cover migration 55
against the full schema.

Local verification: 15 source-contract tests, 11 assessment tests (9 real
PostgreSQL cases plus 2 pure checks), and all 4 populated-upgrade/import regressions
passed: 30 distinct tests. Normal bootstrap applied migration 55 and verified
existing Maths/English content in the disposable database. Ruff lint/format,
migration-safety checks, generated-schema identity, CLI validation and
`git diff --check` passed. All `gat_foundation_*` and `content_upgrade_*` test
databases were removed. GitHub CI and hosted learner acceptance have not run
these uncommitted changes.

## Administration extension — 27 November

[Follow-up 8](../evidence/GAT_ADMINISTRATION_2026_11_27.md) adds read-only staff inventory/activity views,
clear erasure labels and fingerprint-bound GAT deletion previews. Existing cascade/count coverage
was preserved. This is draft-preview operational visibility; academic item review/publication and
learner HTTP/runtime integration remain open. It adds no GAT content or approval.

## Synthetic learner extension — 28 November

[Follow-up 9](../evidence/GAT_TEST_LEARNER_FLOW_2026_11_28.md) adds authenticated/rate-limited test-only HTTP
contracts and `/gat-test` screens for fixed synthetic fixtures. It covers autosave, resume, conflicts,
expiry, submission and results without enabling academic inventory or live learner access.
Production eligibility, review/publication and release checks remain separate work.

## Production path — 4 December

Migration 64 and `gat_bank_*`, `gat_test_*` and `gat_practice_*` tables implement items 2 to 5 below in
software: contract v2, review and publication, rotating timed sets, practice, and account deletion. See
[`backend_resources/gat/README.md`](../../../backend_resources/gat/README.md) for the release steps.
There is still no authored GAT question, no recorded approval, and `ASEAN_ACADEMY_GAT_ENABLED`
defaults to off. The list below is kept as first written.

## Remaining production integration

1. Agree the educator-owned blueprint: families, item/lesson volume, valid
   answer formats, timing trials, form matching and honest pilot labels. Add
   original/licensed draft inventory, revisioned diagrams/assets and strategy
   lessons under a defined authoring workflow.
2. Implement human academic/editorial review, fingerprint-bound decisions,
   sanctioned publication/import and release checks. The draft-only enum
   deliberately prevents accidental publication through this importer.
3. Extend the synthetic-only HTTP groundwork with production contracts, dedicated GAT access and
   baseline/endline eligibility, reset/retake policy, source/database identity
   checks and safe unavailable behaviour. Generate OpenAPI/client contracts.
4. Integrate the tested form/timer/autosave/resume/result/progress components into production
   navigation once access and publication checks exist. Show stale-device conflicts and expired-but-unsubmitted work;
   test offline recovery. Keep protected forms out of practice/hints/tutor.
5. Staff inventory/progress and deletion-preview counts/fingerprints are covered by follow-up 8.
   Implement the separate educator review/publication workflow before production content exposure;
   the administration extension does not add item-answer previews or human approvals.
6. Verify a fresh hosted learner journey, access denial, publication and
   exact-candidate release evidence. The cross-subject report still correctly
   marks GAT release evidence unverified.
