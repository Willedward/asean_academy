# Mixed problems islands

8 December 2026. William approved one island at the end of each year, separate progress, and preserved question and review history. Implementation may proceed. Publication and feature activation require separate approval.

The Step 2 branch contains 200 mixed questions, 100 each for Secondary 1 and Secondary 2. Of the 2,176 learning questions, 650 have multiple parts (29.87%). Including diagnostics, 651 of 2,252 questions have multiple parts (28.91%). The latest 100 mixed questions are drafts in ten review packets. All ten packets pass authoring validation with zero warnings. Full-bank validation reports zero errors, zero duplicate matches and 52 existing warnings. All 1,794 question-bank tests pass, including the 589 multipart regression checks. Six earlier draft follow-up parts were revised to resolve near-duplicate warnings, and their review packets were refreshed.

The two island implementations now connect the map, worked example, practice, checkpoint, resume and separate mastery. They are prepared on `feature/mixed-problems-islands` for review; neither edition is published and the server switch remains off by default. The live maths mock now consumes the reserved mixed questions from both years; its paper remains a draft and its independent server switch defaults off.

## What learners would see

- One **Mixed problems** island after the Secondary 1 topic islands, and one after the Secondary 2 topic islands. Each island offers a short worked example, a practice set, and a checkpoint. Mixed questions can also appear in mocks after review.
- Each question combines two or three topics in linked parts. Every question stands alone: it must include all information needed to answer it, even if the learner opens it directly from a review list.
- The map shows progress for each mixed island separately. A completed mixed checkpoint does not replace progress in the underlying topic islands.

## Recommended content model

1. Add `mixed_sec1` and `mixed_sec2` units to the maths course registry, ordered after the existing units. Give each unit its own stable course and lesson IDs. Keep the existing 19 topic units and their IDs intact.
2. Give mixed questions permanent keys in those two units rather than the current borrowed first-topic keys. Preserve the current review and attempt history by mapping old keys to new keys, or keep the existing keys as immutable aliases if the data model cannot migrate history safely. Decide the mapping before publishing any mixed question.
3. Store all contributing topic and outcome codes with each mixed question. The current `Question` model and course validation accept only the first topic's outcomes; the first batch records full links in `backend_resources/question_bank_mixed_metadata/`. Make those links part of the validated source before learner release. Do not infer the links from the title.
4. Keep the current rule that `-mixed-b` batches are review-only. Add a separate publication path that requires both mathematics and editorial approval for the exact question revision. Only then add its key to the new unit's practice or mock pool. The publish path must continue to prevent a question used in practice from later entering a mock.
5. Use the existing lesson, practice, checkpoint, and progress API shapes where possible. Check that a mixed checkpoint can report its unit and contributing topics without changing earlier topic progress. Add backend and browser tests for the two new islands, resumed attempts, and access control.

## Scope and sequence

1. Finish small review batches and gather William and Alvaro's question-level feedback. The approved 50-question pilot is the reference; the four new N2 questions are the first review-only scale-up batch.
2. Implement the two registry units and the cross-topic metadata and key migration in separate PRs, with migration tests. No learner-visible flag is switched on during this work.
3. Connect map, practice, checkpoint, and mock selection. Test both Secondary 1 and Secondary 2 with local disposable learner data, including an existing learner who has completed earlier topic work.
4. Publish only approved revisions and switch the islands on after William has reviewed the integrated result.

## Approved decision

William approved the two dedicated mixed units and their separate progress. Preserve the existing question identities and immutable review and attempt records when integrating the units.


## Implementation and release boundary — 9 December 2026

The stable units are `g3-sec1-mixed` and `g3-sec2-mixed`, with lessons `mixed1-lesson-01` and `mixed2-lesson-01`. Existing questions keep their original keys, revisions, banks and review fingerprints. The composed courses use new revisions (37 and 26); the importer retains earlier revisions. Completing mixed practice or a checkpoint changes only mixed progress.

Each draft first edition selects four practice questions, four checkpoint questions and four mock reservations from that year's 100-question bank. The remaining questions stay available for later reviewed editions. A deterministic partition of immutable question keys keeps practice, checkpoint and mock roles separate across editions. Every selected item pins its source revision, content hash and contributing topic/outcome pairs. The question-bank source files themselves are unchanged.

Each `mixed/edition.json` and its worked-example lesson appear in Content review. Publication requires the edition's mathematics and editorial decisions plus the linked lesson/question decisions. The release verifier also requires published dependencies. `ASEAN_ACADEMY_MIXED_ISLANDS_ENABLED` defaults to false, and even when true an island is absent until the edition, lesson and assigned practice/checkpoint questions are published. The existing draft-preview setting does not bypass that check.

Before any live release, obtain William's approval for merging, applying migration `202612080071`, publishing the reviewed first editions and enabling the server switch. Use the normal reviewed-content publication/import workflow. Existing learners retain their old course pins until an administrator previews and approves the course-revision transition; finish active sessions first. The transition now checks compatibility only within the year being updated, preserving progress in the other year. This PR performs none of those live actions. It is stacked on `content/step2-maths-complete` so the 200-question authoring work can be reviewed separately.

## Repeatable local checks

Use a **new disposable local PostgreSQL database ending in `_test`**. The fixture rejects remote hosts and never changes authored source statuses. It publishes copies in memory and creates a synthetic learner; do not use a real learner database.

From the repository root, after installing the locked Python and web dependencies:

