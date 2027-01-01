# Living Islands: handover notes for William

Short notes on the frontend audit fixes (6 Nov 2026) and what is left for you. Audit IDs are from the frontend audit.

## What changed (no visible change for users)

| ID | Where | What |
|---|---|---|
| F-04 | `student-store.ts` (`tryAgainCounts`, `TryAgainCountsContext`, `useTryAgainCounts`) | Try again counts have one source. The shell works them out during render from its Try again log and passes them down through context. `StudentState.tryAgain` and `setTryAgain` are gone. |
| F-05, F-21 | `lib/dates.ts` | One `today()` (the sample date, 3 Nov 2026, by default) and `now()` (the current time on that date, for consent records). Sign-up, the parent dashboard, the family and parent stores, the league and group stores all read it. `MONTHS`, `TEST_MONTHS` and the test-day helpers live here; student-store and plan-rules re-export them. **In the app:** call `setToday(serverDate)` once and never `new Date()` in render. |
| F-06 | `preview/living-islands-preview.tsx` | The first render no longer reads `window`. The Phone frame and `#app` full screen are set in a layout effect. |
| F-08 | `screens/checkpoint-rules.ts` | `markCheckpoint`, `newRun` and `demoRun`, used by the checkpoint screen and the map's Demo checkpoint. Tested. |
| F-12 | `lib/store.ts` (`useStoreSelector`) plus `useXSelector` in every store | Selector hooks: `usePlanKind`, `usePlanLock`, `useTrack`, `useHornbillName`, `useTestMonth`, `useFirstName`, `useLeagueSelector` and others. Screens that read one field use them. Zustand's `useStore(store, selector)` is a drop-in replacement. |
| F-14 | `lib/countdown.ts` (`useCountdown`) | Maths mock and GAT mock timers count down to a deadline, and time up is handled from the tick. **In the app:** the server should keep the deadline for a real mock. |
| F-17 | `lib/viewport.ts` | Island view uses `useStill()`. The celebrations switch, lesson jump links and English passage scroll use the shared reduced-motion helpers. |
| F-19 | tests | `levelsGained` (moved to `league-rules.ts`), `planGate`, `markCheckpoint`, dates, countdown, Try again counts. |
| F-24 | league and group cheer lists | Stable keys instead of index keys. Fixed lists (stops, parts, dots) keep their index keys. |
| F-07 | see below | The Demo "open / close my island" request is now a call: `mapRef.current.showIsland(open)` (`SubjectMapHandle`). The other effects keyed on a nonce now use `useEffectEvent`, so they read fresh values and need no `eslint-disable`. |

## F-07: nonce props still left (for you to decide)

These still work as "change `n` to ask again" props. Their effects are lint-clean now, but they are still effects acting as event handlers.

1. **`SubjectMap` `goTo`, `open`, `demoCheckpoint`**: the shell changes `progress` in the same click (Demo steps, "Home screen", "Checkpoint: pass"). An immediate call would read the map from before that change. Once progress lives in a store (F-03), turn them into store actions or `SubjectMapHandle` methods.
2. **`SubjectMap` `replayArrival` → `IslandView` / `PhoneIslandView` `arrival`**: a number nonce.
3. **`IslandView` / `PhoneIslandView` `say`** (`{ text, n }`): the hornbill's speech bubble. It could be a handle (`islandRef.say(text)`), but `IslandView`'s ref is already used by the zoom animation.
4. **Shell overlays with `n`** (sign-up, English, words, mocks, tutoring, billing, short check) and **`page.n`**: `n` is used as a React `key` to remount a layer or page. In the app these become routes.
5. **`eslint-disable react-hooks/exhaustive-deps` still in** `screens/sail.tsx`, `screens/pages/plan-page.tsx`, `screens/pages/practise-page.tsx`, `screens/start/short-check-flow.tsx`, `screens/tutoring/family-tutoring.tsx`, `screens/misc/report.tsx`, `screens/misc/interest-page.tsx`, `screens/misc/interest/hero-scene.tsx`, `screens/signup/signup-flow.tsx` and `screens/mocks/essay-checkpoint.tsx` (10, down from 25). Most are "run on open" effects. `useEffectEvent` fixes them the same way.

## Not done (your call)

F-01 (content API and lazy JSON), F-02 (server-side marking), F-03 (a progress store or backend for the shell's learning state) and F-25 (the `// NEW` endpoint list and a type check against the real `@/beta-kit` and `@/lib`).
