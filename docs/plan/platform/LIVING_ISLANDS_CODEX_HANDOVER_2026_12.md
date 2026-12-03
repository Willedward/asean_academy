# Living Islands port: handover to Codex

Written 3 December 2026, Asia/Singapore, for the next coding agent. William asked Claude to stop at
about 80% of the beta port and hand over. Read this first, then the documents it links.

## Where things stand

The beta uses Alvaro's new learner UI ("Living Islands"). The prototype now lives inside the real web
app at `/islands`, behind `ASEAN_ACADEMY_LIVING_ISLANDS_UI` (off by default), sign-in and enrolment.
Each part was built as a slice with its own stacked draft PR. **Nothing is merged, and the slices have
never been run together.** Claude has stopped: no agents are running and every slice branch is pushed.

| Slice | What it covers | Branch | PR |
| --- | --- | --- | --- |
| Safety | Per-student state off the server; marking guard | `fix/living-islands-safety` | #716 |
| 0 | Screens moved into `apps/web`, flag, fonts | `port/living-islands-foundation` | #717 |
| 1 | Map on real maths progress | `port/living-islands-slice-1` | #720 |
| – | Shared content adapter | `port/living-islands-content-foundation` | #721 |
| 2 | Maths lessons | `port/living-islands-slice-2` | #722 |
| 3a | Practice papers | `port/living-islands-slice-3a` | #724 |
| 3b | Try again (review queue) | `port/living-islands-slice-3b` | #729 |
| 4 | Checkpoints | `port/living-islands-slice-4` | #726 |
| 5 | Readiness check | `port/living-islands-slice-5` | #725 |
| 6 | Me, Plan, practice days | `port/living-islands-slice-6` | #727 |
| 7a | English map, lessons, practice | `port/living-islands-slice-7a` | #731 |
| 7b | English checkpoints and diagnostic | `port/living-islands-slice-7b` | #733 |
| 9 | AI maths tutor, question reports | `port/living-islands-slice-9` | #730 |
| 10 | GAT timed test (test preview only) | `port/living-islands-slice-10` | #734 |
| 11 | Real streak; league (test preview only) | `port/living-islands-slice-11` | #732 |
| Backend | Server date, preferences, progress history, review queue | `port/backend-extensions-1-4` | #723 |
| Docs | These plans and the review board | `docs/living-islands-port-plans-dec03` | #728 |

Who is built on whom:

```
rehearsal/reconcile-integration-dec02   (release candidate)
└─ 0 foundation ── backend #723
   └─ 1 ─ content ─ 2
                    ├─ 3a ─ 4 ─┬─ 3b  (has backend #723 merged in)
                    │          └─ 9
                    ├─ 5
                    └─ 6  (has backend #723 merged in)
                       ├─ 7a ─ 7b
                       └─ 11 ─ 10
```

## What is left, in order

### 1. Combine the slices and prove them together (do this first)

This is the largest remaining risk. Create `port/living-islands-integration` from
`port/living-islands-slice-3b`, then merge, testing after each:

1. `port/living-islands-slice-9`
2. `port/living-islands-slice-5`
3. `port/living-islands-slice-10` (brings 6 and 11)
4. `port/living-islands-slice-7b` (brings 7a)
5. `origin/feature/bulk-question-authoring-pipeline` (the review site's branch: #713, #718, #719 and
   anything newer)

Conflicts found by trial merges on 3 December. Keep both sides unless the code says otherwise:

| Merging into slice 3b | Conflicting files |
| --- | --- |
| Slice 9 | None |
| Slice 5 | `lib/server/learning-api.ts`, `seed_e2e.py` |
| Slice 10 (with 6 and 11) | `islands-app.tsx`, `islands/page.tsx`, `lib/server/learning-api.ts`, `api/live-routes.ts`, `live-app.ts`, `screens/island-mastered.tsx`, preview `tsconfig.json`, `seed_e2e.py` |
| Slice 7b, after slice 10 | `islands-app.tsx`, `islands/page.tsx`, `api/live-routes.ts`, perhaps more once the earlier merges are in |
| `feature/bulk-question-authoring-pipeline` | None |

A merge without conflicts can still be wrong: check `live-routes.ts` by hand, because every slice repoints targets there.
After merging, regenerate the contract and run every check below, including the **whole** Playwright suite.

Then fix what only shows up once combined:

- [ ] The review list has no permanent way in. With nothing due, a learner can't open "Coming back
  later" or "Cleared". Add an entry on the rail or Me.
