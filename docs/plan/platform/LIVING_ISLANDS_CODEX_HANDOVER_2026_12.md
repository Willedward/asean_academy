# Living Islands port: handover

Updated 4 December 2026, Asia/Singapore. For whichever coding agent continues (Claude or Codex).

## Where things stand

Everything is in one branch, **`port/living-islands-integration`** (draft [PR #735](https://github.com/Willedward/asean_academy/pull/735)).
The separate slice PRs (#716, #717, #720 to #734) are all contained in it. Do new work from this branch.

The beta uses Alvaro's new learner UI at `/islands`, off unless `ASEAN_ACADEMY_LIVING_ISLANDS_UI` is set.

| Area | State |
| --- | --- |
| Maths: map, lessons, practice, reviews, checkpoints, readiness check | Built and tested together |
| English: map, lessons, practice, checkpoints, readiness check, mocks, essays to self-review | Built and tested together. Automated essay feedback stays behind its release gate |
| Me, Plan, practice days, AI maths tutor, question reports | Built and tested together |
| GAT: rotating timed sets, practice by type, pictures, review and publication, draft generator | Built. Off until sets are published and `ASEAN_ACADEMY_GAT_ENABLED` is on. No real questions exist |
| League | January. Test preview only |

Nothing is merged to a release branch and nothing is switched on.

## What is left, in order

1. **GAT questions.** William and Alvaro mark which of the 19 types match the real test
   ([plan and sheet](GAT_DECEMBER_BETA_PROPOSAL_2026_12.md)). Then set the types, counts and number of choices in the
   config for `living-islands-next/tools/gat-bank` (usage in its `DRAFT_BANK.md`), generate the 150 draft questions in
   5 sets of 30 plus separate practice questions, and hand them to human reviewers. Use at least 3 of a type in a set
   where possible: smaller types share one line in the result, so a score never gives an answer away.
2. **Release route.** `main` is far behind. Agree with William how this branch reaches staging and production. The
   migrations `202612030063` and `202612040064` must run first.
3. **Staging acceptance** with the flag on: Google sign-in, every journey on a real phone, accessibility, backup and
   rollback (checklist step 11).
4. **Replace the old learner pages.** `/learn` and the other current pages still exist beside `/islands`. Point them
   at the new UI under the flag once staging passes.
5. **Optional:** practice across several lessons (backend extensions §5) if William wants it. The unverified lint
   part-work in `port/fe-lint-burndown` is a guide only.

Known smaller gaps: the study plan is kept in the browser, not on the account. The GAT map art still names "Today's 5"
and lesson islets that don't exist. The map's load-error page links to the old `/learn`. The generator has no automated
test, and the new GAT rate limits and release-gate branch have none of their own.

## Rules that must hold

- **No answers in the browser.** The server marks everything. Never import `content/*.json`,
  `lib/answer-check.ts` `checkAnswer()` or `lib/gatgen.ts` on an app route.
- **Per-student state is browser only.** Wrap screens in `StudentSession`. Store writes throw on the server.
- **No tutor, hints or solutions** in checkpoints, diagnostics or mocks.
- **The league stays unreachable for real learners until January** (`lib/server/league-preview.ts`). **GAT opens only
  with published sets and `ASEAN_ACADEMY_GAT_ENABLED`.** Agents never publish sets or turn it on.
- **One copy of the screens**, in `apps/web/src/living-islands`. Alvaro's preview in
  `living-islands-next/preview` builds that same folder, so keep its checks passing.
- Draft content stays draft. Agents never approve or publish content, and never record a human decision.
- Migrations are additive. `202612040064` is the latest, and IDs must increase. Bump `REQUIRED_SCHEMA_REVISION` with them.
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
| **Which of the 19 GAT types match the real test, and 5 or 6 choices** | Blocks writing real questions | 5 choices; no types chosen |
| Contact for account deletion requests | The app says to message the team but gives no address. **Needed before outside learners join** | No address shown |
| Progress totals for a Level 1 learner | Me and the map count all 19 islands, the plan counts only their level | All 19 |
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
