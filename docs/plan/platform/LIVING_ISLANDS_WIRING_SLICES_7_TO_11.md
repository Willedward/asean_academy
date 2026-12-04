# Living Islands wiring dossier: slices 7 to 11

Drafted 3 December 2026, Asia/Singapore. Read-only study of the port at `80758d7f`
(`port/living-islands-slice-4`, slices 0 to 4) and the backend in PR #723
(`port/backend-extensions-1-4`). Companion to the
[execution plan](LIVING_ISLANDS_PORT_EXECUTION_2026_12.md), the
[slices 2 to 6 dossier](LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md) and
[backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md).

Paths: `LI/` = `apps/web/src/living-islands/`, `WEB/` = `apps/web/src/`,
`API/` = `services/learning_api/src/learning_api/`.

## 0. What these slices build on

Everything in sections 0.1 to 0.4 of the slices 2 to 6 dossier applies unchanged: one route per study
layer under `WEB/app/(learner)/islands/`, a server page that checks `livingIslandsUiEnabled()` and
`requireEnrolledLearner`, a `"use client"` wrapper inside `StudentSession` and `LI/components/live-frame.tsx`,
pure adapters in `LI/api/`, browser actions through `WEB/lib/api/*.ts`, server reads through named
`getServer…` functions appended to `WEB/lib/server/learning-api.ts`, `router.refresh()` on return to the map,
XP lines hidden until the engagement data is real, and the marking guard shrinking, never growing.

Patterns slices 2 to 4 established that these slices reuse:

