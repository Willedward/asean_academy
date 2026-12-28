# Essay Writing island · Conversion plan

25 December 2026 · Plan for turning the eight approved chapter drafts (CH1–CH8) into app lessons. Decision being carried out: one **Essay Writing** island with eight chapters replaces English modules E6, E7 and E9. E8 (precise vocabulary, sentence variety, editing) stays.

Pilot: Chapter 4 is already converted on branch `content/essay-island` (see the last section).

---

## 1. How English modules and lessons are defined today

| Piece | Where | What it controls |
| --- | --- | --- |
| Catalogue | `backend_resources/english/v1/catalogue.json` | Modules E0–E9 (position, title, stage, purpose) and each lesson's `lesson_code` (E6.1), `stable_key` (e6-lesson-01), `outcome_code` (EW6.1), title, outcome text and route tags (full / core / sprint). The student map lists modules and lessons in this order. |
| Lessons | `lessons/eN-lesson-NN.json` | 7 sections in fixed order, 25–35 min, `content` is a list of plain paragraphs (no markdown, no hidden parts). The exit ticket lists `question_keys`. |
| Questions | `questions/ex-lN-NNN.json` | Objective items. `lN` follows the lesson position (EW6.4, EW7.4 and EW8.4 are all `ex-l4-*`). |
| Bank manifest | `banks/english-ex-v1.json` | Allowed outcome codes, expected count and pool split (a mismatch is a warning now, an error at publish). |
| Authoring batches | `authoring/batches/english-ex-bNNN.json` | Every question must sit in exactly one batch. |
| Checkpoint forms | `forms/english-checkpoint-eN-*-{a,b}-v1.json` | Two per module, `mastery_lesson_keys` must belong to that module. |
| Quality baseline | `authoring/quality_baseline.json` | Known findings; new content must pass and fixed findings must be removed. |

Hard rules in code that the replacement collides with:

- `EnglishCurriculumCatalogue` (question_bank/src/question_bank/english_models.py) requires **modules E0–E9 at positions 0–9 and exactly 51 lessons**, Core route 28–32 lessons, Sprint 14–16, every route covering E0–E9, and the anchors **E0.1, E0.2, E9.5**.
- `english_route_review_selection` (english_authoring.py) requires **20 checkpoint forms, two for every E0–E9 module**, and **one parallel retry per Sprint lesson**. The content-review queue and `scripts/check_published_unchanged.py` both build on this, so breaking it breaks the review site and the pre-merge check.
- The front end hard-codes module codes, titles and lesson counts (`apps/web/src/living-islands/course.ts` MODULES, `lib/english-index.ts` MODULE_NICKNAME) and keeps a static copy of the course (`living-islands/content/english-course.json`, `english-index.json`).
- Many tests pin counts (51 lessons, 450 questions, 20 checkpoint forms) and each lesson's exit ticket (services/learning_api/tests/test_english_learning.py has one test per lesson).

### Database facts that decide the safest shape

The English importer (`question_bank/english_repository.py`) **only inserts or updates, never deletes**:

- `english_curriculum_modules`: unique `(curriculum_version_id, module_code)` and `(curriculum_version_id, position)`, position 0–9. Old E7 and E9 rows stay for ever. **Moving E8 to another position, or giving a new module position 7 or 9, collides with the old rows and fails the deploy.**
- `english_curriculum_outcomes`: upsert on `outcome_code`, with unique `lesson_key`, unique `(module_id, lesson_code)` and unique `(module_id, position)`. **Giving an existing lesson key or lesson code a new outcome code fails the deploy**, because the old outcome row still holds it. Reusing the same outcome code with the same key, code and position only updates its title and text: safe.
- `english_objective_questions` / `_versions`: upsert by key; a changed question needs a higher revision or the import fails. Deleting a question file leaves its rows in place (practice history keeps working). Readiness (`content_sync.check_content`) only checks that every source question is in the database, so removed files do not break it.
- English lessons are **not** imported into the database; they are served from the files. Progress is stored by lesson key.

### Student progress

- `english_lesson_progress` is keyed by `(student_id, lesson_key)` and stores `lesson_revision`. States `proficient` and `mastered` are sticky: a new lesson revision does **not** reset them.
- `english_retry_queue` and `english_practice_sessions` reference lesson keys and question versions (`on delete restrict`), so old rows must stay.
- The map (`EnglishLearningService.course_map`) reads progress only for lessons in the catalogue, so progress on removed lessons simply disappears from the map. `/english/progress` returns all rows, including orphans; the front end should ignore keys it does not know.
- Checkpoint history for E7/E9 stays in the database but no longer shows, because checkpoints are listed from source forms.

