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

Each draft first edition selects **8 practice questions, 6 checkpoint questions and 12 mock reservations** from that year's linked mixed questions. Since 9 December the 25 pilot bank copies also have recorded links (see below), so they are eligible too. The remaining questions stay available for later reviewed editions. A deterministic partition of immutable question keys keeps practice, checkpoint and mock roles separate across editions. Since 9 December, hard keys (difficulty 4–5) that would have fallen in the practice bucket are held for mocks instead, because ordinary practice has almost no eligible hard questions; checkpoint and mock buckets are unchanged. Every selected item pins its source revision, content hash and contributing topic/outcome pairs. `question_bank/scripts/build_maths_mocks.py` regenerates both editions and the four mock papers; `--check` fails if any file is out of date, and `question_bank/tests/test_maths_mock_papers.py` runs it. The question-bank source files themselves are unchanged.

Each worked-example lesson now has two calculator-free cross-topic examples: Secondary 1 adds ratio then percentage ($240 shared 5 : 3, Ali spends 30% of $150, $105 left); Secondary 2 adds a pair of linear equations then probability (20 counters, 4 more red than blue, P(blue) = 8/20 = 2/5).

**On the map** each island is drawn as a real island at the end of its level's path (M1 after Data, M2 after Probability), in the islands' own style, with a signpost landmark, a short sea path from the level's last island, and the same badge, padlock, mist, pulse, done flag and name tag as the topic islands. On phones it is one more place at the end of the level's path. The old text card is gone. The island page uses the Living Islands shell (rail on laptop, top and bottom bars on phone), cream page, Fraunces title, cards and game buttons, and no longer links to the mock.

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

Run the four browser journeys from `apps/web` (set `MIXED_E2E_SHOTS=<dir>` to also save screenshots at both widths):

```sh
MIXED_E2E_FIXTURE=/tmp/mixed-islands-fixture.json corepack pnpm exec playwright test --config=playwright.mixed.config.ts
```

Run `--prepare` again before repeating the journeys, so the learner begins with fresh progress. The browser test covers map entry, reading completion, multipart practice, checkpoint unlock, refresh/resume and independent mastery; Secondary 2 runs at phone width. It also guards the mobile multipart Check button after focusing the last answer.

Backend checks from the repository root:

```sh
uv run --project services/learning_api pytest services/learning_api/tests/test_mixed_islands.py services/learning_api/tests/test_two_course_learner.py
```

With `TEST_DATABASE_URL` set, the PostgreSQL test imports earlier and composed course revisions twice and verifies both years' saved sessions. Without it, that one database test skips. Other tests cover default-off behavior, unpublished editions, stale question pins, role separation, review dependencies, wrong-year access, answer redaction and unchanged topic progress.


Local validation, 9 December rework: 1,104 web tests (161 files); 692 non-PostgreSQL API tests passed (226 environment-dependent skips); 23 mixed, mock and two-course PostgreSQL tests on a disposable `_test` database; 1,801 question-bank tests; all four question-bank validators (authoring: 0 errors, the same 52 existing warnings). All four Chromium journeys passed (Secondary 1 island and paper 1 at 1280 px, Secondary 2 island and paper 2 at 390 px). TypeScript, ESLint, Ruff and the production build passed. Hosted deployment and student enablement have not been tested or performed.


## Maths mocks — 9 December 2026

Mocks open from **Practise only** (`/islands/maths/mocks`); no island links to them. The page lists every paper with its marks, an open attempt to resume, and marks-only history. One attempt per paper can be open at a time, so a learner can start or resume any paper. `ASEAN_ACADEMY_MATHS_MOCKS_ENABLED=false` is independent of the island switch. Both active, published maths course enrolments are required. The list, paper and result screens use the same Living Islands shell as the island page.

