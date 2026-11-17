# Priority 12: security and ownership regressions

Date: 17 November 2026. Branch: `audit/reconcile-2026-11-16`.
Baseline: `141b524406beac61dff8c38305d186151255deab` (Priority 11).
Status: complete locally within the scope below; not deployed.

## Scope and findings

This is a local code/database regression review of access boundaries, protected
assessment data, tutor output and existing replay protections. It is not a hosted
penetration test or release approval. No source questions, content decisions,
provider releases, consent records or real payment settings were changed.

| Finding | Result |
| --- | --- |
| The diagram route authenticated the caller but resolved any validated source asset, including draft/protected material. | Added database-backed reviewer roles, learner enrolment, publication and owned assignment checks. Asset hashes and revisions must match the deployed source. Diagnostics require the owner's active form; learning hints/solutions require their corresponding unlock state. Lessons require the enrolled course's pinned lesson revision and public section references. Explicit local draft previews remain available. |
| API and web proxy cached authenticated diagrams for an hour. | Both now return `private, no-store`, so subsequent requests recheck access after sign-out, role removal or assessment completion. |
| English checkpoint/diagnostic tables exposed per-question correctness through direct authenticated database reads, despite API withholding. Provider feedback tables also allowed direct owner reads around the API's fake-provider/release filtering. | Migration `202611170059_protected_evidence_api_only.sql` revokes browser/public access to seven tables: Maths attempts, English checkpoint assignments/attempts, English diagnostic assignments/attempts, and essay provider attempts/feedback. Trusted server access remains. Raw Maths attempt evidence is also kept behind the existing API serializer. |
| Tutor reservations relied on an earlier service ownership check. | Reservation now locks and checks the owned, active session before reserving quota. Cross-owner and closed-session requests fail without new usage. |
| Tutor leakage detection checked main reply blocks only; suggested replies, next-action text and bare prose answers could escape it. | Three new cases reproduced the bypass before the fix. All displayed provider fields now go through the canonical-answer guard; exact bare prose answers are also rejected. Unsafe output is replaced before persistence and response. |
| The new resume regression exposed internal routing fields in the in-memory tutor session serializer, causing response validation to fail. | Reused the public message projection for both new messages and resumed sessions. PostgreSQL already used its public projection. |

The essay attempt/reservation ownership and provider-policy linkage was already
enforced by migration 44's insert trigger; it was not a confirmed PostgreSQL
ownership vulnerability. Existing GAT session/save/submit ownership, payment
signature/event replay, worker lease replay and engagement accounting regressions
were included in the full PostgreSQL run.

## Required deployment order

1. Apply the normal migration chain through **`202611170059`** to the intended
   environment before routing traffic to this candidate. This is the new reported
   required schema revision. Only disposable local databases were migrated here.
2. Keep validated source assets and database imports on the same revision. A
   mismatched or unavailable asset revision fails closed with 404; this change does
   not add historical asset delivery to the stable-key URL.
3. Check `/api/v1/ready`. It now verifies absence of table-level **and column-level**
   browser read privileges on the seven protected tables. Reintroducing a legacy
   grant produces `database_schema_outdated`, even if the tables exist.
4. Retain these permission restrictions during application rollback. Do not restore
   old browser grants to make an old candidate appear compatible.

The historical schema-47 deletion compatibility test remains pinned to schema 47;
that is regression coverage for erasure tooling, not permission to deploy this
candidate against schema 47. The foundation feature flags remain unchanged.

## Verification

Logs are local under `/private/tmp/nextscholar-p12/`; they are not committed and
are not portable CI evidence.

- Fresh migration chain and Maths/course/English imports passed. Diagnostic import
  correctly reported `waiting_for_approval`; source diagnostics remain draft.
- API unit suite: **363 passed**. A subsequently added ownership case passed in
  the targeted tutor run; the final tutor-field fixes have a separate targeted run.
- PostgreSQL suite: **100 passed**, including populated predecessor upgrade/import,
  isolation, worker leases, fake payments, erasure and the new security cases.
- Five focused security cases were rerun after adding column-grant drift,
  full source fingerprint matching and locked hint/solution image checks:
  **5 passed** (overlap with the full suite). A source scan also confirmed all
  current lesson assets have public section references.
- `pnpm ci:web`: contracts/fixtures, ESLint, TypeScript, **199 tests in 55 files**
  and the **204-page production build** passed.
- Python lint, whitespace checks and migration safety checks passed.
- Final tutor regressions: **64 passed**, covering service/API, provider parsing,
  routing and evaluation. This run includes the new ownership case and three
  leakage cases added after the full unit run (367 distinct API unit cases across
  the full and targeted runs; overlapping runs must not be added together).

Relevant commands (use an imported **disposable** `TEST_DATABASE_URL`):

```sh
uv run --project services/learning_api --locked pytest services/learning_api/tests -m 'not postgres' -q
uv run --project services/learning_api --locked pytest services/learning_api/tests -m postgres -q
uv run --project services/learning_api --locked pytest services/learning_api/tests/test_security_boundaries_postgres.py -q
uv run --project services/learning_api --locked pytest services/learning_api/tests/test_tutor.py services/learning_api/tests/test_tutor_provider.py services/learning_api/tests/test_tutor_routing.py services/learning_api/tests/test_tutor_evaluation.py -q
corepack pnpm ci:web
python3 scripts/check_migration_safety.py
```

New test-only publication/unlock states exist solely inside disposable database
fixtures. No learner content approval was recorded in the repository or a hosted database.

## Chatbot maths rendering

Yes: learner chat and the tutor review UI both use `TutorContent`, which delegates
`inline_math` and `display_math` blocks to the KaTeX-backed `MathContent` component.
The application loads KaTeX CSS, and the provider instruction explicitly requests
raw KaTeX-compatible LaTeX in those structured blocks, without outer delimiters.

For example, `{"type":"inline_math","content":"\\frac{1}{2}"}` renders a fraction.
Plain text containing `$x^2$` or raw LaTeX stays plain text; there is no automatic
Markdown/delimiter parser. Rendering tests cover inline/display maths, inert HTML,
unsafe link/image commands and invalid-LaTeX fallback. KaTeX uses `trust: false`.

The tutor leakage guard is heuristic, not a proof that arbitrary generated prose,
equivalent expressions or adversarial prompts cannot reveal an answer. Provider
evaluation/calibration and hosted authenticated acceptance remain required.

## Next work

Priority 13 is reliable delivery of verified canonical learning completions into
the XP ledger using explicit test policies. Wait for William's instruction to
start it. Priorities 14–17 and the human decisions in the launch roadmap remain
open. The two known player expected failures remain Priority 14; they were not
fixed or rerun as browser acceptance during this task. No push, PR or deployment
is included in Priority 12.
