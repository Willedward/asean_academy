# Growing the question bank after launch

Proposal, 4 December 2026. For William and Alvaro to decide, and for whoever builds it.
Nothing here is built or agreed yet unless it says so.

## Recommendation

1. **Finish reviewing what we have first.** There are 2,052 maths questions, 214 English questions
   and 188 GAT questions, and almost all of them still need review. Writing more only makes
   that queue longer.
2. **After launch, add questions to existing topics in small monthly releases.** Choose them from
   what learners get wrong or run out of.
3. **Make Secondary 1 entry the next level.** MOE offers it in Indonesia, Malaysia and Brunei.
4. **Leave JC entry until later.** MOE lists it only for Malaysia and Brunei, so it needs a
   decision to sell in those countries first.

## Which levels MOE offers

Read from MOE's [ASEAN Scholarship page](https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarship)
and its [Indonesia page](https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarship/indonesia)
on 4 December 2026. Both were last updated on 18 November 2026.

| Country | Sec 1 | Sec 3 | JC 1 |
| --- | :-: | :-: | :-: |
| Indonesia | Yes | Yes | No |
| Malaysia, Brunei | Yes | Yes | Yes |
| Thailand, Vietnam, Philippines, Cambodia, Laos, Myanmar, Timor-Leste | No | Yes | No |

For Indonesia, applications are open from 4 January to 22 February 2027, with tests on 3 and 4 April 2027.
MOE marks both as tentative. Sec 1 applicants are in SD 6 or SMP 1.

**MOE does not say what the tests cover.** "Sec 1 entry means Primary 5 and 6 content" is a
sensible assumption, not an official fact. Confirm it with two or three past candidates before
writing any questions, as was done for Sec 3 English.

## Workflow A: more questions for a level we already teach

Use this for extra maths, English or GAT questions after launch. The steps marked "today" already work.

| Step | Who | What happens | Status |
| --- | --- | --- | --- |
| 1. Choose | William, Alvaro | Pick topics where learners run out of questions, score badly or report problems | Data exists; no single report yet |
| 2. Plan | AI agent | Reserve a batch: topic, skills, difficulty mix and question IDs | Needs change 1 below for maths |
| 3. Write | AI agent | Write one batch per pull request, with answers, hints, workings and pictures | Today |
| 4. Check | Automatic | Check answers, duplicates, difficulty mix, pictures and format | Today |
| 5. Load | Automatic | Merging puts the batch on the review site as a draft. Learners cannot see it | Today |
| 6. Review | William, Alvaro | Solve each question, then record the subject and editorial decisions | Today |
| 7. Fix | AI agent | Correct what was flagged. A changed question needs a new review | Today |
| 8. Release | Academic admin | Request publication. Engineering marks it published and runs the release check | Today |
| 9. Move learners | Academic admin | Move existing learners to the new course version | Today, one learner at a time |
| 10. Watch | Support | Check reports and unusually low scores for two weeks. Retire bad questions | Today, by hand |

**Rules that protect learners**

- Never edit a live question in place. Make a new revision, so old results still match what the learner saw.
- Keep test questions out of practice. Once a question has been used for practice, it cannot join a test.
- Release monthly, not daily. Avoid the two weeks before the selection tests.
- Keep at most two unreviewed batches per reviewer. Stop writing when that limit is reached.

**Batch sizes:** 26 for maths, as today. For GAT, a batch is one or more full 30-question tests.
The GAT generator can make new tests quickly, so going from 188 to about 500 is mostly review work.

### Changes needed for smooth top-ups

| # | Change | Why |
| --- | --- | --- |
| 1 | Let a maths topic grow beyond 104 questions | The planning tool only accepts exactly 104 per topic |
| 2 | Move many learners to a new course version at once | Today an admin does it per learner. It is refused during an active session, or if a lesson the learner has used was changed |
| 3 | A "what to write next" report | It would combine unused questions, scores by skill and reports |

Changes 1 and 2 should be done before the first maths top-up. Change 3 can wait for real learner data.

## Workflow B: a new entry level

Treat a new level as a small product launch. Each gate must pass before the next stage starts.

1. **Evidence.** Collect the official syllabus PDFs and two or three candidate accounts. Record what is
   official and what is reported. *Gate: William agrees the scope in one page.*
2. **Syllabus map.** Turn the syllabus into topics, skills and lessons with permanent IDs.
   *Gate: a teacher of that level checks it.*
3. **Engineering.** Make the platform accept the new level (table below).
   *Gate: a made-up course for the level works from invitation to results, and Sec 3 is unchanged.*
4. **One pilot topic.** Write 26 questions, one lesson and one checkpoint. Review them and try them
   with three to five students of the right age. *Gate: the difficulty and wording are right.*
5. **Full bank.** Write the remaining batches using workflow A, in teaching order.
   *Gate: every released item has both approvals.*
6. **Starting and final checks, mock tests and GAT tests** for that level, kept apart from practice.
   *Gate: each form is solved in full, within its time.*
