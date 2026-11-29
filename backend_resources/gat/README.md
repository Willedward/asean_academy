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
