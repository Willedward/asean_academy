# Living Islands Next: handover to William

Updated 2 Dec 2026 for phase 36 ("Calm islands") and the 2 Dec audit fixes. First written 6 Nov 2026. This is the short guide for moving Living Islands Next from the prototype into the real NextScholar repo. Written by Claude for Alvaro and William. Plain words, no em dashes.

Think of it like handing over a house that was built as a show home: every room is finished and furnished, but the water and electricity (the backend) are still pretend. This doc says which rooms exist, what is pretend, and what to connect first.

## 0. What is new since 2 Dec 2026 (read this first)

- **Essay feedback is fully AI, with no person checking each essay** (decided 16 Dec 2026, as William proposed). The marker console is gone. Student side: `screens/english/essay-review-student.tsx`, `essay-review-rules.ts`, `essay-review-content.ts`. Admin side: `screens/essay-review/essay-monitor.tsx` (overview, held back, safety check, release gate).
  - The rules the screens expect: up to 2 tries; a comment is shown only if its quote is in the essay word for word; level ranges, never an official score; if both tries fail, the student sees "We couldn't give good feedback this time" and the essay doesn't count towards the month; feedback switches itself off if the weekly sample run drops under 90% or has any safety failure.
  - Decided (Alvaro, 16 Dec 2026): no alert to the team when an essay is stopped by the safety check. The student message doesn't promise that anyone reads it.
- **Landing page, Version 4 below the hero** (`screens/misc/interest/sections-v4.tsx`, `landing-css.ts`, all styles under `.nx`). Hero, form, thanks screen, privacy sheet and the `onJoin` contract are unchanged.
- **Nine new screens** (`screens/after-mock`, `mock-day`, `season`, `live-hour`, `interview`, `team`, `review/mistakes-page.tsx`, `review/mistake-tap.tsx`), the **application helper** (`screens/application`), **welcome questions** (`screens/start/welcome-*`), **mentor page** (`screens/tutoring/mentors.tsx`), rebuilt **English lessons** (`content/english-lessons-v2.ts`, `screens/english/writing-task.tsx`) and **GAT lessons and Spot the pattern** (`screens/gat`).
- The calmer, more grown-up look is in `components/calm`, `components/calm-app` and `look.css`.

## 1. What it is

