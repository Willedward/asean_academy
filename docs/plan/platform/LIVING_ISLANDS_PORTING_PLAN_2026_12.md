# Living Islands porting plan

Drafted 2 December 2026, Asia/Singapore, from Alvaro's
[PR #714](https://github.com/Willedward/asean_academy/pull/714) (`living-islands-next/`, version 5)
and the rehearsal candidate's API (`services/learning_api/openapi.json`, 123 endpoints).
William decided on 2 December that the beta uses the new UI.

## What porting means

The prototype is a complete student and parent experience running on sample data in its own preview
tool. Porting moves those screens into the real web app (`apps/web`) and connects them to the real
API: Google sign-in, saved progress, server marking and reviewed content. The staff admin area
(content review, users, invitations, operations) stays as it is.

The prototype marks 170 places that need the API (`// NEW`, listed in its `HANDOVER.md` appendix).
They fall into three groups:

| Group | Markers (approx.) | Meaning |
| --- | ---: | --- |
| A. The API already has it | ~75 | Change the screen to read and write the existing endpoint |
| B. The API has part of it | ~35 | Extend an existing endpoint or add a small one |
| C. New backend product | ~60 | A new feature with its own data, rules and often a human decision |

About 105 markers are needed for the beta; most of group C (about 65 markers) can wait.

## Content review and the port run in parallel

The port does not wait for content review. Screens show whatever content the API serves:

- Staging and tests use draft content, so every screen can be built and tested now.
- Learners only see published content. Approving a batch and publishing it makes it appear in
  the new UI with no code change.
- Fixes such as PR #713 reach the new UI automatically, because questions come from the API.

The prototype's bundled copies (`content/maths-bank.json`, `english-course.json`,
`sample-course.json`, `review/reserve-questions.json`) are removed during the port. They contain
every answer and would go out of date. What the beta can offer depends on how much is reviewed and
published by launch. That is a scope decision (checklist step 3), not a porting task.

## Decisions needed before building

These change what gets built. Each has a recommended default for the beta.

