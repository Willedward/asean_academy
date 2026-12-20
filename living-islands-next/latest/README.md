# Living Islands: the newest screens (16 Dec 2026)

This folder holds Alvaro's newest version of the app's screens, with sample data. Nothing in the app imports it, so it changes nothing that is live. Copy screens across one at a time, or tell Alvaro which you want as a separate pull request.

It is separate from `apps/web/src/living-islands/` because that copy is now wired to real data. 128 files exist in both and differ, so copying over it would break the live version.

## See it

```bash
cd living-islands-next/latest/preview
npm ci
npm run verify     # type check, tests, build
open dist/living-islands-next.html
```

Use **Jump to a screen** at the top (the Demo menu). Screenshots of the two newest parts are in `screenshots/`. The code guide is `apps/web/src/living-islands/HANDOVER.md`; its section 0 lists what changed and its last section lists every place that needs the API (`// NEW`).

## Screen map

Paths are inside `apps/web/src/living-islands/`. "Demo" is the group in the Jump to menu.

| Screen | Files | Demo | Needs from the backend |
|---|---|---|---|
| **AI essay feedback** (student): comments on the essay, where my essay is, checks failed, safety message, check the photo text, rewrite, error log | `screens/english/essay-review-*`, `essay-screens.tsx`, `screens/mocks/essay-checkpoint.tsx` | Essay feedback (AI) | Your essay feedback API and its states; "this comment looks wrong" reports; photo to text |
| **Essay monitor** (admin): automatic checks, held back, safety check, release gate | `screens/essay-review/essay-monitor.tsx` | Essay feedback (AI) | Attempt log, weekly sample run, the on/off state, gate results |
| **Landing page, Version 4** (English and Bahasa), with light animations (20 Dec: scroll reveal, floating hero cards, count-ups, two tiny demo loops; all off under reduced motion and Lite mode; one button style; the phone join button floats) | `screens/misc/interest-page.tsx`, `screens/misc/interest/sections-v4.tsx`, `landing-css.ts`, `landing-motion.ts` | Interest page | The waitlist route (`onJoin`); real values for the dashed placeholder chips |
| **Welcome questions** | `screens/start/first-visit.tsx`, `welcome-*` | Start over | Save the answers |
| **Application helper** (parent, and the child's part) | `screens/application/` | Application helper | Save ticks and the child's best 5 |
| **Can my child apply?, test day, waiting and the result** | `screens/season/` | Applying and test day; After the test | The family's reported result |
| **After your mock** | `screens/after-mock/` | After a mock, and mistakes | Mock results by topic, practice sets |
| **Why I miss questions** | `screens/review/mistake*` | After a mock, and mistakes | Save the tapped reason |
| **Mock day on paper** | `screens/mock-day/` | Mock day on paper | Save the typed answers and marks |
| **Weekly live hour** | `screens/live-hour/` | Live hour | Dates, links, recordings choice |
| **Interview practice** | `screens/interview/` | Interview practice | Nothing: recordings stay on the device |
| **Needs a hello** (team) | `screens/team/` | NextScholar team | Last activity per student |
| **Mentor page** | `screens/tutoring/mentors.tsx` | Tutoring | Real mentors (these are samples) |
| **English lessons, rebuilt** | `content/english-lessons-v2.ts`, `screens/english/writing-task.tsx`, `lib/writing-check.ts` | English progress | Content review, then import |
| **GAT lessons, Pattern guide, Spot the pattern** | `screens/gat/`, `lib/gat-notes.ts` | GAT | Progress per lesson |
| **Calmer, more grown-up look** | `components/calm/`, `components/calm-app/`, `look.css` | every screen | Nothing |

## Where this disagrees with what is in the repo

Nothing here was settled by overwriting. Each one needs a choice.

1. **GAT choices.** The repo's bank has 5 choices and 19 question types. These screens use 4 choices and mostly 3 by 3 grids, based on what one recent candidate reported. MOE doesn't publish the format.
2. **Essay feedback and people.** These screens have no person in the loop. The repo's essay docs still plan for human follow-up after release (a random 5% check of beta feedback, appeals, safeguarding).
3. **A worrying essay.** The student gets a kind message and the essay is not sent to the AI, but nobody is told. Suggestion: one named adult gets an alert the same day.
4. **Welcome.** The repo has a four-card tour. This has a short set of questions instead.
5. **Admin look.** The essay monitor uses the older admin style. Keep the repo's newer admin shell and move only the content in.
6. **Maths content.** `content/maths-bank.json` and `sample-course.json` are older snapshots for the preview. The repo's bank is the right one.
7. **Calculators.** The test-day page and the repo's maths papers don't agree on calculators. The test-day page follows MOE's page, which allows a calculator. Check with a recent candidate before either goes live.
8. **Same file, two versions.** 128 files differ between this copy and `apps/web/src/living-islands/`. Keep the live one and take over only the screen you want.

## Not included

- The 4-choice GAT question batch (`b002`), because it holds answers and has not been reviewed.
