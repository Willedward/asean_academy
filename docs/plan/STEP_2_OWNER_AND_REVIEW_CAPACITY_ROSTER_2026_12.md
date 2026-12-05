# Step 2 best effort ownership and review board

Updated 2 December 2026, Asia/Singapore. Working board for
[human checklist step 2](HUMAN_ACTION_CHECKLIST_FROM_2026_11_28.md#2-run-review-and-ownership-as-capacity-allows).

## How to work

William and Alvaro intend to split Maths, English, GAT and editorial review equally
as their time permits. Each reports 30–40 **total** hours per week, including
other work. No weekly review allocation or completion date is assumed. The
[roadmap's review estimate](LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#human-review-is-a-separate-capacity-budget)
is background for later planning, not a quota for this board.

1. Pull the next technically ready packet in an agreed beta scope. Record who
   actually takes it, its revision, what they finish and any correction needed.
2. Make the academic and editorial decisions separately on the current revision.
   Opening a packet or timing it does not count as approval. Verify subject
   competence and the required account role before assigning a decision.
3. If a packet is blocked, record the reason and move to the next useful task.
   Continue the scope decisions in step 3 in parallel; they will determine which
   English and GAT work should be pulled next.
4. Review the completed and blocked work on 6 December, then at short regular
   intervals. Set a date forecast only when actual throughput and remaining scope
   make one credible. Do not slow the work to collect speculative hours.

This approach keeps review moving. Publication and external beta commitments
still need the required approvals, an essay calibrator if essay feedback is in
scope, and reachable owners and backups for live incidents and payment issues.

## Review split, 5 December 2026

Status from the 4 December backup of the review site: **103 of 2,052 maths questions and 3 of 87 maths lessons are
fully approved, and nothing in English or GAT yet** (about 2,630 items still need both decisions). Done: the 13 ready
maths diagnostic batches, `g3-sec1-g1-b002`, and 25 of 26 in `g3-sec1-g1-b001`. Content review shows live progress
for each batch; anything approved after the backup is not counted here.

Each person owns whole batches and records **both** decisions on them (subject and editorial), so the two never open
the same batch. Both need the `academic_admin` role for subject decisions. Swap streams if one of you is stronger in a
subject; keep each stream with one person.

| Order | William | Alvaro |
| ---: | --- | --- |
| 1 | `g1-l2-002` revision 3, the last item of `g3-sec1-g1-b001` | English assessment forms (baseline, endline, mocks): unit `english-protected-forms` |
| 2 | The 6 Sec 1 starting/final check batches not yet done, 4 questions each: `g3-sec1-n1-diagnostic-b001`, `g3-sec1-n3-diagnostic-b001`, `g3-sec1-n4-diagnostic-b001`, `g3-sec1-n5-diagnostic-b001`, `g3-sec1-n7-diagnostic-b001`, `g3-sec1-g5-diagnostic-b001`. The checks open only when all 19 topics are approved | English modules in order, E0 to E9: filter by unit `english-e0` to `english-e9` (lessons, questions and passages together, then each module's checkpoint form) |
| 3 | GAT `gat-b001-set-1` to `set-5`, then the `gat-b001-practice-*` sets | Sec 2 maths in course order: G2, S2, N2, G4, G5, N5, N6, N7, S1, each `b001` to `b004` with its lessons (unit `g3-sec2-…`) |
| 4 | Sec 1 maths in course order: N1 (unit `g3-sec1-n1`: lessons, 40 earlier questions, `b001` to `b003`), N2 `b001` to `b004` (marked complete in the files but **not approved on the site**), N3, N4, N5, N6, N7, G1 `b003` and `b004`, G5, S1, each with its lessons | English essay prompts and rubric (13 + 1), last: essay feedback is not in the first beta |
| Size | About 1,280 items | About 1,370 items |

English items are longer to check (passages and multi-part questions), so the item counts are roughly balanced in time.
The two courses (`g3-sec1-math`, `g3-sec2-math`) are approved by whoever finishes their level last.

## Working coverage

`Proposed` is a planning suggestion, not confirmation that the person has
accepted or has the needed authority. Assign an individual when they take an
item. Record absences when known, and resolve critical backups before launch.

| Lane | Working coverage | Still to resolve |
| --- | --- | --- |
| Maths academic and editorial review | William / Alvaro pool | Assign the first packet and verify each decision-maker's role |
| English academic and editorial review | William / Alvaro pool | Choose first learner route, then assign groups |
| GAT academic, blueprint and editorial review | William / Alvaro pool | Agree blueprint and assign first review item |
| English essay calibration | TBD | Name calibrator before essay feedback release |
| Academic publication requests | William proposed; verified `academic_admin` access | Confirm publication owner |
| Safeguarding and privacy decisions | William proposed | Confirm decision and escalation route |
| Business and finance | Alvaro proposed | Confirm Alvaro's agreement |
| Support first response | Alvaro proposed | Confirm Alvaro's agreement |
| Incident command and escalation | William proposed | Confirm primary and reachable backup |
| Deployment, incident and payment exception backups | TBD | Name before inviting external learners; record holiday gaps |

The web role `content_admin` can record editorial decisions; Mathematics and
English academic decisions require `academic_admin`. That role has broader
administrator powers. The [Maths reviewer guide](MATH_REVIEWER_GUIDE.md#before-you-start)
describes the review workflow. Account access and actual packet assignment are
separate facts.

## Starting queue

The `review-readiness` command run on 2 December against the review branch source
reported **84 technically ready batches, 6 blocked diagnostic batches and 4
already complete**. Technical readiness is not academic approval. Confirm the
source revision is still frozen before taking a batch.

| Item | Size | Working state | Next action |
| --- | ---: | --- | --- |
| `g3-sec1-g1-b001` | 26 questions | Complete 1–6 code legend added to `g1-l2-005` r2 and `g1-l3-006` r4 in merged [PR #710](https://github.com/Willedward/asean_academy/pull/710). `g1-l3-002` r4 was rewritten as a genuine difficulty 3 problem in merged [PR #713](https://github.com/Willedward/asean_academy/pull/713); the review API serves release `d8339d2` with current content and a startup fix from [PR #719](https://github.com/Willedward/asean_academy/pull/719). | Re-review the current revisions, especially `g1-l3-002` r4, and record Mathematics and Editorial decisions. Check the other difficulty 3 items individually before approving the batch. |
| `g3-sec1-g1-b002` | 26 questions | Complete 1–6 code legend added to `g1-l2-013` r2 in merged [PR #711](https://github.com/Willedward/asean_academy/pull/711); corrected content deployed on the review site | Re-review this new revision and record Mathematics and Editorial decisions |
| `g3-sec2-s1-b001` | 26 questions | Technically ready in 2 December snapshot | Take after the first batch or in parallel if reviewers are available |
| `g3-sec1-g1-diagnostic-b001` | 4 questions | Hosted screenshot confirms 4 subject, 4 editorial and 4 fully approved; 0 changes requested | Review complete for the currently displayed revision; publication request is a separate step |
| Two English groups and two lessons | TBD | Awaiting first-route/scope choice | Select exact revisions, then pull into review |

## Maths review order

Set on 2 December from the `review-readiness` run against the review site source at
`e72e1af4` (84 ready, 6 blocked, 4 complete). Tick a batch only when Content review
shows every item fully approved on its current revision.

1. **Finish open work:** `g3-sec1-g1-b001` (3 new revisions, including #713) and
   `g3-sec1-g1-b002` (1 new revision).
2. **Ready diagnostics, 4 questions each:** Sec 1 `n2`, `n6`, `s1`; Sec 2 `g2`,
   `s2`, `n2`, `g4`, `g5`, `n5`, `n6`, `n7`, `s1` (all `...-diagnostic-b001`).
   The Sec 1 `n1`, `n3`, `n4`, `n5`, `n7` and `g5` diagnostics are blocked until
   their reviewer packets are generated; insert them here once ready.
3. **Sec 1 practice, in course order:** `n1` b001–b003, then `n3`, `n4`, `n5`,
   `n6`, `n7` b001–b004, then `g1` b003–b004, then `g5` and `s1` b001–b004.
   Sec 1 `n2` b001–b004 is marked complete in the files, but the review site has **no approvals** for its 104
   questions (4 December backup). They can't be published until both decisions are recorded there.
4. **Sec 2 practice, in course order:** `g2`, `s2`, `n2`, `g4`, `g5`, `n5`, `n6`,
   `n7`, `s1`, each b001–b004.

Record progress here or in the authoritative review system. If using this board,
add a dated row with item/revision, actual reviewer, academic and editorial
decisions, correction needed and next action. Capture elapsed minutes only when
it helps later planning; do not treat timing as a separate gate.

| Date | Item and revision | Reviewer | Academic decision | Editorial decision | Correction / next action |
| --- | --- | --- | --- | --- | --- |
| 2 Dec 2026 | `g3-sec1-g1-b001`, `g1-l2-005` r2 and `g1-l3-006` r4 | William | New revisions need review | New revisions need review | Full code legend added in merged PR #710 and deployed; decisions on old revisions do not carry over |
| 3 Dec 2026 | `g3-sec1-g1-b001`, `g1-l3-002` r4 | William / Codex | New revision needs review | New revision needs review | The former 2:3 straight-line ratio item was too easy for difficulty 3. Merged PR #713 replaces it with a ratio and angle-split problem. The API reports release `d8339d2` ready and content current; inspect the hosted preview before deciding. |
| 2 Dec 2026 | `g3-sec1-g1-b002`, `g1-l2-013` r2 | William / Codex | New revision needs review | New revision needs review | Full code legend added in merged PR #711 and deployed; decisions on old revision do not carry over |
| 2 Dec 2026 | `g3-sec1-g1-b001`, `g1-l3-002` r4 | William | New revision needs review | New revision needs review | Difficulty 3 label was inflated; replaced with a two-step ratio and angle-split question (answer 63°, 3 marks) in [PR #713](https://github.com/Willedward/asean_academy/pull/713). All CI passed; Claude checked the working. Merge, release the batch claim, wait for deploy, then review |
| 2 Dec 2026 | `g3-sec1-g1-b001`, all 26 revisions displayed before #713 (includes `g1-l2-005` r2, `g1-l3-006` r4, `g1-l3-002` r3) | William | 26 of 26 approved, screenshot verified | 26 of 26 approved, screenshot verified | 26 fully approved, 0 changes requested. PR #713 was still open, so `g1-l3-002` was approved at r3. After #713 merges and deploys, approve `g1-l3-002` r4 to return the batch to 26 of 26 |
| 2 Dec 2026 | `g3-sec1-g1-diagnostic-b001`, exact revision not captured | William | 4 of 4 approved, screenshot verified | 4 of 4 approved, screenshot verified | 4 fully approved, 0 changes requested; check the full `g3-sec1-g1-b001` batch next |

Difficulty screening for `g3-sec1-g1-b001`: `g1-l3-001`, `g1-l3-003`, `g1-l3-005`, `g1-l3-006`, `g1-l3-007` and `g1-l3-008` also look easier than the level 3 rubric on a first pass. These are review candidates, not recorded decisions. Solve and assess each before approving it; request changes for any that do not require multi-step application or interpretation with a method choice.