- [ ] Nothing links to `/islands/reports`. Slice 6 hides the Settings row that would.
- [ ] Me has no Readiness tab (slice 5 and slice 6 were siblings).
- [ ] The Practise page still says "still being built".
- [ ] The practice result doesn't name the day a question comes back (the review queue now knows it).
- [ ] New learners land on `/diagnostics` after onboarding. Send them to `/islands/readiness` when the
  flag is on.
- [ ] The harbour's Up next card, the English check link and the review links were only tested on their own branches.
- [ ] No browser run covers a failed English checkpoint and its retry, or the league and GAT previews switched off.
- [ ] Phone layouts were barely checked in a browser. Check every ported screen at 390 px.

### 2. GAT for the December beta

Slice 10 gives the timed test screen only. Today there are 6 synthetic questions on test-only routes.

- [ ] **William first:** approve the blueprint (checklist step 3). Prepare a short proposal to react to.
  The roadmap suggests 60 practice items, 30 baseline, 30 endline and 8 strategy lessons. Don't author
  real questions before approval.
- [ ] Can start now: design the contract additions (an image field for questions and choices, names for
  question types), publication, learner access, and production routes with the same rules as the test
  ones (server deadline, server marking). See [backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md) §7.
- [ ] After approval: author original questions, then human academic and editorial review.
  `living-islands-next/tools/gat-bank` can export the prototype generator's output as draft material.
- [ ] GAT practice, lessons and "Today's 5" have no backend and are not ported: slice 10 is the timed test
  only. Build whichever of them the approved plan puts in the December beta.
- [ ] Make the copy match the real form. The lighthouse card promises "100 questions in 60 minutes".
- [ ] Replace the test gate for GAT only when the content is approved and published.

### 3. Slice 8: English mocks and essays (the last unbuilt screens)

Spec: [wiring dossier, slices 7–11](LIVING_ISLANDS_WIRING_SLICES_7_TO_11.md), "Slice 8". Build on 7b,
whose diagnostic route is meant to be reused for mocks. Essays go up to self-review; live automated
feedback stays "not released" behind the
[release gate](../content/english/ENGLISH_ESSAY_LIVE_RELEASE_GATE.md).
Do not carry over the prototype's promise of human "alumnus" marking in about 3 days: nothing provides it.

### 4. Mixed practice ("Practise again")

[Backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md) §5 and §6. Not started:
`port/be-mixed-practice` has no commits. Ask William whether the beta needs it.

### 5. Slice 12: cutover

- [ ] Delete the bundled banks and sample data from the app build, and empty `marking-guard.test.ts`.
  Some entries stay only because Alvaro's preview uses them, so agree with Alvaro how the preview gets its data.
- [ ] The `/islands` map still imports the GAT puzzle generator (`lib/gatgen.ts`, answers included) through
  `course.ts`, `lib/gat-curriculum.ts` and the shell's lazy preview GAT screen. No button opens it, but it must go.
- [ ] The shell (`preview/living-islands-preview.tsx`) still carries the preview's sample screens into the app bundle. Split them out.
- [ ] Confirm no `/islands` route loads a bundled bank. Slice 5's agent noticed the English course JSON
  still reaching the map and readiness routes through shared modules. `english-live.test.ts` shows how
  to trace imports.
- [ ] Finish the lint burn-down. `port/fe-lint-burndown` holds unverified part-work from slice 0, local
  only. Use it as a guide on the combined branch rather than merging it.
- [ ] Switch `/learn` to the new UI under the flag, then repoint the old browser journeys.
- [ ] Hosted acceptance on staging (checklist step 11), then William turns the flag on.

## Rules that must hold

- **No answers in the browser.** The server marks everything. Never import `content/*.json`,
  `lib/answer-check.ts` `checkAnswer()` or `lib/gatgen.ts` on an app route.
- **Per-student state is browser only.** Wrap screens in `StudentSession`. Store writes throw on the server.
- **No tutor, hints or solutions** in checkpoints, diagnostics or mocks.
- **The league stays unreachable for real learners until January, and GAT until its content is approved and
  published.** The gates are `lib/server/league-preview.ts` and `lib/server/gat-preview.ts`.
- **One copy of the screens**, in `apps/web/src/living-islands`. Alvaro's preview in
  `living-islands-next/preview` builds that same folder, so keep its checks passing.
- Draft content stays draft. Agents never approve or publish content, and never record a human decision.
- Migrations are additive. `202612030063` is taken, and IDs must increase. Bump `REQUIRED_SCHEMA_REVISION` with them.
- Don't merge PRs or change hosting settings without William's say-so.

