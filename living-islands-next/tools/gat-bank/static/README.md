# GAT question bank v1 (draft, regenerated 2 Nov 2026 with gatgen v5)

Built by `gatgen v4` (living-islands-next/apps/web/src/living-islands/lib/gatgen.ts) with the exporter in
`living-islands-next/tools/gat-bank/`. Same shape as William's maths bank in `backend_resources/question_bank`,
so his loader, review tools and pools need the fewest changes.

Think of it like the maths bank's twin: same folders, same review packets, same pools. The one big difference is
that every GAT question is a recipe (generator version + puzzle kind + seed + settings), so it can be rebuilt or
redrawn at any size. The stored puzzle JSON is still the source of truth, in case the generator changes later.

## What is here

| Folder | What | Maths equivalent |
|---|---|---|
| `g3_gat/v1/blueprint.json` | counts, difficulty mix, hint and choice rules | `blueprint.json` |
| `g3_gat/v1/questions/` | 2,220 question files (1,920 practice in 19 families + 300 mock) | `questions/` |
| `g3_gat/v1/assets/` | one SVG per question (puzzle on top, choices below) | `assets/` |
| `g3_gat/v1/batches/` | 79 batch manifests (74 of 26 or fewer, 5 mock forms of 60) | `batches/` |
| `g3_gat/v1/review_packets/<batch>/` | index.html, review.md, review.csv, questions.json, validation.json, manifest.json | same |
| `g3_gat/v1/forms/` | five 2024+ mock forms (60 questions, parts A to E) | English `EnglishAssessmentForm` |
| `courses/g3_gat/v1/question_pools/` | one pool file per rule family | `courses/.../question_pools/` |
| `schema/gat-question-v1.schema.json` | the question format | `question-v1.schema.json` |
| `generation-report.json` | how many were generated, rejected and kept | none |

## The question format in one breath

The maths `question-v1` frame (stable_key, difficulty 1 to 5, 2 stage hints, solution steps, provenance, assets)
with the English `single_choice` response (options A to H, `correct_key`, one rationale per option: the
"why not B?" lines). Extra blocks: `generation` (how to rebuild it) and `puzzle` (the grid data).

## Pools per family (19 families)

- 2 drill pools of 12 (`lesson_practice`, first 4 guided)
- 2 parallel rule checks of 8 (`unit_checkpoint`, matched difficulty)
- the rest as `adaptive_reserve` for Today's 5 and retries (64 at full size)

## Numbers

- 5,699 puzzles generated, 0 failed the automatic checks, 1,883 thrown away as repeats, 2,220 kept.
- 104 per family, except the moving square: 48 (it has only 72 different grids; the rest go to mocks).
- Difficulty (whole bank): 1: 356, 2: 423, 3: 963, 4: 253, 5: 225.
- Every question: exactly one answer under the simple rules a student might try, distinct choices, no
  "most common value" shortcut, 2 hints that never name or describe the answer, a rationale for every choice, no em dashes.
- Choices: 6 in practice, 6 in mock parts A and B, 8 in C to E. `node tools/gat-bank/run.mjs <out> 5` rebuilds everything with 5 (A to E).

## v5 changes (2 Nov 2026)

- Complete the picture now includes "complete the pattern" (a repeating texture with a 2 by 2 hole, Raven set A style): thousands of different puzzles instead of 12.
- Five more types: instruction picture, add then take away, overlap shading, two line rules, half and half.
- The app teaches them in 3 toolkit lessons + 5 rule groups (study plan of 2 Nov); pools stay per family.

## Known gaps (see questions/product-and-technical.md)

- The old woven "complete the picture" still has only 12 variants; mocks use 1 per form, so they repeat it.
- Nothing is reviewed yet. Alvaro and William review, Claude pre-screens first, beta play is the last check.
