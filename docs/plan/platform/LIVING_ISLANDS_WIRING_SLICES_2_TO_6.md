# Living Islands wiring dossier: slices 2 to 6

Drafted 3 December 2026, Asia/Singapore. Read-only study of the port branch at `057832ad`
(`port/living-islands-foundation`) plus the slice 1 contract in progress on
`port/living-islands-slice-1`. Companion to the
[execution plan](LIVING_ISLANDS_PORT_EXECUTION_2026_12.md) and
[backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md). Line numbers refer to `057832ad`.

Paths: `LI/` = `apps/web/src/living-islands/`, `WEB/` = `apps/web/src/`,
`API/` = `services/learning_api/src/learning_api/`.

## 0. What every slice builds on

### 0.1 The slice 1 contract (do not change it without the orchestrator)

- `LI/live-app.ts`: `LiveApp { progress: MapProgress; reviewDue: number; streakDays: number;
  open(target): boolean | string; supports(target): boolean }`. The shell
  (`LI/preview/living-islands-preview.tsx`, `LivingIslandsPreview({ live })`) asks `live.open(target)`
  before opening anything.
- `LI/api/live-routes.ts`: `liveRoute(target, islands, home)` answers `{ href }` (open a page of the
  app as it is today), `{ say }` or `null` (the shell handles it). `LIVE_PAGES` lists shell pages that
  already read the API (today only `"map"`). **Each slice removes or repoints its targets here.**
- `LI/api/maths-map.ts`: `LiveIsland { index, key, enrolled, courseKey, unitKey, courseOrder,
  lessons: LiveLesson[], lessonsDone, done, checkpoint: { questions, state, sessionId } }`,
  `LiveLesson { key, title, href, done, unlocked, unlockReason, available }`, `liveMap(maps, home)`.
  Every slice maps `(island index, k)` to `lesson_key`/`unit_key` through these, never through
  `LI/course.ts` positions.
- In the app `SubjectMap` gets `content={undefined}` (shell line 790 on the slice 1 branch), so
  `lesson:`, `practise:`, `retry:` and `checkpoint:` targets fall through `onAction` to `live.open`.
  The bundled `CourseSource` (`LI/content/types.ts:77-90`) stays preview-only.

### 0.2 Recommended seam for slices 2 to 5: one route per study layer

Lessons, practice papers, checkpoints and the readiness check are full-screen study layers. Port each
as its own route under `WEB/app/(learner)/islands/`, not as an overlay inside the shell:

| Layer | Route | Opened by |
| --- | --- | --- |
| Lesson | `/islands/lessons/[lessonKey]` | `liveRoute` for `lesson:`/`notes:` (replace `lesson.href`) |
| Practice or review paper | `/islands/practice/[sessionId]` | lesson route after `createPracticeSession`; `next_action.resume_practice`/`retry_practice` |
| Checkpoint | `/islands/checkpoints/[sessionId]` | `liveRoute` for `checkpoint:` after `createCheckpointSession` |
| Readiness check | `/islands/readiness` and `/islands/readiness/[sessionId]` | `liveRoute` for `readiness`/`final-check` |

Reasons: it matches the fixed pattern (server page verifies the session, fetches, passes props,
`StudentSession` wraps the client screen); sessions stay deep-linkable and resumable (the API's
`next_action.href` and the "resume in a second browser" journey); each layer loads only its own code
(`LI/PERFORMANCE.md` 350 kB map budget); and four agents can work without touching
`LI/screens/subject-map.tsx` or the shell. Cost: the in-map moments after a lesson or checkpoint
(hornbill hop, ferry sail) do not play when the learner returns from a route. See product question
Q-A. `IslandMastered` is a standalone component and can be rendered by the checkpoint route.

Each route file follows `WEB/app/(learner)/islands/page.tsx`: `livingIslandsUiEnabled()` else
`notFound()`, `requireEnrolledLearner(nextPath)`, `export const dynamic = "force-dynamic"`, then a
small `"use client"` wrapper that renders `<StudentSession studentId today>` around the screen.

### 0.3 Shared adapter module (build first, owned by the slice 2 agent)

`LI/api/content.ts`, used by slices 2, 3, 4 and 5:

```ts
type ApiQuestion = components["schemas"]["PublicQuestionResponse"]; // also DiagnosticQuestionResponse
export function questionFromApi(q: ApiQuestion, extra?: { hints?: ApiHint[]; solution?: ApiSolution }): Question;
export function lessonFromApi(l: components["schemas"]["LessonResponse"]): Lesson;
export function assetResolver(kind: "lesson" | "question", stableKey: string,
  assets: { asset_key: string; alt_text: string }[]): AssetResolver; // LI/components/blocks.tsx:17
```

- Asset URL: `/api/v1/content-assets/${kind}/${stableKey}/${assetKey}`, the same URL
  `WEB/components/math-content.tsx:141` builds. Feed it to `AssetContext.Provider`.
- **Type change in `LI/content/types.ts` (shared file, one owner):** make answers optional so a
  question from the API can be represented without them. `AnswerSpec.comparison_mode` gains
  `"server"`; `LessonSection` `active_recall` gets `response?: AnswerSpec`, `feedback?: ContentBlock[]`
  and `responseType?: "numeric" | "algebraic_expression"`; `QuestionPart.response` keeps `type` from
  `response_type` and no canonical fields. Nothing else in the type changes.
- `questionFromApi` mapping: `key ← stable_key`, `title`, `difficulty`, `calc ← calculator_allowed`,
  `marks ← total_marks`, `outcome ← primary_outcome` (diagnostic: `outcome_code` on the item),
  `stem`, `parts[] ← { label, prompt, marks, response: { type: response_type, comparison_mode:
  "server" } }`, `hints` only from `unlocked_hints`/`HintResponse` (`parts[].content` by `position`,
  `stage`), `solution` only from `GiveUpResponse.solution.parts[].steps`. Keep `revision` beside the
  question (the attempt needs it): return `{ question, revision, placeholder: input_placeholder[] }`
  or add an optional `revision?: number` to `Question`.
- `LI/lib/answer-check.ts`: `readsAs`, `texToPlain` and `timesX` stay (display only). `checkAnswer`
  and `sampleAnswer` stay for the preview and must not be called on a live path.

### 0.4 Rules that apply to every slice

- Actions use the typed helpers in `WEB/lib/api/*.ts` from the browser (they send the cookie-backed
  session through the same-origin proxy; `createApiClient()` adds `X-Request-ID`). Server pages use
  `WEB/lib/server/learning-api.ts` (`getServerJson` is private: add a named `getServer…` function
  per endpoint, append-only, to avoid merge conflicts).
- Errors: catch `ApiRequestError` (`WEB/lib/api/errors.ts:13`, fields `status`, `code`,
  `requestId`). Helpers that throw plain `Error(apiErrorMessage(...))` lose the code; where a code is
  needed (`lesson_locked`, `question_not_current`, `solution_locked`, `checkpoint_locked`) call the
  helper variant that uses `apiRequestError` or add one.
- After a mutation that changes progress, call `router.refresh()` on return to `/islands` so the
  server page refetches `/learning-home` and the course maps.
- XP, level and streak numbers come from the engagement API in slice 11. Until then screens show
  marks and counts from the practice API and hide XP gained (`P.xp`, `XpLine`) in live mode.
- Free-plan locks (`planGate`, `planStore.useSolution`, `usePlan`) are billing (after beta). In live
  mode treat the learner as on the full plan; do not remove the code.

## Slice 2: maths lessons

**Size:** M (S for the screen, plus the shared `api/content.ts` and the type change).

### 2.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/lesson-screen.tsx` | The lesson screen (`LessonScreen`, props at 95-108) | none in the file |
| `LI/content/types.ts` | `Lesson`, `LessonSection` (22-38) | type change in 0.3 |
| `LI/api/content.ts` (new) | `lessonFromApi`, `assetResolver` | |
| `LI/api/live-routes.ts` | `lessonAnswer()` returns `/islands/lessons/<key>` | |
| `LI/lib/mastery.ts:3` | lesson states vs five levels | P3 decision; cleared in slice 6 |

### 2.2 How it works today

- `SubjectMap` holds `learn` state (`LI/screens/subject-map.tsx:417`) and renders
  `<LessonScreen lesson={content.lesson(index, k)} …>` (733-744) inside
  `AssetContext.Provider value={content.asset}`.
