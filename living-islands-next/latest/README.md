# Living Islands: the newest screens (16 Dec 2026, updated 27 Dec)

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

## Dark mode (22 Dec 2026)

Every screen and the landing page have a dark version. It follows the phone, or the person picks Light, Dark or Auto: in **Me > Settings** in the app, and in the footer of the landing page. The choice is saved on the device.

- `lib/theme-boot.js` runs in the page's head and sets `<html data-theme>` before the first paint. `lib/theme-mode.ts` keeps it up to date: call `useThemeMode()` once in the layout.
- `look-dark.css` is generated. `preview/scripts/build-dark-css.mjs` reads the finished CSS and writes the dark version of every rule that sets a colour. After changing a colour class run `npm run dark` in `preview/`; `npm run verify` stops if the file is out of date. No class was renamed.
- `dark-extra.css` is the hand-written part (drawings keep their colours, GAT pictures stay on white). `lib/dark.ts` is for colours set in TypeScript. The landing page has its own rules in `screens/misc/interest/landing-dark.ts`.
- The island maps and other drawings stay bright on purpose.
- Not checked: tablet, Safari, Firefox, Samsung Internet, and every pop-up one by one.

**When you take it over**

1. Move `index.css` (it imports the two dark files), `lib/theme-mode.ts`, `lib/theme-boot.js` and `useThemeMode()` together with the screens. Run the generator against your own build, because your copy of the screens has different classes.
2. Your `apps/web/src/app/layout.tsx` sets no colour scheme, so Android's "dark mode for sites" may darken your pages by itself. Until your pages have dark colours, add this there. Not included in this pull request, because it changes the live app:

   ```ts
   import type { Metadata, Viewport } from "next";
   export const viewport: Viewport = { colorScheme: "only light" };
   ```

   A route that has the dark styles can export its own `viewport` with `colorScheme: "light dark"`.
3. Your own pages use the `--color-ns-*` colours in `src/beta-kit/theme.css`. They need dark values under `:root[data-theme=dark]`. Suggested, not tried in your app: surface `#0b2b2d`, raised `#12393b`, sunken and brand-soft `#1a4447`, line `#2a5658`, line-strong `#8fb1b0`, ink `#eaf2f1`, muted `#a9c3c2`, amber-text `#f2b866`, amber-soft `#483b25`, amber-line `#71552a`, mint-strong and success `#7fd0c6`, coral-strong `#f0a58f`, success-soft `#173f3a`, danger `#ffb0a4`, danger-soft `#3b1f1b`. `ink` and `dark` are used for text in some places and as backgrounds in others, so check those by hand.

## Founders section (22 Dec 2026)

Alvaro found the founders block on `feature/bulk-question-authoring-pipeline` (`interest/founders.tsx` and `founders-content.ts`) too long and unlike the other landing sections. It is rebuilt here in `interest/sections-v4.tsx` (`Founders`) with the same cards, stickers, links, animation and dark mode as the rest of the page: a heading, two sentences, the "we can't promise a scholarship" line, and two short cards. The long letter, the timeline tables, the quote and the empty photo journal are gone. The words come from your `founders-content.ts`, and your photo is copied to `apps/web/public/founders/william.webp` at the same path.

Alvaro confirmed that you are both at NUS on the ASEAN Undergraduate Merit Scholarship. So the cards, the hero, the FAQ, the footer and the privacy note say "ASEAN scholars at NUS" where they said "former ASEAN scholars". The lines about mentors still say "former scholars".

**When you take it over:** swap your `FoundersSection` for this `Founders` (or delete `founders.tsx` and `founders-content.ts` and render `Founders` where it was). Your branch puts it right after the 2027 dates; this copy keeps it after "Short wins that add up". Either works.

Still open: Alvaro's photo (his card shows "A" until then) and the `[BETA MONTH]` placeholder (`PH.month` in `interest/sections.tsx`).

## Night map (25 Dec 2026)

In dark mode every map is now redrawn as a night scene instead of staying bright: the three world maps, all 19 islands (laptop and phone pictures), the phone maps, sailing, the finale and the "This week" islets. The day map is unchanged (checked pixel for pixel). GAT puzzle pictures stay on white.

- `apps/web/src/living-islands/night-map.css` is generated by `preview/scripts/build-night-css.mjs` (run `node scripts/build-night-css.mjs` in `preview/`). It recolours the SVG fills and strokes inside the map containers, and only under `<html data-theme="dark">`. Don't edit it by hand.
- The extra night drawings (moon and stars on the water, a glow on the next lesson, lanterns, fireflies and lamps) are in `components/night-lights.tsx`, used by `region-art.tsx` and `screens/island-view.tsx`.
- `night-map.test.ts` fails if new map colours are added without rerunning the script. To keep an overlay in its day colours, give it the class `li-keep`.
- `tools/night-map/` holds the screenshot scripts used to check it.

## Logo (25 Dec 2026)

