# Making draft GAT questions

`draft-bank.mjs` turns a list of question types into draft questions, pictures, timed sets and
practice sets, in the format the app reads (content contract v2). It never approves or publishes.

```bash
cd living-islands-next && npm ci --prefix preview
node tools/gat-bank/draft-bank.mjs my-config.json /tmp/gat-draft
cd .. && uv run --project question_bank python -m question_bank.gat_bank /tmp/gat-draft/bank
```

Open `/tmp/gat-draft/look.html` to see every question with its right choice marked.
`report.json` holds the counts for each type.

## The config

Copy [`draft-bank.config.example.json`](draft-bank.config.example.json), which makes 5 tests of 30
questions in 18 minutes. Its numbers per type are an example, not an approved blueprint.

| Field | Meaning |
|---|---|
| `name` | Part of every key. Use a new name for each batch. |
| `choices` | 5, 6 or 8. A type may set its own. Eight types cannot make 8. |
| `colour` | Colours instead of white, grey and black. A type may set its own. |
| `first_seed` | Change it for a different batch. The same config always gives the same questions. |
| `test` | How many sets, questions in each, and minutes. Leave it out for practice only. |
| `types` | Which types, and how many `test` and `practice` questions of each. `kinds` limits a type to some of its puzzles. |

Remove a type from the list to leave it out. The `test` numbers must add up to sets × questions.

## What it checks

- The generator's own checks: one right choice, no choice that gives itself away.
- No repeats: not the same grid, not the same puzzle in other shapes or colours, not a line puzzle
  turned or mirrored, not a number row that only starts elsewhere.
- Line types never share their given pictures, so Join and Keep cannot show the same grid.
- In line types, no wrong choice fits by using one rule for the middle and another for the frame.
- No box with two large shapes, which would be cut off at the edge.
- No bottom row that repeats a row above it, and no line row with one picture three times.
- Each question is in one set only. Each type, and each rule inside it, is spread over the sets, and the sets are equally hard.
- The right choice is in each place equally often.
- A type with too few different puzzles stops the run, and nothing is written.

A picture's description lists what is shown and never the hidden part.

## Reviewing a draft

```bash
node tools/gat-bank/review-page.mjs ../backend_resources/gat/bank /tmp/gat-review.html
```

One file that opens in any browser, without the app. The reviewer answers each question before seeing the marked answer,
then marks it good or writes the problem, and copies the notes at the end. It holds every answer, so send it only to
reviewers. The notes are not approvals. Those are recorded in Content review.

Configs already used are in [`batches/`](batches), so a batch can be made again exactly.

## Adding to a bank

Give the current bank as the third argument. The new folder then holds the old questions, unchanged,
and the new ones, with no repeats between them:

```bash
node tools/gat-bank/draft-bank.mjs batch2.json /tmp/gat-batch2 ../backend_resources/gat/bank
```

To use a batch, copy its `bank` folder to `backend_resources/gat/bank` and follow
[`backend_resources/gat/README.md`](../../../backend_resources/gat/README.md). People must still review
every question.

`run.mjs` is the older exporter in the shape of the maths bank. The app does not read its output.