| Pattern | Where | Reuse in |
| --- | --- | --- |
| Session hook: next question, attempt with idempotency key and revision, hints, give up, resume | `LI/api/use-practice-session.ts` | 7 (English practice, as a sibling hook) |
| Separate live component instead of a branch in a preview screen | `LI/screens/checkpoint-live.tsx` | 7 (English checkpoint), 8 (mock) |
| "Start" page that creates or resumes a session, then redirects | `WEB/app/(learner)/islands/checkpoints/start/[unitKey]/` | 7 (English checkpoint), 8 (mock, essay draft), 10 (GAT) |
| Diagnostic landing plus session route with autosave and server result | `/islands/readiness` (slice 5, PR #725) | 7 (English diagnostic), 8 (English mocks) |
| `ApiRequestError` with the API code kept | `WEB/lib/api/practice.ts` after slice 3a | every slice that needs a code |

### 0.1 What is different about slices 7 to 11

Slices 2 to 6 replaced sample data with endpoints that already work in production. In slices 7 to 11 that is
only partly true:

| Slice | Production API today | Can be ported now behind the flag |
| --- | --- | --- |
| 7 English course | Yes: course map, lessons, practice, checkpoints, diagnostic | Yes, fully |
| 8 English mocks and essays | Mocks yes. Essays: drafting, pre-submit, submission, self-review yes; automated feedback exists but is gated off until the release evidence and guardian consent exist | Mocks fully. Essays up to self-review, with the feedback area showing the server's "not released yet" state |
| 9 AI tutor and reports | Tutor yes, maths practice questions only. Reports yes, maths practice and checkpoint questions only | Maths only. English tutor and English reports need backend work |
| 10 GAT | No. `/api/v1/test/gat/*` answers only in `environment == "test"` with a loopback database (`API/routers/gat_preview.py:30-41`) | Only against the test routes, for e2e. Real learners see "coming soon" until production GAT exists |
| 11 League and streak | Streak: practice days (`GET /progress/practice-days`, PR #723) yes. League: no; `/api/v1/test/engagement/*` is test-only like GAT | Streak and week row now. League only against the test routes for e2e |

So slices 10 and 11 are mostly UI plumbing that stays dark for real learners until human decisions and
production routes land (checklist step 3 for GAT, step 6 for rewards and leagues).

## Slice 7: English course (harbour map, lessons, practice, checkpoints, diagnostic)

**Size:** L. The largest of these slices: four study layers plus the English region of the map.

### 7.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/api/maths-map.ts` `EMPTY_ENGLISH` and `LI/map-builder.ts` `englishRegion()` | English region of the map (`MapProgress.english`) | none (a sample constant, not a marker) |
| `LI/screens/english/english-layer.tsx` | The layer that moves between module page, lesson, paper, essay | none; replaced by routes in live mode |
| `LI/screens/english/english-module.tsx` | Harbour stop page | none |
| `LI/screens/english/english-lesson.tsx` | English lesson with inline questions | none |
| `LI/screens/english/english-paper.tsx`, `english-question.tsx`, `english-marking.ts` | Skill practice, checkpoint and check papers, marked in the browser | marking guard: `english-marking.ts`, `english-question.tsx` |
| `LI/lib/english-course.ts`, `LI/lib/english-index.ts` | The bundled English course (`content/english-course.json`) | marking guard: both files |
| `LI/screens/pages/practise-page.tsx:75` | English review queue row | `// NEW` (English review queue) |
| `LI/api/live-routes.ts:79` | `english…` targets go to `/english` today | repointed |

### 7.2 How it works today

- **Data:** every English screen reads `LI/lib/english-course.ts`, which imports the whole
  `LI/content/english-course.json` (lessons, questions with `correct_key`, `correct_keys`,
  `canonical_answer`, rationales, passages, forms). `englishLesson(key)`, `englishQuestion(key)`,
  `checkpointForms(code)`, `englishForm(key)` and `modulePractice(code)` (`english-course.ts:56-83`) are the
  accessors. Nothing comes from the API.
- **Navigation:** the shell opens an `english` overlay (`LI/preview/living-islands-preview.tsx`, `route()` case
  `english-lesson`/`english-practice`/`english-checkpoint`/`english-essay`). `EnglishLayer` parses the target
  (`english-layer.tsx` `parse()`, lines 50-60) into a module page, a lesson, a paper or the essay flow.
- **Lessons:** sections carry `question_keys`; `EnglishLessonScreen` (`english-lesson.tsx:156`) renders each
  section's questions inline with `EnglishQuestionView mode="learn"` and blocks "next" until they are done
  (`sectionDone`, line 202).
- **Marking:** `markPart` and `markQuestion` (`english-marking.ts:34`, `:47`) compare against the bundled
  `correct_key`/`correct_keys`; `checkShortText` (`english-course.ts:96`) normalises short text. The paper
  computes pass/fail with an 80% rule (`english-paper.tsx:94`, `needToPass`).
- **Progress:** `onProgress({ lessonDone })` moves the shell's sample `MapProgress.english`; words missed move
  down the chest (`missWords`, `LI/lib/words.ts`).
- **In live mode today** (slice 1): every `english…` target is sent to the current app's `/english` page
  (`live-routes.ts:79`), and the English region shows `EMPTY_ENGLISH`.

### 7.3 API that replaces it

| Step | Endpoint | Typed helper | Existing caller to copy |
| --- | --- | --- | --- |
| Map and module pages | `GET /api/v1/english/course-map` → `EnglishCourseMapResponse` (modules → lessons with `progress_state`, `available`, `authored`, `href`, `retry_question_count`) | `getEnglishCourseMap` (`WEB/lib/api/english.ts:370`); server `getServerEnglishCourseMap` (`WEB/lib/server/learning-api.ts:115`) | `WEB/app/(learner)/english/page.tsx` → `EnglishCourseScreen` (`WEB/beta-kit/live/english-learning-screens.tsx:51`) |
| Progress and checkpoints per module | `GET /api/v1/english/progress` → `EnglishProgressResponse` (`lessons[]`, `checkpoints[]` with `state` locked/available/in_progress/passed, `passing_percentage`) | `getEnglishProgress` (`english.ts:478`); server `getServerEnglishProgress` (`learning-api.ts:121`) | same page |
| Lesson | `GET /api/v1/english/lessons/{lesson_key}` → `EnglishLessonResponse` (sections with `content: string[]` and `question_count`, **no question keys**; `practice` entry) | `getEnglishLesson` (`english.ts:381`); server `getServerEnglishLesson` (`learning-api.ts:152`) | `WEB/components/english-lesson-panel.tsx:41` |
| Start practice | `POST /api/v1/english/practice-sessions` `{ lesson_key, mode: guided_practice | retry_review }` | `createEnglishPracticeSession` (`english.ts:394`) | `english-lesson-panel.tsx:50-51` (creates, then `router.push`) |
| Practice loop | `GET …/practice-sessions/{id}/next`, `POST /api/v1/english/attempts`, `POST …/questions/{key}/hint`, `POST /api/v1/english/attempts/{attempt_id}/error-classification` | `getNextEnglishQuestion` (`:411`), `submitEnglishAttempt` (`:424`), `revealEnglishHint` (`:464`), `classifyEnglishError` (`:448`) | `WEB/components/english-practice-player.tsx:182` (load 217, attempt 284, hint 307, classify 324, the classification panel at 915) |
| Checkpoint | `POST /api/v1/english/checkpoint-sessions` `{ module_code }`, `GET …/checkpoint-sessions/{id}`, `GET …/{id}/next`, `POST /api/v1/english/checkpoint-attempts` | **none yet**: add `createEnglishCheckpointSession`, `getEnglishCheckpointSession`, `getNextEnglishCheckpointQuestion`, `submitEnglishCheckpointAttempt` to `english.ts` | no web caller exists; copy the diagnostic player's one-question-at-a-time loop |
| Diagnostic (baseline/endline) | `GET /api/v1/english/diagnostics/next`, `POST …/diagnostic-sessions`, `GET …/{id}/next`, `POST …/diagnostic-attempts`, `GET …/{id}/result` | `getNextEnglishDiagnostic` (`:489`), `createEnglishDiagnosticSession` (`:498`), `getNextEnglishDiagnosticQuestion` (`:537`), `submitEnglishDiagnosticAttempt` (`:549`), `getEnglishDiagnosticResult` (`:572`) | `WEB/components/english-diagnostic-card.tsx:58-59`, `WEB/components/english-diagnostic-player.tsx:52` (load 75, attempt 164) |

Practice, checkpoint and diagnostic attempts send `{ question_key, question_revision, answers }` where
`answers` maps part position to a string or a string list (`EnglishAnswers`, `english.ts:60`); the existing
helpers add the `Idempotency-Key`.

### 7.4 Reuse

- `EnglishCourseScreen` already turns the course map and progress into module and lesson rows: copy its
  state logic (`english-learning-screens.tsx:51-270`) into the adapter, not its markup.
- `english-practice-player.tsx` is the reference for the attempt loop, hint, retry and error
  classification. Write a `use-english-practice` hook the way slice 3a wrote `use-practice-session.ts` from
  `practice-player.tsx`.
- `english-diagnostic-player.tsx` is the reference for both the diagnostic and the checkpoint loop (one
  question at a time, answers final, a result at the end).

### 7.5 Mapping and every mismatch

**Map region** (`MapProgress.english`, `LI/api-types.ts`):

| Prototype | From | Note |
| --- | --- | --- |
| `module` (index of current module) | first module in `course-map.modules` order with a lesson not yet `proficient`/`mastered`, or whose checkpoint is not `passed` | match modules by `module_code` (E0 to E9), never by position |
| `lesson` (1-based) | first such lesson's `position` | |
| `done: number[]` | modules whose checkpoint `state === "passed"` (E0 has no checkpoint: all lessons proficient) | |
| `wordsMet`, `wordsDue`, `board` | none | word ladder and harbour board have no backend (architecture §15): hide the chest and board in live mode, keep `0`/`[]` |
| `EnglishModule.soon` | module with no `authored` lessons | |

**Lesson** (`EnglishLessonResponse` → prototype `EnglishLesson`):

| Prototype | From | Note |
| --- | --- | --- |
| `stable_key`, `lesson_code`, `outcome_code`, `title`, `summary`, `estimated_minutes`, `status` | same names (`content_status`) | |
| `sections[].content: string[]`, `section_type`, `title`, `position` | same | identical |
| `sections[].question_keys` | **missing**: the API sends `question_count` only | the biggest mismatch. Inline questions cannot render from the lesson response. Default: in live mode the lesson shows its text sections and a section's questions are answered in a guided-practice session started from the lesson (the API's own design: `practice.question_count`). Alternative (backend): add the lesson's example questions without answers to the lesson response. See Q7-1 |
| `practice` | `practice.available`, `development_available`, `question_count`, `retry_question_count` | |

**Question** (`EnglishPublicQuestionResponse` → prototype `EnglishQuestion`):

| Prototype | From | Note |
| --- | --- | --- |
| `stable_key`, `title`, `difficulty`, `outcome_code`, `question_type`, `exposure_pool`, `instructions` | same | add `revision` beside it (attempts need it) |
| `passage_ref` + `englishPassage()` | `passage` (embedded `EnglishPassageResponse`) | simpler: the passage arrives with the question |
| `parts[].prompt`, `position` | same | |
| `parts[].response.type` | `response_type` (`single_choice`, `multiple_response`, `short_text`) | |
| `parts[].response.options` | `parts[].options` | |
| `correct_key`, `correct_keys`, `canonical_answer`, `accepted_alternatives`, `choice_rationales`, `correct_explanation`, `hint` | **never sent** | rationale and explanation arrive per part in `EnglishAttemptResponse.parts[].feedback`; hints from `revealEnglishHint` (`EnglishHintResponse.parts: string[]`, by position) |
| word bank (banked cloze) | `word_bank` | |
| `feedback_timing` | not sent | practice: feedback after each attempt (the API returns it); checkpoint and diagnostic: no per-item feedback |

**Attempt result:** `correct`, `correct_parts`/`total_parts`, `score`, per-part `{ correct, error, feedback }`,
`question_finished`, `retry_queued`, `needs_error_classification`, `lesson_state`, `threshold_met`. The
prototype's "second go" (`EnglishQState`) maps to `attempt_number` and `question_finished`. When
`needs_error_classification` is true the learner must pick a category (`ClassifyEnglishErrorRequest.category`)
before moving on: the prototype has no such step. Add it from `english-practice-player.tsx:915`.

**Checkpoint:** pass/fail from `EnglishCheckpointSessionResponse.passed`/`score`, never the client 80% rule.
The session also returns `mastery_lesson_keys`.

**Sync to async:** every check awaits the server. Keep the typed answer on error and show "Could not save. Try
again." as slices 2 and 3a do.

### 7.6 Seam and files

Routes (one per layer, like slices 2 to 5):

| Layer | Route | Opened by |
| --- | --- | --- |
| Harbour stop (module page) | `/islands/english/[moduleCode]` | `liveRoute` for `english-lesson:E1` (no lesson number) and module taps |
| English lesson | `/islands/english/lessons/[lessonKey]` | `english-lesson:E1:3` (map module code + position to `lesson_key` through the course map) |
| Practice paper | `/islands/english/practice/[sessionId]` | lesson "Practise", `english-practice:E1` (start page creates a `guided_practice` session for the first unfinished lesson), retry rows (`retry_review`) |
| Checkpoint | `/islands/english/checkpoints/start/[moduleCode]` → `/islands/english/checkpoints/[sessionId]` | `english-checkpoint:<form>` and the module page's checkpoint card |
| Diagnostic | `/islands/english/readiness` and `/islands/english/readiness/[sessionId]` | the English "check" card |

Files:

- New: `LI/api/english.ts` (adapters: `englishProgressFromApi`, `englishLessonFromApi`,
  `englishQuestionFromApi`, `englishAttemptFeedback`), `LI/api/use-english-practice.ts`,
  `LI/api/use-english-checkpoint.ts`, `LI/screens/english/english-paper-live.tsx` (separate live component, as
  `checkpoint-live.tsx`), the routes above, four checkpoint helpers in `WEB/lib/api/english.ts`, and
  `getServerEnglishPracticeSession`/`getServerEnglishCheckpointSession` appended to `learning-api.ts`.
- Changed: `LI/api/maths-map.ts` (`liveMap` takes the English course map and progress, replacing
  `EMPTY_ENGLISH`), `WEB/app/(learner)/islands/page.tsx` and `islands-app.tsx` (fetch both), `LI/api/live-routes.ts`
  (English targets), `LI/screens/english/english-lesson.tsx` (a `live` prop: text sections, no inline questions,
  "Practise" starts the session), `LI/screens/english/english-question.tsx` (accept server feedback per part,
  never compute it), `LI/screens/english/english-module.tsx` (module page from props).
- Untouched: `english-layer.tsx` (preview only), `essay-*` (slice 8), `word-*`/`words-layer.tsx` (hidden),
  `harbour-board.tsx` (hidden).

### 7.7 Backend gaps

- No web helpers for English checkpoints (frontend only, S).
- Lesson sections have no question keys (Q7-1). Ported without backend work by moving inline questions
  into practice.
- No English review-queue endpoint (`practise-page.tsx:75`). Lessons do carry `retry_question_count`; the
  Practise page can list lessons with retries and start a `retry_review` session for each. A queue like the
  maths one (§3) is a later backend item.
- Word ladder and harbour board: no backend (architecture §15). Hidden in live mode.

### 7.8 Tests

- Adapter units: module and lesson position from the course map, map region with E0 (no checkpoint), no
  answer fields in any mapped question (assert keys), feedback attached per part, checkpoint pass from the
  server only.
- Hook units modelled on `use-practice-session.test.tsx`: attempt, second go, hint, error classification,
  `question_not_current` reload, resume.
- E2E: one seeded learner per spec. Mirror `apps/web/e2e/beta-journeys.spec.ts` "English deep links" and the
  English parts of the onboarding journey with the flag on: open a harbour stop from the map, open a lesson,
  start practice, answer wrong (see server feedback and classify the error) then right, take a checkpoint,
  and the English diagnostic up to the result.
- Marking guard: remove `screens/english/english-marking.ts` and `english-question.tsx` only when no live
  path imports the bundled answers; `lib/english-course.ts` and `lib/english-index.ts` stay listed until
  cutover (the preview still needs them), but no file under `LI/api/` or `WEB/app/` may import them (add an
  import test like slice 5 did).

### 7.9 Product questions

- **Q7-1 Inline lesson questions.** The API has no question keys per section. Default: text sections in the
  lesson, questions in practice. Alternative: a backend change to send example questions without answers.
- **Q7-2 Error classification.** The API asks the learner to name their mistake after some wrong answers.
  Default: show it (it is the server's rule and feeds the retry queue).
- **Q7-3 Word chest and harbour board.** Default: hidden for the beta.
- **Q7-4 Route.** Which English route is the beta's first (`route_tags`: full, core, sprint)? This is
  checklist step 3. Default: show every authored lesson, ordered by the course map.

### 7.10 Size and order

L. Order: adapters and map region → module page → lesson → practice hook and paper → checkpoint helpers,
hook and route → diagnostic routes → live-routes → e2e. A second agent can take the diagnostic routes once
the adapters land.

## Slice 8: English mocks and essays

**Size:** M for mocks, L for essays. They can be built separately.

### 8.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/mocks/english-mock.tsx` | English Paper 1 mock: intro, timed paper with section tabs, results, review | `:42` (`// NEW` sample) and marking guard |
| `LI/screens/mocks/english-mock-rules.ts` | Picks the sections and scores them (`scoreBySection`, line 69) | none |
| `LI/screens/mocks/mocks-layer.tsx`, `mock-cards.ts` | The Mocks page and its cards | none |
| `LI/screens/english/essay-screens.tsx` | Essay practice: start, helper, outline, editor, submit, waiting, feedback, model | none in the file |
| `LI/screens/english/essay-content.ts` | Bundled prompts, criteria, checklists, a sample essay and a model essay | marking guard |
| `LI/screens/english/essay-store.ts` | Essays "waiting for an alumnus" (in memory) | none |
| `LI/screens/mocks/essay-checkpoint.tsx` | The essay checkpoint | none |

The maths mock (`maths-mock.tsx:31`, `maths-mock-rules.ts:182`, `LI/lib/countdown.ts:12`) is **not** in this
slice: it has no API and is product decision P5 (architecture §16).

### 8.2 How it works today

- **English mock:** `english-mock.tsx` reads every question straight from `content/english-course.json` (`ALL`,
  line 40), picks sections with `english-mock-rules.ts`, runs a 90-minute client countdown, lets the learner
  move between questions and change answers until they finish, marks in the browser, then shows results by
  section and a full review with the right answers and rationales.
- **Essays:** `EssayFlow` (`essay-screens.tsx`) offers one of two bundled prompts (`essay-content.ts`
  `PROMPTS`), a planning helper and outline, a typed editor with live word count (or a photo of handwriting,
  kept as an object URL), then "draft" (comments only) or "final" (marked). Handing in adds the essay to
  `essay-store.ts` and shows "An alumnus will mark this in about 3 days" (`MARKING_BACK`); the demo buttons show
  sample comments and marks from `essay-content.ts`. The model is **human marking by an alumnus**.
- **In live mode today:** `english-essay` and mock targets go to `/english` (`live-routes.ts:79`) or say
  "coming soon".

### 8.3 API that replaces it

**English mocks** (they are diagnostic sessions with purpose `mock_a`/`mock_b`):

| Step | Endpoint | Helper | Existing caller |
| --- | --- | --- | --- |
| List | `GET /api/v1/english/mocks` → `{ mocks: EnglishMockActionResponse[] }` (`status`: content_pending, locked, start, resume, completed; `session_id`, `result_session_id`, `estimated_minutes`) | `listEnglishMocks` (`english.ts:513`) | `WEB/components/english-mock-card.tsx` |
| Start | `POST /api/v1/english/mock-sessions` `{ purpose }` → `EnglishDiagnosticSessionResponse` | `createEnglishMockSession` (`english.ts:522`) | `english-mock-card.tsx:56-57` (then `/english/diagnostics/<id>`) |
| Paper and result | the diagnostic loop and result of slice 7 (`getNextEnglishDiagnosticQuestion`, `submitEnglishDiagnosticAttempt`, `getEnglishDiagnosticResult`) | as slice 7 | `english-diagnostic-player.tsx:52` |

**Essays**, in the order the current editor uses them:

| Step | Endpoint | Helper (`WEB/lib/api/english.ts`) | Existing caller |
| --- | --- | --- | --- |
| Prompt | `GET /api/v1/english/essay-prompts/current` → `EnglishEssayPromptResponse` (one current prompt, `time_limit_minutes`, `word_count_guidance`, `word_count_status`) | server `getServerCurrentEnglishEssayPrompt` (`learning-api.ts:127`) | `WEB/components/english-essay-draft-card.tsx` |
| Create draft | `POST /api/v1/english/essay-drafts` | `createEnglishEssayDraft` (`:82`) | `english-essay-draft-card.tsx:26-30` (then `router.push`) |
| Load | `GET …/essay-drafts/{draft_id}` | `getEnglishEssayDraft` (`:106`); server `getServerEnglishEssayDraft` (`learning-api.ts:142`) | `WEB/app/(learner)/english/essays/[draftId]/page.tsx` |
| Autosave | `PATCH …/essay-drafts/{draft_id}` with `edit_revision` (409 on a stale revision) | `updateEnglishEssayDraft` (`:122`) | `WEB/components/english-essay-draft-editor.tsx`: local backup in `localStorage` (lines 111-141), save with `revisionToSave` (158-172), conflict recovery (205-207) |
| History | `GET …/essay-drafts/{draft_id}/history` | `getEnglishEssayHistory` (`:305`) | editor |
| Pre-submit check | `POST …/essay-drafts/{draft_id}/pre-submit` → word and paragraph counts, `checks[]`, `can_submit` | `preSubmitEnglishEssayDraft` (`:143`) | editor 222 |
| Submit | `POST /api/v1/english/essay-submissions` (draft id and `edit_revision`) → immutable `EnglishEssaySubmissionResponse` | `createEnglishEssaySubmission` (`:163`) | editor 240-254 |
| Latest submission | `GET …/essay-drafts/{draft_id}/latest-submission` | `getLatestEnglishEssaySubmission` (`:191`) | editor |
| Self-review | `GET`/`POST …/essay-submissions/{id}/self-review` (criteria with bands, reflections, disclaimer) | `getEnglishEssaySelfReviewWorkspace` (`:207`), `createEnglishEssaySelfReview` (`:223`) | `WEB/components/english-essay-self-review.tsx:260` |
| Allowance | `GET /api/v1/english/essay-feedback/allowance` (`availability`: available, provider_not_released, allowance_exhausted, cost_ceiling_reached, academy_circuit_breaker; `learner_notice`, monthly remaining) | `getEnglishEssayFeedbackAllowance` (`:292`) | `WEB/components/english-essay-marking.tsx:50-62`, `:234-239` |
| Request feedback | `POST …/essay-submissions/{id}/marking-jobs` | `createEnglishEssayMarkingJob` (`:253`) | `english-essay-marking.tsx:106` |
| Status | `GET …/essay-submissions/{id}/marking` → job and feedback | `getEnglishEssayMarkingWorkspace` (`:276`) | `english-essay-marking.tsx:82`, `:108` |
| Report | `GET …/essay-submissions/{id}/feedback-report` | `getEnglishEssayFeedbackReport` (`:321`) | `WEB/components/english-essay-feedback-report.tsx` |
| Was it useful | `POST …/feedback-usefulness` | `createEnglishEssayFeedbackUsefulness` (`:337`) | `english-essay-feedback-report.tsx:130` |

**Consent and release gate** (`docs/plan/content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md`): live feedback
needs a calibration report, a privacy review, a release decision and an unexpired guardian-consent grant for
the learner. Consent is recorded by staff (`POST /api/v1/admin/students/{id}/english-essay-consent-events`), not by
the learner. Until every layer passes, `allowance.availability` is `provider_not_released` and
`draft.ai_feedback_available` is false. The client never decides this.

### 8.4 Reuse

- `english-essay-draft-editor.tsx` is the reference for autosave, the local backup, conflict handling,
  pre-submit and submit. Extract its logic into `LI/api/use-essay-draft.ts`; do not reimplement the
  revision rules.
- `english-essay-self-review.tsx`, `english-essay-marking.tsx` and `english-essay-feedback-report.tsx` are
  complete flows on the API. The Living Islands screens can wrap their data in the new look or, for the
  beta, embed restyled copies.
- `english-mock-card.tsx` already maps the mock actions (start, resume, completed, locked, content pending).

### 8.5 Mapping and every mismatch

**Mocks:**

| Prototype | API | Consequence |
| --- | --- | --- |
| Sections A to E with tabs; move between questions and change answers until finished | One question at a time; each attempt is final (diagnostic loop) | The section tabs become a read-only progress strip; no going back. Q8-1 |
| 90-minute countdown in the browser | No deadline on the session (`started_at` only) | Show elapsed time only, or a soft client timer that cannot end the paper. A server deadline would be backend work (as GAT has). Q8-2 |
| Results by section and by question type | `EnglishDiagnosticSessionResponse.task_scores[]` (by task type, with a recommended lesson) and `percentage`, `band` | By question type maps; "by section" does not. Show task scores |
| Review every question with the right answer and why | Not sent | Hidden. Q8-3 |
| Two English mocks with their own content | `mock_a`, `mock_b`; `status` may be `content_pending` | Show the server status on the card |

**Essays:**

| Prototype | API | Consequence |
| --- | --- | --- |
| Choice of two prompts per stop (E6 to E9) | One current prompt | Show one prompt. Q8-4 |
| Planning helper, outline, idea starters, "what a good answer mentions" (sample lists) | None | Keep the planning helper and outline as browser-only notes (not saved), or hide the sample checklists. Q8-5 |
| Typed essay with word count | Draft with `edit_revision` autosave and server word count | Use the API's count after save; the live count can stay as a hint |
| Photo of a handwritten essay | None | Hidden (no upload endpoint, and photos of minors' work need step 4 rules) |
| Draft (comments) or final (marked) | One submission, then a learner self-review, then automated feedback when released | The two kinds collapse into one path. Q8-6 |
| "An alumnus will mark this in about 3 days" | Automated feedback job; human marking does not exist | Replace the copy with the server's `learner_notice` and job state. Q8-6 |
| Marks per criterion and a total | `official_score_available: false`; feedback report, no official score in the beta | Hide marks; show the report's criterion feedback |
| `essay-store.ts` "waiting" list on the Harbour board | latest submission and marking job per draft | Read from the API; the store stays preview-only |
| Model essay | None | Hidden, or shown as clearly labelled sample content after review. Q8-5 |

### 8.6 Seam and files

| Layer | Route |
| --- | --- |
| Mocks page cards | rendered by the shell from `listEnglishMocks` (a `LiveData.englishMocks` field) |
| Mock start | `/islands/english/mocks/start/[purpose]` → creates or resumes, redirects |
| Mock paper and result | reuse slice 7's `/islands/english/readiness/[sessionId]` with a `mock` variant (same diagnostic loop) |
| Essay start | `/islands/english/essays/new` → creates a draft from the current prompt, redirects |
| Essay draft, submit, self-review, feedback | `/islands/english/essays/[draftId]` (one route moving between editor, pre-submit, submitted, self-review, feedback report) |

Files:

- New: `LI/api/essay.ts` (prompt, draft, submission adapters), `LI/api/use-essay-draft.ts`,
  `LI/api/use-essay-feedback.ts` (allowance, job, report), `LI/screens/english/essay-live.tsx` (separate live
  component), `LI/screens/mocks/english-mock-live.tsx` or a `mock` variant in slice 7's diagnostic screen, the
  routes above.
- Changed: `LI/api/live-routes.ts` (`english-essay:*`, `mock:english*`), `LI/live-app.ts` and
  `islands-app.tsx` (mock list for the Mocks page), `LI/screens/mocks/mocks-layer.tsx` (cards from props).
- Untouched: `essay-screens.tsx`, `essay-content.ts`, `essay-store.ts`, `english-mock.tsx` (all preview only),
  `essay-checkpoint.tsx` (no API; hidden in live mode).

### 8.7 Backend gaps and human decisions

- **Essay feedback release** (the gate document): calibration, privacy review, release decision, guardian
  consent. Until then the port shows submission and self-review and the server's "not released yet" notice.
  No frontend change is needed when it is released.
- **Human marking by alumni**: no backend at all. It is a product decision, not a port task (Q8-6).
- **Essay checkpoint**: no API. Hidden.
- **Mock deadline and answer review**: not in the API (Q8-2, Q8-3).
- **Photo upload**: no endpoint; needs step 4 rules for minors' images.

### 8.8 Tests

- Adapter and hook units: draft autosave with revision conflict (409 recovery), local backup restore,
  pre-submit blocking reasons, submit once, allowance states (each `availability` value), job polling to
  feedback, mock action states.
- E2E (one learner per spec): mirror `beta-journeys.spec.ts` "an English essay working draft autosaves and
  survives a reload" with the flag on, then pre-submit, submit, self-review, and see "not released yet". With
  `E2E_ESSAY_JOB_PREVIEW=true` the simulated job can also be run to a feedback report (the current journey
  does this at `beta-journeys.spec.ts:360-392`). A mock journey: start `mock_a`, answer, see task scores.
- Marking guard: `screens/mocks/english-mock.tsx` and `screens/english/essay-content.ts` stay listed (preview
  only) but must not be imported by any live route; add an import test.

### 8.9 Product questions

- **Q8-1** Mock navigation: one question at a time, no going back (server rule). Default: yes.
- **Q8-2** Mock timer: elapsed time only, no client deadline. Default: yes; a server deadline later if wanted.
- **Q8-3** Mock answer review: hidden. Default: hidden.
- **Q8-4** One current prompt instead of two per stop. Default: one.
- **Q8-5** Planning helper, outline and model essay: keep the helper and outline as unsaved notes; hide the
  sample checklists and model essay until reviewed content exists. Default: that.
- **Q8-6** Human alumnus marking versus automated feedback. The prototype promises human marking in about
  3 days; the backend has automated feedback behind a release gate and no human marking. Default: show the
  automated path with the server's notice, and remove every "alumnus" and "3 days" line in live mode.
  **This needs William and Alvaro**: it changes what families are told.

### 8.10 Size and order

Mocks (M) first: they reuse slice 7's diagnostic route. Then essays (L): draft hook → editor → pre-submit and
submit → self-review → allowance, job and report → live-routes.

## Slice 9: AI tutor panel and question reports

**Size:** M (tutor S–M, reports S).

### 9.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/tutor-panel.tsx` | The tutor panel (scripted mock-up built from hints, mark schemes and rationales) | none in the file; becomes a live chat |
| `LI/screens/tutor-source.ts` | Builds a subject-neutral `TutorSource` from bundled answers; `tutorAllowed(place)` | marking guard |
| `LI/screens/practice-paper.tsx:252-254` | Tutor button hidden in live mode since slice 3a | re-enabled |
| `LI/screens/lesson-screen.tsx` | "Check yourself" tutor button hidden in live mode since slice 2 | stays hidden (see 9.5) |
| `LI/screens/misc/report.tsx` | Report sheet and "My reports" page | `:57` (`// NEW` sample reports) |

### 9.2 How it works today

- **Tutor:** `TutorPanel` (`tutor-panel.tsx`) is a scripted conversation. Its quick buttons ("Give me a hint",
  "Break it down", "Explain the answer") replay lines from `TutorSource`, which `tutor-source.ts` builds from
  the bundled hints, mark-scheme lines and English rationales (so it reads answers; it is in the marking
  guard). `tutorAllowed(place)` (`tutor-source.ts`, the `PLACES` set) allows only `maths-practice`,
  `maths-try-again`, `maths-lesson`, `english-practice` and `english-lesson`; every checkpoint, check, mock,
  the readiness check and the essay checkpoint are `NoTutorPlace`.
- **Reports:** `ReportSheet` collects `{ category, comment }` with the API's own categories
  (`report.tsx:27-30`: possible_error, unclear_wording, display_problem, other; comment up to 1000 characters),
  and the shell keeps `SAMPLE_REPORTS` (`report.tsx:57`) for the "My reports" page. Nothing is sent.
- **In live mode today:** the tutor and Report buttons are hidden in lessons and practice (slices 2 and 3a);
  `question-reports` says "coming soon".

### 9.3 API that replaces it

**Tutor** (maths practice questions only):

| Step | Endpoint | Helper (`WEB/lib/api/tutor.ts`) | Existing caller |
| --- | --- | --- | --- |
| Start | `POST /api/v1/tutor/sessions` `{ practice_session_id, question_key, question_revision }` → `TutorSessionResponse` (`answer_lock_state`, `messages`) | `createTutorSession` (`:97`) | `WEB/beta-kit/tutor/use-tutor.ts:187` (`useTutor`), rendered by `TutorDock` in `WEB/beta-kit/live/live-practice-view.tsx:545` |
| Restore | `GET /api/v1/tutor/sessions/{id}` | `getTutorSession` (`:107`) | `useTutor` (session id kept in `sessionStorage`) |
| Message | `POST …/sessions/{id}/messages` → `TutorReplyResponse` (message blocks, mode, `answer_lock_state`, quota) | `sendTutorMessage` (`:123`) | `useTutor` (one send at a time, retry only on tap, no idempotency key) |
| Close | `POST …/sessions/{id}/close` | `closeTutorSession` (`:147`) | `useTutor` (when the learner leaves the question) |

Server rules the client must not reproduce (`docs/plan/platform/AI_TUTOR_FRONTEND_BACKEND_HANDOFF.md`): the mode
and the answer lock come from the server; quota (daily messages, tokens, monthly cost) is reserved and shown
from the server, with 429 `tutor_quota_exceeded` showing `resets_at`; never render raw provider output and never
use `dangerouslySetInnerHTML` for tutor content; never reuse a session across question keys. The session must
belong to a practice session scoped to a lesson (`API/tutor_repository.py:318-351` joins
`practice.scope->>'lesson_key'`), so checkpoint sessions are refused by the server as well as the client.
Draft questions need `allow_draft_grounding` (on in development and e2e, off in production until content is
published).

**Reports** (maths practice and checkpoint questions only: the repository looks the question up in
`practice_sessions`/`session_questions`):

| Step | Endpoint | Helper | Existing caller |
| --- | --- | --- | --- |
| Send | `POST /api/v1/question-reports` `{ session_id, question_key, question_revision, category, comment }` → `QuestionReportResponse` | `createQuestionReport` (`WEB/lib/api/question-reports.ts:8`) | `WEB/components/question-report-form.tsx` (used by `practice-player.tsx` and `live-practice-view.tsx`) |
| My reports | `GET /api/v1/question-reports` | **none yet**: add `listQuestionReports` | no web caller |
| One report | `GET /api/v1/question-reports/{report_id}` | none yet | none |

### 9.4 Reuse

- `useTutor` (`WEB/beta-kit/tutor/use-tutor.ts`) already implements the whole client contract (state reducer,
  restore, one send at a time, quota and error notices via `format.ts`). The live tutor panel should call
  `useTutor` and render its state in the Living Islands look; do not write a second client.
- `WEB/components/tutor-content.tsx` renders tutor blocks safely (KaTeX for structured maths, plain text
  otherwise). Reuse it inside `TutorPanel`'s message bubbles instead of `Blocks`.
- `question-report-form.tsx` shows the send, validation and error handling to copy.

### 9.5 Mapping and every mismatch

| Prototype | API | Consequence |
| --- | --- | --- |
| Quick buttons replay scripted lines | Free-text and suggested prompts sent as messages; the server picks the teaching mode | Each quick button sends its label as a message ("Give me a hint"). Explain is not a client switch: the server unlocks it through `answer_lock_state` |
| "Explain" opens after a real try (T3-07) | `answer_lock_state.answer_locked` / `solution_locked` from the server | Use the server state only |
| Thumbs up and down per reply | No endpoint | Hidden. Q9-2 |
| Tutor in maths lesson "Check yourself" (`maths-lesson`) | Needs a practice session id; lessons have none | Stays hidden in lessons. Q9-1 |
| Tutor in English practice and lessons | Maths only | Hidden in English. Backend work to ground the tutor on English questions. Q9-1 |
| Guess check ("a very quick wrong answer is a guess") | Attempt timing exists server side; the tutor mode selection uses attempt evidence (`API/tutor_service.py:34`) | Drop the client guess check in live mode |
| Reports on any question (maths, English, Try again) | Maths practice and checkpoint questions | Report button only on maths practice and checkpoint questions. English reports need backend work. Q9-3 |
| "My reports" from sample data | `GET /question-reports` | Wire it |

### 9.6 Seam and files

- New: `LI/api/use-live-tutor.ts` (thin wrapper over `useTutor` mapping its state to the panel's view model),
  `LI/screens/tutor-panel-live.tsx` (separate live component; the scripted panel stays for the preview),
  `LI/api/reports.ts` (adapter `reportFromApi`), `listQuestionReports` and `getQuestionReport` in
  `WEB/lib/api/question-reports.ts`.
- Changed: `LI/screens/practice-paper.tsx` (show the tutor button when `live` and the question has a session
  and revision; open `TutorPanelLive`), `LI/screens/checkpoint-live.tsx` (Report button only, never the tutor),
  `LI/api/use-practice-session.ts` (expose `sessionId`, `questionKey`, `revision` for the tutor and reports if
  not already exposed), `LI/api/live-routes.ts` (`question-reports` opens the ported page), the shell's reports
  page (`ReportsPage`) reading a `LiveData.reports` field or fetching on open.
- Untouched: `tutor-source.ts` (preview only), `lesson-screen.tsx` (tutor stays hidden), English screens.

### 9.7 Backend gaps

- English tutor grounding (and English lesson tutor): backend work, after the beta.
- Lesson "Check yourself" tutor: the tutor contract needs a practice session; a lesson-scoped tutor would be
  backend work.
- Tutor feedback (thumbs): no endpoint.
- English and review-queue question reports: the report repository only accepts maths practice sessions.
- Production tutor configuration and spend (checklist step 10): unchanged by the port.

### 9.8 Tests

- Hook units with a mocked `useTutor`: open, send, quota exhausted (429 with `resets_at`), answer locked,
  provider unavailable, close on leaving the question. A test that the panel never renders HTML strings.
- Report units: validation (1 to 1000 characters), send, list.
- E2E: mirror `apps/web/e2e/sec3-entry-support-resume.spec.ts` ("a tutor outage leaves authored hints and
  solutions working" and "an exhausted tutor allowance is enforced by the server") with the flag on inside the
  slice 3a practice route; plus: report a question from practice and see it under "My reports". The e2e API runs
  `ASEAN_ACADEMY_TUTOR_PROVIDER=synthetic` (`apps/web/playwright.config.ts`).
- Marking guard: `screens/tutor-source.ts` stays listed (preview only) but no live file imports it.

### 9.9 Product questions

- **Q9-1** Tutor scope for the beta: maths practice only (not lessons, not English). Default: yes.
- **Q9-2** Thumbs up and down: hidden. Default: hidden until an endpoint exists.
- **Q9-3** Reports: maths practice and checkpoint questions only. Default: yes; English reports later.

### 9.10 Size and order

M. Reports first (small, independent): list helper → adapter → report button in practice and checkpoint →
"My reports" page. Then the tutor: wrapper over `useTutor` → live panel → practice button → e2e.

## Slice 10: GAT

**Size:** S to port the timed test against the test routes; L to make GAT real (backend and content, outside
the port). Recommended beta scope: hide GAT for real learners, port the timed test for e2e only.

### 10.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/gat/gat-screen.tsx` | GAT home, Today's 5, rule lesson, drill of 8, mock intro, timed mock, results | `:36` (`// NEW` sample XP) |
| `LI/screens/gat/gat-state.ts` | Session state, marking, the sample run | `:138` (`// NEW` sample run) |
| `LI/screens/gat/gat-question.tsx`, `gat-lesson.tsx`, `gat-views.tsx`, `puzzle.tsx` | Question views and the pictures | marking guard (all four) |
| `LI/lib/gatgen.ts`, `LI/lib/gat-describe.ts` | The puzzle generator and its descriptions | marking guard |
| `LI/screens/pages/practise-page.tsx:89` | GAT daily result row | `// NEW` |
| `LI/map-builder.ts` `gatRegion()`, `LI/api/maths-map.ts` `EMPTY_GAT` | Pattern Atoll on the map | none |

### 10.2 How it works today

- Every GAT question is **generated in the browser** by `make(kind, seed, settings)` (`LI/lib/gatgen.ts:663`):
  a picture puzzle with cells, options and `answerIndex`, drawn as SVG (`pictureSVG`, `patchSVG`, lines 538-543)
  and checked by `check()` (`gatgen.ts:796`). The answer is part of the generated question, so it is always in
  the browser.
- `GatScreen` moves between its own views (header comment, `gat-screen.tsx:5-17`): Today's 5, a rule lesson,
  a drill of 8 with instant feedback and 3 hints, and a timed mock of 100 questions in 60 minutes (5 parts of 20)
  with a client countdown. `onProgress` reports XP, `practised` rules and `dailyDone` to the shell, which keeps
  them in its sample `MapProgress.gat`.
- `living-islands-next/tools/gat-bank/export-gat-bank.ts` can already export the generator's output as an
  authored bank in the maths bank's shape (blueprint, batches of 26, one JSON and one SVG per question, review
  packets, five mock forms). This is the route from generated to reviewed GAT content.
- **In live mode today:** every GAT target says "coming soon" (`live-routes.ts`).

### 10.3 API that exists

`/api/v1/test/gat/*` (`API/routers/gat_preview.py`), helper `gatRequest` (`WEB/lib/api/gat-preview.ts:10`),
caller `WEB/components/gat-preview.tsx:30` (`GatPreview`) on `WEB/app/(learner)/gat-test/[sessionId]/page.tsx`:

| Step | Endpoint | Shape |
| --- | --- | --- |
| Forms | `GET /test/gat/forms` | `GatForms { forms: GatFormSummary[] (form_key, purpose, title, question_count, duration_seconds), release_authorized, development_preview }` |
| Progress | `GET /test/gat/progress` | `GatProgress { sessions: GatProgressSession[] (status, deadline_at, result) }` |
| Start | `POST /test/gat/sessions` `{ form_key }` (idempotency key) | `GatSession` |
| Session | `GET /test/gat/sessions/{id}` | `GatSession { items: GatSessionItem[] (position, question_key, question_revision, family, prompt: string, choices: {key,text}[], marks, saved_choice), deadline_at, server_time, response_revision, expired, result }` |
| Save | `PUT …/sessions/{id}/responses/{position}` `{ choice, expected_revision }` | `GatSaveReceipt` (conflict on a stale revision) |
| Submit | `POST …/sessions/{id}/submit` | `GatResult { score, max_score, percentage, families[], answered, unanswered, timed_out }` |

**It is test-only.** The gate (`gat_preview.py:30-41`) answers 404 unless `environment == "test"`, the GAT
preview flag is on, the e2e auth secret is set and the database is local. It holds 6 synthetic draft
questions in 3 forms (`docs/plan/evidence/GAT_TEST_LEARNER_FLOW_2026_11_28.md`). The deadline is held by the
server; the client derives its countdown from `deadline_at - server_time` (`gat-preview.tsx`, lines 26-31).

### 10.4 Mapping and every mismatch

| Prototype | Test API | Consequence |
| --- | --- | --- |
| Picture puzzles generated in the browser, answer included | Authored items; `prompt` is a **string** and choices are text; **no image or asset field** | The pictures cannot be served by the current contract. Production GAT needs an asset field per item and per choice (as maths questions have `assets`) |
| Today's 5, rule lessons, drills with instant feedback and hints | Timed forms only (`purpose`), no feedback until submit, no hints, no lessons | Only the timed mock maps. Daily, lessons and drills have no backend |
| Timed mock: 100 questions, 60 minutes, 5 parts | A form with `question_count` and `duration_seconds`, server deadline | Maps; show the server's count and time |
| Results: score, time per question, rules to work on, review every question | `GatResult`: score, percentage, family scores, answered and unanswered, timed out; no review | "Rules to work on" maps to family scores; time per question and review are hidden |
| XP per answer, `practised` rules | none | Hidden until slice 11's engagement rules |

What production GAT still lacks (the evidence report's "remaining queue"): an educator blueprint (checklist
step 3), original or licensed questions and assets, timing trials, protected baseline and endline matching,
human academic review, publication, learner access, consent, entitlement and retake policies, production routes
(not the test route with its gate changed) and hosted acceptance. None of this is port work.

### 10.5 Seam and files (port now, dark for real learners)

- New: `LI/api/gat.ts` (adapters: `gatSessionFromApi` mapping items to a text-choice question view,
  `gatResultFromApi` mapping family scores to "rules to work on"), `LI/api/use-gat-session.ts` (start, load,
  save with `expected_revision`, conflict reload, submit, server-derived countdown), `LI/screens/gat/gat-mock-live.tsx`
  (separate live component: text prompts and choices, part strip, countdown, result), routes
  `/islands/gat/start/[formKey]` and `/islands/gat/[sessionId]`.
- Changed: `LI/api/live-routes.ts` (`gat-mock:*` opens the start route **only when** the forms endpoint answers;
  otherwise "coming soon"), `islands-app.tsx` (fetch `forms` and `progress` on the server and treat a 404
  `gat_preview_disabled` as "GAT not available", never as an error), `LI/api/maths-map.ts` (`EMPTY_GAT` stays;
  the atoll shows "coming soon").
- Untouched: `gatgen.ts`, `gat-screen.tsx`, `gat-state.ts`, `gat-lesson.tsx`, `gat-question.tsx`, `puzzle.tsx`
  (all preview only).

### 10.6 Tests

- Hook units: save conflict and reload, offline save retried, expiry disables choices, submit once, result
  mapping.
- E2E (only with `E2E_GAT_PREVIEW=true`, like `apps/web/e2e/gat-preview.spec.ts`): the seeded GAT learners
  (`10000000-0000-4000-8000-000000000003`) open the atoll, start a form, answer, reload and resume, submit and
  see family scores. A second check: with the GAT preview off, the atoll says "coming soon" and nothing errors.
- Marking guard: the GAT files stay listed (the preview generator needs answers); no live file imports
  `gatgen.ts`.

### 10.7 Product questions

- **Q10-1** GAT in the beta: hidden for real learners until production GAT exists. Default: hidden ("coming
  soon" on the atoll). This depends on checklist step 3 (blueprint) and the roadmap's GAT work.
- **Q10-2** Pictures: production GAT needs image assets per item and choice. Recommended: author with
  `tools/gat-bank` and extend the GAT item contract with assets before any learner sees GAT.
- **Q10-3** Daily, lessons and drills: no backend. Default: hidden; decide after the blueprint whether they
  become authored practice pools.

### 10.8 Size and order

S for the dark port: adapters → hook → live mock component → routes → live-routes gate → e2e with the preview
flag. Do it after slices 7 to 9, since it gives real learners nothing in the beta.

## Slice 11: league and streak

**Size:** S for the streak and week row; M to port the league against the test routes (dark for real learners).

### 11.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/components/calm-app/calm-ui.tsx:178`, `:230` | The week row ("2 of 7 days") and today's tick | `// NEW` practice days (both) |
| `LI/screens/pages/streak-page.tsx:25`, `:27`, `:30` | Streak calendar, freeze day, milestone rewards | three `// NEW` |
| `LI/student-store.ts` `useStreakDays` | Streak count (sample) | none |
| `LI/screens/league/league-store.ts:3`, `league-data.ts:1`, `league-rules.ts:15`, `:24` | League week, group, points, cheers, nickname and avatar | four `// NEW` |
| `LI/screens/league/use-league-earn.ts` | League points from right answers and skill steps | marking guard (it reads `.correct`) |
| `LI/screens/league/league-screen.tsx` | The League page (Me › League) | none |

**Overlap with slice 6:** slice 6 (in progress, `port/living-islands-slice-6`) wires practice days into the
week row, the streak calendar and the Plan page from `GET /progress/practice-days`. Slice 11 must start from
slice 6 and only add what slice 6 leaves: the streak count from the engagement API when it exists, and the
league.

### 11.2 How it works today

- **Streak:** `useStreakDays` returns the sample's streak (or 0 for a new account); the week row and calendar
  draw from the shell's sample `home` state. Freezes and milestones are sample constants.
- **League:** `league-store.ts` keeps the sample Reef group of 20 for the week of 2 to 8 November
  (`league-data.ts`), a nickname and avatar from the safe lists, points earned this session (`useLeagueEarn`:
  10 per right answer, 20 per skill level up, capped at 300 a day), preset cheers and the end-of-week card.
  `leagueAccess` uses the parent's switch in `familyStore` and the child's age.
- **In live mode today:** the streak shows 0 (`LiveApp.streakDays`), League says "coming soon".

### 11.3 API

| Need | Endpoint | Production? | Helper and caller |
| --- | --- | --- | --- |
| Days practised, week row, calendar | `GET /api/v1/progress/practice-days?from&to` → `{ timezone, today, days[], source }` (PR #723, §4) | Yes | `WEB/lib/api/progress-history.ts`, `getServerPracticeDays` (PR #723); wired by slice 6 |
| Streak count, XP, league membership | `GET /api/v1/test/engagement/progress` → `TestEngagementProgress { streak { current_days, longest_days, active_today }, day_xp, week_xp, total_xp, daily_xp_cap, league { opted_in, alias, eligible }, timezone, week_start }` | **No**: test-only gate (`API/routers/engagement_preview.py:78-99`) | `WEB/components/engagement-preview.tsx:35` on `/engagement-test` |
| Opt in or out | `PUT /api/v1/test/engagement/opt-in` `{ opted_in }` | No | same |
| Standings | `GET /api/v1/test/engagement/standings` → `{ entries[] (alias, rank, xp, is_you), starts_at, ends_at }` | No | same |
| Nickname and avatar safe lists | `GET /api/v1/me/safe-names`, `PATCH /api/v1/me/preferences` (PR #723, §2; lists marked pending approval) | Yes | `getLearnerSafeNames`, `updateLearnerPreferences` (`WEB/lib/api/identity.ts`, PR #723) |

### 11.4 Mapping and every mismatch

| Prototype | Backend | Consequence |
| --- | --- | --- |
| Streak days | Engagement streak (test only), or derived from practice days | For the beta: count consecutive days ending today (or yesterday) from `practice-days` in the server's timezone. Replace with the engagement streak when production engagement exists. Q11-1 |
| Streak freezes, milestone rewards | None | Hidden (slice 6 default Q6-4) |
| 10 divisions, groups of about 20, promotion and demotion zones | One league per cohort, weekly ranking, no divisions | Show one weekly table; hide divisions and zones. Architecture §7 proposes divisions later |
| 10 points per right answer, 20 per level up, 300 a day | XP per completed lesson, practice or checkpoint, policy daily cap | Show the server's XP, never compute points in the browser (`use-league-earn.ts` stays preview only) |
| Nickname and avatar from safe lists | Generated alias `Hornbill <hex>`; safe-list keys stored in preferences (§2) but not yet used as the public alias | Show the server alias; let the learner pick a safe-list nickname in Settings (stored), shown publicly only after step 6 approves |
| Preset cheers | None | Hidden (after the beta, with groups) |
| League off for under 13 until a parent turns it on | Learner opt-in, off by default | Keep the learner opt-in off by default; family consent comes with family accounts |

### 11.5 Seam and files

- New: `LI/api/streak.ts` (`streakFromPracticeDays(days, today)`), `LI/api/league.ts` (adapters from
  `TestEngagementProgress` and `TestLeagueStandings` to the league screen's view), `LI/screens/league/league-live.tsx`
  (separate live component: opt-in, weekly table, your alias and XP), and test-engagement helpers in
  `WEB/lib/api/` if the current component's fetch is not reusable.
- Changed: `LI/live-app.ts` (`streakDays` from `streakFromPracticeDays`; a `league` field that is `null` when
  the engagement routes answer 404), `islands-app.tsx` and the islands page (fetch engagement progress on the
  server and treat 404 `engagement_preview_disabled` as "league not available"), `LI/api/live-routes.ts`
  (`league` and `page:me:league` open the live league only when available, otherwise "coming soon"),
  `LI/screens/pages/streak-page.tsx` (only if slice 6 has not already wired it).
- Untouched: `league-store.ts`, `league-data.ts`, `league-rules.ts`, `use-league-earn.ts` (preview only).

### 11.6 Backend gaps and human decisions

- Production engagement (XP ledger delivery, leagues, rollover) needs the step 6 reward and league rules,
  eligibility and consent wording, hosted worker operations and a witnessed weekly rollover
  (`docs/plan/evidence/ENGAGEMENT_TEST_LEARNER_FLOW_2026_11_28.md`, "Production engagement still requires…").
- Divisions, per-answer points, cheers and quests are later backend items (architecture §7, §13).
- Safe-list approval (P4) before a chosen nickname replaces the generated alias.

### 11.7 Tests

- Units: streak from practice days (gaps, today not yet practised, timezone day boundary), league adapters,
  404 treated as unavailable.
- E2E: with the flag on, a learner who practised today sees "Day 1" and the week row tick (practice-days, works
  in every environment). With `E2E_ENGAGEMENT_PREVIEW=true`, mirror `apps/web/e2e/engagement-preview.spec.ts`
  (opt in, standings show only opted-in aliases, opt out keeps private XP) inside the live league screen, using
  the seeded engagement learners `40000000-0000-4000-8000-000000000001` and `…0002`.
- Marking guard: `screens/league/league-rules.ts` and `use-league-earn.ts` stay listed (preview only).

### 11.8 Product questions

- **Q11-1** Streak for the beta from practice days (any answered question or completed lesson section). Default:
  yes; switch to the engagement streak when production engagement ships, and expect the stricter XP rule to
  change some learners' counts (the PR #723 note).
- **Q11-2** League in the beta: hidden for real learners until step 6 and production engagement. Default: hidden.
- **Q11-3** Divisions, zones, cheers: hidden. Default: hidden.

### 11.9 Size and order

S then M: streak count from practice days (after slice 6) → league adapters and live component against the
test routes → live-routes gate → e2e.

## Shared files and collisions

| File | Slices that change it | How to avoid conflicts |
| --- | --- | --- |
| `LI/api/live-routes.ts` (+ test) | 7, 8, 9, 10, 11 | Each slice owns its own targets (`english…`, `english-essay`/`mock:english`, `question-reports`, `gat-…`, `league`); small separate hunks |
| `LI/live-app.ts` | 8 (mock list), 9 (reports), 10 (GAT availability), 11 (streak, league) | Add optional fields only; merge order 7 → 8 → 9 → 11 → 10 |
| `WEB/app/(learner)/islands/page.tsx`, `islands-app.tsx` | 7 (English map data), 8, 10, 11 (server fetches) | Append fetches; treat 404 preview-gate codes as "not available" |
| `LI/api/maths-map.ts` (`liveMap`, `EMPTY_ENGLISH`, `EMPTY_GAT`) | 7 (English region), 10 (atoll stays empty) | Slice 7 owns it |
| `WEB/lib/server/learning-api.ts` | 7, 8 | Append only |
| `WEB/lib/api/english.ts` | 7 (checkpoint helpers) | Slice 7 owns it; 8 only reads |
| `WEB/lib/api/question-reports.ts` | 9 | Slice 9 owns it |
| `LI/screens/practice-paper.tsx`, `LI/api/use-practice-session.ts` | 9 (tutor and Report buttons) | Slice 9 only; small hunks |
| `LI/screens/checkpoint-live.tsx` | 9 (Report button) | Slice 9 only |
| `LI/screens/pages/practise-page.tsx` | 7 (English review rows), 10 (GAT daily row hidden), and slice 6 | Start from slice 6; different rows |
| `LI/screens/pages/streak-page.tsx`, `components/calm-app/calm-ui.tsx` | 11, and slice 6 | Slice 11 starts from slice 6 |
| Slice 7's diagnostic route | 7 (English readiness), 8 (mock variant) | Slice 8 starts from slice 7 |
| `LI/marking-guard.test.ts` | 7 (English marking files), maybe 9 | Remove entries only; never add |
| `services/learning_api/scripts/seed_e2e.py` | one learner per new spec | Next free IDs after slice 6 (`…0012`): 7 → `…0013`, `…0014`; 8 → `…0015`; 9 → `…0016`; 11 → `…0017`. GAT and league reuse the existing synthetic learners |

## Recommended split (at most two agents at a time)

| Round | Agent A | Agent B | Base |
| --- | --- | --- | --- |
| 1 | Slice 7a: English map region, module page, lesson, practice hook and paper | Slice 9: reports, then the maths tutor | 7a from slice 6 (or slice 4 plus PR #723); 9 from slice 4 |
| 2 | Slice 7b: English checkpoint helpers, hook and route, then the English diagnostic routes | Slice 11: streak from practice days, league against the test routes | 7b from 7a; 11 from slice 6 |
| 3 | Slice 8a: English mocks (on 7b's diagnostic route) | Slice 8b: essays up to self-review and the released-feedback states | both from 7b |
| 4 | Slice 10: GAT timed test, dark for real learners | (free) | from round 3 |

Slices 9 and 11 do not touch the English files, so they can run beside slice 7. Slice 10 gives real learners
nothing in the beta and goes last.

## Product questions that block work

| ID | Question | Default used if not answered | Owner |
| --- | --- | --- | --- |
| Q7-1 | English lesson questions inline (needs a backend change) or moved into practice | Moved into practice | William, Alvaro |
| Q7-2 | Show the server's "name your mistake" step | Show it | Alvaro |
| Q7-3 | Word chest and harbour board in the beta | Hidden | Alvaro |
| Q7-4 | First English route for the beta (checklist step 3) | All authored lessons in course-map order | William, English lead |
| Q8-1 | Mock: one question at a time, no going back | Yes (server rule) | Alvaro |
| Q8-2 | Mock timer without a server deadline | Elapsed time only | William |
| Q8-3 | Mock answer review | Hidden | Alvaro |
| Q8-4 | One current essay prompt | Yes | English lead |
| Q8-5 | Planning helper, sample checklists, model essay | Helper and outline as unsaved notes; checklists and model hidden | English lead |
| **Q8-6** | **Human alumnus marking ("about 3 days") versus the automated feedback behind the release gate** | **Automated path with the server's notice; no "alumnus" copy in live mode** | **William, Alvaro (changes what families are told)** |
| Q9-1 | Tutor only in maths practice | Yes | William |
| Q9-2 | Tutor thumbs | Hidden | Alvaro |
| Q9-3 | Reports only on maths practice and checkpoints | Yes | William |
| Q10-1 | GAT in the beta | Hidden for real learners | William (step 3) |
| Q10-2 | GAT pictures need an asset field and authored items | Author with `tools/gat-bank`; extend the contract before release | William, GAT lead |
| Q10-3 | GAT daily, lessons, drills | Hidden | GAT lead |
| Q11-1 | Streak from practice days for the beta | Yes | William |
| Q11-2 | League in the beta | Hidden for real learners | William (step 6) |
| Q11-3 | Divisions, zones, cheers | Hidden | Alvaro |
