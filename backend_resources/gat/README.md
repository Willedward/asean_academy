# GAT source foundation

Priority 7 defines a draft-only catalogue contract in
`question_bank.gat_models.GatCatalogue` and its generated
[`schema/catalogue-v1.schema.json`](schema/catalogue-v1.schema.json).

There is no approved GAT blueprint or production question inventory here yet.
The roadmap's 120 items, 8 lessons and 30-item forms remain sizing proposals.
Do not turn the synthetic test fixtures into learner content.

The initial contract supports text prompts with one correct multiple-choice option,
positive integer marks, explicit reasoning-family keys and original/licensed
provenance. It accepts only `draft`. Diagrams, strategy lessons, other answer
formats, publication decisions and blueprint coverage validation require later
contracts. Text must be rendered as text; this schema does not authorise HTML.

Each question has a permanent role: `practice`, `baseline` or `endline`. Forms
pin exact question revisions and use only their matching role. Exact clones
(normalised prompt and option text) cannot separate inventories, including
historical imported content. This check cannot identify every near-duplicate,
alternative puzzle rule, ambiguity or protected-answer leak; educators must
independently solve/review each item.

Use the validation/import command described in
[`GAT_ASSESSMENT_FOUNDATION.md`](../../docs/plan/platform/GAT_ASSESSMENT_FOUNDATION.md).
All assessment data remains server-only and requires an explicit development
preview opt-in. No GAT learner route or release is enabled by this foundation.

## The real bank: contract v2

`question_bank.gat_bank` ([`schema/bank-v2.schema.json`](schema/bank-v2.schema.json)) adds
pictures with alt text, 5, 6 or 8 choices, difficulty, question types with learner-facing names,
generator provenance, and timed or practice sets. Everything above still describes v1, which
now serves the synthetic preview only.

Authored material is in `bank/`. Batch `b001` (4 December 2026) has 5 tests of 30 questions and 38 practice
questions, all `draft` and not yet reviewed by people:

```
bank/catalogue.json                        types and sets
bank/questions/<question-key>.json         one question each
bank/assets/<question-key>/<asset>.svg     its pictures
```

How a set reaches learners:

1. Commit it as `draft`. Staff see every question, picture, alt text, answer and explanation in
   the content review screen, filtered by the set's key.
2. An academic administrator records GAT decisions and an editor records editorial ones, on the set
   and on each question. A change to a question changes its fingerprint and needs new decisions.
3. An academic administrator requests publication of the set. This is refused while one question
   is not approved. Questions have no request of their own.
4. Change the status of the set and its questions to `published` in Git. The importer checks the
   decisions and the request in the target database: the hosted import refuses without them, and a
   local one keeps the set as a draft.
5. Set `ASEAN_ACADEMY_GAT_ENABLED=true` on the API. Without it GAT stays closed even with
   published sets.

Set sizes and times belong to each set, so a 100-question, 60-minute set needs only content.