- Section completion is local state: `done` (lesson-screen 117), worked-example `steps` (118),
  `recall` (119). "Got it" calls `got(key)` (148).
- "Check yourself" is marked in the browser: `checkAnswer(s.response, r.val)` (155); the feedback
  shown on a right answer is `s.feedback` (266).
- `onPractice` switches `learn.view` to `"practice"`; `onSkip` ("Pretend I finished it", 140) marks an
  unwritten lesson done. `lesson.required_practice ?? 9` (150) is the practice count in the copy.
- The AI tutor button opens `TutorPanel` with `recallTutorSource(section, state)` (172), which reads
  `s.feedback` (slice 9 wires the tutor; in slice 2 hide the button unless `feedback` is present).

### 2.3 API that replaces it

| Step | Endpoint | Helper | Existing caller to copy |
| --- | --- | --- | --- |
| Load lesson | `GET /api/v1/lessons/{lesson_key}` → `LessonResponse` | `getLesson` (`WEB/lib/api/course.ts:26`) | `WEB/components/lesson-panel.tsx:68-103` |
| Record start | `POST /api/v1/lessons/{lesson_key}/start` → `LessonProgressResponse` | `startLesson` (`progress.ts:23`) | same; `lesson_locked` handling at 79-85 |
| Section progress | `GET …/section-progress` → `LessonSectionProgressResponse` | `getLessonSectionProgress` (`progress.ts:56`) | `WEB/components/lesson-content.tsx:290` |
| "Got it" | `PUT …/sections/{section_key}/completion` body `{ completed }` | `setLessonSectionCompletion(lessonKey, sectionKey, completed)` (`progress.ts:68`) | `lesson-content.tsx` (`LessonContentApi`, 64-73) |
| Check yourself | `POST …/sections/{section_key}/active-recall` body `{ answer }` → `{ correct, error, feedback, progress }` | `checkLessonActiveRecall` (`progress.ts:85`) | `lesson-content.tsx:231` |
| Start practice | `POST /api/v1/practice-sessions` (`guided_practice`) | `createPracticeSession(lessonKey, questionCount)` (`practice.ts`) | `lesson-panel.tsx:105-125`, then push `/islands/practice/<session_id>` |

There is no server helper for a maths lesson. Add `getServerLesson(session, lessonKey)` to
`WEB/lib/server/learning-api.ts` (like `getServerEnglishLesson`, 151), or load in the browser as
`LessonPanel` does. Recommended: server fetch of the lesson, browser calls for start and section
progress.

### 2.4 Reuse

`LessonPanel`/`LessonContent` are controller-plus-view components for the current look; copy their
sequencing into a hook `LI/api/use-live-lesson.ts`, do not import them. `LiveLessonLocked`,
`LiveLessonLoading`, `LiveLessonError` (`WEB/beta-kit/live/live-lesson-view.tsx`) are beta-kit views:
use `LI/components/layer-fallback.tsx` and `LI/screens/misc/state-screen.tsx` for loading and errors.

### 2.5 Mapping `LessonResponse` → `Lesson`

| `Lesson` | From | Note |
| --- | --- | --- |
| `key` | `stable_key` | |
| `unit` | `unit_key` | |
| `title`, `summary`, `objectives` | same names | |
| `status` | `content_status` | screen shows a "draft" pill unless `reviewed`/`published` (223) |
| `minutes` | `estimated_minutes` | |
| `required_practice` | `practice.question_count` | |
| `sections[]` explanation, summary | `{ stable_key, type, title, blocks }` | identical |
| `sections[]` worked_example | `{ prompt, steps[{ position, content }], verification_note }` | identical |
| `sections[]` active_recall | `{ prompt, response_type }` | **no `response`, no `feedback`**: marking and feedback come from the server |
| diagrams | `assets[]` + `assetResolver("lesson", stable_key, assets)` | |
| `lesson === null` ("Still being written") | `learning_material_state === "pending"`, or `LiveLesson.available === false` | hide "Pretend I finished it" in live mode |
| locked | `ApiRequestError.code === "lesson_locked"` from `startLesson` | say the unlock line, link back to the map |
| practice unavailable | `practice.available === false && !practice.development_available` | disable "Start practice", show `practice.unavailable_reason` |

Sync to async: `got()` and `check()` await the server. While waiting disable the button and keep the
typed value; on error keep the answer and show "Could not save. Try again." A wrong recall answer
shows the existing "Not quite" lines; `error` (a format problem) shows as the message instead.

### 2.6 Seam and files

Add one optional prop, leave the rest of the screen as is:

```ts
export interface LessonLive {
  done: ReadonlySet<string>;                       // completed_section_keys
  complete(sectionKey: string): Promise<void>;     // PUT completion
  checkRecall(sectionKey: string, answer: string): Promise<{ correct: boolean; error: string | null; feedback: ContentBlock[] }>;
  practiceBusy: boolean;                           // creating the session
  practiceError: string | null;
}
// LessonScreenProps gains: live?: LessonLive
```

- Changes: `LI/screens/lesson-screen.tsx` (use `live.done` when present, async `got`/`check`,
  feedback from the call result), `LI/content/types.ts` (0.3), `LI/api/content.ts` (new),
  `LI/api/use-live-lesson.ts` (new), `LI/api/live-routes.ts` (`lessonAnswer`), new route
  `WEB/app/(learner)/islands/lessons/[lessonKey]/{page.tsx,lesson-app.tsx}`,
  `WEB/lib/server/learning-api.ts` (append).
- Untouched: `subject-map.tsx`, `island-view.tsx`, the shell, `tutor-source.ts`, `tutor-panel.tsx`.

### 2.7 Backend gaps

None. Does not depend on the four backend branches.

### 2.8 Tests

- Unit: `LI/api/content.test.ts` (`lessonFromApi` against `WEB/fixtures` lesson fixture
  `lessonFixture` in `course.ts:11`; active recall carries no answer; asset URL), a hook test with a
  fake API (start → locked; completion; recall right/wrong/format error).
- Journeys to mirror with the flag on: `beta-journeys.spec.ts` "student onboarding, lesson progress,
  practice feedback and session persistence" (the lesson half), `sec3-entry-two-course-track.spec.ts`
  "Secondary 1 practice progress persists after a reload".
- Marking guard: none removed by this slice alone (`content/types.ts` and `lib/answer-check.ts` stay
  listed until the preview-only modules are split out at cutover).

### 2.9 Product questions

- Q2-1: video placeholder in the lesson path (no videos yet). Default: hide the video step in live mode.
- Q2-2: draft content pill wording for beta learners. Default: keep the pill only when
  `development_preview` is true.

### 2.10 Order of work

`content/types.ts` change → `api/content.ts` + tests → `use-live-lesson.ts` → `live` prop in
`lesson-screen.tsx` → route → `liveRoute` → journey.

## Slice 3: practice, Try again and review

**Size:** L. Split into 3a (practice paper on a session) and 3b (review queue pages); 3b needs the
`port/be-review-queue` endpoint.

### 3.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/practice-paper.tsx` | Paper (`PracticePaper`, props 66-79) | 31, 76 |
| `LI/screens/review/review-session.tsx` | Review paper overlay | 36 |
| `LI/screens/review/try-again-page.tsx` | Review list page | 28 |
| `LI/screens/review/retry-rules.ts` | Sample queue, `TryAgainLog`, recheck rules | 34, 151, 165, 227 |
| `LI/screens/review/spaced-ladder.ts` | 1/3/7/16/35 ladder | 4, 32, 83, 147 |
| `LI/screens/review/review-data.ts`, `mixed-practice.ts` | Sample pool, siblings, mixed papers | 68; `mixed-practice.ts:2` |
| `LI/screens/review/recheck-quiz.tsx` | Recheck quiz | (out of beta, see Q3-3) |
| `LI/screens/pages/practise-page.tsx` | Practise page, maths cards only | 57, 70 |
| `LI/content/types.ts:89`, `LI/content/protected.ts:5` | mixed papers; protected list | with `be-mixed-practice` |
| `LI/screens/subject-map.tsx:207` | sample mastery levels for meters | with slice 6 (P3) |

### 3.2 How it works today

- `SubjectMap` builds the whole paper up front: `content.practice(lesson, round)` or
  `content.mixed(...)` (`subject-map.tsx:706-708`) and renders `<PracticePaper questions={qs} …>`
  (712-727). Questions carry answers, every hint and the worked solution.
