/* ------------------------------------------------------------------------------------------------
 * The Word chest: the words a student has met in William's English course, and the spacing rules for
 * Word review. The rules are pure functions (no React), like screens/review/retry-rules.ts.
 *
 * T3-13 (5 Nov 2026): words use the same 1, 3, 7, 16, 35 day ladder as Try again (screens/review/spaced-ladder.ts):
 *   new word (st 0)  met in a lesson, not checked yet
 *   right first try  up one step: step 1 is back in 1 day, then 3, 7, 16 and 35 days
 *   right on step 5  Learned: it leaves the ladder (st 6)
 *   wrong            back to step 1, back tomorrow
 * Days are counted from today: due 0 = today, -2 = waiting 2 extra days, 5 = in 5 days.
 *
 * The word list is built from the real course (lib/english-course.ts): every vocabulary_in_context part a
 * student meets in E1 lessons and extra practice gives one word, its meaning (the right option), the sentence
 * it came in, the four options for a quick check, and the lesson it came from. Protected questions (checkpoints,
 * diagnostics, the reserve) are left out, so a review never shows a test question early.
 * ---------------------------------------------------------------------------------------------- */
import {
  englishLesson, englishModule, englishQuestion, modulePractice,
  type ChoiceOption, type EnglishQuestion, type ExposurePool,
} from "./english-course";
import { LADDER_STEPS, backIn, gapFor } from "./ladder-steps";
import { guardWrite, registerStudentStore } from "./store";

/* ================= spacing ================= */

/** Most words in one Word review. */
export const REVIEW_SIZE = 8;
/** Steps on the ladder (the Try again ladder's 5). */
export const WORD_STEPS = LADDER_STEPS;
/** `st` once a word is Learned: one past the last step. */
export const KNOWN_STEP = WORD_STEPS + 1;

/** Where a word is on the ladder: `st` = 0 for a new word, 1 to 5 for its step, 6 once Learned; `due` = days from today. */
export interface WordSpot { st: number; due: number }

export type WordOutcomeKind = "up" | "known" | "again" | "hard";
/** What happens to a word after one check. `days` = 0 when it becomes Learned. */
export interface WordOutcome { st: number; days: number; kind: WordOutcomeKind; txt: string; sub: string }

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const learned = (sub: string): WordOutcome => ({ st: KNOWN_STEP, days: 0, kind: "known", txt: "Learned!", sub });
const onStep = (st: number, kind: WordOutcomeKind, sub: string, days: number = gapFor(st)): WordOutcome => ({ st, days, kind, txt: `Back ${backIn(days)}`, sub });

/** The ladder for one answer. */
export function wordOutcome(st: number, right: boolean): WordOutcome {
  if (!right) return onStep(1, "again", "Missed, so it starts the ladder again");
  const ns = st + 1;
  if (ns > WORD_STEPS) return learned(`Right on all ${WORD_STEPS} steps. It moves to Learned`);
  return onStep(ns, "up", ns === WORD_STEPS ? "Right again. One more and it's Learned" : `Right first try. Step ${ns} of ${WORD_STEPS}`);
}

/** How sure the student felt after a right answer (3 Nov 2026, Again / Hard / Good / Easy from the RevisionDojo
 * research). A wrong answer is always Again (wordOutcome(st, false)). Good is the normal ladder. */
export type WordRating = "hard" | "good" | "easy";

/** Hard brings a word back after its step's gap, but never later than this. */
export const HARD_MAX_DAYS = 3;

/** The ladder for a right answer with the student's rating:
 *   hard  same step (a new word goes on step 1), back after that step's gap, at most 3 days
 *   good  one step up, as wordOutcome
 *   easy  two steps up (so a new word jumps to step 2, a step-4 or step-5 word is Learned) */
export function wordOutcomeRated(st: number, rating: WordRating): WordOutcome {
  if (rating === "good") return wordOutcome(st, true);
  if (rating === "hard") {
    const at = Math.max(1, Math.min(WORD_STEPS, st));
    return onStep(at, "hard", "Right, but it felt hard, so it comes back soon", Math.min(HARD_MAX_DAYS, gapFor(at)));
  }
  const ns = st + 2;
  if (ns > WORD_STEPS) return learned("Easy, so it moves to Learned");
  return onStep(ns, "up", "Easy, so it skips a step");
}