Today all 51 English lessons and 450 questions are **draft**; the preview/beta API serves them because `ASEAN_ACADEMY_ALLOW_DRAFT_CONTENT=true`. Nothing English is published yet, so the "changed published item" rule does not bite. This is the cheapest moment to restructure.

---

## 2. Recommended approach

**Keep module code E6 and rename it "Essay Writing" with 8 lessons. Remove E7 and E9 from the catalogue. Leave E8 exactly where it is.**

| Chapter | Lesson key / code | Outcome | How |
| --- | --- | --- | --- |
| CH1 What is the question asking? | e6-lesson-01 / E6.1 | EW6.1 | Rewrite in place (revision +1). Old lesson was "Decode the task": same skill. |
| CH2 Where do ideas come from? | e6-lesson-02 / E6.2 | EW6.2 | Rewrite in place. Old: "Generate usable ideas". |
| CH3 Put your thoughts in order | e6-lesson-03 / E6.3 | EW6.3 | Rewrite in place. Old: "Choose and order". |
| CH4 Explain your point | e6-lesson-04 / E6.4 | EW6.4 | **Done in the pilot.** Old: "Build the controlling focus". |
| CH5 Weigh two views | e6-lesson-05 / E6.5 | EW6.5 | Rewrite in place. Old: "Plan in five minutes" (that skill moves into CH8 section 4). |
| CH6 Build the whole essay | e6-lesson-06 / E6.6 | EW6.6 (new) | New key, code, position: no collision. |
| CH7 Make a moment come alive | e6-lesson-07 / E6.7 | EW6.7 (new) | New. |
| CH8 Revise and write independently | e6-lesson-08 / E6.8 | EW6.8 (new) | New. Becomes the timed-writing anchor instead of E9.5. |

Why this and not a new module:

- A new module code (E10) or new positions break the database checks (`position between 0 and 9`) and the 10-module rule; fresh keys inside E6 collide with the old outcome rows. Each of those would need a hand-written data migration, and migrations run automatically on deploy.
- Reusing EW6.1–EW6.5 in place is a pure title/text update in the database. New EW6.6–EW6.8 rows take free slots.
- E7 and E9 rows stay in the database untouched, at positions 7 and 9, so E8 keeps position 8 and nothing collides.

After the change the course has **44 lessons** (51 − 15 + 8) in **9 catalogue modules** (E0–E6, E8). The map will show the island at position 6, before E8.

### Code changes this needs (one PR, before or with the CH1–CH8 content)

1. `english_models.py` `EnglishCurriculumCatalogue`: replace "E0–E9 and exactly 51" with "codes and positions unique, ascending, positions 0–9" plus an explicit expected set (E0–E6, E8) and 44 lessons; `REQUIRED_ROUTE_MODULES` without E7/E9; anchors `{E0.1, E0.2, E6.8}`; re-check Core (28–32) and Sprint (14–16) bounds with the new lesson count (Sprint likely needs E6.1, E6.4, E6.8; Core 28 needs most remaining lessons tagged core).
2. `english_authoring.english_route_review_selection`: two checkpoints per **catalogue** module (18 forms), not per E0–E9.
3. Checkpoint forms: delete the four E7/E9 forms; rewrite the two E6 forms so `mastery_lesson_keys` and questions match the new chapters (new `module_checkpoint` items, about 2–3 questions per form).
4. Remove `lessons/e7-*.json` and `e9-*.json` (an unknown lesson file is a validation error). Old lesson progress rows stay in the database and stop showing.
5. Questions (see section 3): delete or keep, then fix the `english-ex-v1` manifest counts, remove EW7.x/EW9.x outcome codes, and empty batches.
6. `english_diagnostic_service.TASK_RECOMMENDATIONS` and anything else that points students at e7/e9 lessons: grep for `e7-lesson`, `e9-lesson`, `E9.5` (the "full simulation" anchor is now the English mock itself).
7. Front end: `course.ts` MODULES and counts, MODULE_NICKNAME ("Essay Writing"), rebuild `english-course.json` / `english-index.json`, and make sure unknown progress keys are ignored.
8. Tests: update counts (51 → 44 lessons, 20 → 18 checkpoint forms, question totals), replace the per-lesson E7/E9 tests, add tests for E6.6–E6.8.
9. Optional data migration (decide after a count, see risks): reset `english_lesson_progress` for e6-lesson-04 and e6-lesson-05 to `in_progress` where `lesson_revision = 1`, because their content changed skill.