- Marking is per **part**, in the browser: `check(k)` → `checkAnswer(p.response, st.val)`
  (practice-paper 125-149). Hints are per part and unlimited in number: `clue(k)` reads
  `q.parts[k].hints` (150-156). "Show me how" is per part after two wrong tries on that part:
  `giveUp(k)` (157-165) reveals `p.solution` one line at a time (272). A right part shows mark-scheme
  stamps from `p.solution[].mark_type` (`marksOf`, 61; 328).
- The result is computed locally (`scores`, 178-180 and 203-206) and reported once through `onFinish(PaperResult)`;
  the map then calls `recordPaperResult` (`review/session-results.ts:56`) to update the shell's
  `TryAgainLog` and `MasteryLog`, and `finishLesson` (427-440) moves the hornbill.
- Review: the shell keeps `taLog` and `mLog` in React state (shell 211-218). `TryAgainPage` and
  `ReviewSession` build today's items from the bundled pool: `ladderToday(spot, samplePool, codeOf,
  siblingFor)` (try-again-page 91, review-session 103), later and cleared lists from
  `ladderLaterSample`/`clearedSample`. `ReviewSession` marks with `checkAnswer` (198) and schedules
  with `ladderOutcome` (190). `RecheckQuiz` picks from `reserveFor`/`questionsFor` (92).
- The AI tutor source is `mathsTutorSource(q, state)` (practice-paper 337), which reads hints and
  solution lines from the question (slice 9).

### 3.3 API that replaces it

| Step | Endpoint | Helper (`WEB/lib/api/practice.ts`) |
| --- | --- | --- |
| Start or resume a lesson paper | `POST /practice-sessions` `{ lesson_key, mode: "guided_practice", question_count }` | `createPracticeSession` |
| Start a review paper for one lesson | same, `mode: "retry_review"` | `createRetryReviewSession` |
| Current question | `GET /practice-sessions/{id}/next` → `NextQuestionResponse` | `getNextQuestion` |
| Mark | `POST /attempts` `{ session_id, question_key, question_revision, answers }` + `Idempotency-Key` → `AttemptResponse` | `submitAttempt` |
| Hint 1 or 2 | `POST …/questions/{key}/hints/{stage}` → `HintResponse` | `revealHint` |
| Worked solution | `POST …/questions/{key}/give-up` → `GiveUpResponse` | `giveUp` |
| Session summary | `GET /practice-sessions/{id}` → `PracticeSessionSummary` | `getPracticeSession` |

Copy the controller in `WEB/components/practice-player.tsx:52-200` (state `current`, `answers`,
`attempt`, `hints`, `solution`, `error`, `busy`; `showQuestion`, `checkAnswers`, `openHint`,
`revealSolution`, `loadQuestion`) into a hook `LI/api/use-practice-session.ts`. Its `PracticeApi`
injection type (29-34) is the test seam. `LivePracticeView` is the beta-kit view; not reusable.

Server rules that the screen must follow (`API/postgres_practice.py`):

- An attempt covers **all parts of the question** (566-700). `question_finished` is true only when
  every part is right (or in a checkpoint). A blank part is marked wrong.
- The solution unlocks after **two incorrect attempts on the question** (`solution_available`, 559,
  684); `give_up` before that returns 403 `solution_locked` (858).
- Hints are two stages per question; stage 2 needs stage 1 (`hint_order`, 804). Opened hints persist
  and come back in `unlocked_hints` on resume.
- A format error (`format_error`, `parts[].error`) is not counted as an attempt up to a limit.
- `selection_reason`, `stage`, `position` and `session.question_count` describe the paper.
- One active lesson session at a time: `create_lesson_session` returns the active one
  (`API/practice_service.py:160-165`).

### 3.4 Field mapping and every mismatch

| Prototype | API | What to do |
| --- | --- | --- |
| `questions: Question[]` up front | one question per `GET …/next` | `PracticePaper` gets a live driver; dots and "n of N" from `position` and `session.question_count` |
| Check per part | attempt per question | Live mode: one Check for the question, enabled when every open part has an answer. Parts already right stay locked and are resent unchanged. Per-part result from `AttemptResponse.parts[].correct` |
| `PartState.wrong` per part | `attempt_count`/`incorrect_attempts` per question | "Show me how" enabled from `solution_available` |
| Hints: any number per part | stages 1 and 2 per question, content per part | Show stage 1, then stage 2; hide "hint" when `highest_hint_stage === 2` |
| Give up per part | per question; resolves it as `gave_up` | One "Show me how" per question; then show `solution.parts[].steps` line by line (same reveal UI), `canonical_latex` as the final answer |
| M1/A1 stamps on a right part | no mark scheme until give-up | Show `marks_awarded` of `marks_available` instead. Optional backend addition: mark labels on a correct attempt |
| `clean`, `gaveUp`, `guess`, `secs` per question in `PaperResult.items` | only for questions answered in this visit | Result rows for this visit; totals from `PracticeSessionSummary` (`correct_count`, `gave_up_count`, `resolved_count`, `question_count`) |
| "comes back tomorrow in Review" | server schedules 2/4/7/14 days | Say "comes back in Review"; exact day from the review queue when available |
| `proficient` = 70% and no give-ups, next lesson opens | server policy (`minimum_eventual_correct_percentage`), `LessonProgressResponse.state` | After the last question refresh `/learning-home`; copy must not promise the unlock |
| `mode: "again"` round n with fresh questions | a new `guided_practice` session on the same pool | Label "Practise again"; fresh questions need `be-mixed-practice` |
| `from[]` pill and mixed papers | `mixed_practice` mode, `source_lesson_key` per question (`be-mixed-practice`) | Hide mixed practice until that branch lands |
| XP +10 per mark, roll of right answers | engagement API (slice 11) | Keep "in a row" (local); hide XP |
| Quick-guess check (`isGuess`, pace) | none | Keep as local coaching copy only |
| Free plan: `planStore.useSolution()`, tutor lock | none | Full plan in live mode |
| Review items `ReviewItem { q, orig, why, st, iv, sim }` | review queue rows (below) + a `retry_review` session per lesson | See 3.5 |

Waiting and errors: disable Check/hint/Show me how while `busy`; keep typed answers; on a failed
request show the banner under the answer ("Could not check. Your answer is kept. Try again.").
`question_not_current` (409) → reload with `getNextQuestion`. Never mark locally as a fallback.

### 3.5 Review queue (3b)

`GET /api/v1/review-queue?course_key=&state=due|scheduled|cleared&cursor=` (backend §3, branch
`port/be-review-queue`). Rows: `question_key`, `lesson_key`, `lesson_title`, `unit_key`, `reason`,
`review_stage`, `stage_count`, `interval_days`, `due_at`, `due_in_days`, `variant_available`.

| `TryAgainPage` row (`Row`, try-again-page 62) | From |
| --- | --- |
| `title` (`q.title`) | **not in the proposed response.** Ask `be-review-queue` to add `question_title` (already public in `PublicQuestionResponse.title`); until then show `lesson_title` |
| `when` ("Today", "In 4 days", "Cleared") | `due_in_days` / state |
| `st` (step), "Step n of 5", `LADDER_STEPS` (`LI/lib/ladder-steps.ts`) | `review_stage + 1` of `stage_count` (4 on the backend ladder). The "How this list works" ladder (`LADDER`, 58) must be drawn from `stage_count` and the real intervals 2/4/7/14 (P2) |
| reason line (`why`, `TA_WHY`) | `reason` (from `last_resolution`): map `gave_up` → "You saw the working", incorrect/checkpoint → the checkpoint line, else the step line |
| "Start review" | The API has no cross-lesson review session. Start `createRetryReviewSession(lesson_key)` for the first due row's lesson, open `/islands/practice/<id>`, and on completion continue with the next lesson that has due rows. Same behaviour as `next_action.type === "retry_practice"` |
| `MAX_PER_DAY = 5` | not enforced by the API (the session serves every due question of the lesson) | 

Replace `TryAgainLog` with a `ReviewQueue` view model in `LI/api/review-queue.ts`
(`reviewRowsFromApi(rows, islands, today)`), passed to `TryAgainPage` as a new optional prop
`live?: { ready: Row[]; later: Row[]; cleared: Row[]; start(): void }`. `ReviewSession` is not needed
in live mode: a review paper is the same `PracticePaper` on a `retry_review` session (the session's
`mode` and each question's `selection_reason` drive the "why it is back" pill).

### 3.6 Seam and files

```ts
// LI/api/use-practice-session.ts
export interface PracticeLive {
  question: Question | null;          // questionFromApi(current.question, { hints, solution })
  position: number; total: number;    // current.position, session.question_count
  mode: "guided_practice" | "retry_review" | "checkpoint" | "mixed_practice";
  busy: boolean; error: string | null;
  parts: { correct: boolean | null; error: string | null }[];   // from the last AttemptResponse
  finished: boolean;                  // attempt.question_finished || solution shown
  solutionAvailable: boolean; hintStage: 0 | 1 | 2;
  check(answers: string[]): Promise<void>;
  hint(): Promise<void>; showSolution(): Promise<void>; next(): Promise<void>;
  summary: PracticeSessionSummary | null; completed: boolean;
}
// PracticePaperProps gains: live?: PracticeLive  (questions may then be [])
```

- Changes: `LI/screens/practice-paper.tsx` (a live branch in `check`, `clue`, `giveUp`, `nextQ` and
  the result; the JSX stays), `LI/api/use-practice-session.ts` (new), `LI/api/review-queue.ts` (new),
  `LI/screens/review/try-again-page.tsx` (`live` prop), `LI/screens/pages/practise-page.tsx` (maths
  review card from the queue; hide the recheck card), `LI/api/live-routes.ts` (review targets,
  `practise:`/`retry:`), new route `WEB/app/(learner)/islands/practice/[sessionId]/`, and adding
  `"try-again"` and `"practise"` to `LIVE_PAGES` only when their cards are live or hidden.
- Untouched: `retry-rules.ts`, `spaced-ladder.ts`, `review-data.ts`, `mixed-practice.ts`,
  `review-session.tsx`, `recheck-quiz.tsx` (preview-only until cutover), `subject-map.tsx`.
- Shared with others: `practise-page.tsx` (slices 7 and 10 own its English and GAT cards),
  `live-routes.ts`, `live-app.ts` (`reviewDue` already exists; add `review?: ReviewQueueLive`).

### 3.7 Backend dependencies

| Need | Branch | Blocking? |
| --- | --- | --- |
| Review queue rows (+ `question_title`) | `port/be-review-queue` | 3b yes; 3a no |
| Mixed "Practise again" | `port/be-mixed-practice` | no (hidden until it lands) |
| `protected: bool` on question payloads | `port/be-mixed-practice` (§6) | no (slice 9 tutor) |
| Cross-lesson review session, daily cap of 5 | not planned | no; see Q3-1 |
| Per-question results of a finished session | not planned (`§4` history is per session) | no; see 3.4 |

### 3.8 Tests

- Unit: `use-practice-session` with a fake `PracticeApi` (multi-part attempt, format error not
  counted, hint order, solution lock, 409 reload, completion), `reviewRowsFromApi`, and a test that
  `questionFromApi` output has no `canonical_answer`/`accepted_answers`.
- Journeys to mirror: `beta-journeys.spec.ts` (practice half), `sec3-entry-support-resume.spec.ts`
  (resume in a second browser; restored hint and unlocked Give up), `sec3-entry-spaced-review.spec.ts`
  (due review completed and rescheduled; survives sign-out).
- Marking guard: remove `screens/review/recheck-quiz.tsx`, `screens/review/review-data.ts` and
  `content/protected.ts`, `content/maths-bank.ts`, `content/sample-course.ts` only at cutover, when
  those preview-only modules leave the app build. Slice 3 itself adds no file to the list.

### 3.9 Product questions

- Q3-1: one "Start review" across lessons, capped at 5 a day (prototype) vs per-lesson retry sessions
  (API). Default: per-lesson sessions chained by the client, no daily cap, for the beta.
- Q3-2 (P2): ladder shown as "Step n of 4" with 2/4/7/14 days. Default: yes.
- Q3-3: recheck quiz (5 questions two weeks after a lesson). No backend. Default: hide for the beta.
- Q3-4: multi-part questions checked together, not part by part. Default: yes (server rule).
- Q3-5: mark-scheme stamps on right answers. Default: show marks only.

### 3.10 Order of work

3a: hook + tests → `live` branch in `practice-paper.tsx` → route → `liveRoute` for
`practise:`/`retry:` and `next_action` hrefs → journeys. 3b (after `be-review-queue`): adapter →
`try-again-page.tsx` → practise-page maths card → `LIVE_PAGES`.

## Slice 4: checkpoints

**Size:** M. Builds on slice 3a's `use-practice-session` hook (a checkpoint is a practice session in
`checkpoint` mode). Start after 3a's hook exists, or copy the hook interface and stub it.

### 4.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/checkpoint-screen.tsx` | `CheckpointScreen` (props 47-62) | none in the file |
| `LI/screens/checkpoint-rules.ts` | `CheckpointRun`, `markCheckpoint`, `demoRun` | preview-only after the port |
| `LI/screens/review/session-results.ts` | `CheckpointResult` (17-28), `checkpointResult` (31) | |
| `LI/screens/island-mastered.tsx` | Pass celebration; rendered by the checkpoint route | 15 (owned by slice 6) |
| `LI/screens/island-view.tsx:92-94` | checkpoint size and pass mark on the island card | from `LiveIsland.checkpoint.questions` and the API's `passing_percentage` |
| `LI/api/live-routes.ts` | `checkpointAnswer()` | |

