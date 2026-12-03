# GAT plan: December test and the 500-question bank

Updated 4 December 2026, Asia/Singapore. Nothing here approves or publishes a question.

## Decided by William, 4 December

- **December test:** 30 questions in 18 minutes (36 seconds each, the pace of the reported 100 in 60).
- **Question bank:** about 500 questions, rotated so a student has **5 different full tests**.
- **Look:** like the sample puzzles in Alvaro's design (picture puzzles with one right choice).
- GAT is in the December beta. League and short lessons are January.

## What that means in numbers

| | December | January target |
| --- | --- | --- |
| Full tests a student can take | 5 sets of 30 | 5 sets of 100 |
| Questions in the tests, none repeated | 150 | 500 |
| Practice questions, kept apart from the tests | 20 to 40 | 100 or more |

The 150 December questions count towards the 500. Practice questions never appear in a test, so they come on
top of the 500. **To confirm:** 5 sets in December (recommended), or fewer to cut review time.

## Can we make 500? Checked on 4 December

Alvaro's generator (`apps/web/src/living-islands/lib/gatgen.ts`) makes original puzzles from a seed and checks
each one: one right answer, no two choices alike, answer not guessable from the choices alone. A trial of 600
seeds per puzzle kind, with 5 choices, gave about 9,500 different puzzles that passed.

| Type | Different puzzles | Type | Different puzzles |
| --- | ---: | --- | ---: |
| Cancel the shared part | 600 | Join | 600 |
| Two line rules | 600 | **Moving square** | **24** |
| Add then take away | 600 | **Number series** | **160** |
| Half and half | 600 | Mirror grid | 600 |
| Overlap shading | 592 | Odd one out | 590 |
| Instruction picture | 597 | Fill the middle | 324 |
| Keep the shared part | 600 | **One rule** | **36** |
| Three rules at once | 547 | A is to B | 1,064 |
| Two rules at once | 547 | Complete the picture | 533 |
| | | Next in the row | 324 |

Counts are what the trial found, not the maximum. A later run with better-spread seeds found more: "Moving square" is the
only scarce type (72 puzzles), and "Number series" is next (311). Passing the checks means a puzzle has one answer under the generator's rules. It does not
mean it looks like the real test, or that no student could argue for another answer.

## Decision needed first: which types match the real test

**Alvaro marked the generated puzzles as wrong on 3 November, "many are in the wrong format" (note G31). The
repository does not record which ones or why.** Writing 500 in the wrong format would waste the work and the review.

William and Alvaro mark each type on the sheet below: *matches*, *wrong format (say how)* or *leave out*. Two
examples per type, with the right choice outlined in green. These examples must not be used as test questions.

![Two sample puzzles for each of the 19 types](assets/gat-question-types-2026-12-04.png)

Also confirm, ideally with someone who sat the test recently:

1. How many choices: 5 (A to E, shown here), 6 or 8.
2. Black and white only, or some colour.
3. Whether number series appear at all.
4. Whether the test gets harder as it goes.

Use memories of the format only. Do not copy real test questions.

## Proposed defaults

- **Scoring:** 1 mark for each right answer, nothing for wrong or blank, no negative marking.
- **Order:** easy to hard, every set with the same mix of types and difficulty, so scores can be compared.
- **Attempts:** each set once. A student gets the next unused set. After all five, sets can be retaken and are
  labelled as a retake.
- **During the test:** server deadline, no hints, no right or wrong shown. Afterwards: total, and score by type.
  Answers and explanations for a set are not shown, because they would spoil retakes.
- **Practice:** untimed, feedback after each answer.

## Steps

| # | Step | Who | Waits for |
| --- | --- | --- | --- |
| 1 | Mark the 19 types and answer the four questions above | William and Alvaro | Nothing |
| 2 | **Done 4 December:** pictures, type names, rotating sets, practice, review and publishing, and student access. Off until step 6 | Engineering | Nothing |
| 3 | Fix any type marked "wrong format" in the generator | Engineering | Step 1 |
| 4 | Generate the first 150 and the practice set as drafts: text descriptions for every picture, near-duplicates removed, balanced sets | Engineering | Steps 1 to 3 |
| 5 | Review every question: one clear answer, right format, fair difficulty. At about a minute each, 150 questions is roughly 2½ hours for each reviewer | Two named reviewers | Step 4 |
| 6 | Publish the approved questions, test on staging, open GAT to beta students | William | Steps 2 and 5 |
| 7 | Grow to 500 and switch to 100 in 60 | All | January |

Draw questions on the server and send finished pictures. The generator holds the answers, so it must never run in a
student's browser.