7. **Small beta**, then open it to more learners.

The pilot topic matters most. It is much cheaper to find that the level is wrong after 26 questions than after 1,000.

### What each level would contain

| | Sec 1 entry | JC 1 entry |
| --- | --- | --- |
| Maths | Primary 5 and 6, plus Primary 4 gaps | Sec 3 and 4 G3 Mathematics. Additional Mathematics only if candidates confirm it |
| English | New passages and vocabulary for ages 11 to 13. Today's are written for Sec 3 entry | Harder passages and longer writing. New test profile |
| GAT | Same puzzle types, easier mix, possibly more time | Same puzzle types, harder mix |
| Can reuse | App, marking, review site, GAT generator, some Sec 1 maths as stretch work | The same, plus Sec 1 and 2 maths as revision |
| Must be new | Maths bank, lessons, English bank, starting and final checks | Maths bank, lessons, English bank, starting and final checks |
| Extra care | Word problems with bar models, mixed numbers, no-calculator questions, simpler wording | More algebra, surds, trigonometry, graphs and possibly calculus. The answer checker must be extended and tested |

Use the current primary syllabus. MOE's 2021 version reached Primary 6 in 2026, and older books and
papers may include topics that have since been removed. Speed is reported as one of them. Check the
official PSLE Mathematics (0008) document before planning. MOE's and SEAB's sites blocked automatic
downloads, so someone needs to save these PDFs from a browser.

**Size, for planning only.** At today's 104 questions per topic, 10 to 12 primary topics would be
about 1,040 to 1,250 maths questions. The [launch roadmap](../LAUNCH_EXECUTION_ROADMAP_2026_11_16.md#human-review-is-a-separate-capacity-budget)
allows 200 to 350 hours to review today's 1,948 unreviewed maths questions and their lessons. At that rate, a new
primary bank would take roughly 110 to 225 hours. Replace this with your real pace from the current review.

Do not copy PSLE, O-Level or school paper questions. Use them to judge level and style, and write
original questions.

### One-time engineering for new levels

The app, marking and review process can be reused. These parts assume Sec 1 and Sec 2 maths for Sec 3 entry:

| Part | Today | Needed |
| --- | --- | --- |
| Maths levels | Only `secondary_1` and `secondary_2`, fixed in the code and a database type | A list of levels that can grow, starting with Primary 5 and 6 |
| IDs | Banks must start with `g3-sec1` or `g3-sec2`. Question IDs such as `n1-l1-001` do not include the level | New prefixes for new levels. Existing IDs must never change |
| Syllabus and course files | One `g3_math` syllabus, course registry and question folder | One set per syllabus, all checked together |
| Learner track | One invitation track, `sec3-entry`, which opens both maths courses | `sec1-entry` and later `jc-entry`, each opening only its own content |
| Starting and final checks | One plan covering all 19 Sec 1 and 2 topic groups | One plan per track |
| English | One catalogue and one test profile, fixed to Sec 3 entry | One catalogue and profile per track |
| GAT | Sets have no level | Each set says which tracks it is for |
| Map screens | Islands match the Sec 1 and 2 topics | Islands come from the learner's track |
| Tutor | Prepared and tested on current maths | Level-appropriate notes, plus a safety and teaching test for younger learners |

Suggested order: levels and IDs; files and import; tracks; English and GAT; starting and final checks; map and tutor.
Each is its own pull request. Every one must show that existing Sec 3 questions, approvals and
learner progress are unchanged. Sec 1 applicants can be 11, so check consent and privacy wording again
before inviting them.

## Suggested timing

| When | What |
| --- | --- |
| December 2026 | Review and release the current Sec 3 content. Run the beta. No new levels |
| January to March 2027 | Changes 1 and 2, monthly top-ups and GAT growth. Collect Sec 1 evidence during the application season |
| After the April 2027 tests | Interview candidates, agree the Sec 1 scope, then build the pilot topic |
| Second half of 2027 | Full Sec 1 bank and small beta, ready for the next application season |
| Later | JC entry, only if Malaysia or Brunei becomes a market |

This misses the April 2027 tests for Sec 1. Rushing it would compete with Sec 3 review for the same two people.

## Decisions needed

1. Is Sec 1 entry next, and JC later? *Recommended: yes.*
2. Will we sell in Malaysia or Brunei? This decides whether JC is worth building.
3. Who can review primary-level maths and English? A primary teacher should check at least the syllabus map and the pilot topic.
4. Is monthly the right release pace?
5. Are Sec 1 and Sec 3 entry separate products with separate prices?

## Related guides

- [How question batches are written](BULK_QUESTION_AUTHORING_PIPELINE.md)
- [How several people write at once](MULTI_AUTHOR_QUESTION_PIPELINE.md)
- [Review and publication](CONTENT_REVIEW_PUBLICATION.md)
- [Course and syllabus structure](maths/FULL_SEC1_SEC2_COURSE_REGISTRY.md)
- [GAT bank](../../../backend_resources/gat/README.md)
