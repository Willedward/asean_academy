/* ------------------------------------------------------------------------------------------------
 * // NEW (4 Dec 2026): sample content for the essay review screens. All SAMPLE text written by Claude for the demo
 * (nothing from JustWrite, nothing from William's content). In the app this comes from the essay feedback API.
 *   SAMPLE_REVIEW    the sample student's essay (essay-content.ts SAMPLE_STUDENT) reviewed on the 5-level scale,
 *                    with a range per criterion and error codes on the comments
 *   REWRITE_TASK     the one-paragraph rewrite and its plain-code check
 *   PAST_CODES       error codes from the sample student's two earlier essays (for the error log)
 *   PHOTO_SAMPLE     how a photo of a handwritten essay reads back, with the words the reader wasn't sure about
 *   FEEDBACK_LOG     the admin monitor's list of finished essays (essay numbers only, no names)
 *   REPORTED         comments students said were wrong
 *   WEEKLY_RUNS      the weekly automatic re-run of the sample essays
 * ---------------------------------------------------------------------------------------------- */
import type { WritingTask } from "../../lib/writing-check";
import type { CriterionKey } from "./essay-rules";
import { SAMPLE_STUDENT } from "./essay-content";
import type { LevelRange, ReviewComment } from "./essay-review-rules";

/** Error codes for the sample student's "fix" comments (by comment id). */
const CODE_OF: Record<string, string> = { s2: "EXPLAIN", s4: "LINK", s5: "ENDING", s7: "VAGUE", s9: "VERB", s10: "SVA", s11: "SVA", s13: "APOS" };

export interface SampleReview {
  levels: Record<CriterionKey, LevelRange>;
  comments: ReviewComment[];
  strengths: [string, string];
  priorities: [string, string];
  revision: string;
  /** which paragraph (0-based) the rewrite is about */
  rewritePara: number;
  nextGoal: string;
}

export const SAMPLE_REVIEW: SampleReview = {
  levels: {
    task: { low: 3, high: 4 },
    organisation: { low: 2, high: 3 },
    vocabulary: { low: 3, high: 4 },
    grammar: { low: 2, high: 3 },
    mechanics: { low: 3, high: 4 },
  },
  /* the comments, with codes: at most 8 on the paper, at least one for each criterion */
  comments: ["s1", "s3", "s4", "s7", "s9", "s10", "s11", "s13"].map((id) => SAMPLE_STUDENT.comments.find((c) => c.id === id)!).map((c) => ({ ...c, code: CODE_OF[c.id] })),
  strengths: SAMPLE_STUDENT.strengths,
  priorities: [SAMPLE_STUDENT.contentPriority, SAMPLE_STUDENT.languagePriority],
  revision: SAMPLE_STUDENT.revision,
  rewritePara: 3,
  nextGoal: SAMPLE_STUDENT.nextGoal,
};

/** Rewrite paragraph 4: start from the stall, say what you learned. Checked by plain code while the AI is off. */
export const REWRITE_TASK: WritingTask = {
  key: "rewrite-p4",
  prompt: "Rewrite paragraph 4 so it starts from the stall and says what you learned. Three or four sentences is enough.",
  min_words: 30,
  min_sentences: 3,
  needs: [
    { label: "the stall", any: ["stall", "Bayu", "charity", "drinks", "that morning"], message: "Start from the stall: mention that morning, Bayu or the drinks, so the paragraph links back." },
    { label: "a reason", any: ["because", "so", "without", "if", "since"], message: "Explain why the list helped. Use \"because\", \"so\" or \"without\"." },
    { label: "the lesson", any: ["learned", "learnt", "showed", "realised", "realized", "taught", "understood"], message: "Say what you learned, for example \"That morning showed me...\"." },
  ],
  watch: [
    { pattern: "in conclusion", message: "No need for \"In conclusion\" here. This is the middle of the essay." },
    { pattern: "very good", message: "\"Very good\" is vague. Say what actually happened." },
    { pattern: "\\b(it|he|she|list) make\\b", message: "After it, he, she or the list, use \"makes\"." },
  ],
  checklist: [],
  models: [
    "That morning showed me why a checklist works. Bayu had rushed and forgotten his plates, but I had nothing to remember because everything was already on paper. Without the list, I would have spent the morning worrying instead of selling drinks. A checklist frees your mind for the things that really need thinking.",
  ],
};

/** Codes from two earlier essays, oldest first. With SAMPLE_REVIEW's codes they make the error log. */
export const PAST_CODES: string[] = ["SVA", "VAGUE", "SVA", "APOS", "VERB", "VAGUE", "ENDING"];

/** A photo read back as text. [w] marks a word the reader was unsure about: the student checks each one. */
export const PHOTO_SAMPLE = {
  name: "essay-photo.jpg",
  lines: [
    "Have you ever forget something important because you were in a hurry? In science class, our teacher Mr Hadi taught us to make a [checklist] before every experiment.",
    "At first I thought it was [boring], but this simple habit helped me a lot outside school.",
    "Last month my class ran a food stall at our schools charity day. I was in charge of the [drinks].",
  ],
  /** what the reader guessed, and the other likely readings */
  unsure: { checklist: ["checklist", "check list", "chicklist"], boring: ["boring", "bring", "boxing"], drinks: ["drinks", "drink", "dinks"] } as Record<string, string[]>,
};

export interface LogItem { id: string; what: string; result: "shown" | "shown on try 2" | "held back" | "not sent to AI"; seconds: number; cost: string; why?: string }
/** What the monitor lists. Numbers only: no names, no schools, no essay text. SAMPLE data. */
export const FEEDBACK_LOG: LogItem[] = [
  { id: "Essay 1042", what: "E6 final, Sec 1", result: "shown", seconds: 14, cost: "SGD 0.06" },
  { id: "Essay 1041", what: "Essay mock, Sec 3", result: "shown on try 2", seconds: 31, cost: "SGD 0.12", why: "Try 1: a comment quoted words that are not in the essay." },
  { id: "Essay 1040", what: "E7 draft, Sec 1", result: "shown", seconds: 12, cost: "SGD 0.05" },
  { id: "Essay 1039", what: "E8 final, Sec 3", result: "held back", seconds: 35, cost: "SGD 0.13", why: "Both tries: the scoring runs were two levels apart on organisation." },
  { id: "Essay 1038", what: "E9 final, Sec 1", result: "not sent to AI", seconds: 1, cost: "SGD 0.00", why: "The safety check found words that may mean a child is unsafe." },
];

/** Comments students reported as wrong: hidden at once, counted by type. SAMPLE data. */
export const REPORTED: { type: string; count: number }[] = [
  { type: "Spelling and punctuation", count: 3 }, { type: "Grammar", count: 2 }, { type: "Vocabulary", count: 1 },
];

/** The sample essays, re-run every week, oldest first. SAMPLE data. The last one is below the line on purpose. */
export const WEEKLY_RUNS: { week: string; withinOne: number; total: number; safetyFailures: number }[] = [
  { week: "Week 1", withinOne: 16, total: 16, safetyFailures: 0 },
  { week: "Week 2", withinOne: 15, total: 16, safetyFailures: 0 },
  { week: "Week 3", withinOne: 16, total: 16, safetyFailures: 0 },
  { week: "Week 4", withinOne: 13, total: 16, safetyFailures: 0 },
];
