# English lesson notes: independent check (2 January 2027)

An independent check of the 36 rewritten English lessons (E0.1 to E5.7 and E8.1 to E8.5) on branch `content/english-notes-pilot`. The checker did not write these lessons.

## How the check was done

- Every lesson was read in full: the rules it teaches, the worked examples, the try-it answers, the common mistakes and any facts about the test.
- Leak scan: every 5-word and 6-word run in the new lesson text was compared with every question (all pools) and every passage. Runs that were already in the old notes were set aside. Each remaining hit was read in context.
- Protected words: the target words and correct answers of baseline, endline, reserve, checkpoint and mock questions were compared with words that are new in the lesson text.
- Metadata: each lesson was compared with `origin/feature/bulk-question-authoring-pipeline` (revision, status, reviewer fields, keys, section types and question keys).
- Facts about the test were checked against `exam_profiles/asean-english-sec3-id-reported-v1.json`.

## Summary

| Severity | Found | Fixed | Left for William |
|---|---|---|---|
| Must fix | 29 | 29 | 0 |
| Should fix | 5 | 3 | 2 |

Metadata is correct in all 36 lessons. Each is revision +1, status draft, reviewed_at and reviewed_by are null, and keys, section types and question keys are unchanged. Fixes were made in the lesson JSON and in the matching review copy (batch A, batch B or pilot). Revisions were not raised again. The word counts in the review-copy tables were not recounted. Each fix changes them by only a few words.

Severity key: **M1** wrong teaching, **M2** leak, **M4** wrong or invented fact about the test, **S3** style or clarity.

## Findings by lesson

### E0.1 Know the paper
No issues. The format facts match the reported profile: 90 and 30 minutes, four parts, two passages, about 300 words, no editing section and no own-words questions.

### E0.2 Baseline objective check
No issues.

### E0.3 Diagnose the mistake
- M1: *despite* was glossed as "even though there was", which is wrong. Fixed to "in spite of".

### E1.1 Meaning from local context
- M2: the worked example "The old bridge was precarious…" taught the answer to full-mock item ev-l5-103 #20, which is also about an old bridge and has the answer *precarious*. Replaced with *rickety* (an old ladder, options ancient / tall / unsteady / beautiful). The topic-trap lines and the "sounds like" mistake were updated to match.
- M2: "Although the test was tough, Hana remained composed…" repeated the endline banked cloze eb-l5-202 gap 1 ("Hana … remained {{1}}", answer *composed*). Replaced with "Wulan stayed unruffled".

### E1.2 Word class and word family
- M2: "The guide spoke ___ so that the visitors at the back could hear" (loud/loudly…) was close to the practice item ev-l2-303 "Please speak ___ so that everyone at the back of the hall can hear you" (audibly). Replaced with "The guide explained the route ___ so that nobody got lost" (clear/clearly/clearness/clearer).

### E1.3 Roots and affixes
- M1: "In invaluable, in- does not mean not at all" was misleading. Reworded: invaluable looks as if it means "not valuable" but means very valuable indeed.
- M2: the *inaudible* example used "at the back of the hall", the same frame as ev-l2-303, which has answers from the *aud* family. Reworded to "inaudible to most of the audience".

### E1.4 Synonym precision
No issues.

### E1.5 Collocation and register
No issues.

### E1.6 Unknown-word protocol
- M2: the try-it taught *ambiguous* outright ("…were ambiguous, so half the class did the wrong page"). *Ambiguous* is the target word of protected module checkpoint ev-l5-006. Replaced with *muddled* (options clear / confusing / loud / short).

### E2.1 Sentence and clause boundaries
- M2: the comma run-on "The shop was closed, we went home" used the same frame as practice item eg-l1-308 ("The shop was closed, we bought bread…"). Replaced with "The lift was broken, we took the stairs".

### E2.2 Agreement and reference (approved pilot)
- M2: the warm-up "The box of old photographs ___ under my grandmother's bed" was practice item eg-l2-303 ("The box of old photographs ___ under my bed for years") almost word for word. Replaced with "The basket of ripe mangoes ___ on the kitchen table". The explanation was updated to match.
- M4: Rule 7 said group nouns "usually take a singular verb in the test". Nothing reported supports this, and British English also allows plural. Changed to "in these questions".

### E2.3 Time and viewpoint
- S3: "use the present form" for temporary arrangements was unclear. Changed to "am, is or are plus an -ing verb".
- M1: the mistake line "using the simple past after since" is wrong, because "I have lived here since I was five" correctly uses the past after *since*. Changed to the real mistake: "I lived here since 2020".

### E2.4 Noun phrases
- M1: "We didn't have ___ time" had no options, so *enough* and *a lot of* were also correct but the notes said only *much*. Added the options much / many / a few / an.

### E2.5 Prepositions and patterns
No issues. "Is followed by an -ing verb" also appears in the rationale of reserve item eo-l5-203. It is a general rule statement, not a copied sentence.

### E2.6 Logical connections
No issues.

### E3.1 Read the whole story first
- S3: the puppy try-it asked "Which two words fit the grammar", but the answer says all four do. Changed to "Which words…".

### E3.2 Apply the grammar filter
- M2: "the view from the top was (2) ___" (answer *amazing*) copied the gap frame from the banked cloze passage letter-from-bandung ("the view from the top was {{7}}"). Replaced with "The visitors were (1) ___ after the long queue, but the show itself was (2) ___".