```sh
export TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/ns_mixed_islands_test
DATABASE_URL="$TEST_DATABASE_URL" bash scripts/validate_migrations.sh
uv run --project services/learning_api python services/learning_api/tests/mixed_islands_fixture.py --prepare
uv run --project services/learning_api python services/learning_api/tests/mixed_islands_fixture.py --serve
```

The migration script above is for a fresh database only. In another terminal, start the web app from `apps/web`:

```sh
ASEAN_ACADEMY_ENV=test \
ASEAN_ACADEMY_E2E_AUTH_SECRET=asean-academy-local-e2e-secret-2026-only \
ASEAN_ACADEMY_LIVING_ISLANDS_UI=true \
ASEAN_ACADEMY_BETA_LEARNING_UI=true \
LEARNING_API_URL=http://127.0.0.1:8105 \
corepack pnpm exec next dev --webpack --hostname 127.0.0.1 --port 3105
```

Run the four browser journeys from `apps/web`:

```sh
MIXED_E2E_FIXTURE=/tmp/mixed-islands-fixture.json corepack pnpm exec playwright test --config=playwright.mixed.config.ts
```

Run `--prepare` again before repeating the journeys, so the learner begins with fresh progress. The browser test covers map entry, reading completion, multipart practice, checkpoint unlock, refresh/resume and independent mastery; Secondary 2 runs at phone width. It also guards the mobile multipart Check button after focusing the last answer.

Backend checks from the repository root:

```sh
uv run --project services/learning_api pytest services/learning_api/tests/test_mixed_islands.py services/learning_api/tests/test_two_course_learner.py
```

With `TEST_DATABASE_URL` set, the PostgreSQL test imports earlier and composed course revisions twice and verifies both years' saved sessions. Without it, that one database test skips. Other tests cover default-off behavior, unpublished editions, stale question pins, role separation, review dependencies, wrong-year access, answer redaction and unchanged topic progress.


Local validation for this implementation: 1,099 web tests passed; 688 API tests passed (222 environment-dependent skips); all 10 mixed-island checks passed with the disposable PostgreSQL database, including a follow-up check of old enrolment pins and preserved progress in both years. The 24 course-domain checks passed after regenerating their JSON schemas. Both Chromium learner journeys passed, including Secondary 2 at 390px width. TypeScript, ESLint, Ruff, migration safety and the webpack production build passed. Hosted deployment and student enablement have not been tested or performed.


## Maths mock connection — 9 December 2026

The live `/islands/maths/mocks` page is linked from both Mixed problems islands and Practise only when the API reports an available paper or a resumable attempt. `ASEAN_ACADEMY_MATHS_MOCKS_ENABLED=false` is independent of the island switch. Both active, published maths course enrolments are required for this Sec 3-entry paper.

`backend_resources/courses/g3_math/mocks/sec3-entry-01.json` is a **draft paper for academic/editorial review**, not a published or officially calibrated test. It pins 33 existing questions: 8 from Secondary 1 and 25 from Secondary 2, including all eight mock reservations from the two first mixed editions. Its current total is 151 marks and its proposed duration is 120 minutes. The UI reports those actual figures. The older preview's difficulty/100-mark approximation is not claimed for this paper; the current ordinary practice allocation has very few difficulty-4 and no difficulty-5 items. Review pacing and balance before publication. No questions or answer specifications were rewritten to fill the paper.

Ordinary practice items may recur in mocks, as the existing maths-mock design allows. Mixed questions use the immutable mock partition and cannot come from practice/checkpoints. Readiness, checkpoint and adaptive-reserve questions are excluded. Content review's new `maths_mock` kind requires mathematics and editorial approval of the paper and every exact pinned question. The existing publication script and release verifier include the new kind; changing a pin invalidates the paper's approvals.

Migration `202612090072_maths_mocks.sql` adds private session snapshots and idempotency keys. The server stores question/diagram snapshots, marks final answers, owns the deadline, rejects stale saves, and isolates sessions by learner. Submissions are immutable. Results do not create practice attempts, alter mastery, award XP or add Try again entries. Learner payloads contain no answer specs, hints, solutions, topic/difficulty labels or question-bank identities. Diagrams are session-owned, hash-pinned snapshots and expire with the paper. Mock evidence participates in account-erasure preview counts/freshness and cascades on erasure.

The local browser fixture publishes **in-memory copies only** and uses a disposable loopback database. It additionally exports mock answers to its local test file, never to the learner bundle. The two extra journeys complete all 33 questions from each island, preserve answers/flags/deadline across reload, verify the full score and results reload, and check phone overflow. The source paper, editions, lessons and questions remain unchanged drafts until separately approved.

For focused backend checks:

```sh
TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/ns_mixed_islands_test \
  uv run --project services/learning_api pytest services/learning_api/tests/test_maths_mocks.py
```

The mock test creates and drops its own temporary database on that local server. It checks draft/flag gates, both-year enrolment, stale pins, reserved-role selection, concurrent start/idempotency, resume after source changes, cross-account access, snapshot immutability, timeout/late saves, grading, redaction, private storage, erasure and review dependencies. Merging, applying hosted migrations, publishing content and enabling either feature still require William's approval.

Mock-connection validation: 1,099 web tests and the full 691-test non-PostgreSQL API run passed. All eight focused mock tests and five two-course PostgreSQL regressions passed (13 total), alongside the earlier erasure/publication checks. The 611 targeted multipart/course-domain tests passed. Both complete mock browser journeys passed, including Secondary 2 at 390px width. TypeScript, ESLint, Ruff, migration safety and the production webpack build passed. The two outdated cross-course HTTP assertions and inherited domain lint failures from the earlier PR head are corrected here. These results are local; fresh GitHub CI must be checked on the pushed commit.
