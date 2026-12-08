# Mixed problems islands

8 December 2026. William approved one island at the end of each year, separate progress, and preserved question and review history. Implementation may proceed. Publication and feature activation require separate approval.

The Step 2 branch contains 200 mixed questions, 100 each for Secondary 1 and Secondary 2. Of the 2,176 learning questions, 650 have multiple parts (29.87%). Including diagnostics, 651 of 2,252 questions have multiple parts (28.91%). The latest 100 mixed questions are drafts in ten review packets. All ten packets pass authoring validation with zero warnings. Full-bank validation reports zero errors, zero duplicate matches and 52 existing warnings. All 1,794 question-bank tests pass, including the 589 multipart regression checks. Six earlier draft follow-up parts were revised to resolve near-duplicate warnings, and their review packets were refreshed.

The two island implementations, their practice/checkpoint/mock connections, and integrated browser checks remain outstanding.

## What learners would see

- One **Mixed problems** island after the Secondary 1 topic islands, and one after the Secondary 2 topic islands. Each island offers a short worked example, a practice set, and a checkpoint. Mixed questions can also appear in mocks after review.
- Each question combines two or three topics in linked parts. Every question stands alone: it must include all information needed to answer it, even if the learner opens it directly from a review list.
- The map shows progress for each mixed island separately. A completed mixed checkpoint does not replace progress in the underlying topic islands.

## Recommended content model

1. Add `mixed_sec1` and `mixed_sec2` units to the maths course registry, ordered after the existing units. Give each unit its own stable course and lesson IDs. Keep the existing 19 topic units and their IDs intact.
2. Give mixed questions permanent keys in those two units rather than the current borrowed first-topic keys. Preserve the current review and attempt history by mapping old keys to new keys, or keep the existing keys as immutable aliases if the data model cannot migrate history safely. Decide the mapping before publishing any mixed question.
3. Store all contributing topic and outcome codes with each mixed question. The current `Question` model and course validation accept only the first topic's outcomes; the first batch records full links in `backend_resources/question_bank_mixed_metadata/`. Make those links part of the validated source before learner release. Do not infer the links from the title.
4. Keep the current rule that `-mixed-b` batches are review-only. Add a separate publication path that requires both mathematics and editorial approval for the exact question revision. Only then add its key to the new unit's practice or mock pool. The publish path must continue to prevent a question used in practice from later entering a mock.
5. Use the existing lesson, practice, checkpoint, and progress API shapes where possible. Check that a mixed checkpoint can report its unit and contributing topics without changing earlier topic progress. Add backend and browser tests for the two new islands, resumed attempts, and access control.

## Scope and sequence

1. Finish small review batches and gather William and Alvaro's question-level feedback. The approved 50-question pilot is the reference; the four new N2 questions are the first review-only scale-up batch.
2. Implement the two registry units and the cross-topic metadata and key migration in separate PRs, with migration tests. No learner-visible flag is switched on during this work.
3. Connect map, practice, checkpoint, and mock selection. Test both Secondary 1 and Secondary 2 with local disposable learner data, including an existing learner who has completed earlier topic work.
4. Publish only approved revisions and switch the islands on after William has reviewed the integrated result.

## Approved decision

William approved the two dedicated mixed units and their separate progress. Preserve the existing question identities and immutable review and attempt records when integrating the units.