| # | Question | Prototype assumes | API today | Recommended for the beta |
| --- | --- | --- | --- | --- |
| P1 | Who signs up | Parent-first family account, child account, consent records, guest "short check" before sign-up | Invitation code plus the learner's Google account | Keep invitation plus Google for the beta. Restyle sign-in and first visit with the new screens. Build family accounts with the step 4 consent decisions |
| P2 | Review schedule | 1, 3, 7, 16, 35 days; each comeback is a new version of the question | 2, 4, 7, 14 days (`retry_policy.py`); retries already serve a different reserve question on the same skill (`retry_origin_question_id`) | Keep the backend schedule for maths. Show its real step and due date. The 1/3/7/16/35 ladder can be used for English words, which have no schedule yet |
| P3 | Progress words | Five mastery levels; Started / Learned / Mastered | Lesson states `not_started` to `proficient`/`mastered` | Map the existing states to the three words. Add the five levels later |
| P4 | Engagement extras | Quests, streak calendar with freezes, milestones, word chest, groups with cheers | Test-mode XP, streak and league standings | Ship streak and league (with step 6 approval). Defer quests, freezes, milestones and groups |
| P5 | Maths full mock | Timed maths mock | English mocks exist; no maths mock | Decide with the step 3 scope. If kept, the server must hold the deadline |
| P6 | Human tutoring | Tutor accounts, session packs, bookings, Zoom links, homework | None (the API's tutor is the AI tutor) | Out of beta scope. The AI tutor panel is in scope |

## Phase 0: foundation (front end only)

Goal: the new screens run inside `apps/web` on the existing build, lint and test setup, still on
sample data.

1. Move `living-islands-next/apps/web/src/living-islands/` into `apps/web/src/`. Swap the preview
   shims for real `next/link`, `next/image`, `@/beta-kit` and `@/lib` (handover section 5).
2. Styles, tokens and fonts: import `@/living-islands/index.css` once, add the two colour tokens to
   the beta-kit theme, and load Fraunces and Figtree with `next/font`.
3. Turn each preview layer into a route, using the split points in `preview/lazy-layers.tsx`.
   The student app replaces the current `/learn` screens; staff `/admin` is unchanged.
4. **Safety fix (F-024):** create the stores for each signed-in student in a React context and set
   "today" from the server in the browser only. As written, the stores are shared module singletons
   that could leak one family's data to another on a Next.js server.
5. Fix the 61 ESLint errors that `eslint-config-next` enforces. Keep the prototype's own tests
   passing under the repo's Vitest setup.
6. Move the music files to `public/` and keep pages within the 350 kB map budget
   (`PERFORMANCE.md`).

## Phase 1: beta core on existing endpoints (group A)

Goal: a beta learner can sign in, take the diagnostic, learn and practise Maths and English, write
an essay, use the AI tutor and see progress, all on real data.

| Area | Prototype files | Existing endpoints |
| --- | --- | --- |
| Profile and "today" | `api-types.ts`, `student-store.ts`, `sample-player.ts`, `lib/dates.ts`, `screens/start/first-visit.tsx` | `GET /me`, `GET /learning-home` |
| Maths map, lessons and Me page | `map-builder.ts`, `screens/subject-map.tsx`, `pages/me/data.ts`, `pages/plan-page.tsx`, `pages/plan/plan-rules.ts` | `GET /courses`, `GET /courses/{key}/map`, `GET /lessons/{key}`, lesson start, section progress, active recall, completion, `GET /progress` |
| Maths practice and checkpoints | `screens/practice-paper.tsx`, practice screens | `POST /practice-sessions`, next, hints, give up, `POST /attempts`. **Remove browser marking (F-02)**: the server marks |
| Readiness check (diagnostic) | `screens/start/readiness-check.tsx`, `readiness-data.ts` | `GET /diagnostics/next`, diagnostic sessions, responses, submit, result |
| English course, lessons, practice, checkpoints, diagnostic | `screens/english/*`, `lib/english-course.ts`, `plan-rules.ts:56` | `/english/course-map`, lessons, practice and checkpoint sessions, diagnostic sessions, `/english/progress` |
| English mocks | `screens/mocks/english-mock.tsx` | `GET /english/mocks`, `POST /english/mock-sessions` |
| Essay writing and feedback | `screens/english/essay-*` | Essay prompts, drafts, pre-submit, submissions, self-review, marking jobs, feedback report, allowance |
| AI tutor panel | `screens/tutor-panel.tsx`, `tutor-source.ts` | `/tutor/sessions` and messages. The panel's "no tutor in checks, mocks or checkpoints" rule matches the backend |
| Report a problem | `screens/misc/report.tsx` | `GET/POST /question-reports` |
| GAT | `screens/gat/*` | `/test/gat/*` today. Production publication and learner access are separate GAT work in the roadmap |
| League and streak | `screens/league/*`, `calm-ui.tsx` streak, `pages/streak-page.tsx` | `/test/engagement/*` today. Production delivery waits for step 6 rules |

Replace the 32 browser journeys for the student screens as each area moves, so the release gate
keeps covering sign-in, diagnostic, lesson, practice, English, essay, tutor, GAT and league.

## Phase 2: beta extensions (group B)

| Need | Prototype files | Work |
| --- | --- | --- |
| List of questions due for review ("Try again") with reason and step | `review/retry-rules.ts`, `spaced-ladder.ts`, `try-again-page.tsx`, `pages/practise-page.tsx:57,70` | The API has counts and the next due date only. Add a learner review-queue endpoint over the existing retry records |
| Attempt history per lesson | `lib/mastery.ts:120` | Add a lesson history route. "Right in the end" % (`eventual_correct_percentage`) and the last checkpoint score (`last_percentage`) already exist, so `pages/me/data.ts:90-95` moves to group A |
| Practice days calendar | `calm-ui.tsx:178,230`, `streak-page.tsx` | Derive from attempt dates or engagement days |
| Hornbill name, league nickname and avatar | `pages/me/data.ts:14`, `league-store.ts` | Add learner profile fields with the safe lists from `league-rules.ts` |
| Mixed "Practise again" sessions across finished lessons | `content/types.ts:89`, `practice-paper.tsx:76`, `review/mixed-practice.ts` | Add a practice session type drawing from several lessons |
| Reserved (protected) questions | `content/protected.ts` | Use the bank's existing pool/role metadata instead of the copied list |
| Island mastered and celebration numbers | `island-mastered.tsx`, `misc/celebration.tsx`, `misc/state-screen.tsx` | Derive from progress |

## Phase 3: after the beta or for the paid pilot (group C)

| Feature | Markers | Depends on |
| --- | ---: | --- |
| Family accounts: parent sign-up, child account, consent, parent dashboard and monthly report (`signup/*`, `parent/*`, `plan-lock.tsx`) | ~32 | Step 4 safeguarding and consent decisions (P1) |
| Guest short check joined at sign-up (`start/short-check*`) | ~4 | Family accounts |
| Waitlist on the landing page (`misc/interest-page.tsx`, `WaitlistRequest`) | ~10 | Contract, consent storage and rate limits (handover section 7). Build earlier if recruitment (step 8) uses the landing page |
| Billing and plans (`billing/*`, `signup/parent-billing.tsx`) | ~5 | Step 7 collector and commercial terms; paid pilot only |
| Groups and cheers (`group/*`) | 8 | Parent approval as consent; P4 |
| Quests, monthly challenge, streak freezes and milestones (`quests-page.tsx`, `streak-page.tsx`) | ~6 | Step 6 reward rules; P4 |
| English word chest and word ladder (`lib/words.ts`, `practise-page.tsx:85`) | ~2 | English route decision (step 3) |
| Maths full mock with a server-held deadline (`mocks/maths-mock*`, `lib/countdown.ts`) | ~3 | P5 |
| Human tutoring (`tutoring/*`) | 11 | P6; a separate business decision |

The backend design for groups B and C is in [Backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md).

## Order of work

1. Record decisions P1–P6 (William, with Alvaro on the product points).
2. Phase 0, then build one complete slice first: sign-in → maths map → lesson → practice →
   progress on real data. Use this slice to re-estimate the rest from measured effort.
3. Remaining Phase 1 areas in this order: diagnostic, English, essay, AI tutor, GAT, league and streak.
4. Phase 2 items as their screens are ported.
5. Hosted acceptance on the new UI (checklist step 11), then the founder alpha (step 12).
6. Phase 3 by dependency, after the beta or before the paid pilot.

## Size and risk

Rough engineering size for the beta (Phases 0–2), assuming coding agents with William checking:
Phase 0 about 3–5 working days, Phase 1 about 8–12 days, Phase 2 about 5–8 days. That totals about
4–5 weeks before hosted acceptance. These estimates are not measured; re-estimate after the first
slice. That puts the late December beta at risk even with no other engineering. The main
alternatives are to narrow the beta (for example Maths, English and the tutor first, with GAT and
league following) or to move the date.

Main risks:

- The shared-store leak (F-024) and browser marking (F-02) must be fixed before any real learner
  uses the new UI.
- The prototype's review schedule and progress words differ from the backend (P2, P3). Showing
  one rule while the server applies another would confuse learners and parents.
- The browser journeys protect the release gate. Replacing them is part of the port, not an
  optional extra.
- Alvaro's open questions (handover section 7 and `questions/for-william.md`) need answers to avoid
  rework.