Order of work: (a) structure PR with code changes and CH1–CH8 files together (they must land together, because the catalogue and lesson files must match); (b) run `check_published_unchanged.py` and the full English tests; (c) one batched merge (bandwidth rule) and one deploy.

### Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Sticky progress on reused keys | A student proficient on old E6.4/E6.5 sees CH4/CH5 as done. CH1–CH3 match their old skills closely, so that is acceptable. | Before merging, run a read-only count on the staging database: `select lesson_key, state, count(*) from english_lesson_progress where lesson_key like 'e6-lesson-0%' group by 1,2;`. If there are real students, add migration item 9. |
| E7/E9 progress and checkpoint passes vanish from the map | Students lose visible credit for removed lessons. | Pre-beta, probably only test accounts. Same count query for `e7-%`/`e9-%`. |
| Retry queue rows for removed lessons | Invisible; harmless. | None. |
| Import collisions | Deploy fails if a key, code or position moves between outcomes or E8 moves. | Follow the mapping table exactly; never renumber E8; never give e6-lesson-01…05 a new outcome code. Test the import once against a copy of staging (`question_bank english-import-db`) before merging. |
| Content becomes published before the restructure | Every rewritten published item would need draft + revision +1 and new publish requests. | Do the restructure before any English item is published. |
| Front-end static copy out of date | Map shows old modules. | Rebuild in the same PR. |

---

## 3. Existing E6/E7/E9 questions

`english-ex-v1` holds 52 questions (now 56 with the pilot). Those tied to E6/E7/E9:

| Group | Keys | Recommendation |
| --- | --- | --- |
| E6 exit tickets | ex-l1-001, ex-l2-001, ex-l3-001, ex-l4-001, ex-l5-001 | **Keep as extra practice** for CH1–CH3 and CH5 (pool `independent_practice`, revision +1) or retire. They are 6-part items at a harder register than the chapters; William to decide. ex-l4-001 is already off the lesson in the pilot (left in place, unreferenced). |
| E6 retries and checkpoints | ex-l1-007, ex-l5-006, ex-l1-010/011, ex-l5-007/008 | Retries lose their source once the exit tickets change: retire. Checkpoints: replace with new chapter-level items. |
| E7 exit tickets | ex-l1-002 … ex-l5-002 | ex-l2-002 (develop with specifics) and ex-l4-002 (openings and endings) fit CH4 and CH6 as extra practice. Retire the rest. |
| E7 retries/checkpoints | ex-l2-006, ex-l2-009 … ex-l2-012 | Retire. |
| E9 items | ex-l1-004, ex-l2-013, ex-l3-004, ex-l4-007, ex-l5-004/005/009/010 | ex-l2-013 (narrative change) fits CH7 as practice; ex-l3-004 (qualified position) fits CH5. Retire the rest, including the simulation-protocol items (the mock covers this). |
| Essay prompts | `prompts/english-essay-prompt-*` (25 practice, 8 mock-only) | Keep all. Practice prompts become the rotating bank for CH8 (section 5). |

"Retire" means: delete the file from source (the database rows stay, so old sessions and attempts still resolve) and drop it from its batch and the manifest. Setting `status: "retired"` also works, but the file then still needs an outcome code that exists in the catalogue, so EW7.x/EW9.x items would need re-pointing (a content change and revision bump). Deleting is simpler. Re-pointed practice items need their `outcome_code` changed to the EW6.x chapter and revision +1.

New items per chapter: 4 single-part exit-ticket questions (as in the pilot), and ideally one `retry_review` parallel item per exit ticket, because a wrong answer queues a retry and the retry session returns 409 when no parallel exists (this already happens for most current lessons). At minimum, Sprint lessons need exactly one parallel retry each.

---

## 4. The self-marked writing task (write, then model, then checklist)

**Now (no code change), as in the pilot:** section 5 (`independent_application`) holds, in order: the task; one line telling the student to write on paper or in notes before reading on; the model paragraph; "Checklist: tick each line…"; one string per checklist line starting with "☐"; the "fix one thing" instruction. Content is plain paragraphs and is all visible at once, so the model is not hidden. It works, but a student can read the model first.

**Small change later (do not build yet):**