### 4.2 How it works today

- `SubjectMap` keeps `cp`, `cpRuns` and `mastered` (subject-map 331-333). It gets both forms of the
  checkpoint from `content.checkpoint(island, attempt)` and passes all questions at once (674-698).
- `CheckpointRun` (`checkpoint-rules.ts:18-26`; `newRun` at 28) holds every answer (`ans[][]`) and `locked[]`. "Lock
  in answer" only locks locally; marking happens once at the end with `markCheckpoint(qs, run.ans)`
  (checkpoint-screen 151), which calls `checkAnswer`. Pass mark: `needToPass(n)` = 70% rounded up
  (`LI/content/course-summary.ts:17`).
- The result lists every question as right or wrong with its lesson (`lessonFor`), offers "Practise
  lesson N first", "Retake" (the other form, `onRetry`) and "See my answers" (stage `answers`, 195),
  which shows the correct answers and worked solutions from the bundled questions (213).
- A pass calls `onPassed(score)` → `IslandMastered` (671) → `sailOn` → `onCheckpointPassed` in the shell.
- Leaving keeps the run in the parent, so the island card says "Resume checkpoint".

### 4.3 API that replaces it

| Step | Endpoint | Helper | Existing caller |
| --- | --- | --- | --- |
| Start or resume | `POST /practice-sessions` `{ unit_key, mode: "checkpoint" }` | `createCheckpointSession(unitKey)` (`practice.ts`) | `WEB/components/progress-panel.tsx:56-110` (`startCheckpoint`, push to `/checkpoints/<id>`) |
| Question | `GET /practice-sessions/{id}/next` | `getNextQuestion` | `WEB/app/(learner)/checkpoints/[sessionId]/page.tsx` → `PracticePlayer` |
| Lock in | `POST /attempts` (one attempt, final) | `submitAttempt` | `practice-player.tsx:125-160` |
| Outcome | `GET /progress` → `checkpoints[]` (`state`, `last_percentage`, `passing_percentage`, `question_count`, `last_session_id`) | `getProgress` (`progress.ts:35`) | `progress-panel.tsx` |

