# Living Islands port: execution plan for the beta

Drafted 2 December 2026, Asia/Singapore. Turns the [porting plan](LIVING_ISLANDS_PORTING_PLAN_2026_12.md)
into slices that can be built, tested and merged one at a time. The backend design for new endpoints
is in [Backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md). Safety fixes F-024 and F-02
are in [PR #716](https://github.com/Willedward/asean_academy/pull/716).

## How the port fits the existing app

The web app already switches each learner page between two UIs with a feature flag
(`betaLearningUiEnabled`). Server pages verify the session, fetch from the API with the server
helpers (`lib/server/learning-api.ts`) and pass the results to client screens. Mutations use the
generated client helpers (`lib/api/*.ts`). The Living Islands port follows the same pattern:

```
server page (verified session, requireEnrolledLearner)
  └─ fetch learner, learning home, course map, progress (server helpers)
      └─ <StudentSession studentId today>           browser only: clears stores, sets the server's day
          └─ <LivingIslandsApp initial={...}>       fills the stores from the props in the browser
              └─ screens (unchanged look)           read stores; actions call lib/api helpers,
                                                    then refresh the affected data
```

- **One copy of the screens.** `living-islands-next/apps/web/src/living-islands/` moves to
  `apps/web/src/living-islands/` with `git mv`. Alvaro's preview tooling stays in
  `living-islands-next/preview/` and is repointed at the new folder, so design work and the app
  share one source.
- **Adapters, not screen rewrites.** A new folder `apps/web/src/living-islands/api/` maps API
  responses to the prototype's types (`Player`, islands, lessons, questions without answers). Each
  adapter has unit tests built from the generated OpenAPI types. Screens keep their props.
- **Flag and routes.** `ASEAN_ACADEMY_LIVING_ISLANDS_UI` switches `/learn` and the learner routes to
  the new UI. It is on by default in development and off in production until cutover, so a
  deployment can switch back without a rollback. The staff `/admin` area is unchanged.
- **Marking.** Practice, checkpoint, diagnostic, English and mock answers go to the API, which marks
  them. Screens render the server's result. Each slice removes its files from
  `marking-guard.test.ts`.
- **Hidden for the beta.** Family sign-up, parent views, billing, groups, human tutoring, quests and
  the waitlist stay out of the beta navigation until their backend exists. The Demo menu and
  reviewer bars stay preview-only.

## Slices

Each slice is one PR to the release candidate. It is done when its markers are gone, its files leave
the marking guard, unit tests pass, the affected browser journeys pass with the flag on, and William
has checked it on staging.

| # | Slice | Prototype areas (markers) | API used | Backend work in the slice |
| --- | --- | --- | --- | --- |
| 0 | Foundation | Move folder, shims, styles, fonts, flag, `/learn` shell on sample data | none | none |
| 1 | Shell, profile, today, maths map | `api-types.ts`, `student-store.ts`, `sample-player.ts`, `map-builder.ts`, `subject-map.tsx`, `first-visit.tsx` (~25) | `/me`, `/learning-home`, `/courses/{key}/map` | Server date on `/me` and `/learning-home`; learner profile fields (hornbill name, test month) |
| 2 | Lessons | lesson screens, `lib/mastery.ts` states (~4) | `/lessons/{key}`, start, section progress, active recall, completion | none |
| 3 | Practice and Try again | `practice-paper.tsx`, `review/*`, `practise-page.tsx` review rows (~20) | practice sessions, next, hints, give up, `/attempts` | Review-queue endpoint; protected pool flag |
| 4 | Checkpoints | `checkpoint-screen.tsx`, `checkpoint-rules.ts`, `session-results.ts` (~4) | checkpoint sessions via practice and progress | none |
| 5 | Readiness check | `readiness-check.tsx`, `readiness-data.ts` (~3) | diagnostic sessions, responses, submit, result | none (guest short check stays out) |
| 6 | Me, Plan, streak days | `pages/me/data.ts`, `plan-page.tsx`, `plan-rules.ts`, `calm-ui.tsx`, `island-mastered.tsx`, celebration and state screens (~40) | `/progress`, `/learning-home`, engagement progress | Lesson history and practice-days routes; profile fields (look) |
| 7 | English course | `screens/english/*` lessons, practice, checkpoints, diagnostic (~6) | `/english/*` course map, lessons, sessions, progress | none |
| 8 | English mocks and essays | `english-mock.tsx`, `essay-*` (~2) | `/english/mocks`, mock sessions, essay drafts to feedback report | none |
| 9 | AI tutor and reports | `tutor-panel.tsx`, `tutor-source.ts`, `misc/report.tsx` (~2) | `/tutor/sessions`, `/question-reports` | none |
| 10 | GAT | `screens/gat/*` (~2) | `/test/gat/*`, then production GAT routes | GAT publication and learner access (roadmap GAT work) |
| 11 | League and streak | `screens/league/*`, `streak-page.tsx` (~7) | `/test/engagement/*`, then production engagement | Production delivery after step 6 rules; nickname and avatar safe lists |
| 12 | Cutover | All | All | Delete bundled banks and sample data from the app build; marking guard empty; flag on in production |

Slices 1–3 come first: together they are the end-to-end path (sign in, map, lesson, practice) and
the measurement for re-estimating the rest. Slices 7–9 can run in parallel with 4–6 once slice 1
lands. Slices 10 and 11 depend on human decisions (GAT blueprint, step 6 reward rules).

## Slice 1 findings (read-only check, 3 December)

- The API's course maps fit the map screen: `units` become islands and each lesson carries
  `progress_state`, `unlocked` and its checkpoint state. `MapProgress.maths` (current island and
  lessons done) is derived from them; no new endpoint is needed for the maths map.
- The prototype's 19 built-in islands match the two real courses: same topics and the same lesson
  count in every unit. Secondary 1 is in the same order.
- **Secondary 2 is in a different order.** The prototype lists N2, N5, N6, N7, G2, G4, G5, S1, S2
  (syllabus order). The course unlocks G2, S2, N2, G4, G5, N5, N6, N7, S1. The adapter must match
  islands by topic, not by position, and the map should follow the course order, because the server
  unlocks lessons in that order. **Decision for William and Alvaro:** keep the course order
  (recommended) or change the Secondary 2 course order to syllabus order, which is a content change.
- One title differs only in capitals ("Rate and Speed" in the course). Titles come from the API.

## Tests

- **Unit:** adapter tests from OpenAPI-typed fixtures; the prototype's 655 tests move into the app's
  Vitest run; `student-state.test.ts` and `marking-guard.test.ts` stay on.
- **Browser journeys:** the 12 Playwright specs in `apps/web/e2e/` target the old screens. Each
  slice updates the journeys it touches to run with the flag on. Cutover needs every beta journey
  green with the flag on, plus the accessibility navigation spec.
- **Contract:** regenerate `schema.d.ts` whenever an endpoint is added, and keep the web contract
  check in CI.

## Working with Alvaro

- After slice 0 merges, Alvaro edits screens in `apps/web/src/living-islands/` (his preview still
  works from `living-islands-next/preview/`). Edits to the old folder location would be lost.
- New screens or sample data that need an API keep the `// NEW` marker. The marker list in
  `HANDOVER.md` is regenerated with `npm run markers`.
- Product questions from the handover (section 7 and `questions/for-william.md`) are answered in
  the decision log before the slice that needs them.

## Status

| Slice | State |
| --- | --- |
| Safety fixes (F-024, F-02 guard) | Draft PR #716 |
| 0 Foundation | Draft PR #717 (`057832ad`). Web checks, preview tooling and all browser journeys pass locally |
| 1 Map on real progress | Draft PR #720 (`97d4574f`), stacked on #717. 22 adapter tests; the journey enrols a fresh learner and opens the real first lesson from the map |
| Backend §1–§6 | In progress on branches `port/be-clock-preferences`, `port/be-review-queue`, `port/be-progress-extensions`; `port/be-mixed-practice` paused |
| 2–6 wiring plan | Written: [slices 2–6](LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md) |
| 2–12 | Not started |