- Schema: an optional `self_check` object on the `independent_application` section: `{ "task": str, "min_sentences": int, "max_sentences": int, "model": [str], "checklist": [str], "follow_up": str }`. `content` stays for the lesson text, so old clients still work. The validator checks it only appears in section 5.
- API: `GET /english/lessons/{key}` returns `self_check` without the model; a small `POST /english/lessons/{key}/self-check` saves the student's text and ticks (one new table: student, lesson key, revision, text, ticked lines, created_at) and returns the model and checklist.
- Screen: text box → Submit → model and checklist appear → tick → "rewrite one thing" box. No AI, no marking. Ticks are not counted towards mastery (the exit ticket stays the only scored part).
- Chapters using it: CH1–CH8 section 5 (CH7 shows the model matching the student's chosen option, so `model` can be a list keyed by option).

---

## 5. Chapter 8 timed compositions (45 / 35 / 30 minutes)

Two existing flows can be reused:

- **Mock composition** (`english_diagnostic_service.py`): `COMPOSITION_TOPICS` maps each mock to a narrative + discursive pair from the `full_mock` prompt pool, and `composition_times` opens a fixed 30-minute window with autosave and a server-side deadline. It is tied to finishing a 60-part mock paper (`expected_part_count == 60`), so it cannot be used directly.
- **Essay practice** (`english_essay_service.py`): drafts, submit, word count and a rubric self-review, with `time_limit_minutes` on each prompt. It always serves one hard-coded prompt and leads to OpenAI feedback (15 a month).

Plan (code only, no AI):

1. Prompts: author six practice prompts as three pairs (Composition 1 A/B, 2 A/B, 3 A/B) with `time_limit_minutes` 45, 35 and 30, `exposure_pool: "essay_practice"`, plus 3–4 spare pairs for the final so a retake gets an unseen pair. Several existing practice prompts already fit.
2. Add a `TIMED_PRACTICE` table like `COMPOSITION_TOPICS`: `{"ch8-c1": [(narrative, discursive), …], "ch8-c2": …, "ch8-c3": [pair1, pair2, pair3]}`. The service picks the first pair the student has not submitted.
3. Generalise `composition_times` to take the minutes from the prompt and start when the student presses Start (not after a mock). Reuse the save/deadline logic (version check, final at deadline).
4. Store attempts in the essay-practice draft tables with the prompt's key and revision. Show guiding questions per stage for Composition 1 (from the prompt's `instructions`), one line for Composition 2, none for 3.
5. After submit, show the CH8 self-review checklist (new, fixed list in the prompt or a small checklist file) instead of the rubric, and the "four notes, revise one paragraph" step. AI feedback stays a separate, optional button using the existing allowance.
6. Unlock order: C1 after CH8's exit ticket, C2 after C1, C3 after C2. Nothing counts towards lesson mastery.

Until this is built, the three compositions can be done on paper, with the prompts and checklist in CH8's lesson text or a printable page.

---

## 6. Timing

The model allows 25–35 minutes. Drafts as written: CH1–CH5, CH7 and CH8 about 30 minutes; **CH6 about 35** (top of the range, because students read a whole essay). Nothing goes over.

- CH6: keep at 35. If pilot students run long, cut guided practice (section 4) to the plan only, as its notes suggest. The full 300-word draft is already a follow-up, not lesson time.
- CH8: the lesson is 30 minutes; the three timed compositions sit outside the lesson (section 5). Keep `estimated_minutes: 30`.

---

## 7. Pilot (done)

Branch `content/essay-island`, worktree `/private/tmp/ns-essayisland`. No module restructuring was needed: CH4 replaced the content of E6.4 in place, which is where it lands in the final layout.

- `lessons/e6-lesson-04.json`: revision 1 → 2, title "Explain your point", 30 minutes, draft, 7 sections from CH4, self-check written as in section 4 above. Exit ticket: ex-l4-101 … 104.
- `questions/ex-l4-101.json` … `104.json`: single-part multiple choice, EW6.4, exit_ticket, draft, a rationale for every option.
- `authoring/batches/english-ex-b040.json` (4 questions), `banks/english-ex-v1.json` (52 → 56, exit tickets 23 → 27), catalogue E6.4 title and outcome text, and one baseline entry removed (`e6-lesson-04>ex-l4-001` no longer applies).
- Changes to the approved exit-ticket wording, made only to pass the quality rules: wrong options were made longer so the right answer is not the longest one; Q2's example paragraph is now about school trips (the phones example is repeated word for word in section 6); Q4 says "Topic B, the question of whether students should…" so it does not copy 8 words from the lesson. Answer keys are unchanged (B, B, C, B).
- Old ex-l4-001 is left in place, unreferenced, until the question decision in section 3.

## Decisions for William

