# GAT house rules v1 (draft)

Follows maths house rules v2 where they apply.

1. One answer only. A puzzle is kept only if exactly one choice fits every simple rule a student might try (the
   generator's solver checks this), and the right answer can't be guessed from the choices alone.
2. Hints: exactly 2. Hint 1 says what to look at first. Hint 2 gives the next step (one rule, or the setup).
   Neither names a choice letter or describes the answer picture. No hints in mocks.
3. Every choice has a rationale. Wrong choices say exactly what is off ("everything is right except the shading",
   "this copies a picture already in the grid").
4. Choices: 6 in practice and in mock parts A and B; 8 in mock parts C to E where the type allows (Raven's SPM style). Switchable to 5 (A to E) everywhere: `node tools/gat-bank/run.mjs <out> 5`, pending what recent candidates report.
5. Colour items use the Okabe-Ito colours, which also differ in lightness, so they work for colour-blind students.
6. Plain words, no em dashes.
7. Human review stays mandatory: a GAT decision and an editorial decision per question in review.csv.