## How to run the checks

Keep the Mac awake (`caffeinate -is <command>`). Sleep caused hours of false test timeouts.

```bash
corepack pnpm install --frozen-lockfile
cd apps/web
corepack pnpm typecheck && corepack pnpm lint && corepack pnpm build
npx vitest run --maxWorkers=3        # more workers time out when the machine is busy

cd ../../living-islands-next/preview && npm ci && npm run check && npm test && npm run build
```

For API and browser tests, use a **disposable** PostgreSQL database, never a hosted one, and prepare it
in the order CI does (`.github/workflows/ci.yml`, "Authenticated beta browser journeys"): migrations;
catalogue, course and English imports; `seed_e2e.py`; `seed_gat_preview.py`; `seed_engagement_preview.py`.
Then set `E2E_DATABASE_URL`, `E2E_GAT_PREVIEW=true`, `E2E_ENGAGEMENT_PREVIEW=true` and
`E2E_ESSAY_JOB_PREVIEW=true`, and run `npx playwright test` in `apps/web`.

- Recreate the database for every Playwright run. The journeys change it, and the seed refuses to run twice.
- Run one Playwright at a time, because the ports (3100 and 8100) are fixed.
- In a journey, after opening a page while signed out, wait for the login redirect before the next
  `page.goto`: `await expect(page).toHaveURL(/\/login\?next=/)`. Missing this passed locally and failed CI twice.
- Each journey owns one learner in `seed_e2e.py`. IDs ending `…0007` to `…0018` are taken or reserved.
- Check GitHub CI after every push. Local passes were not enough.

The branches are ordinary local git branches, also on GitHub unless noted above. Their worktrees under
`/private/tmp/ns-*` can disappear after a restart; `git worktree prune` and a fresh `git worktree add` fix that.

## Decisions William made on 3 December 2026

- **League: January, not December.** Keep it hidden in the December beta. The real streak stays.
  The paid pilot does not wait for a league week.
- **GAT: in the December beta.** The blueprint itself is not approved yet, and GAT stays behind its
  test gate until reviewed content is published through the supported workflow.
- **AI tutor: no parent consent needed.** Don't build a consent check or the prototype's parent switch
  for it. This covers the tutor only; automated essay feedback keeps its guardian consent gate.

## Decisions waiting for William

| Decision | Why it matters | Default in the code |
| --- | --- | --- |
| **GAT blueprint** | Reasoning types, question counts, timing, difficulty, scoring, practice and lesson scope (checklist step 3). **Blocks GAT for December** | None: real GAT can't be written without it |
| League and reward rules, nickname and avatar lists | Needed for January (step 6) | Hidden |
| Pilot timezone | "Today", streaks and due days. The review daily cap still counts in Asia/Singapore, so pick one | Asia/Jakarta |
| Secondary 2 island order | Drawn in syllabus order, unlocked in course order | Drawing kept; done islands matched by topic |
| Hornbill-name block list | Needs a safeguarding review (step 4) | Starter list |
| Human essay marking promise | Changes what families are told | Not promised |
| Skipping readiness-check questions | The server needs every answer | Skipping not allowed |
| First English route; very short lessons such as E0.1 | English scope (step 3) | All authored lessons, course order |

Each PR lists its smaller product questions and the default used.

## William's own review work

William reviews maths questions alongside this. The order and log are on the
[review board](../STEP_2_OWNER_AND_REVIEW_CAPACITY_ROSTER_2026_12.md): log each batch William reports, and
fix questions through one claimed batch per PR. Still to approve: `g1-l3-002` r4 in `g3-sec1-g1-b001`
(merged in #713) and `g1-l2-013` r2 in `g3-sec1-g1-b002`. Six Secondary 1 diagnostics (N1, N3, N4, N5, N7,
G5) can't be reviewed until their reviewer packets are generated.

## More detail

- [Execution plan](LIVING_ISLANDS_PORT_EXECUTION_2026_12.md) and [porting plan](LIVING_ISLANDS_PORTING_PLAN_2026_12.md)
- Wiring dossiers: [slices 2–6](LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md), [slices 7–11](LIVING_ISLANDS_WIRING_SLICES_7_TO_11.md)
- [Backend extensions](BACKEND_EXTENSIONS_ARCHITECTURE_2026_12.md)
- [Human action checklist](../HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md)
- Alvaro's notes: `apps/web/src/living-islands/HANDOVER.md` on the port branches