1. Approve the layout: E6 renamed Essay Writing with 8 lessons, E7 and E9 removed, E8 unchanged.
2. Reset progress on e6-lesson-04/05 (needs a staging count first), or accept it carrying over.
3. Old E6/E7/E9 questions: keep the suggested ones as extra practice, or retire them all.
4. Build the write-then-reveal screen for the beta, or ship with the model visible in the text.
5. Timed compositions: build the timed practice for the beta, or use paper first; approve the rotating final pairs.
6. Check the pilot's reworded exit-ticket options.

---

## 8. Conversion done (25 December 2026, branch `content/essay-island`)

William approved decisions 1–5 above. What landed:

- **Layout:** E6 is now "Essay Writing" with eight lessons. CH1–CH5 rewrite e6-lesson-01…05 in place (revision 2, outcomes EW6.1–6.5); CH6–CH8 are new lessons e6-lesson-06…08 (EW6.6–6.8). E7 and E9 left the catalogue, their lessons and checkpoint forms were removed, and E8 kept position 8. The catalogue rule now expects modules E0–E6 and E8 (44 lessons); the timed-writing anchor is E6.8.
- **Routes:** Core takes E6.1, E6.3, E6.4, E6.5, E6.6, E6.7 and E6.8 (32 lessons, the maximum); Sprint takes E6.1, E6.4, E6.6 and E6.8 (16). Each Sprint lesson has one parallel retry (ex-l1-105, ex-l4-105, ex-l5-605, ex-l5-805).
- **Questions:** 28 new single-part exit tickets (ex-lN-101…104 for CH1–CH5, ex-l5-601…604, 701…704, 801…804 for CH6–CH8; question keys only allow l1–l5, so the hundreds digit names the chapter), 4 retries and 4 checkpoint items (ex-l4-106/107, ex-l5-606/607), all draft, batches b041–b049. The E6 checkpoint pair (revision 3) covers E6.1, E6.4 and E6.6.
- **Retired:** 27 old E6, E7 and E9 exit-ticket, retry and checkpoint questions have `status: "retired"` (files kept so old sessions resolve). The EW7/EW9 ones point at the nearest EW6 outcome with a revision bump. Retired questions no longer need review before a publish.
- **Progress reset:** migration `202612250096_essay_writing_progress_reset.sql` deletes `english_lesson_progress` rows for e6-lesson-01…05 still at revision 1 and resolves their queued retries. Known gap: a student with an *active* revision 1 practice session on one of those lessons gets that session back, and its retired questions are no longer served. Before merging, run on staging: `select lesson_key, lesson_revision, count(*) from english_practice_sessions where status = 'active' and lesson_key like 'e6-lesson-0%' group by 1, 2;` (expected: none or test accounts only).
- **Exit-ticket wording:** where an approved question quoted a topic or a lesson sentence word for word, the prompt or the correct option was reworded so the lesson does not give away the answer (the quality rule allows at most 7 words in a row). Answer keys are unchanged.
- **Chapter 8 timed compositions (decision 5):** not built in this PR. The in-app screen needs its own service, storage and screen work (see section 5), which does not fit cleanly here. The content is ready: ten draft essay-practice prompts hold the pairs (Composition 1, 45 min: nearly-lost-on-a-trip + school-trips-for-and-against; Composition 2, 35 min: classroom-before-the-holidays + after-school-club-week; final, 30 min: helping-a-friend-or-your-plan + students-cleaning-classrooms, with spare final pairs left-in-charge + four-day-school-week and school-hall-before-an-event + learning-a-second-language). Essay practice still serves only its one fixed prompt, so these do not appear there. CH8 section 5 lists the three compositions and the self-review checklist as text.

### TODO (screen work, not started)

1. **Timed compositions (CH8):** reuse the English mock's 30-minute typed composition flow (`english_diagnostic_service.composition_times`, autosave and server deadline) with the minutes taken from the prompt; add a `TIMED_PRACTICE` table of the pairs above; pick the first pair the student has not submitted; show the Composition 1 guiding questions from the prompt `instructions`; show the CH8 self-review checklist after submit; unlock C1 after E6.8's exit ticket, then C2, then C3. Keep the final pairs out of any general essay-practice picker.
2. **Write-then-reveal (section 5 of every chapter):** the `self_check` design in section 4. Until then the model and checklist stay visible text after the task.
3. **Harbour map art:** the English map now has eight stops; `ENGLISH_STOP_ART` still has ten slots (positions 7 and 9 are unused).
4. **Static web copy:** `apps/web/src/living-islands/content/english-course.json` was patched (catalogue, E6 lessons, their questions and the E6 forms), not rebuilt; `preview/scripts/make-course-summary.mjs` needs esbuild, which is not installed, so `english-index.json` was written to the same shape by hand.