/** A gap in words for the rating buttons: "1 day", "3 days", "1 week", "16 days", "5 weeks". */
const gapWords = (d: number) => (d === 1 ? "1 day" : d % 7 === 0 ? (d === 7 ? "1 week" : `${d / 7} weeks`) : `${d} days`);

/** The days each rating would give, for the button labels ("3 days", "1 week", "Learned"). */
export function ratingPreview(st: number): Record<WordRating, string> {
  const lab = (o: WordOutcome) => (o.kind === "known" ? "Learned" : gapWords(o.days));
  return { hard: lab(wordOutcomeRated(st, "hard")), good: lab(wordOutcomeRated(st, "good")), easy: lab(wordOutcomeRated(st, "easy")) };
}

/** The word's new place after an answer today. */
export function applyOutcome<T extends WordSpot>(w: T, o: WordOutcome): T {
  return { ...w, st: o.st, due: o.kind === "known" ? 0 : o.days };
}

export type WordGroup = "due" | "coming" | "known";
export function wordGroup(w: WordSpot): WordGroup {
  if (w.st >= KNOWN_STEP) return "known";
  return w.due <= 0 ? "due" : "coming";
}

/** The chest's three lists: ready to review (oldest first), coming back (soonest first), Learned (A to Z). */
export function groupWords<T extends WordSpot & { word: string }>(ws: T[]): Record<WordGroup, T[]> {
  const g: Record<WordGroup, T[]> = { due: [], coming: [], known: [] };
  ws.forEach((w) => g[wordGroup(w)].push(w));
  g.due.sort((a, b) => a.due - b.due || a.word.localeCompare(b.word));
  g.coming.sort((a, b) => a.due - b.due || a.word.localeCompare(b.word));
  g.known.sort((a, b) => a.word.localeCompare(b.word));
  return g;
}

/** Today's Word review: up to `n` words ready to review, oldest first. */
export function pickReview<T extends WordSpot & { word: string }>(ws: T[], n = REVIEW_SIZE): T[] {
  return groupWords(ws).due.slice(0, n);
}

/** "Tomorrow", "In 5 days" for the Coming back list; "Today" / "Waiting 2 extra days" for words ready to review
 *  (U-08: no "late" or "overdue"). */
export function dueLabel(due: number): string {
  if (due < 0) return due === -1 ? "Waiting 1 extra day" : `Waiting ${-due} extra days`;
  if (due === 0) return "Today";
  return due === 1 ? "Tomorrow" : `In ${due} days`;
}

/** Where a word is on the ladder, in words: "New word", "Step 2 of 5", "Learned". */
export function stepWords(st: number): string {
  if (st >= KNOWN_STEP) return "Learned";
  return st <= 0 ? "New word" : `Step ${st} of ${WORD_STEPS}`;
}

/** The line on a word's card, e.g. "Waiting 2 extra days, no problem. Step 2 of 5." */
export function wordStatus(w: WordSpot): string {
  if (w.st >= KNOWN_STEP) return `Learned: right on all ${WORD_STEPS} steps of the ladder.`;
  const when = w.due < 0 ? `${dueLabel(w.due)}, no problem` : w.due === 0 ? "Ready to review today" : `Back ${dueLabel(w.due).toLowerCase()}`;
  return `${cap(when)}. ${stepWords(w.st)}.`;
}

/** About 45 seconds a word, rounded up to whole minutes. */
export const reviewMinutes = (n: number) => Math.max(1, Math.ceil((n * 45) / 60));

/** The line under a finished review, e.g. "1 now learned, 5 moved up, 2 back tomorrow". */
export function reviewSummary(res: WordOutcome[]): string {
  const c = (k: WordOutcomeKind) => res.filter((r) => r.kind === k).length;
  const parts: string[] = [];
  if (c("known")) parts.push(`${c("known")} now learned`);
  if (c("up")) parts.push(`${c("up")} moved up`);
  if (c("hard")) parts.push(`${c("hard")} back soon`);
  if (c("again")) parts.push(`${c("again")} back tomorrow`);
  return parts.join(", ");
}

/** Search box: matches the start of the word, or anywhere in the meaning. */
export function matchWord(w: { word: string; meaning: string }, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return w.word.toLowerCase().includes(t) || w.meaning.toLowerCase().includes(t);
}

/* ================= reading words out of the course ================= */