Server rules (`API/practice_service.py:237-316`, `API/postgres_practice.py`): the checkpoint needs
every lesson of the unit `proficient` (`checkpoint_locked`, 409); a passed checkpoint cannot be
repeated (`checkpoint_already_passed`, 409); an active session is returned again by the create call;
the question count is fixed (`unit.checkpoint_question_count`); hints and give-up return 403
`checkpoint_support_locked`; every attempt finishes its question; `unlocked_hints` is always empty.
Pass or fail is decided by `checkpoint_passing_percentage` in the course's mastery policy
(`API/progress_service.py:291-301`), and missed questions are queued for review by the server
(journey: `sec3-entry-checkpoint-mastery.spec.ts` "a failed checkpoint keeps proficiency and queues
missed questions for spaced retry").

### 4.4 Mapping and mismatches

| Prototype | API | What to do |
| --- | --- | --- |
| All questions up front, `run.ans[][]`, `run.locked[]` | one question per `next`; an attempt cannot be changed | Live run: `n ← position - 1`, total ← `session.question_count`; "Lock in answer" = `submitAttempt`, then `next` |
| Marking at the end (`markCheckpoint`) | each `AttemptResponse.correct` is known at once | Keep the results hidden until the session is `completed`, then show the "Marking" step and the result (same pacing) |
| `result.right[]` for every question | only attempts made in this visit | After a resume, earlier rows are unknown: show the score from `PracticeSessionSummary.correct_count` of `question_count` and rows only for this visit |
| `pass` = `got >= needToPass(n)` | `checkpoints[].state === "passed"`; `passing_percentage` | Read the outcome from `GET /progress` after completion. Intro copy "Pass with X of N" = `ceil(N * passing_percentage / 100)` |
| `lessonFor(q)` | `question.primary_outcome` ∈ `CourseLessonMap.outcomes` | Build the lookup from the course map units in `liveIslands` (add `outcomes` to `LiveLesson`, shared with slice 1) |
| "See my answers" with correct answers and working | not available for checkpoints | Hide in live mode (protected form). Missed questions return in Review with full help |
| "Retake" serves the other form | create a new session after a fail; the server serves the configured pool | Button calls `createCheckpointSession` again |
| "Pass it for the demo" (115) and `demoRun` | none | Preview only |
| Leaving keeps the run | the session stays `active`; `checkpoints[].state === "in_progress"`, `last_session_id` | Island card "Resume checkpoint" from `LiveIsland.checkpoint.state === "in_progress"` (already in slice 1's type) |
| `onResult` → `recordCheckpointResult` (Try again and mastery logs) | server-side | Not called in live mode |
| `IslandMastered` score and "+100 XP" | score from the summary; XP from engagement (slice 11) | Pass `score`; hide the XP line until slice 11 |
| Ferry sail to the next island | the map is refetched | See Q-A |

Waiting and errors: disable "Lock in answer" while the attempt is sent; on failure keep the answer
and say "Could not save your answer. Try again." (the idempotency key makes a retry safe: reuse the
same key for the same answer). `question_not_current` → reload. Starting: map `checkpoint_locked`
and `checkpoint_already_passed` to a line on the island and stay on the map.

### 4.5 Seam and files

`CheckpointScreenProps` gains `live?: CheckpointLive`:

```ts
export interface CheckpointLive {
  practice: PracticeLive;                       // slice 3a hook in checkpoint mode
  outcome: { state: "passed" | "available" | "in_progress" | "locked"; lastPct: number | null; passingPct: number } | null;
  results: (boolean | null)[];                  // this visit; null = answered before a resume
  retake(): Promise<void>;
}
```

- Changes: `LI/screens/checkpoint-screen.tsx` (live branch for `lock`, the marking effect, the
  result rows, hide `answers`), `LI/api/use-checkpoint.ts` (new, wraps `use-practice-session` plus
  `getProgress`), `LI/api/live-routes.ts` (`checkpointAnswer` → start the session, then
  `/islands/checkpoints/<id>`; `next_action.href` for resume), new route
  `WEB/app/(learner)/islands/checkpoints/[sessionId]/` (renders `CheckpointScreen`, then
  `IslandMastered` on a pass, then back to `/islands`), `LI/screens/island-view.tsx:92-94`
  (size and pass mark from live data when present).
- Untouched: `checkpoint-rules.ts`, `session-results.ts`, `subject-map.tsx`.
- Shared: `LI/api/maths-map.ts` (`LiveLesson.outcomes`, `LiveIsland.checkpoint.passingPct`),
  `LI/api/use-practice-session.ts` (slice 3a), `island-view.tsx` (slice 6 also reads meters there).

### 4.6 Backend dependencies

None required. Optional later: a learner route for a finished checkpoint's per-question results
(would restore full result rows after a resume).

### 4.7 Tests

- Unit: `use-checkpoint` with a fake API (resume mid-way, fail then retake, pass, 409 codes);
  outcome-to-lesson lookup.
- Journeys to mirror: all four in `sec3-entry-checkpoint-mastery.spec.ts`;
  `sec3-entry-two-course-track.spec.ts` "a Secondary 2 lesson and checkpoint reach mastery and show
  on the progress page".
- Marking guard: `screens/checkpoint-screen.tsx` leaves the list once its `checkAnswer` call (213,
  the `answers` stage) is behind a preview-only branch that is split into a separate module, or at
  cutover.

### 4.8 Product questions

- Q4-1: "See my answers" after a checkpoint. Default: hide; missed questions come back in Review.
- Q4-2: results revealed only at the end although the server knows each one at once. Default: keep
  the end-of-paper reveal (exam conditions).
- Q-A (shared): the ferry sail and hornbill hop after returning from a route. Default for the beta:
  show `IslandMastered` on the checkpoint route, then return to the refreshed map without the sail.

### 4.9 Order of work

`use-checkpoint` + tests → live branch in `checkpoint-screen.tsx` → route with `IslandMastered` →
`liveRoute` → island card copy → journeys.

## Slice 5: readiness check (diagnostic)

**Size:** M. Independent of slices 2 to 4 except for `LI/api/content.ts` (`questionFromApi`).

### 5.1 Scope and markers

| File | Role | Markers cleared |
| --- | --- | --- |
| `LI/screens/start/readiness-check.tsx` | `ReadinessCheck` (props 25-45) | 23 |
| `LI/screens/start/check-flow.tsx` | Paper, review and marking steps (`CheckRun` 35-44, `submitRun` 61) | |
| `LI/screens/start/readiness-data.ts` | Forms, scoring (`scoreFirst` 96, `scoreFinal` 119), sample answers | 162 |
| `LI/screens/start/reports.tsx` | `FirstReport`, `CompareReport`, share props | |
| `LI/screens/pages/me/readiness-tab.tsx`, `me/data.ts:226` | Me > Readiness from `SAMPLE_READINESS` | 226 (with slice 6) |
| `LI/screens/pages/plan-page.tsx:43,45` | readiness state on the plan | with slice 6 |
| `LI/screens/start/short-check*.ts(x)` | guest short check | out of beta scope (19, 56, 106; store 5) |

### 5.2 How it works today

- The forms are bundled: `diagnostic = sample-diagnostic.json` (readiness-data 9, 37-39) with every
  answer. `CheckFlow` shows one question at a time with skip and a review step; answers live in
  `CheckRun.ans` (`string[][]`).
- "Submit" calls `submitRun(kind, run)` (check-flow 61-66), which marks in the browser with
  `scoreFirst`/`scoreFinal` → `groupsOf` → `marksGot` → `checkAnswer` (readiness-data 72-94), then a
  timed "marking" step shows `FirstReport` or `CompareReport`.
- The shell opens it as overlay `readiness` (shell route case `"readiness"`, line 339) with `check: readinessDone ? "final" :
  "first"` and tracks `readinessDone` in React state (222). `FirstVisit` (slice 1) also embeds the
  first check with `egg`.
- Diagrams come from `diagnosticAsset` (readiness-data 183) through `AssetContext` (check-flow 280).

### 5.3 API that replaces it

| Step | Endpoint | Helper (`WEB/lib/api/diagnostics.ts`) | Existing caller |
| --- | --- | --- | --- |
| What is next | `GET /diagnostics/next` → `DiagnosticNextResponse` (`status`: `content_pending`, `start`, `resume`, `baseline_complete`, `completed`) | `getNextDiagnostic` (20) | `WEB/components/diagnostic-landing.tsx` |
| Start | `POST /diagnostics/sessions` `{ expected_purpose }` + `Idempotency-Key` | `createDiagnosticSession(purpose)` (29) | `diagnostic-landing.tsx:65` |
| Load form and saved answers | `GET /diagnostics/sessions/{id}` → `DiagnosticSessionResponse` | `getDiagnosticSession` (44) | `WEB/components/diagnostic-player.tsx` |
| Autosave one question | `PUT …/responses/{position}` `{ answers }` + `Idempotency-Key` | `saveDiagnosticResponse(sessionId, position, answers)` (56) | `diagnostic-player.tsx:162` (debounced; leaving a question flushes) |
| Submit | `POST …/submit` → `DiagnosticResultResponse` | `submitDiagnosticSession` (75) | `diagnostic-player.tsx:205` |
| Result | `GET …/result` | `getDiagnosticResult` (87) | `WEB/components/diagnostic-result.tsx` |

Rules (`API/diagnostic_repository.py:208-270`): one baseline per learner; the endline opens only
when every enrolled course is mastered (`baseline_complete` until then); an already submitted
session redirects to its result (`diagnostic-player.tsx:99`).

### 5.4 Mapping and mismatches

`DiagnosticSessionResponse` → `CheckForm` + `CheckRun`:

| Prototype | From |
| --- | --- |
| `CheckForm.title`, `minutes`, `form_key` | `title`, `estimated_minutes`, `form_key` |
| `items[k]` (`CheckQuestion`) | `questionFromApi(items[k].question)`; `outcome ← items[k].outcome_code`; `group` is not sent (only the server scores): set `""` |
| `CheckRun.ans[k][j]` | `items[k].saved_answers` (object keyed by part position) → array by part order |
| `CheckRun.started`, `n` | `saved_at` present on any item; first item without `saved_answers` |
| kind `first` / `final` | `purpose` `baseline` / `endline` |
| `locked` final check | `next.status === "baseline_complete"` |

`DiagnosticResultResponse` → `ReadinessResult` (new `readinessFromApi(result, islands)` in
`LI/api/readiness.ts`):

| `ReadinessResult` | From | Note |
| --- | --- | --- |
| `got`, `max`, `pct`, `band` | `score`, `max_score`, `percentage`, `band` | same band values; scores can be fractional (item weights): round for display |
| `groups[]` (`g`, `got`, `max`, `pct`) | `topic_scores[]` (`topic_group_key`, `score`, `max_score`, `percentage`) | `topicLabel(g)` reads titles from the bundled file: take `topic_code`, `title`, `school_level` from the API instead |
| `groups[].wrong` (outcomes missed) | `topic_scores[].outcome_codes` filtered by `outcome_scores[].percentage < 100` | |
| `recs[]` | `recommendations[]` in `rank` order: `t ← { code: topic_code, level, title: topic_title }`, `isl ← LiveIsland.index` where `unitKey === unit_key`, `lk ←` index of `lesson_key`, `lesson ← lesson_title`, `pct`, `got`, `max` | server policy (`recommendation_policy_version`) replaces `recOf` |
| `start` | first recommendation with `school_level === "secondary_1"`, else rank 1 | same rule as `scoreFirst` 111-112 |
| `strengths` | `topic_scores` with `percentage >= 80` | the API's own `strengths` are outcome codes, not topics |

Mismatches:

- Scoring moves to the server: `submitRun` becomes `await submitDiagnosticSession`; keep the
  "marking" step while waiting; on failure return to the review step with "Could not send. Your
  answers are saved." A 409 for an already submitted session → load the result.
- Autosave: call `saveDiagnosticResponse` when the learner leaves a question (and debounced while
  typing), as `diagnostic-player.tsx` does. The intro already promises "saves as you go".
- `CompareReport` needs the baseline and the endline results. When `status === "completed"` the API
  returns only the endline id (`diagnostic_repository.py:249-256`); the baseline id is returned only
  while the endline is in progress (245). **Backend gap (S):** add `baseline_session_id` to
  `DiagnosticNextResponse`. Not blocking for the beta: the endline needs full course mastery.
- "Share with a parent" (`ShareSheet`, parent links) belongs to family accounts. Hide in live mode.
- `sampleAnswers`, `SAMPLE_FIRST_RIGHT` (162) and the short check stay preview-only.
- `egg` mode (first visit) is driven by slice 1's `first-visit.tsx`: agree who renders the check
  there (recommended: first visit links to `/islands/readiness` and returns).

### 5.5 Seam and files

`ReadinessCheckProps` gains `live?: ReadinessLive`:

```ts
export interface ReadinessLive {
  form: CheckForm; run: CheckRun;                  // built from the session
  save(position: number, answers: string[]): Promise<void>;
  submit(): Promise<ReadinessResult | FinalResult>;
  first?: ReadinessResult;                         // for the comparison
}
```

- Changes: `LI/screens/start/readiness-check.tsx` and `check-flow.tsx` (take the form from
  `live.form` instead of `formFor(kind)`; async submit; asset resolver from the session's question
  assets), `LI/screens/start/reports.tsx` (titles from the result, not `topicLabel`),
  `LI/api/readiness.ts` (new: `formFromApi`, `runFromApi`, `readinessFromApi`, `finalFromApi`),
  `LI/api/live-routes.ts` (`readiness`, `final-check` → `/islands/readiness`), new routes
  `WEB/app/(learner)/islands/readiness/page.tsx` (calls `getNextDiagnostic`, starts or resumes) and
  `…/readiness/[sessionId]/page.tsx`, `WEB/lib/server/learning-api.ts` (append `getServerDiagnosticNext`).
- Split `readiness-data.ts`: move the bundled forms and sample answers to
  `readiness-sample.ts` (preview only) so the scoring types and band helpers can stay importable
  without the JSON. This is what lets `screens/start/readiness-data.ts` leave the marking guard.
- Untouched: `short-check*.ts(x)`, `ob-parts.tsx`.
- Shared: `me/readiness-tab.tsx` and `plan-page.tsx` read the latest result (slice 6 uses
  `readinessFromApi`; export it from `LI/api/readiness.ts` and do not duplicate).

### 5.6 Backend dependencies

Optional `baseline_session_id` (above). No dependency on the four backend branches.

### 5.7 Tests

- Unit: `readinessFromApi` and `formFromApi` from typed fixtures (fractional scores, a learner with
  both levels, no Level 1 recommendation), autosave ordering, submit failure.
- Journeys to mirror: `sec3-entry-diagnostic.spec.ts` "a two-course learner completes one cross-year
  readiness check"; `sec3-entry-two-course-track.spec.ts` "the Secondary 1–2 readiness diagnostic can
  be started"; the onboarding step of `beta-journeys.spec.ts` (lands on `/diagnostics`).
- Marking guard: remove `screens/start/readiness-data.ts` after the split.

### 5.8 Product questions

- Q5-1: onboarding today sends a new learner to `/diagnostics` first (`onboardToSec1`). With the
  flag on, should it land on `/islands/readiness` or on the map with the check offered? Default:
  `/islands/readiness`, with "Do it later" going to the map.
- Q5-2: the report's "Share with a parent". Default: hidden until family accounts.
- Q5-3: final check comparison. Default: ship the first check only; show the locked card for the final.

### 5.9 Order of work

`api/readiness.ts` + tests → split `readiness-data.ts` → `live` prop in `check-flow.tsx` and
`readiness-check.tsx` → routes → `liveRoute` → journeys.

## Slice 6: Me, Plan, streak days and the moments

**Size:** L by file count, low risk. These are shell pages (`LIVE_PAGES`), not routes. Needs
`port/be-clock-preferences` and `port/be-progress-extensions` for some rows; the rest can start now.

### 6.1 Scope and markers

| File | Markers | Live source |
| --- | --- | --- |
| `LI/screens/pages/me/data.ts` | 14, 15, 17, 18, 19 | profile and preferences (below) |
| | 30, 31, 46 (wardrobe, badges) | none (P4): hide |
| | 90, 91, 93, 95, 119 (`mathsData`) | `GET /progress`, `/learning-home` |
| | 190, 199, 202 (English, GAT samples) | slices 7 and 10 |
| | 210 (`WEEK_SAMPLE` minutes by subject) | none: hide (Q6-2) |
| | 226 (`SAMPLE_READINESS`) | slice 5 `readinessFromApi` |
| `LI/screens/pages/plan-page.tsx` | 37, 39, 41, 43, 45, 47, 49 | table in 6.4 |
| `LI/screens/pages/plan/plan-rules.ts` | 56 (English titles) | slice 7 |
| `LI/screens/pages/streak-page.tsx` | 25 | clock + practice days; 27, 30 hidden (P4) |
| `LI/components/calm-app/calm-ui.tsx` | 178, 230 (`weekFromStreak`, `useWeek`) | practice days |
| `LI/screens/island-mastered.tsx` | 15 (`BADGE_RARITY`) | none: remove the line in live mode |
| `LI/screens/misc/celebration.tsx` | 26 (`LEVEL_XP`, `STREAK`, `NEW_BADGE`) | engagement (slice 11): make them props |
| `LI/screens/misc/state-screen.tsx` | 58, 59, 60, 62 | player stage, `live.streakDays`, session summary, `ApiRequestError.requestId` |
| `LI/lib/mastery.ts` | 3, 120 | P3 mapping (6.5) |
| `LI/screens/subject-map.tsx` | 207 | P3 mapping (shared with slice 1) |

### 6.2 How it works today

Every page gets `PageProps` (`LI/screens/pages/types.ts:8-21`): `map`, `progress: MapProgress`,
`subject`, `stage`, `onNavigate`, `onAction`, `mastery`. Pages derive everything from the small
`MapProgress` with sample functions: `mathsData(progress, player)` (`me/data.ts:102-141`) invents
lesson rows, checkpoint rows and the next action; `plan-page.tsx:200-217` builds `PlanInput` from
`progress` plus the `SAMPLE_*` constants (38-50); the streak page draws a fixed October
(`STREAK_MONTH`, 26); `useWeek` (`calm-ui.tsx:231`) fakes the week from the streak. The study plan
(`SavedPlan`: days, mix, set) lives in `studentStore` (`LI/student-store.ts`, `setPlan`).

### 6.3 API and existing callers

| Data | Endpoint | Helper | Existing caller |
| --- | --- | --- | --- |
| Lesson and checkpoint rows, retries | `GET /progress` → `ProgressResponse` | `getProgress` (`progress.ts:35`), `getServerProgress` (`learning-api.ts:108`) | `WEB/components/progress-panel.tsx`, `WEB/beta-kit/live/live-progress-view.tsx:212` |
| Next action, retry counts | `GET /learning-home` | `getServerLearningHome` | slice 1 already fetches it |
| Email, name, track | `GET /me` → `profile` | `getServerLearner` | slice 1 `LI/api/profile.ts` |
| Hornbill name, test month, look | `GET /me` → `preferences`, `PATCH /me/preferences` | new (branch `port/be-clock-preferences`) | |
| Server date | `clock.local_date` on `/me` and `/learning-home` | same branch | replaces `pilotDay()` in `islands/page.tsx` |
| Practice days | `GET /progress/practice-days?from=&to=` | new (branch `port/be-progress-extensions`) | |
| Lesson history | `GET /progress/lessons/{lesson_key}/history` | same branch | |
| Readiness summary | `GET /diagnostics/next` + `…/result` | slice 5 | |
| Question reports count | `GET /question-reports` | add `listQuestionReports` to `question-reports.ts` (slice 9 owns the page) | |

### 6.4 Mapping

`mathsDataFromApi(progress, home, islands): MathsData` in `LI/api/progress.ts`. The prototype types
were modelled on the API, so most fields map one to one:

| `LessonRow` (`me/data.ts:72-75`) | `LessonProgressResponse` |
| --- | --- |
| `island`, `k` | `LiveIsland`/`LiveLesson` lookup by `lesson_key` |
| `position`, `title` | `position`, `lesson_title` |
| `state` | `state` (same five values) |
| `unlocked` | `unlocked` |
| `hasContent` | `LiveLesson.available` |
| `questionCount`, `resolved`, `correct`, `gaveUp`, `retry` | `question_count`, `resolved_count`, `correct_count`, `gave_up_count`, `retry_question_count` |
| `pct` | `eventual_correct_percentage` |

| `CheckpointRow` (76) | `CheckpointProgressResponse` |
| --- | --- |
| `island` | lookup by `unit_key` |
| `state` | `state` (same four values) |
| `questionCount`, `lastPct` | `question_count`, `last_percentage` |
| `hasQuestions` | `question_count > 0` |

| `MathsData` | From |
| --- | --- |
| `first` | no lesson with `state !== "not_started"` |
| `tally` | `mathsTally(live.progress.maths)` (unchanged) |
| `retryTotal`, `scheduled` | `unresolved_retry_count`, `scheduled_retry_count` |
| `nextDue` | `next_retry_due_at` vs the server date → "today", "tomorrow", "in n days" (`nextBack`, `student-store.ts`) |
| `next` (`NextAction`, 77-80) | `next_action`: `retry_practice`, `continue_lesson`, `start_lesson`, `start_checkpoint`, `resume_checkpoint`, `course_complete` map directly; `resume_practice` → `continue_lesson`; `content_pending` → `start_lesson` with the pending line. Use the API's `title` and `description`, or rebuild the prototype copy from the keys |

Me page constants: `GOOGLE_EMAIL ← profile.email`; `HORNBILL_NAME ← preferences.hornbill_name`
(default `DEFAULT_HORNBILL_NAME` in `LI/api/profile.ts:13`); `SELECTION_TEST ←
preferences.test_month` (`"2027-04"` ↔ "April 2027", `"unsure"` ↔ "Not sure yet";
`LI/lib/dates.ts` `TEST_MONTHS`); `QUESTION_REPORTS_SENT ←` report count; `PARENT_LINKS_LINE`
hidden. Settings writes (`studentStore.setTestMonth`, hornbill name, look) call
`PATCH /me/preferences` and then update the store.

`PlanInput` (`plan/plan-rules.ts:85-110`; built at `plan-page.tsx:200`):

| Field | From |
| --- | --- |
| `island`, `lessonsDone` | `live.progress.maths` |
| `englishModule`, `englishLesson`, `gatDailyDone`, `gatDailyGot` | slices 7 and 10; until then the empty values slice 1 passes |
| `days`, `mix`, `test` | the saved plan (Q6-1) and `preferences.test_month` |
| `home` (`SAMPLE_HOME`, 38) | `"first"` when `MathsData.first`; `"done"` when today is a practice day and nothing is due; `"back"` when the last practice day is 4 or more days ago; else `"normal"` |
| `currentLessonState` (40) | `state` of the lesson in `next_action.lesson_key` |
| `reviewed` | `live.reviewDue === 0` and a review was completed today (review queue `cleared`/rescheduled today; else false) |
| `mixedDone` | false until `be-mixed-practice` |
| `recheckLessons` (42) | `null` (no recheck in the beta, Q3-3) |
| `finalCheckOpen` (46) | `diagnostics next`: `status === "start" && purpose === "endline"` |
| `readiness` (44) | none → `{ state: "none" }`; baseline done → band from the result |

Streak page and week row: `STREAK_MONTH` ← `{ name, days, lead, today }` computed from
`clock.local_date`; done days ← `practice-days` for the month; `FREEZE_USED_ON` and
`STREAK_MILESTONES` hidden (P4). `useWeek(todayDone)` reads a `PracticeDaysContext` (new, in
`calm-ui.tsx`) and falls back to `weekFromStreak`; its call sites in `practice-paper.tsx` and
`checkpoint-screen.tsx` do not change.

State screens: `SAMPLE_STAGE` ← `stageForLevel(player.level)`; `SAMPLE_STREAK_DAYS` ←
`live.streakDays`; `SAMPLE_ANSWERED` ← `PracticeSessionSummary.resolved_count`; `REQUEST_ID` ←
`ApiRequestError.requestId` (`WEB/lib/api/errors.ts:13-23`). Pass them as props with the samples as
defaults.

### 6.5 Progress words (P3)

Add `masteryFromState(state): Mastery` to `LI/lib/mastery.ts` and use it wherever
`masteryAt(spot, i, k, log)` or `sampleMastery` feeds a meter in live mode
(`subject-map.tsx:766,794`, `me/progress-tab.tsx`): `not_started` → level 0; `in_progress` and
`practice_completed` → 1 ("Started"); `proficient` → 3 ("Learned"); `mastered` → 4 ("Mastered").
`LEVEL_WORDS` (31) already shows these three words. `slipFrom`, `spaced` and the star rules have no
backend source: leave them unset. If `port/be-progress-extensions` ships `progress_word`, read it
instead of mapping in the client.

### 6.6 Seam and files

Extend `LiveApp` (`LI/live-app.ts`, owned by the orchestrator: propose, do not edit in parallel)
with one optional object the pages read through a context:

```ts
export interface LiveData {
  maths?: MathsData;                    // mathsDataFromApi
  profile?: { email: string; hornbillName: string; testMonth: string };
  readiness?: { band: Band; got: number; max: number; groups: ReadyGroup[] } | null;
  practiceDays?: ReadonlySet<string>;   // local dates, YYYY-MM-DD
  today: string;                        // clock.local_date
  savePreferences?(p: Partial<{ hornbillName: string; testMonth: string; look: Look }>): Promise<void>;
}
// LI/api/live-data.tsx: LiveDataContext + useLiveData(); pages call
// const md = useLiveData()?.maths ?? mathsData(progress, player);
```

- Changes: `me/data.ts` (hooks beside the sample constants; samples stay as fallbacks),
  `me/profile-tab.tsx:33`, `me/progress-tab.tsx:215,460`, `me/readiness-tab.tsx:66`,
  `me/settings-tab.tsx:49-105`, `plan-page.tsx:200-217`, `streak-page.tsx`, `calm-ui.tsx:226-236`,
  `island-mastered.tsx:15`, `misc/celebration.tsx:26-30`, `misc/state-screen.tsx:58-62`,
  `lib/mastery.ts`, `LI/api/progress.ts` (new), `LI/api/live-data.tsx` (new),
  `LI/api/live-routes.ts` (`LIVE_PAGES` gains `"me"`, `"plan"`, `"streak"`; `PAGE_HREF.me` and the
  `progress` target removed), `WEB/app/(learner)/islands/page.tsx` and `islands-app.tsx` (fetch
  `/progress` and pass `LiveData`; slice 1 files).
- Hidden in live mode until their slices: Badges and League tabs (slice 11, P4), English and GAT
  panels of the progress tab (slices 7, 10), the wardrobe unlock rows, "This week" minutes.
- Shared: `plan-page.tsx` and `me/progress-tab.tsx` (slices 7 and 10 fill their English and GAT
  parts), `calm-ui.tsx` (week row used by slices 3 and 4 screens, read-only for them),
  `island-mastered.tsx` (rendered by slice 4), `live-app.ts`, `islands-app.tsx`.

### 6.7 Backend dependencies

| Need | Branch | Without it |
| --- | --- | --- |
| `clock.local_date` | `port/be-clock-preferences` | keep `pilotDay()` |
| `preferences` (hornbill name, test month, look) and `PATCH` | `port/be-clock-preferences` | read-only defaults; settings rows disabled |
| `practice-days` | `port/be-progress-extensions` | week row and calendar fall back to the streak |
| Lesson history (`lib/mastery.ts:120`) | `port/be-progress-extensions` | not shown (P3 mapping needs no history) |
| Saved study plan (days, mix) | not planned | Q6-1 |
| Minutes per subject this week | not planned | hidden (Q6-2) |
| Badges, wardrobe unlocks, freezes, milestones | after beta (P4) | hidden |

### 6.8 Tests

- Unit: `mathsDataFromApi` from the typed progress fixture (every lesson state, a failed checkpoint
  with `last_percentage`, `content_pending`, two courses); `masteryFromState`; month and week
  builders at the Jakarta day boundary; `PlanInput` builder.
- Journeys to mirror: the progress assertions in `sec3-entry-checkpoint-mastery.spec.ts` and
  `sec3-entry-two-course-track.spec.ts` ("…show on the progress page"); `beta-journeys.spec.ts`
  "a second student cannot see the first student's progress" (with the flag on, on Me > Progress).
- Marking guard: `screens/pages/me/data.ts` matches only through its English sample data
  (slice 7); nothing to remove in slice 6.

### 6.9 Product questions

- Q6-1: where the study plan (days per week, subject mix) is saved. Default: `localStorage` keyed by
  learner id for the beta; add a `study_plan` field to `learner_preferences` afterwards.
- Q6-2: "This week" minutes by subject need time-on-task tracking. Default: hide.
- Q6-3 (P3): three progress words from lesson states; five-level meter later. Default: yes.
- Q6-4 (P4): Badges, wardrobe unlocks, streak freezes and milestones. Default: hidden for the beta.

### 6.10 Order of work

`api/progress.ts` + tests → `live-data.tsx` → Me > Progress and Profile → Settings (after
`be-clock-preferences`) → Plan → streak and week row (after `be-progress-extensions`) → state
screens and celebration props → `LIVE_PAGES`.

## Shared files and collisions

| File | 2 | 3 | 4 | 5 | 6 | Rule |
| --- | :-: | :-: | :-: | :-: | :-: | --- |
| `LI/content/types.ts` | ✎ | r | r | r | | Slice 2 makes the one type change (0.3) first; others only read |
| `LI/api/content.ts` (new) | ✎ | r | r | r | | Slice 2 owns it; merge before 3, 4, 5 start coding against it |
| `LI/api/use-practice-session.ts` (new) | | ✎ | r | | | Slice 3a owns it; slice 4 wraps it |
| `LI/api/live-routes.ts` | ✎ | ✎ | ✎ | ✎ | ✎ | Each slice edits only its own function or map entries; expect trivial merges |
| `LI/api/maths-map.ts` | | | ✎ | r | r | Slice 4 adds `LiveLesson.outcomes` and `passingPct`; agree with the orchestrator |
| `LI/live-app.ts`, `islands/page.tsx`, `islands-app.tsx` | | ✎ | | | ✎ | Orchestrator-owned. Slices 3b and 6 hand the orchestrator a patch (`review`, `LiveData`) |
| `WEB/lib/server/learning-api.ts` | ✎ | | | ✎ | ✎ | Append-only, one function each |
| `LI/screens/pages/practise-page.tsx` | | ✎ | | | | Also slices 7 and 10 (English, GAT cards) |
| `LI/screens/pages/plan-page.tsx`, `me/progress-tab.tsx`, `me/data.ts` | | | | r | ✎ | Also slices 7 and 10; slice 5 exports the readiness adapter that slice 6 reads |
| `LI/screens/island-view.tsx` | | | ✎ | | ✎ | 4: checkpoint card copy (92-94); 6: meters. Different lines |
| `LI/screens/island-mastered.tsx` | | | r | | ✎ | 4 renders it; 6 edits line 15 |
| `LI/components/calm-app/calm-ui.tsx` | | r | r | | ✎ | Only slice 6 edits (`useWeek`) |
| `LI/lib/mastery.ts`, `subject-map.tsx:207,766,794` | | | | | ✎ | Slice 6 with the orchestrator (slice 1 owns `subject-map.tsx`) |
| `LI/marking-guard.test.ts` | | | ✎ | ✎ | | One-line removals; rebase conflicts are trivial |
| `apps/web/e2e/*`, `services/learning_api/scripts/seed_e2e.py` | ✎ | ✎ | ✎ | ✎ | ✎ | One new spec file and one seeded learner per slice (the serial journeys share one database) |

✎ = edits, r = reads.

## Recommended split into parallel agents

1. **First, alone (short):** the slice 2 agent lands `LI/content/types.ts` + `LI/api/content.ts`
   with tests. Everything else imports it.
2. **Then in parallel (four agents):**
   - A: slice 2 lesson route.
   - B: slice 3a practice hook, paper and route.
   - C: slice 5 readiness.
   - D: slice 6 pages that need no new backend (Me > Progress, Profile, Plan, state screens).
3. **After B's hook merges:** slice 4 checkpoints (one agent).
4. **After the backend branches merge:** slice 3b review queue (`be-review-queue`); slice 6
   settings, streak calendar and week row (`be-clock-preferences`, `be-progress-extensions`); mixed
   practice (`be-mixed-practice`).

Slices 2, 3a, 5 and 6 touch disjoint screen files. The only common edits are small, separate hunks
in `live-routes.ts`, `learning-api.ts` and the e2e seed.

## Product questions that block work

| # | Question | Blocks | Default |
| --- | --- | --- | --- |
| Q-A | Lesson, practice, checkpoint and readiness as routes, losing the in-map hop and sail on return | 2, 3, 4, 5 | Routes; `IslandMastered` on the checkpoint route; no sail for the beta |
| Q3-4 | Multi-part questions checked together (server rule) instead of part by part | 3a | Yes |
| Q3-1 | Review started per lesson, no cap of 5 a day | 3b | Yes for the beta |
| Q3-2 | Ladder shown as 4 steps at 2/4/7/14 days (P2) | 3b | Yes |
| Q3-3 | Recheck quiz hidden | 3b, 6 | Hidden |
| Q4-1 | No "See my answers" after a checkpoint | 4 | Hidden |
| Q5-1 | New learners land on `/islands/readiness` after onboarding | 5 | Yes, with "Do it later" |
| Q6-1 | Study plan saved in the browser for the beta | 6 | Yes |
| Q6-3 | Three progress words from lesson states (P3) | 6 | Yes |
| Q6-4 | Badges, wardrobe unlocks, freezes, milestones hidden (P4) | 6 | Hidden |

Small additions to ask of the backend branches: `question_title` on review-queue rows
(`be-review-queue`); `baseline_session_id` on `DiagnosticNextResponse` (not urgent); optionally
`progress_word` (`be-progress-extensions`) and mark-scheme labels on a correct attempt.