- The whole Living Islands student app plus the parent, sign-up, tutoring and public pages (the interest page), rebuilt in your stack: Next.js 16, React 19, TypeScript strict, Tailwind 4.
- Code: `apps/web/src/living-islands/` (this folder). It is meant to drop into the same path in your repo.
- Look: phase 36, "Calm islands" (2 Dec 2026). Cream pages, white cards with a 1px hairline, Fraunces display headlines, pill buttons, gold for the one main button, mint for progress. The map drawing is unchanged. See section 2b.
- Preview: `preview/` builds one HTML file that runs everything with sample data. The latest is the "Living Islands Next" artifact. Add `#app` to its link for the full screen view; the Demo menu then sits behind a small round button.
- Numbers (kept only here, so they can't disagree):
  - Tests: <!-- TEST-COUNT:START -->772 tests in 73 files, all passing (16 Dec 2026)<!-- TEST-COUNT:END -->
  - `// NEW` markers: <!-- NEW-COUNT:START -->213 places in 91 files (generated 16 Dec 2026)<!-- NEW-COUNT:END -->
  - Both lines are rewritten by `npm run markers -- --tests` in `preview/`.
- Commands, from `preview/` (after `npm install`):

| Command | What it does |
|---|---|
| `npm run check` | Type check, same strict settings as `apps/web` |
| `npm test` | All unit and render tests (vitest) |
| `npm run build` | Writes `dist/living-islands-next.html` (`LI_OUT=dist-x npm run build` writes to another folder) |
| `npm run verify` | check, test and build in one go. Run before every handover |
| `npm run lint` | ESLint with the TypeScript and React hooks rules (see section 7) |
| `npm run markers` | Rewrites the `// NEW` list at the end of this doc. `-- --check` only checks; `-- --tests` also updates the test count |
| `npm run shoot -- <html> <outdir> <prefix>` | Screenshots of the main screens with Chrome. Exits 1 on page errors or missed steps |

## 2. Where things are

| Folder | What is in it |
|---|---|
| `index.css` | **The one stylesheet to import.** It pulls in all 14 Living Islands CSS files in the right order (audit F-019). A test fails if a new `.css` file is not added to it |
| `screens/subject-map.tsx`, `island-view.tsx`, `phone-map.tsx`, `sail.tsx` | The world map, islands, zoom, sailing |
| `screens/lesson-screen.tsx`, `practice-paper.tsx`, `checkpoint-screen.tsx` (+ `checkpoint-rules.ts`) | Maths lessons, practice papers, checkpoints |
| `screens/review/` | Review (the spaced-repetition queue on a 1, 3, 7, 16, 35 day ladder; called "Try again" before 2 Dec), Mixed review, rechecks, mastery. File names still say `try-again` and `retry` |
| `screens/english/` | English harbour, lessons, word chest and review, essays |
| `screens/gat/` (+ `lib/gatgen.ts`) | GAT atoll, lessons, drills, mocks (100 questions in 60 minutes), generator |
| `screens/mocks/` | Full mock papers (maths, English, essay) |
| `screens/pages/` | Plan, Practise, Progress, Me, quests, streak, today card |
| `screens/start/` | First visit, readiness check, short public check |
| `screens/signup/`, `billing/` | Parent-first sign-up, consent, parent dashboard, plans and billing |
| `screens/parent/` | Parent report, compare, monthly email, shared links |
| `screens/application/` | Application helper: the parent page, the card on the parent dashboard, Me > Application. MOE's dates and the ten form parts live in `application-rules.ts` only |
| `screens/season/` | "Can my child apply?" (public), test-day kit, waiting, result and Plan B. Rules in `season-rules.ts`, MOE's dates still only in `application-rules.ts` |
| `screens/after-mock/`, `screens/mock-day/`, `screens/review/mistake*` | What to do after a mock, the mock day on paper (print, clock, answers), and the reason tapped after a miss |
| `screens/live-hour/`, `screens/interview/` | Weekly live hour (student and parent), interview practice with recording |
| `screens/team/` | "Needs a hello", the team's list of quiet students. For the admin app |
| `preview/extra/` | Where the preview opens the screens above, one small list each |
| `screens/tutoring/` | Tutoring packs (parent), mentor list and profiles (`mentors.tsx`, also the public `/mentors` page), tutor dashboard, student mentors tab |
| `screens/league/`, `screens/group/` | Safe league and invite-code study groups |
| `screens/misc/interest-page.tsx` + `screens/misc/interest/` | The interest (landing) page. `<InterestPage lang onJoin onAction />` is the real page, full screen (no reviewer frame since audit F-067; the frame is `preview/interest-preview.tsx`). `interest/calm-ui.tsx` is its one UI kit (the landing imports nothing else), `sections.tsx` the sections, `stickers.tsx` the tilted artefact stickers, `mockups.tsx` the app pictures, `hero-scene.tsx` the thank-you scene |
| `screens/misc/` (other files) | Celebrations, error and offline states, brand options |
| `components/calm/tokens.ts` | **The one palette** (`PALETTE`), the display faces (`SERIF`, `DISPLAY_FACE`, `DISPLAY_NUM`), `FOCUS`, `FOCUS_DARK` and `FLOAT` (audit F-017). Every UI kit imports it; `structure.test.ts` fails if a kit defines its own palette again. Class strings still spell the hex out, because Tailwind reads classes as text |
| `components/calm/calm.tsx` | Calm pieces for the study pages: `WaffleGrid`, `RangeBar`, `SectionLabel`, `PAGE_TITLE` |
| `components/calm-app/calm-ui.tsx` | Calm pieces for lessons and questions: `QuizProgress` ("4 of 10"), option rows, `ResultTiles`, `ThinBar`, the 7-island week row |
| `components/` (other files) | Shared parts. `brand-ui.tsx` the brand pages' buttons, tick and avatar (sign-up, parent brand pages, tutoring; the landing gets them through `interest/calm-ui.tsx`); `learn-keys.ts` the chunky game button `kb` and the maths keys; `gat-review-note.tsx`; `game-ui.ts` the map's game look; `sheet.tsx` the shared pop-up; `icons.tsx` the SVG icons; `page-frame.tsx` the frame for the study pages. Shared code never imports from `screens/` (audit F-066, checked by `structure.test.ts`) |
| `api-types.ts`, `map-builder.ts`, `types.ts` | **`api-types.ts` is what your API returns or saves** (subjects, islands, modules, GAT rules, `MapProgress`, the waitlist request). The view models the map draws (journey and Up next cards, tap rectangles, the hornbill's spot, `MapPlace`) are in `map-builder.ts`, built by `buildMap()`. `types.ts` re-exports both (audit F-069) |
| `sample-player.ts`, `sample-data.ts`, `sample-progress.ts` | The only files that read the beta-kit sample data (audit F-065). Screens read the student through `student-store.ts` (`useStreakDays`, `playerFor`) |
| `look.css`, `look-world.css` | The study layer and the Calm islands block. They restyle screens by matching class text; see section 2c before changing any class |
| `lib/` | Audio and sounds (`audio.ts`, `sfx.ts`), dates (`dates.ts`), viewport and Lite mode, store helper, countdown, `look.ts`, the review ladder steps (`ladder-steps.ts`) and the five mastery levels (`mastery.ts`). The old paths under `screens/review/` re-export them |
| `content/` | Copies of your content (maths bank, courses) plus small generated summaries for the map |
| `preview/` | Preview only: the shell, Demo menu, lazy split points, shims. Not for production |

Dead code was archived on 2 Dec 2026 (audit F-018), never deleted: the old landing system `screens/misc/interest/ui.tsx`, `HeroScene` and `FinalScene` from `interest/hero-scene.tsx`, the unused exports of `components/brand-ui.tsx`, `StatTile`, the `CALM` copy of the palette and `QUIET_DARK`. They are in `living-islands-next/_archive/dead-ui-2026-12-02/` (outside this folder) with a README. Don't port them.

### 2b. Phase 36: Calm islands (2 Dec 2026)

- Plan: vault `design/calm-islands-direction-2026-12.md`, from 8 Behance studies in `design/landing-page-study-2026-12/`.
- Fonts: **Fraunces** (OFL) for display headlines, Figtree for everything else. The preview bundles Fraunces from `preview/fonts/`; in the app load it with `next/font/google` and set `--font-display` (the preview sets `--font-display: Fraunces, Georgia, serif` and `--font-figtree`). Font clean-up (2 Dec 2026): two families only. Fraunces (`FONT_DISPLAY` / `.li-display`) for page titles at 24px or more and big numbers; Figtree (`font-ns`, `FONT_TITLE` / `.li-title`) for everything else. Fredoka (Google Fonts, 500/600) stays only in the map drawing and the full-screen celebrations; `font-guard.test.ts` checks this.
- Landing page rebuilt: tilted stickers, dark bands, numbered bento, a sample report card, a normal week, a split FAQ, a ghost wordmark footer.
- Study pages (inside `PageFrame`): cream page, white hairline cards, Fraunces page titles, pill buttons and chips; Practise bento (`data-tile="gold" | "sea" | "dark"`), Progress and Readiness data cards, the parent report.
- Lessons and questions: the thin progress bar with "4 of 10", calm option rows, result tiles, the week row; map HUD cards calmer.
- Two colours the screens use were missing from the beta-kit theme, `--color-ns-coral-strong` and `--color-ns-mint-strong`. Since audit F-020 (2 Dec 2026) they are patched into the preview's copy of beta-kit `theme.css` (noted in `preview/vendor/SNAPSHOT_COMMIT.txt`) and `living-islands.css` has no `@theme` block. Add the same two lines to your `theme.css` (section 5, step 1).
- Naming decided 2 Dec: the nav item and page title are **Practise** (ID "Latihan"); the spaced-repetition queue is **Review** (ID "Ulang"), "5 to review today". Readiness is shown one way everywhere: a band (Getting started / On track / Ahead) plus marks.

### 2c. look.css: class-text selectors (frozen, with a guard test)

`look.css` restyles elements by matching the text of their Tailwind classes, for example `[class*="bg-[#f2a93b]"]`. The rules are unlayered on purpose, so they beat every utility. That made the redesign fast, but if a class is edited (a hex tweak, `tailwind-merge`, a refactor) the rule silently stops matching. Decision 7 (2 Dec 2026): freeze this for the prototype; no token migration now.

- **Guard test:** `look-css-guard.test.ts` reads every `[class*="..."]` in `look.css` and `look-world.css` and fails if no source file still contains that class text. Three rules already matched nothing on 2 Dec (`border-[#0a2a2c]`, `bg-[#fff8e8]`, `bg-[#fdf6e6]`); they are listed in the test and can be deleted.
- **When you port it:** replace each rule with a theme token or a `data-*` hook on the component, put what is left in `@layer components`, and delete the class-text rule. Mapping list:

| Class text matched | What the rule does | Replace with |
|---|---|---|
| `Fredoka`, `font-[Nunito` | Study titles and body in Figtree | `font-sans` (Figtree) on the study components; Fredoka only in the world look |
| `border-ns-dark`, `border-[#0a2a2c]`, `border-[#0f3d40]` (cards) | Thick dark outline becomes a 1px hairline; Calm: no shadow | A `Card` component: `border border-ns-line` (`#e4e1d8`), no shadow |
| `shadow-[0_` | Hard "lip" shadows become soft (study) or none (Calm) | `--shadow-card` token (study) or none; `--shadow-float` (`0 12px 32px rgb(15 61 64 / .10)`) for sheets and toasts |
| `bg-[#f2a93b]` + button | The gold main button: thin ink outline, pill, no lip | `Button variant="primary"`, `--color-ns-gold` |
| `bg-[#1b7f88]` + button | The teal second button | `Button variant="secondary"`, `--color-ns-teal` |
| `border-[#e2d5b8]`, `border-[#efe4cc]`, `border-[#e8b7ae]` + button | Outlined buttons: hairline pill, hover tint | `Button variant="outline"` |
| `active:` + button | Press moves the button down 1px | Part of the `Button` component |
| `border-[#efe4cc]`, `border-[#e8dcc3]`, `border-[#dcdcd2]` (rows) | Inner rows and tiles get the 1px hairline | `border-ns-line` |
| `border-t-`, `border-dashed`, `rounded-full`, `bg-[rgba` | Exclusions (dividers, pills, dots, scrims) | Not needed once rules live on components |
| `rounded-[14px]` to `rounded-[32px]`, `.rounded-2xl`, `.rounded-3xl` | Corners: 12 (study), 16 cards and 24 panels (Calm) | `--radius-card: 16px`, `--radius-panel: 24px` |
| `rounded-[12px]`, `.rounded-xl` | Rows and inputs: 10 | `--radius-row: 10px` |
| `bg-[#fffaf0]`, `bg-[#fff7e6]` (`bg-[#fff8e8]`, `bg-[#fdf6e6]` unused) | Cream cards become off-white (study) or white (Calm cards) | `bg-ns-surface` / `bg-white`; page `--calm-cream: #fffaf0` |
| `bg-[linear-gradient(#d9f2ec,#fffaf0` | Page gradient, calmer | `--li-page-bg` token |
| `bg-[#f2e6c9]`, `bg-[#f3ead6]`, `bg-[#f6ecd6]`, `bg-[#f8f0dd]` | Sand tiles become warm grey `#f3f1ea` | `--color-ns-warm` token |
| `bg-[#dff0ea]`, `bg-[#e7f4ef]`, `bg-[#bfe8d8]` | Pale mint fills become sea `#e6f0ef` | `--color-ns-sea` |
| `bg-[#2fb5a5]` | Progress fills become mint `#17796f` | `bg-ns-mint-strong` |
| `bg-[#f1e4c6]` | Progress tracks become `#ece9e0` | `--color-ns-track` |
| `bg-[#fff6e4]` (inside `data-tile`) | Small tiles inside a sea or gold tile turn white | `bg-white` on those tiles |
| `absolute`, `pointer-events-none` + `role="status"` | Toasts keep the float shadow | `data-toast` on the toast |
| `border-[3px]` + `aria-pressed` | Subject chips become hairline pills | A `Chip` component with `aria-pressed` styles |
| `border-[3px]`, `border-b-4`, `border-b-[5px]` to `[7px]` (`data-look="focus"`) | The parked Focus world look | Delete with the Focus rules (the app root is always Explorer since 1 Dec) |

### 2d. Live mode: the first connection to the learning API (2 Dec 2026)

The app can now start from a real learner instead of the sample student. In William's repo it runs at **`/islands`** (`apps/web/src/app/(learner)/islands/`), behind the usual sign-in and enrolment check and a switch, `ASEAN_ACADEMY_LIVING_ISLANDS` (on by default in development, off in production unless set to `true`, like `ASEAN_ACADEMY_BETA_LEARNING_UI`).

- **What is real:** the learner's name and track (`GET /me`), where they are on the maths islands (lesson `progress_state` from `GET /courses/{key}/map` for `g3-sec1-math` and `g3-sec2-math`, plus passed checkpoints from `GET /learning-home`), and the Try again counts (`unresolved_retry_count`, `scheduled_retry_count`, `next_retry_due_at`). An island counts as finished when every lesson is proficient or mastered and its checkpoint is passed.
- **Lessons go to the real pages:** Start lesson, Read the notes, Practise again and Try again on a maths island open `/lessons/{key}` (William's lesson and practice screens, marked on the server). A checkpoint opens the course page (`/courses/{key}`), where the checkpoint is started. The built-in sample lesson, paper and checkpoint screens are not used in live mode.
- **Fresh, not sample:** English position, GAT, streak, XP and level, league, groups, parent and billing have no endpoint yet, so live mode shows a new student there (level 1, no streak, English on E0) instead of Dimas's numbers. The Demo menu and preview frame are hidden.
- **Code:** `live/live-learner.ts` (`liveFromApi()` turns the three API answers into a `LiveLearner`; `liveHref()` maps a map button to a real page) with `live/live-learner.test.ts`. The shell takes `<LivingIslandsPreview live={...} />`; `SubjectMap` takes `openElsewhere`; `studentStore.startLive()` sets the profile.
- **Browser only:** the page renders the app with `next/dynamic` and `ssr: false`, because the stores are module-level (F-024). That also means no server-rendered first paint yet.
- **Checks in William's repo:** `src/living-islands/**` type-checks with the web app (`pnpm typecheck`) but is skipped by its ESLint (the 61 known errors, section 7) and its Vitest (these tests need the preview aliases). Run them from `living-islands-next/preview`: `npm ci`, `npx vitest run --config vitest.config.mjs`, `npm run lint`.
- **Not done yet:** the hornbill AI tutor, English, the readiness check and question reports in the Living Islands screens (all have endpoints); a server date (`setToday`); per-request stores so the page can render on the server.

## 3. What is pretend (replace with real data)

- **All state lives in memory.** The stores (`*-store.ts`) and about 29 pieces of learning state in the preview shell are sample data. Audit F-03: this should become a progress store backed by your API.
- **Stores and "today" are module-level singletons. Don't use them as they are on the server** (audit F-024, 2 Dec 2026). `lib/dates.ts` (`today`, `setToday`), `student-store.ts` and `lib/store.ts` keep one copy per JavaScript module, and `useSyncExternalStore` reads the same snapshot on the server and in the browser. On a Next.js server that one copy is shared by every request, so one family could briefly see another family's data, and hydration can break. In the app:
  - create the stores per signed-in student, in a React context provider (the way `LookContext` in `lib/look.ts` already works), and read them through hooks;
  - call `setToday(serverDate)` only in the browser (or pass the date down through that provider), never at module level on the server;
  - keep the stores out of Server Components; the screens are already `"use client"`.
- **The date is fixed** at 3 Nov 2026 (`lib/dates.ts`). Call `setToday(serverDate)` once, in the browser (see above).
- **Marking happens in the browser,** and checkpoint answers ship to the browser (audit F-02). Move checkpoint and recheck marking to the server.
- **Sign-in, invites, payments, WhatsApp, email, tutoring bookings, league and group membership** are all simulated. Every place that needs your API is marked `// NEW` in the code (see section 1 for the count). The full list, with file and line, is the appendix at the end of this doc.
- **The waitlist form** on the interest page has no backend yet. Audit F-023 (2 Dec 2026) added a typed, non-breaking proposal; the real contract is yours to decide (decision 6):
  - `InterestPage` takes `onJoin?: (req: WaitlistRequest) => Promise<WaitlistResult>`. Without it the page keeps its pretend timer (sample numbers: `+62 812 0000 0000` is "already on the list", `+62 812 9999 9999` fails to send).
  - `WaitlistRequest` (in `api-types.ts`): `who` ("parent" or "student"), `name` (trimmed), `whatsapp` (E.164, e.g. `+6281234567890`), `grade` (`sd5`, `sd6`, `smp7`, `smp8`, `other`), `early`, `consentVersion` (the privacy notice's "Updated" date, `CONSENT_VERSION = "2026-10-30"` in `interest-page.tsx`; change it when the notice changes), `consentAt` (ISO time from the browser; keep your own server time too), `lang` ("en" or "id"), `website` (honeypot) and an optional `source` (which link brought them; not filled in yet).
  - `WaitlistResult`: `{ status: "joined" }`, `"already"` (the "already on the list" check belongs on the server; the browser no longer compares numbers when `onJoin` is given), `"full"` (joined for the alert, but the early version's group is full: the thanks screen says so instead of "you're in the queue"), or `{ status: "error", reason? }` (nothing saved: the form shows "Could not send" in EN and ID, keeps every answer, and the button retries). A thrown error counts as `error`.
  - Honeypot: a hidden `website` field (off screen, `aria-hidden`, skipped by Tab). People always send ""; drop requests where it is not empty and still answer "joined". Also rate-limit by number and by IP on your side.
- **The Demo menu, reviewer bars and notes** are preview only. In the real app each layer becomes a route (see section 5). For the interest page that is already split: `InterestPage` is the page, `preview/interest-preview.tsx` the reviewer frame (F-067).

## 4. Decisions already made

All decisions are in the vault: `design/decision-tracker.md` and `design/final-product-plan.md`. The ones that most affect the code:
- Parent-first accounts, preset cheers only, no stranger chat.
- Review ladder 1, 3, 7, 16, 35 days, also for English words.
- Progress words Started / Learned / Mastered (no stars).
- Three layers: brand (parents and public pages, Figtree, with Fraunces headlines since phase 36), study (all non-map student screens, Figtree, plain), world (maps, calmer game style). Decided 1 Dec 2026 (A113).
- Free during the beta, with no auto-renew wording.
- 2 Dec 2026: "Practise" and "Review" naming, one readiness picture (band plus marks), Bahasa main button "Daftar sekarang", look.css frozen with a guard test (see sections 2b and 2c).

## 5. Suggested order

1. **Drop in the folder** and swap the preview shims (`next/link`, `next/image`, `@/beta-kit`, `@/lib`) for the real ones.
   - Styles: import **only** `@/living-islands/index.css`, once, after Tailwind and the beta-kit theme (for example in the Living Islands layout). Add `@source "../living-islands";` (path from your globals.css) so Tailwind sees the classes.
   - Tokens: add `--color-ns-mint-strong: #17796f` and `--color-ns-coral-strong: #b5462d` to beta-kit `theme.css` (the preview's vendor copy already has them; `living-islands.css` no longer defines them). Check: selected chips and badges show colour (done lesson numbers, the league division badge, Plan's ticks).
   - Fonts: Fraunces and Figtree with `next/font/google`; set `--font-display` and `--font-figtree`.
   - Run `npm run check` against the real packages (audit F-25), and `npm run lint` with your ESLint config (section 7).
2. **Routes:** turn each preview layer into a route. The split points are already in `preview/lazy-layers.tsx` (GAT, parent view, shared links, sign-up, billing, mocks, both tutoring sides, interest page).
3. **Per-request stores** (section 3), then the **progress store and API** (F-03), then **server marking** for checkpoints and rechecks (F-02).
4. **Content per topic** from the API (F-01). The map already reads only the small summaries; see `PERFORMANCE.md` for the 350 kB budget and how to check it.
5. **Accounts, consent, the waitlist and billing** endpoints, then WhatsApp and email.
6. **League and groups** last, behind the parent switches.
7. **look.css to tokens** (section 2c), whenever the screens are touched anyway.

## 6. Other notes in this folder

- `HANDOVER-NOTES.md`: frontend audit fixes (6 Nov) and the nonce props still left (F-07).
- `PERFORMANCE.md`: speed work done and what is left.
- `SOUNDS.md`: the 13 sound effects and where they play.
- Vault: `design/audit-2026-11-05/00-report.md` (the first whole-app audit and its fix batches).
- Vault: `design/audit-2026-12-02/00-fix-list.md` (the Calm islands audit: 177 findings merged into 109 fixes and 7 decisions, fixed in 6 batches on 2 Dec 2026; what each batch did is in `fix-log-batch*.md` next to it).

## 7. Open items for William

- F-02 server marking, F-03 progress store, F-01 content per topic, F-25 the endpoint list and type check.
- F-024 per-request stores and where `today` comes from (section 3).
- The backend contract for the waitlist and app (2 Dec decision 6): the proposal is in section 3 (`WaitlistRequest`, `WaitlistResult`, `onJoin`, honeypot). Confirm or change the fields, where "already on the list" is checked, consent storage, rate limiting. Also which `api-types.ts` fields your API returns and which the client derives (F-069).
- ESLint, first run on 2 Dec 2026 (`npm run lint`, typescript-eslint recommended plus eslint-plugin-react-hooks 7 recommended): 61 errors and 13 warnings (counts move as code changes; rerun it). Most are the newer React Compiler checks: `set-state-in-effect` 26, `refs` 17, `immutability` 8, `purity` 6, `preserve-manual-memoization` 2; also `exhaustive-deps` 6, unused variables 8, `prefer-const` 1, `no-unused-expressions` 1. Nothing is broken at runtime; whether to fix them depends on which rules your `eslint-config-next` turns on.
- V-06: about 355 em dashes in the content files (they show in lesson titles).
- U-09: GAT "being checked" wording.
- W-questions in `questions/for-william.md` (pass marks, reserved questions, GAT models, monthly email, and others).

## Appendix: every `// NEW` marker (what needs your API), by area

<!-- NEW-MARKERS:START -->
Generated by `preview/scripts/new-markers.mjs` on 16 Dec 2026: **213 markers in 91 files**. Do not edit by hand; run `npm run markers` in `preview/`.
Paths are relative to `apps/web/src/living-islands/`. "Code" is shown when the comment itself says only "NEW".

### top level (types, stores) (19)

| Where | What the API needs to do | Code |
|---|---|---|
| `api-types.ts:3` | ' = backend work still to do. Everything the screens derive for drawing (copy, tap rectangles, the hornbill's spot, the journey and Up next cards) is a view model in map-builder.ts, built by buildMap() from these. types.ts re-exports both, so existing imports keep working. The ... |  |
| `api-types.ts:16` | from streak and today's activity |  |
| `api-types.ts:37` | English course |  |
| `api-types.ts:54` | GAT progress |  |
| `api-types.ts:69` | Index of the module you are on (0 to 9). |  |
| `api-types.ts:71` | The lesson you are on in that module (1-based). |  |
| `api-types.ts:72` | (marker only, see code) | `done: number[];` |
| `api-types.ts:79` | Rule ids practised so far. |  |
| `api-types.ts:80` | (marker only, see code) | `dailyDone: boolean;` |
| `api-types.ts:88` | a typed proposal only (audit F-023, decision 6, 2 Dec 2026). William decides the real contract: the route, where "already on the list" is checked, rate limiting, and storing consent. InterestPage takes 'onJoin(req): Promise<WaitlistResult>'; without it the page keeps its ... |  |
| `api-types.ts:115` | not filled in yet |  |
| `map-builder.ts:65` | per-subject progress (maths: lessons proficient / total, already derivable from LessonProgressResponse) |  |
| `map-builder.ts:66` | English and GAT summaries |  |
| `sample-player.ts:5` | the student profile API. |  |
| `student-store.ts:12` | (student profile API). |  |
| `student-store.ts:67` | sample until the API has it |  |
| `student-store.ts:171` | from the streak API |  |
| `student-store.ts:183` | in the app this comes from the progress API (or a selector over the progress store, audit F-03). |  |
| `types.ts:4` | ' = backend work. Screens render from sample data (sample-data.ts) until wired up. New code can import from either file directly. |  |

### after-mock (5)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/after-mock/after-mock-rules.ts:10` | the mock result API can send the same shape (William). |  |
| `screens/after-mock/after-mock-rules.ts:107` | sample until the API has it |  |
| `screens/after-mock/after-mock-store.ts:2` | (mock result API, and the plan API for the added days). |  |
| `screens/after-mock/after-mock-store.ts:18` | sample until the API has it |  |
| `screens/after-mock/english-set.tsx:4` | (practice session API) |  |

### application (4)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/application/application-store.ts:2` | (applications API). No ID numbers, no papers and no MOE password are ever kept here. |  |
| `screens/application/application-store.ts:9` | sample until the API has it |  |
| `screens/application/application-store.ts:10` | The sample child's list. // NEW: sample until the API has it |  |
| `screens/application/family-application.tsx:9` | (API, reminders). |  |

### billing (4)

| Where | What the API needs to do | Code |
|---|---|---|
| `billing/plan-rules.ts:14` | (the billing API and the payment partner). |  |
| `billing/plan-rules.ts:154` | the billing API checks real codes |  |
| `billing/plan-store.ts:3` | (the billing API; the payment partner tells it about renewals and cancellations). |  |
| `billing/plan-store.ts:30` | The sample family: on the full plan since 3 October, paying with a linked GoPay (auto-renew). |  |

### components (4)

| Where | What the API needs to do | Code |
|---|---|---|
| `components/calm-app/calm-ui.tsx:178` | in the app the practice-days API gives the real days; the streak is the stand-in. |  |
| `components/calm-app/calm-ui.tsx:230` | practice days from the API |  |
| `components/plan-lock.tsx:26` | from the family account API |  |
| `components/plan-lock.tsx:30` | a WhatsApp or email message in the app |  |

### content (3)

| Where | What the API needs to do | Code |
|---|---|---|
| `content/english-lessons-v2.ts:1` | (4 Dec 2026, English lesson rebuild): two sample lessons rebuilt for Alvaro to try, from the essay playbook (plans/english-essays/00-essay-teaching-playbook.md) and the lesson benchmark (design/lesson-benchmark-2026-12/): short text before the first task, a task in every part, ... |  |
| `content/protected.ts:5` | until William marks reserved questions in the bank (is there a pool or role field in question-v1 that the bank copy dropped?), this list is built from the two files above. Read-only: his content files are not edited. |  |
| `content/types.ts:89` | (phase 18): a "Practise again" paper (round 1+) mixed with earlier finished lessons; 'spot' is where the student is on the maths map. Without it, Practise again stays on the one lesson. |  |

### english (10)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/english/english-layer.tsx:20` | (4 Dec 2026): essay review screens |  |
| `screens/english/english-layer.tsx:47` | (4 Dec 2026) |  |
| `screens/english/english-layer.tsx:53` | (4 Dec 2026) |  |
| `screens/english/english-layer.tsx:145` | (4 Dec 2026): the essay review screens (AI feedback, rewrite, error log, photo check, waiting, failed, hold) |  |
| `screens/english/english-lesson.tsx:23` | (4 Dec 2026): written tasks in rebuilt lessons |  |
| `screens/english/english-lesson.tsx:206` | (marker only, see code) | `const tasksOf = (s: LessonSection) => s.writing ?? [];` |
| `screens/english/essay-review-content.ts:2` | (4 Dec 2026): sample content for the essay review screens. All SAMPLE text written by Claude for the demo (nothing from JustWrite, nothing from William's content). In the app this comes from the essay feedback API. SAMPLE_REVIEW the sample student's essay (essay-content.ts ... |  |
| `screens/english/essay-review-rules.ts:2` | (4 Dec 2026): the pure rules behind the essay review screens (design: plans/english-essays/ai-essay-review-design-2026-12-04.md). No React here. LEVEL_NAME, rangeOf, overallRange William's 5 preparation levels (limited to strong) and the band range a student sees instead of a ... |  |
| `screens/english/essay-review-student.tsx:4` | (4 Dec 2026): the student's side of essay review (design: plans/english-essays/ai-essay-review-design-2026-12-04.md). 16 Dec 2026 (Alvaro, with William): the feedback is written by AI and checked by plain code. No person reads or checks an essay, so no screen may say that one ... |  |
| `screens/english/writing-task.tsx:3` | (4 Dec 2026, English lesson rebuild): the student writes their own sentences inside a lesson. A box with a live word count, starters to tap, "Check my writing" (lib/writing-check.ts: length, the words the task needs, likely slips, capitals and full stops, each with a plain ... |  |

### gat (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/gat/gat-screen.tsx:37` | sample until the API has it |  |
| `screens/gat/gat-state.ts:138` | sample until the API has it (a sample run: mostly right early on, fewer later, last 3 blank) |  |

### group (8)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/group/group-data.ts:1` | sample until the groups API has them. Friends are classmates of Dimas from the sample story; inside a group they are only a first name and a hornbill. |  |
| `screens/group/group-data.ts:14` | The group the sample code opens: three friends, waiting for a fourth. |  |
| `screens/group/group-data.ts:16` | A group that already has 6 friends (to show "full"). |  |
| `screens/group/group-data.ts:18` | (marker only, see code) | `export const SAMPLE_GROUPS: Group[] = [` |
| `screens/group/group-data.ts:27` | Two friends who join a group the student made (Demo: "Group: friends join"). |  |
| `screens/group/group-rules.ts:23` | (groups API). The rules here are what the server should check too. |  |
| `screens/group/group-store.ts:2` | (groups API: create, join, approve or decline, remove, cheers, and planks added by the server from finished work). The rules are in group-rules.ts; this file only keeps state and calls them. |  |
| `screens/group/parent-group-card.tsx:7` | (groups API; the parent's approval is stored like a consent). |  |

### interview (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/interview/interview-rules.ts:65` | A made-up sheet that shows what a family gets after a mock. |  |
| `screens/interview/interview-rules.ts:66` | A made-up sheet that shows what a family gets after a mock. // NEW |  |

### island-mastered (1)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/island-mastered.tsx:15` | sample until the API has it (prototype line) |  |

### league (4)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/league/league-data.ts:1` | sample until the league API has it). Dimas is in a Reef group of 20 for the week of 2 to 8 November; "today" is Tuesday 3 November (student-store.ts). Others are only nicknames from the safe list, avatars and points. |  |
| `screens/league/league-rules.ts:15` | league API); the preview runs them on sample data (league-data.ts). |  |
| `screens/league/league-rules.ts:24` | in the app the server works this out when it records the result (audit F-16). |  |
| `screens/league/league-store.ts:3` | (league API: the week's group, points, cheers, the student's nickname and avatar). nickname, avatar from the safe lists (league-rules.ts), chosen in Settings or on the League screen showMe the student's own "Show me in the league" (null: not chosen, on once the league is on) ... |  |

### lib (11)

| Where | What the API needs to do | Code |
|---|---|---|
| `lib/countdown.ts:12` | for a real mock the server keeps the deadline too (William), so a reload or a changed clock can't add time. |  |
| `lib/dates.ts:6` | in the app the server sets it once (its own clock), so the client never calls new Date() in render. the selection test months and the test-day helpers that Plan and Try again both count from. No React here, so rules, stores and tests can import it. |  |
| `lib/dates.ts:11` | the server's date in the app |  |
| `lib/dates.ts:47` | from the server, so a changed date needs no release |  |
| `lib/english-course.ts:8` | (4 Dec 2026): rebuilt sample lessons, checked before William's copy |  |
| `lib/english-course.ts:63` | a rebuilt lesson replaces William's for the preview |  |
| `lib/english-course.ts:66` | the rebuilt lessons' own questions |  |
| `lib/mastery.ts:3` | the backend has lesson states (not_started ... proficient, mastered) but not these five levels yet. |  |
| `lib/mastery.ts:120` | sample until the API has it (attempt history per lesson) |  |
| `lib/words.ts:240` | sample until the API has it (the API will keep each student's word ladder: step and next due day) |  |
| `lib/writing-check.ts:1` | (4 Dec 2026, English lesson rebuild): written tasks inside a lesson. William's content has no response type where the student writes their own sentences, so the rebuilt lessons (content/english-lessons-v2.ts) add one per section as 'writing'. The checks are simple and kind on ... |  |

### live-hour (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/live-hour/live-hour-store.ts:2` | in the app the schedule, the link and the questions come from a live-hour API (nothing exists yet). |  |
| `screens/live-hour/live-hour-store.ts:7` | (marker only, see code) | `export const LIVE_HOURS: LiveHour[] = [` |

### misc (18)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/misc/celebration.tsx:26` | sample until the API has it (prototype numbers) |  |
| `screens/misc/interest-page.tsx:28` | joining goes through 'onJoin(req: WaitlistRequest): Promise<WaitlistResult>' (api-types.ts), a typed proposal for William (decision 6). Without onJoin the page keeps the pretend timer. The request carries consentVersion, consentAt, lang and a honeypot field; a failed send ... |  |
| `screens/misc/interest-page.tsx:51` | sample until the API has it (a number already on the list) |  |
| `screens/misc/interest-page.tsx:52` | sample only: the pretend send fails, to show "Could not send" |  |
| `screens/misc/interest-page.tsx:54` | William stores it with each sign-up (F-023). |  |
| `screens/misc/interest-page.tsx:56` | sample until the API has it |  |
| `screens/misc/interest-page.tsx:159` | William's waitlist route (F-023) |  |
| `screens/misc/interest-page.tsx:308` | (F-023): the payload William's route receives; see WaitlistRequest in api-types.ts |  |
| `screens/misc/interest-page.tsx:389` | (F-023): honeypot. Hidden from people and screen readers, skipped by Tab; bots fill it in. Sent as 'website'; the server drops the request when it is not empty. |  |
| `screens/misc/interest-page.tsx:395` | (F-023): the send failed (no network, server error). Nothing was saved; the answers stay. |  |
| `screens/misc/interest-page.tsx:545` | F-023); without it the page pretends. On a phone or tablet it draws the phone layout, otherwise the computer one. It sits in a StageLayer like every layer (the preview's 1280 x 800 box; the landing build stretches it to the window). |  |
| `screens/misc/interest/landing-css.ts:2` | (16 Dec 2026): the styles of the landing page's Version 4 sections (./sections-v4.tsx). Design: design/landing-below-hero-2026-12-13/. One card style everywhere: 2px dark outline, 24px corners, a hard offset shadow, a tilted amber sticker. Everything is scoped under .nx. ... |  |
| `screens/misc/interest/sections-v4.tsx:4` | (16 Dec 2026): the landing page below the hero, Version 4 (Alvaro's pick of 13 Dec 2026). Design and screenshots: design/landing-below-hero-2026-12-13/. Styles: ./landing-css.ts (scoped under .nx). The hero, the form, the thanks screen and the privacy sheet are unchanged; only ... |  |
| `screens/misc/report.tsx:57` | sample until the API has it (the student's own reports) |  |
| `screens/misc/state-screen.tsx:58` | sample until the API has it (Dimas, Level 7: fledgling) |  |
| `screens/misc/state-screen.tsx:59` | sample until the API has it |  |
| `screens/misc/state-screen.tsx:60` | sample until the API has it (answers kept from the closed session) |  |
| `screens/misc/state-screen.tsx:62` | sample until the API has it |  |

### mock-day (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/mock-day/mock-day-rules.ts:81` | sample until the API has it |  |
| `screens/mock-day/mock-day-store.ts:1` | (mock day API: the chosen date, when each paper started, and the answers). The clock keeps going when the student leaves the page. |  |

### mocks (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/mocks/maths-mock-rules.ts:182` | sample until the API has it |  |
| `screens/mocks/maths-mock.tsx:34` | ); here the preview picks and marks it. |  |

### pages (38)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/pages/me/data.ts:3` | sample until the API has it'. The maths numbers follow William's API shapes: GET /api/v1/progress (lessons[], checkpoints[]) and GET /api/v1/learning-home (next_action). |  |
| `screens/pages/me/data.ts:14` | sample until the API has it (the name the student gave the hornbill) |  |
| `screens/pages/me/data.ts:15` | sample until the API has it |  |
| `screens/pages/me/data.ts:17` | sample until the API has it |  |
| `screens/pages/me/data.ts:18` | sample until the API has it |  |
| `screens/pages/me/data.ts:19` | sample until the API has it |  |
| `screens/pages/me/data.ts:30` | sample until the API has it |  |
| `screens/pages/me/data.ts:31` | sample until the API has it |  |
| `screens/pages/me/data.ts:46` | sample until the API has it |  |
| `screens/pages/me/data.ts:90` | sample until the API has it (right-in-the-end % per lesson) |  |
| `screens/pages/me/data.ts:91` | sample until the API has it (last checkpoint score) |  |
| `screens/pages/me/data.ts:93` | sample until the API has it |  |
| `screens/pages/me/data.ts:95` | sample until the API has it |  |
| `screens/pages/me/data.ts:119` | sample until the API has it |  |
| `screens/pages/me/data.ts:190` | sample until the API has it |  |
| `screens/pages/me/data.ts:199` | sample until the API has it |  |
| `screens/pages/me/data.ts:202` | sample until the API has it |  |
| `screens/pages/me/data.ts:210` | sample until the API has it |  |
| `screens/pages/me/data.ts:226` | sample until the API has it (the prototype's "See a sample report") |  |
| `screens/pages/plan-page.tsx:38` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:40` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:42` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:44` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:46` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:48` | sample until the API has it |  |
| `screens/pages/plan-page.tsx:50` | sample until the API has it |  |
| `screens/pages/plan/plan-rules.ts:58` | sample until the API has it (William's English course) |  |
| `screens/pages/practise-page.tsx:57` | sample until the API has it (Review queue: question, island, why it is back) |  |
| `screens/pages/practise-page.tsx:70` | sample until the API has it (recheck offers) |  |
| `screens/pages/practise-page.tsx:75` | sample until the API has it (English review queue) |  |
| `screens/pages/practise-page.tsx:85` | sample until the API has it (word chest by stage) |  |
| `screens/pages/practise-page.tsx:89` | sample until the API has it (GAT daily result) |  |
| `screens/pages/quests-page.tsx:31` | sample until the API has it (today's three quests, by how the home screen looks today) |  |
| `screens/pages/quests-page.tsx:40` | sample until the API has it (active days this week, Monday first; today is Friday) |  |
| `screens/pages/quests-page.tsx:43` | sample until the API has it (this month's challenge) |  |
| `screens/pages/streak-page.tsx:25` | sample until the API has it (the month shown and today's date; October 2026 starts on a Thursday) |  |
| `screens/pages/streak-page.tsx:27` | sample until the API has it (the day a freeze was used this month) |  |
| `screens/pages/streak-page.tsx:30` | sample until the API has it (milestone rewards) |  |

### parent (13)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/parent/month-report.ts:11` | ' until the API has them. |  |
| `screens/parent/month-report.ts:162` | sample until the API has it |  |
| `screens/parent/month-report.ts:168` | sample until the API has it |  |
| `screens/parent/month-report.ts:174` | sample until the API has it |  |
| `screens/parent/parent-data.ts:4` | sample until the API has it'. |  |
| `screens/parent/parent-data.ts:23` | sample until the API has it |  |
| `screens/parent/parent-data.ts:62` | sample until the API has it |  |
| `screens/parent/parent-data.ts:74` | sample until the API has it |  |
| `screens/parent/parent-data.ts:78` | sample until the API has it (first check: 23 October 2026) |  |
| `screens/parent/parent-data.ts:104` | sample until the API has it |  |
| `screens/parent/parent-data.ts:105` | sample until the API has it (the demo's parent) |  |
| `screens/parent/parent-store.ts:29` | sample until the API has it |  |
| `screens/parent/parent-store.ts:30` | sample until the API has it (23 Oct to 22 Nov 2026) |  |

### practice-paper (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/practice-paper.tsx:31` | (phase 18): the spaced ladder (review/spaced-ladder.ts): a given-up or helped question joins Try again on step 1, back tomorrow; right first try doesn't come back. T2-03: onFinish reports every question (PaperResult.items), so the shell can add the misses to Try again ... |  |
| `screens/practice-paper.tsx:76` | (phase 18) mixed practice: where each question comes from (e.g. "N1 · Lesson 2: Factors"), or null for this lesson's own. Shown as the question's pill. |  |

### preview (1)

| Where | What the API needs to do | Code |
|---|---|---|
| `preview/demo-menu.tsx:136` | (4 Dec 2026): the rebuilt sample lessons |  |

### review (15)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/review/mistake-rules.ts:2` | (an API field on an attempt) |  |
| `screens/review/mistake-store.ts:2` | (an API field on each attempt) |  |
| `screens/review/mistake-store.ts:8` | sample until the API has it. [days ago, reason, subject, topic, question, where] |  |
| `screens/review/mixed-practice.ts:2` | Mixed practice (approved by Alvaro on 3 Nov 2026), as pure functions. |  |
| `screens/review/retry-rules.ts:34` | sample until the API has it (the API's review queue says why each question is back) |  |
| `screens/review/retry-rules.ts:151` | sample until the API has it (scheduled review questions) |  |
| `screens/review/retry-rules.ts:165` | sample until the API has it (cleared review questions) |  |
| `screens/review/retry-rules.ts:227` | sample until the API has it (proficient_at per lesson) |  |
| `screens/review/review-data.ts:68` | ) |  |
| `screens/review/review-session.tsx:38` | for William; his rules are retryOutcome in retry-rules.ts): steps 1 to 5 at 1, 3, 7, 16, 35 days, each comeback a new version of the question. The result lists every question with its new place on the ladder: Done, or See the whole list. mixed phase 18 mixed practice ... |  |
| `screens/review/spaced-ladder.ts:4` | this changes William's review rules. What his backend does today (retry_policy.py, and retryOutcome in retry-rules.ts): gave up -> back in 2 days; right after a wrong try or a clue -> back in 4 days (then the same gap again); right first try -> 7 days, 14 days, then cleared. ... |  |
| `screens/review/spaced-ladder.ts:32` | sample until the API has it (today comes from the server, the test date from the student's profile) |  |
| `screens/review/spaced-ladder.ts:83` | sample until the API has it (the review queue gives each question's step) |  |
| `screens/review/spaced-ladder.ts:147` | sample until the API has it (scheduled review questions with their step) |  |
| `screens/review/try-again-page.tsx:28` | for William): every row shows its step ("Step 3 of 5, back in 7 days") and that it comes back as a new version (a sibling question with new numbers) when the bank has one. Buttons: Start review calls onAction("review") (open ReviewSession mode "review"); "‹ Back to Practise" ... |  |

### season (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/season/outcome.tsx:17` | sample until the API has it |  |
| `screens/season/outcome.tsx:18` | What the child can do now that they couldn't at the start. // NEW: sample until the API has it |  |

### signup (17)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/signup/child-alone.tsx:9` | in the app the link can carry the child's first name |  |
| `screens/signup/parent-billing.tsx:12` | (billing API). |  |
| `screens/signup/parent-dashboard.tsx:5` | (accounts API). |  |
| `screens/signup/signup-flow.tsx:20` | (marker only, see code) |  |
| `screens/signup/signup-flow.tsx:67` | (marker only, see code) | `const SAMPLE_ACCT: Acct = { name: SAMPLE_PARENT.name, email: SAMPLE_PARENT.email, via: ...` |
| `screens/signup/signup-rules.ts:6` | (backend still to build). |  |
| `screens/signup/signup-rules.ts:103` | Version of the privacy notice the parent saw (bump when the notice changes, and ask again). |  |
| `screens/signup/signup-store.ts:2` | The family account made at sign-up: the parent, the child and the consent records. Kept in memory for the preview (the parent dashboard reads what the sign-up flow wrote). In the app this is the accounts API: |  |
| `screens/signup/signup-store.ts:25` | sample until the API has it) |  |
| `screens/signup/signup-store.ts:28` | Invites the beta team sent. The first one is the sample parent's. |  |
| `screens/signup/signup-store.ts:33` | (marker only, see code) | `export const SAMPLE_CODES = { ok: "NS-7K2P-QX4M", expired: "NS-4Q9X-LM2T", revoked: "NS...` |
| `screens/signup/signup-store.ts:35` | The two accounts on the sample sign-in chooser: the one the invite went to, and a work account. |  |
| `screens/signup/signup-store.ts:39` | (marker only, see code) | `export const SAMPLE_PARENT: ParentAccount = { name: "Rahma Sari", email: "ibu.rahma@gma...` |
| `screens/signup/signup-store.ts:40` | (marker only, see code) | `export const SAMPLE_CHILD: ChildAccount = { name: "Dimas", month: 5, year: 2014, track:...` |
| `screens/signup/signup-store.ts:42` | When the sample family signed up: 3 Nov 2026, 09:12 in Jakarta. |  |
| `screens/signup/signup-store.ts:44` | When Rahma turned the League on: 3 Nov 2026, 09:20 in Jakarta (phase 22). |  |
| `screens/signup/signup-store.ts:99` | the server makes it in the app |  |

### start (9)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/start/first-visit.tsx:36` | sample until the API has it (the default hornbill name) |  |
| `screens/start/readiness-check.tsx:25` | sample until the API has it (the student's first name and parent contact for the share sheet) |  |
| `screens/start/readiness-data.ts:162` | sample until the API has it (which first-check questions the sample student gets right) |  |
| `screens/start/readiness-store.ts:3` | (GET /diagnostics/next already resumes an attempt; it needs the parts). |  |
| `screens/start/short-check-store.ts:5` | (a guest attempt joined to the child's account at sign-up). |  |
| `screens/start/short-check.ts:19` | (a short form key, e.g. g3-sec1-2-math-short-v1, on GET /diagnostics/next for guests, and a guest attempt that is joined to the child's account at sign-up). Answers stay 24 hours on the device (SAVE_HOURS). |  |
| `screens/start/short-check.ts:56` | form key |  |
| `screens/start/short-check.ts:106` | sample until the API has it |  |
| `screens/start/welcome-store.ts:2` | (a draft on the student profile). |  |

### subject-map (1)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/subject-map.tsx:211` | until the API has them) |  |

### team (2)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/team/quiet-store.ts:2` | in the app this needs one activity date across maths, English and GAT, and a marks and notes table. |  |
| `screens/team/quiet-store.ts:7` | every name here is made up |  |

### tutoring (12)

| Where | What the API needs to do | Code |
|---|---|---|
| `screens/tutoring/family-tutoring.tsx:12` | (tutoring API). |  |
| `screens/tutoring/mentors.tsx:12` | (mentor profiles API). |  |
| `screens/tutoring/tutor-dashboard.tsx:13` | tutor accounts, rosters and the tutoring API don't exist yet. |  |
| `screens/tutoring/tutoring-data.ts:3` | (nothing exists yet). |  |
| `screens/tutoring/tutoring-data.ts:16` | "Now" in the preview: 3 Nov 2026, 16:00 in Jakarta (the same day as the rest of the sample). |  |
| `screens/tutoring/tutoring-data.ts:54` | (marker only, see code) | `export const TUTORS: Tutor[] = [` |
| `screens/tutoring/tutoring-data.ts:119` | The 8 session pack bought on 20 Oct 2026 (ends 20 Dec). Rina 3 times, then one with Bayu today. |  |
| `screens/tutoring/tutoring-data.ts:127` | (marker only, see code) | `const SAMPLE_REPORTS: ParentReport[] = [` |
| `screens/tutoring/tutoring-data.ts:136` | (marker only, see code) | `const SAMPLE_HOMEWORK: HomeworkItem[] = [` |
| `screens/tutoring/tutoring-data.ts:152` | (marker only, see code) | `export const RINA_STUDENTS: TutorStudent[] = [` |
| `screens/tutoring/tutoring-rules.ts:13` | the backend has none of this yet (packs, bookings, ratings, homework and tutor reports). |  |
| `screens/tutoring/tutoring-rules.ts:181` | A sample link for the session, the same every time for the same session. In the app the server makes a real meeting on NextScholar's own Zoom or Google account. |  |

<!-- NEW-MARKERS:END -->