/** "Noor was meticulous ... What does “meticulous” most nearly mean?" -> the word and the sentence before the question. */
export function parseVocabPrompt(prompt: string): { word: string; sentence: string } | null {
  const m = /^([\s\S]*?)\s*What does\s+[“"‘']?([A-Za-z-]+)[”"’']?\s+(?:most nearly\s+)?mean\?\s*$/.exec(prompt.trim());
  if (!m || !m[1] || !m[2]) return null;
  return { word: m[2], sentence: m[1].trim() };
}

/** The sentence cut around the word (first whole-word match, any case), for highlighting; null when missing. */
export function splitAtWord(sentence: string, word: string): [string, string, string] | null {
  const m = new RegExp(`\\b${word.replace(/[^A-Za-z-]/g, "")}\\b`, "i").exec(sentence);
  if (!m) return null;
  return [sentence.slice(0, m.index), m[0], sentence.slice(m.index + m[0].length)];
}

/** One word in the chest. */
export interface ChestWord extends WordSpot {
  word: string;
  /** The right option of William's question. */
  meaning: string;
  /** The sentence the word came in (the question's prompt without "What does ... mean?"). */
  sentence: string;
  options: ChoiceOption[];
  correctKey: string;
  /** Why each option fits or not (William's choice_rationales). */
  why: Record<string, string>;
  explanation: string;
  hint: string;
  questionKey: string;
  /** Index of the word's part in that question (0-based), to match a lesson's or practice's marks. */
  part: number;
  /** "E1.1 Meaning from local context" or "E1 extra practice". */
  from: string;
  moduleCode: string;
  /** 1-based lesson position in the module, when the word came from a lesson. */
  lesson?: number;
}

/** Pools a student meets while learning. Checkpoints, diagnostics and the protected reserve stay out. */
const MET_POOLS: ExposurePool[] = ["lesson_example", "guided_practice", "independent_practice", "exit_ticket", "retry_review"];

function lessonOf(moduleCode: string, q: EnglishQuestion, word: string): { from: string; lesson?: number } {
  const m = englishModule(moduleCode);
  for (const cl of m?.lessons ?? []) {
    const l = englishLesson(cl.stable_key);
    if (l?.sections.some((s) => s.question_keys.includes(q.stable_key))) return { from: `${l.lesson_code} ${l.title}`, lesson: cl.position };
  }
  // a word the lesson text uses (E1.6 works through "viable") counts as met in that lesson
  const re = new RegExp(`\\b${word}\\b`, "i");
  for (const cl of m?.lessons ?? []) {
    const l = englishLesson(cl.stable_key);
    if (l?.sections.some((s) => s.content.some((c) => re.test(c)))) return { from: `${l.lesson_code} ${l.title}`, lesson: cl.position };
  }
  return { from: `${moduleCode} extra practice` };
}

/** Every word a student meets in a module's lessons and extra practice, in course order, each word once. */
export function wordsFromModule(moduleCode: string, keys: string[]): Omit<ChestWord, keyof WordSpot>[] {
  const out: Omit<ChestWord, keyof WordSpot>[] = [];
  const seen = new Set<string>();
  for (const key of keys) {
    const q = englishQuestion(key);
    if (!q || q.question_type !== "vocabulary_in_context" || !MET_POOLS.includes(q.exposure_pool)) continue;
    for (const [partIdx, p] of q.parts.entries()) {
      if (p.response.type !== "single_choice") continue;
      const r = p.response;
      const parsed = parseVocabPrompt(p.prompt);
      const meaning = r.options.find((o) => o.key === r.correct_key)?.text;
      if (!parsed || !meaning || seen.has(parsed.word.toLowerCase())) continue;
      seen.add(parsed.word.toLowerCase());
      out.push({
        word: parsed.word.toLowerCase(), meaning, sentence: parsed.sentence, options: r.options, correctKey: r.correct_key, why: r.choice_rationales,
        explanation: p.correct_explanation, hint: p.hint, questionKey: q.stable_key, part: partIdx, moduleCode, ...lessonOf(moduleCode, q, parsed.word),
      });
    }
  }
  return out;
}

/** A module's question keys in course order: lesson questions first (by lesson), then its extra practice. */
export function moduleQuestionKeys(moduleCode: string): string[] {
  const m = englishModule(moduleCode);
  if (!m) return [];
  const inLessons = m.lessons.flatMap((cl) => englishLesson(cl.stable_key)?.sections.flatMap((s) => s.question_keys) ?? []);
  return [...inLessons, ...modulePractice(moduleCode).map((q) => q.stable_key)];
}

/* ================= sample chest ================= */

// NEW: sample until the API has it (the API will keep each student's word ladder: step and next due day)
export const SAMPLE_WORD_SPOTS: Record<string, WordSpot> = {
  wistful: { st: 1, due: -2 },
  gregarious: { st: 2, due: -1 },
  scarce: { st: 4, due: -1 },
  treacherous: { st: 0, due: 0 },
  conciliatory: { st: 0, due: 0 },
  coherent: { st: 2, due: 0 },
  tentative: { st: 0, due: 0 },
  conceded: { st: 0, due: 0 },
  deteriorated: { st: 1, due: 1 },
  sporadic: { st: 2, due: 2 },
  viable: { st: 3, due: 4 },
  meticulous: { st: 4, due: 5 },
  abruptly: { st: 5, due: 11 },
  systematic: { st: KNOWN_STEP, due: 0 },
  obsolete: { st: KNOWN_STEP, due: 0 },
  resilient: { st: KNOWN_STEP, due: 0 },
};

/** The sample chest: E1's real words with the sample ladder places above (words not listed are new and ready today). */
export function sampleChest(): ChestWord[] {
  return wordsFromModule("E1", moduleQuestionKeys("E1")).map((w) => ({ ...w, ...(SAMPLE_WORD_SPOTS[w.word] ?? { st: 0, due: 0 }) }));
}

/* ================= the chest in this session (QA T2-06, T2-22) =================
 * The preview keeps the student's word list here until the API does, so a Word review's results stay put when the
 * chest, the Harbour board or the map open again. WordsLayer reads and writes it; EnglishLayer moves words the
 * student missed in a lesson or skill practice back down the ladder. */

let session: ChestWord[] | null = null;
const chestSubs = new Set<() => void>();
export const chestStore = {
  get(): ChestWord[] { return (session ??= sampleChest()); },
  set(next: ChestWord[]) { guardWrite("chestStore"); session = next; chestSubs.forEach((f) => f()); },
  subscribe(f: () => void) { chestSubs.add(f); return () => { chestSubs.delete(f); }; },
  /** Back to the sample (tests, "Start as a new student"). */
  reset() { guardWrite("chestStore"); session = null; chestSubs.forEach((f) => f()); },
};

/** One marked answer: the question, and right or wrong for each part (english-marking QuestionScore). */
export interface MarkedQuestion { key: string; parts: boolean[] }

/** A chest word the student got wrong in a lesson or skill practice goes back as if missed in a Word review
 * (the review's own Again rule: step 1, back tomorrow). Right answers there change nothing: the review keeps the
 * ladder. Words not in the chest yet are left alone. A word already ready to review stays ready, at step 1. */
export function missWords<T extends ChestWord>(ws: T[], marked: MarkedQuestion[]): T[] {
  const missed = new Set(marked.flatMap((m) => m.parts.flatMap((ok, i) => (ok ? [] : [`${m.key}#${i}`]))));
  if (!missed.size) return ws;
  // a word already ready to review stays ready (so today's review still shows it), back at step 1
  return ws.map((w) => (!missed.has(`${w.questionKey}#${w.part}`) ? w : wordGroup(w) === "due" ? { ...w, st: 1 } : applyOutcome(w, wordOutcome(w.st, false))));
}

/** Counts for the map, the board and the Today card. */
export function chestCounts(ws: WordSpot[]): { met: number; due: number } {
  return { met: ws.length, due: ws.filter((w) => wordGroup(w) === "due").length };
}

/* ================= word-chest links in passages (W84, 3 Nov 2026) ================= */

export type ChestSegment = { text: string; word?: undefined } | { text: string; word: string };

/** Splits text so every chest word in it (whole word, any case, plus a plain -s / -es / -ed / -ing / -ly ending) is
 *  its own segment. Lessons and skill practice underline those; checkpoints, checks and mocks never do. */
export function chestSegments(text: string, words: string[]): ChestSegment[] {
  const list = [...new Set(words.map((w) => w.toLowerCase()).filter((w) => /^[a-z][a-z'-]+$/.test(w)))].sort((a, b) => b.length - a.length);
  if (!list.length || !text) return [{ text }];
  const re = new RegExp(`\\b(${list.join("|")})(s|es|ed|d|ing|ly)?\\b`, "gi");
  const out: ChestSegment[] = [];
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], word: m[1]!.toLowerCase() });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("word-chest", () => chestStore.reset());