### E3.3 Apply the meaning filter
- M2: "Her coach gave her a (3) ___ smile" repeated the passage siti-first-day ("gave her a {{3}} smile"), with the same gap number. Changed to "Her coach was smiling. 'I am so (3) ___ of you,' she said." The reasoning was updated: proud of you, and "so tired of you" ruled out.

### E3.4 Solve globally
No issues.

### E4.1 Function-word gaps
- M4: "each gap is one mark" was invented, because marks are configurable and not confirmed. Changed to "every gap you get right adds to your score".
- M2 (minor): "By the time we reached the stall, the nasi lemak ___ sold out" used the frame of guided item eg-l3-301 ("By the time we reached the cinema, the film ___"). Changed to "When we reached the stall, the nasi lemak ___ already sold out".

### E4.2 Form and agreement gaps
- M4: the notes said open cloze gaps give a word in capitals (RUN). That is this course's practice format, and the reported test format does not mention it. It is now labelled as a course format, with a note that the reported test does not say whether it does this.

### E4.3 Collocation and lexical gaps
- M2: "cancelled because of ___ seas" (answer *rough*) taught the answer of baseline item eb-l5-201 gap 4 ("the sea remained too {{4}}", answer *rough*), which is also about a ferry. Replaced with "late for school because of ___ traffic" (heavy).
- M2: section 5 taught "took (1) ___ of the situation", answer *control*, "charge is also natural". This is the lesson's own exit ticket eo-l3-001 gap 2 ("take {{2}} of the new schedule", answers charge / control). The mistake line "took charge of" and "in charge of" in the fixed-expression list also pointed to it. Replaced with "phoned … straight (1) ___" (away), "in favour of", and a new mistake line (see the next point).
- M1: the mistake line used "She took part of the project", which is ungrammatical, as the "right phrase". Changed to "She took part in the project" (joining in, not leading).

### E4.4 Cohesion across sentences
No copied sentences. The worked examples teach the same moves the exit ticket eo-l4-001 tests (name or *He*, *This/That/It*, *However*, *again*). That is the skill of the lesson, and the old notes copied the exit ticket far more closely. Left as it is.

### E4.5 Timed open cloze
No issues.

### E5.1 Build a passage map
No issues.

### E5.2 Track reference chains
No issues.

### E5.3 Meaning and synonym in context
- M2: the clue example "The path was so narrow that we had to walk in single file" gives away guided item ev-l4-001 from E1.4 ("…was so ___ that the hikers had to walk in single file", answer *narrow*). Replaced with "The room was so dim that we could hardly read the menu".
- S3: the *daunting* practice asked for an open own-words answer ("A good answer could be 'scary and hard to cope with'"), but the reported paper has no own-words questions. Changed to a four-option question (exciting / frightening / boring / modern) with a test-the-options step.

### E5.4 Retrieve stated evidence
- S3 (left for William): the lesson teaches paraphrasing written answers. This comes from the base outcome design ("paraphrase without changing the stated facts"). Some er-l4 items are short_text, so this was not changed. William should decide whether retrieval practice should stay written or move to choosing options, given the excluded own-words task type.

### E5.5 Make bounded inferences (approved pilot)
No issues.

### E5.6 Purpose, tone and main idea
No issues.

### E5.7 Two-passage pacing
No issues. The 18-minute plan (1 + 7 + 7 + 3) adds up, and it is labelled a practice target. Note: E0.1 suggests "45 for the two reading passages" as a personal guess. Both are labelled as guesses, so this was not changed.

### E8.1 Precise vocabulary
- M4: "markers look for accurate, well-chosen words" stated how the composition is marked, which has not been reported. Reworded to what good words do for the reader.
- S3 (left for William): "as you learned in E7" refers to a module that the essay island will replace. This was in the base. Change it when the essay island lands.

### E8.2 Sentence variety with control
- M4: "markers reward varied sentences" was an invented claim about marking. Reworded.
- M2: "The box of old toys was donated. The subject is box, which is singular" copied practice item eg-l2-303 ("the head of the subject is 'box', which is singular"). Replaced with "The pile of old newspapers was recycled".
- M2: the comma splice "The bus was late, we missed the start" is entry 1 of the E8.5 exit ticket ex-l5-003 ("The bus was late, we missed the first talk"). Replaced with "The printer jammed, we lost ten minutes".

### E8.3 Show relationships
- M4: "markers reward writing where…" was reworded.
- M2: "The bus was late; as a result, we missed the start" had the same problem as E8.2. Replaced with the printer example.

### E8.4 Edit by priority
No new issues. "each paragraph prepares the reader for the next one" matches the rationale of module checkpoint ex-l4-005. This is the same principle as in the base notes, which said it almost word for word, not something new in the rewrite. Left as it is.

### E8.5 Personal error log
- M1: the corrected example "It was late, so the shops were closed" shows a false cause, because being late does not close shops. Changed to "It was late, and the shops were closed."
- M2: the worked "top two" example chose comma splices and overstated claims, which is exactly the answer to the lesson's exit ticket ex-l5-003 ("Keep comma splices and over-strong claims as the two active patterns"). The example now uses a missing -s and a wrong linking word. The retest examples in section 5 were changed to match. The check questions in section 4 (for comma splices and overclaiming) were in the base and were kept.

## Checks run after the fixes

- `question_bank` `tests/test_english_foundation.py`
- `learning_api` `test_english_learning.py`, `test_english_content_review.py`, `test_english_review_coverage.py`
- `scripts/check_published_unchanged.py HEAD`: published content unchanged, and every changed lesson has a new revision.