`backend_resources/courses/g3_math/mocks/sec3-entry-01.json` to `-04.json` are **four draft papers for academic/editorial review**, generated by the script above. Each is 120 minutes and exactly 80 marks (1 min 30 s per mark): 40 marks Secondary 1 and 40 Secondary 2; no difficulty-1 questions; 20 marks at difficulty 2, 36 at difficulty 3 and 24 at difficulty 4–5; three mixed questions per level (one hard, two difficulty 3); 18 to 20 questions, of which 13 or 14 are multi-part; topics spread within each level. No question appears in two papers. No questions or answer specifications were rewritten.

Ordinary practice items may recur in mocks. Mixed questions use the immutable mock partition, must be listed in their edition's mock reservations, and cannot come from practice/checkpoints. Readiness and diagnostic questions are always excluded.

**Borrowed hard questions (William, 9 December 2026).** Each paper's 24 difficulty 4–5 marks are now half hard mixed questions (one per level, 12 marks) and half **borrowed** hard topic questions (6 marks per level, one or two questions). The rules, enforced by `question_bank.maths_mocks` and checked by the generator, tests, content review, publication and the API:

- Only difficulty 4–5, calculator-free topic questions (keys below 800) may be borrowed, and only from a topic's `unit_checkpoint` or `adaptive_reserve` pool.
- Never from readiness or diagnostic questions (keys 9xx), mixed questions (8xx), or the `-mixed` practice and checkpoint pools.
- At most 2 borrowed questions per pool across all four papers; the generator borrows from a new topic each time where it can, prefers multi-part questions, then adaptive reserves over checkpoints.
- No question is used in more than one paper.
- Each borrowed item records its pool in the paper file (`"borrowed_from": "g3-sec1-math/g1-adaptive-reserve"`). The question stays in that pool: borrowing does not move or copy it. A borrowed item that names the wrong pool, or a set-aside question without `borrowed_from`, is refused.

The current papers borrow 11 questions from 11 pools (7 adaptive reserves, 4 checkpoints): no pool lends more than one.

**Trade-off.** A learner can meet the same question in a mock and later in a topic checkpoint or adaptive practice (or the other way round). The checkpoint result is then less reliable for that question, because the learner may remember the answer. Mock results do not change mastery or checkpoints, so the effect is limited to this repeat exposure; capping each pool at two keeps most of every checkpoint unseen. Excluding questions already met in a mock from a learner's later checkpoint would remove the trade-off but is not built.

**Pilot links.** The 25 pilot mixed bank copies (801+ in Secondary 1, 851+ in Secondary 2) now have `{topics, outcomes, wrong_answers}` records in `backend_resources/question_bank_mixed_metadata/` (one file per `-mixed-b001` batch). Topics and wrong answers come from `pilot_meta.json`; one outcome code per topic was chosen to match what the parts test. Every canonical answer passes `check_answer` and every wrong answer fails. The pilot questions follow the same immutable partition as the other mixed questions. Two Secondary 2 pilot questions are mock reservations (`n5-l3-851` in paper 2 and `n7-l4-852` in paper 1). Since the later 9 December change below, the islands also prefer pilot questions. Content review lists each paper as its own `maths_mock` item, requiring mathematics and editorial approval of the paper and every exact pinned question; the publication script and release verifier cover all four. Changing a pin invalidates the paper's approvals.

Migration `202612090072_maths_mocks.sql` adds private session snapshots (with `paper_key`) and idempotency keys. The server stores question/diagram snapshots, marks final answers, owns the deadline, rejects stale saves, and isolates sessions by learner. Submissions are immutable. Results do not create practice attempts, alter mastery, award XP or add Try again entries. Learner payloads contain no answer specs, hints, solutions, topic/difficulty labels or question-bank identities. Mock evidence participates in account erasure.

The local browser fixture publishes **in-memory copies only** and exports each paper's answers to its local test file. The journeys enter from Practise, check all four papers are listed, complete paper 1 at 1280 px and paper 2 at 390 px with flag/answer/deadline preserved across reload, verify 80/80, the result after reload, and the paper's marks-only history.

For focused backend checks:

```sh
TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/ns_mixed_islands_test \
  uv run --project services/learning_api pytest services/learning_api/tests/test_maths_mocks.py
```

The mock test creates and drops its own temporary database on that local server. It checks draft/flag gates, both-year enrolment, stale pins, reserved-role selection, concurrent start/idempotency, resume after source changes, cross-account access, snapshot immutability, timeout/late saves, grading, redaction, private storage, erasure and review dependencies. Merging, applying hosted migrations, publishing content and enabling either feature still require William's approval.


Local validation, 9 December borrowing and pilot links: 1,828 question-bank tests; all four validators (authoring: 0 errors, the same 52 warnings); 692 non-PostgreSQL API tests (226 environment-dependent skips); the 23 mock, mixed and two-course PostgreSQL tests on a disposable `_test` database; `build_maths_mocks.py --check` passes. No web or API contract changes.


## Pilot questions in the islands, mock wording and hint 2 — 9 December 2026

**Pilots in the islands (William's decision).** The generator now fills each edition in this order: approved pilot questions (`pilot_meta.json` `bank_keys`) up to half of each set, then earlier picks that are still valid, then the least-covered topics. Each checkpoint has exactly one hard (difficulty 4–5) question, a pilot one where there is one; the rest of the checkpoint is difficulty 3 or below. Practice stays at difficulty 3 or below, and practice, checkpoint and mock stay disjoint. Each island now has **4 of 8 practice and 3 of 6 checkpoint questions from the pilot**. The papers keep their 2 pilot questions (`n7-l4-852` in paper 1, `n5-l3-851` in paper 2); paper picks did not change.

The hashed partition put only 3 of the 13 Secondary 2 pilot questions in the practice bucket. `mixed_role` now has a fixed, named exception list, `ROLE_OVERRIDES` in `question_bank/src/question_bank/mixed_islands.py`, with one entry: `g4-l3-851` (pilot mx2-l3-001) moves from the mock bucket to practice. It qualified because it is an approved pilot question, difficulty 3, and no paper or published edition had used it in its mock role. Entries are permanent, so an exposed item can never change role, and the mock bucket keeps 15 difficulty-3 Secondary 2 questions for the 8 that papers need. Tests check that no override is in a mock reservation.

**Mock instructions.** The sentence warning that ordinary practice questions may appear again was removed (William: no need to warn). The paper instructions now read: "120 minutes, 80 marks: about 1 minute 30 seconds per mark. Half the marks are Secondary 1 and half are Secondary 2. Work on paper and enter your final answer for every part. No calculator, hints or tutor. You can skip questions and come back to them. The timer keeps running if you leave. Only final answers are marked. This practice format follows past candidates’ reports." The web pages did not repeat the sentence.

**Hint 2 rewrites.** In 152 mixed questions (442 parts), hint 2 said "Use this relationship." or "Set up the calculation as follows." and then gave the whole calculation from solution step 1. Each of those hints was rewritten by hand to name the quantity to find first, give only the first step, or give a partial setup, specific to the part. Hint 1, answers, stems and solutions are unchanged. Revisions were bumped, the 18 affected review packets re-exported, and the editions and papers re-pinned. Authoring validation still reports 0 errors and the same 52 warnings.

## Review-site preview — 9 December 2026

William approved showing the draft islands and mocks on the staff review site so he and Alvaro can walk through them before approval. Where draft content is allowed (`ASEAN_ACADEMY_ALLOW_DRAFT_CONTENT=true`, which production refuses at start-up), a draft mixed edition enters the course, draft mock papers are served, and the mock enrolment check accepts draft course versions. `render.yaml` turns `ASEAN_ACADEMY_MIXED_ISLANDS_ENABLED` and `ASEAN_ACADEMY_MATHS_MOCKS_ENABLED` on for the review API only. Production still needs published, reviewed content and its own approval to switch on.

The review deploy imports the new course revisions (Sec 1 revision 37, Sec 2 revision 26) without moving anyone's enrolment. An existing review account sees the island after an administrator moves it to the latest course version.