Every logo in these screens now comes from one component, `components/ns-logo.tsx` (`NsLogo`, `NsMark`), with colours in `components/ns-logo.css`. It draws your brand files exactly (`symbol-2color`: teal M12 44 L44 12, ochre M32 52 L52 32, width 10 on a 64 grid; Figtree "Next" 700 + "Scholar" 400). In dark mode it switches by itself to the reversed colours (#FBFAF7 + #E3A44B). The old redrawn mark in the rail and top bar is gone.

- Used in: app rail and top bar, sign-up header, first-visit sign-in card, parent, tutor and team pages (`BrandHead`), landing header and footer, and the landing's report mockup.
- The preview's browser tab icon is `symbol-small-16px` (stroke 11), with the reversed colours in a dark browser (`preview/build.mjs`).
- For `apps/web`: your own pages could use the same component, but nothing there is changed.

## Update of 27 Dec 2026: everything since 25 Dec

This adds Alvaro's newest screens to the same reference copy. Like the rest of this folder, nothing in the live app imports it. No lesson, question or answer was changed.

| What | Files | Demo | Needs from the backend |
|---|---|---|---|
| **Payment screens redrawn to your real flow**: QRIS or bank transfer with a unique amount and a screenshot, checked by a founder; your prices (Practice Rp 299.000, Practice + AI Tutor Rp 549.000); nothing renews by itself. The old card and auto-renew screens are gone | `billing/pay-rules.ts`, `billing/plan-*.ts`, `screens/billing/`, `screens/signup/parent-billing.tsx` | Billing groups | Your `/pay` routes and payment status |
| **Parent home**: one page for the parent, with sign-in and an unlock request | `screens/parent-home/` | Parent home | A link from your `/parent` |
| **Help and privacy**: a "need help" card, help pages for students and parents, privacy and terms | `screens/support/` | Help and privacy | A real WhatsApp number (`support-config.ts` has a placeholder) |
| **Test season**: test home, busy weeks, after the test, recap, welcome back | `screens/test-season/` | Test season | Test dates per family |
| **Team**: weekly numbers and the parent update sender | `screens/team/update-*`, `weekly-*` | NextScholar team | Weekly counts, sending |
| **Short test, monthly tryout and messages**: built only from questions that already exist (the practice bank, the English cloze pools, GAT grids) | `screens/practice-tools/` | Short test, Monthly tryout, Messages | A practice session endpoint that picks from the same pools |
| **Session changes** (tutoring): move or cancel a session | `screens/tutoring/session-change*` | Tutoring | Booking changes |
| **Essay screens for AI-only feedback**: My essays, limit reached, paused, slow. No "ask your parent first" step, because AI marks every essay | `screens/english/essay-states-student.tsx` | Essay feedback (AI) | `GET /english/essay-feedback-allowance` |
| **Landing wording**: "January 2027" for the beta, and the fixes from the 24 Dec site audit | `screens/misc/interest*` | Interest page | Nothing |
| **14 look fixes** (phone cut-offs, phone headers, Fraunces titles, GAT letters on phone, calmer map controls, one gold button, choice marks, payment status colours in dark mode) and **17 glitch fixes** (mocks keep answers when you leave and come back, GAT state, review and try-again, sign-up, student store) | across `screens/`, `look-dark.css`, `dark-extra.css` | every screen | Nothing |

Checked on 27 Dec 2026 in `preview/`: dark CSS up to date, type check clean, 894 of 894 tests pass, build works. Lint shows 71 errors against 67 before this update, all of the same React Compiler kinds that were already there.

## Where this disagrees with what is in the repo

Nothing here was settled by overwriting. Each one needs a choice.

1. **GAT choices.** The repo's bank has 5 choices and 19 question types. These screens use 4 choices and mostly 3 by 3 grids, based on what one recent candidate reported. MOE doesn't publish the format.
2. **Essay feedback and people.** These screens have no person in the loop. The repo's essay docs still plan for human follow-up after release (a random 5% check of beta feedback, appeals, safeguarding).
3. **A worrying essay.** The student gets a kind message and the essay is not sent to the AI, but nobody is told. Alvaro decided on 16 Dec 2026 to keep it that way: no alert to the team.
4. **Welcome.** The repo has a four-card tour. This has a short set of questions instead.
5. **Admin look.** The essay monitor uses the older admin style. Keep the repo's newer admin shell and move only the content in.
6. **Maths content.** `content/maths-bank.json` and `sample-course.json` are older snapshots for the preview. The repo's bank is the right one.
7. **Calculators.** The test-day page and the repo's maths papers don't agree on calculators. The test-day page follows MOE's page, which allows a calculator. Check with a recent candidate before either goes live.
8. **Same file, two versions.** 128 files differ between this copy and `apps/web/src/living-islands/`. Keep the live one and take over only the screen you want.

## Not included

- The 4-choice GAT question batch (`b002`), because it holds answers and has not been reviewed.
