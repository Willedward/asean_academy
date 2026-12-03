/* ------------------------------------------------------------------------------------------------
 * Pure helpers for the English screens: answers, marking a part or a whole question, cloze gap splitting,
 * the word bank rule (each word once), paragraph references in reading prompts, and paper scores.
 * In the app the marking comes from William's English attempt API; these mirror his rules so the screens
 * behave the same with local content.
 * ---------------------------------------------------------------------------------------------- */
import { checkShortText, type EnglishPart, type EnglishQuestion, type EnglishQuestionType } from "../../lib/english-course";

/** One answer: an option key (single choice), option keys (multiple response) or typed text (short text). */
export type EnglishAnswer = string | string[];
/** Answers of one question, by part position. */
export type EnglishAnswers = Record<number, EnglishAnswer>;

/** Learn mode state of one question. The parent keeps it so Back/Next and re-mounts show the same marks. */
export interface EnglishQState {
  answers: EnglishAnswers;
  /** parts that have been checked (marked), by position; the value is whether it was right */
  marked: Record<number, boolean>;
  /** parts whose hint is open */
  hints: Record<number, boolean>;
  /** practice with a second go (3 Nov 2026): after a wrong first check the part is "trying" again; then the
   * second result. The score always keeps the first check (marked), as William's one-attempt rule counts. */
  second?: Record<number, "trying" | boolean>;
  /** the answer given at a wrong first check, kept when a second go clears the choice (the AI tutor reads it) */
  missed?: Record<number, EnglishAnswer>;
}
export const emptyQState = (): EnglishQState => ({ answers: {}, marked: {}, hints: {} });

export function hasAnswer(a: EnglishAnswer | undefined): boolean {
  return Array.isArray(a) ? a.length > 0 : !!a && a.trim().length > 0;
}

/** Marks one part. Multiple response needs exactly the right set of keys. */
export function markPart(p: EnglishPart, a: EnglishAnswer | undefined): boolean {
  const r = p.response;
  if (r.type === "single_choice") return typeof a === "string" && a === r.correct_key;
  if (r.type === "multiple_response") {
    const got = Array.isArray(a) ? a : [];
    return got.length === r.correct_keys.length && r.correct_keys.every((k) => got.includes(k));
  }
  return typeof a === "string" && checkShortText(r, a);
}

export interface QuestionScore { key: string; type: EnglishQuestionType; right: number; total: number; parts: boolean[] }

/** Marks every part of a question (one mark per part, as William's forms count scored parts). */
export function markQuestion(q: EnglishQuestion, answers: EnglishAnswers): QuestionScore {
  const parts = q.parts.map((p) => markPart(p, answers[p.position]));
  return { key: q.stable_key, type: q.question_type, right: parts.filter(Boolean).length, total: parts.length, parts };
}

/** Learn mode score from the marks given on the first check (a part is checked once). */
export function learnScore(q: EnglishQuestion, s: EnglishQState): QuestionScore {
  const parts = q.parts.map((p) => s.marked[p.position] === true);
  return { key: q.stable_key, type: q.question_type, right: parts.filter(Boolean).length, total: parts.length, parts };
}

/** Every part checked (learn mode), and no part waiting for its second go. */
export const isDone = (q: EnglishQuestion, s: EnglishQState | undefined) => !!s && q.parts.every((p) => p.position in s.marked && s.second?.[p.position] !== "trying");
/** Every part has an answer (exam mode, or before the group check). */
export const allAnswered = (q: EnglishQuestion, a: EnglishAnswers | undefined) => q.parts.every((p) => hasAnswer(a?.[p.position]));
export const answeredCount = (q: EnglishQuestion, a: EnglishAnswers | undefined) => q.parts.filter((p) => hasAnswer(a?.[p.position])).length;

/** Which parts the Check button marks next: after_item one part at a time (the given one), after_group all at once. */
export function partsToCheck(q: EnglishQuestion, position: number | null): EnglishPart[] {
  if (q.feedback_timing === "after_group" || position === null) return q.parts;
  return q.parts.filter((p) => p.position === position);
}

/** Applies a check: marks the given parts (only ones not marked yet), keeping the first result. */
export function applyCheck(q: EnglishQuestion, s: EnglishQState, position: number | null): EnglishQState {
  const marked = { ...s.marked };
  for (const p of partsToCheck(q, position)) if (!(p.position in marked)) marked[p.position] = markPart(p, s.answers[p.position]);
  return { ...s, marked };
}

/** Practice with a second go: the first wrong check opens one more try (answer not shown yet); the second check
 * (or giving up) closes it. Only for one-part-at-a-time feedback; after_group questions check as usual. */
export function applyRetryCheck(q: EnglishQuestion, s: EnglishQState, position: number): EnglishQState {
  const second = { ...(s.second ?? {}) };
  if (!(position in s.marked)) {
    const next = applyCheck(q, s, position);
    if (next.marked[position] === false && q.feedback_timing !== "after_group") {
      second[position] = "trying";
      // a choice is cleared so the student picks again; typed text stays so it can be fixed
      const p = q.parts.find((x) => x.position === position);
      const missed = { ...(s.missed ?? {}) };
      const was = s.answers[position];
      if (was !== undefined) missed[position] = was;
      if (p && p.response.type !== "short_text") {
        const answers = { ...next.answers };
        delete answers[position];
        return { ...next, answers, second, missed };
      }
      return { ...next, second, missed };
    }
    return { ...next, second };
  }
  if (second[position] === "trying") {
    const p = q.parts.find((x) => x.position === position);
    second[position] = !!p && markPart(p, s.answers[position]);
  }
  return { ...s, second };
}
/** Stops a second go and shows the answer. */
export function giveUp(s: EnglishQState, position: number): EnglishQState {
  return { ...s, second: { ...(s.second ?? {}), [position]: false } };
}

/* ---------- cloze ---------- */
export type ClozePiece = { text: string } | { gap: number };
/** Splits a paragraph with {{1}}, {{2}} ... gaps into text and gap pieces. */
export function splitGaps(paragraph: string): ClozePiece[] {
  const out: ClozePiece[] = [];
  for (const bit of paragraph.split(/(\{\{[1-9][0-9]*\}\})/g)) {
    const m = /^\{\{([1-9][0-9]*)\}\}$/.exec(bit);
    if (m) out.push({ gap: Number(m[1]) });
    else if (bit) out.push({ text: bit });
  }
  return out;
}
export const isCloze = (q: EnglishQuestion) => q.question_type === "banked_cloze" || q.question_type === "open_cloze";

/** The shared word bank of a banked cloze (all gaps use the same options). */
export function wordBank(q: EnglishQuestion) {
  const r = q.parts[0]?.response;
  return r && r.type !== "short_text" ? r.options : [];
}
/** Puts a word in a gap; a word can be used once, so it leaves any other gap it was in. "" clears the gap. */
export function setBanked(a: EnglishAnswers, position: number, key: string): EnglishAnswers {
  const next: EnglishAnswers = {};
  for (const [k, v] of Object.entries(a)) if (Number(k) !== position && v !== key) next[Number(k)] = v;
  if (key) next[position] = key;
  return next;
}
/** Which gap each used word sits in. */
export function usedWords(a: EnglishAnswers): Map<string, number> {
  const m = new Map<string, number>();
  for (const [k, v] of Object.entries(a)) if (typeof v === "string" && v) m.set(v, Number(k));
  return m;
}

/* ---------- reading ---------- */
/** The paragraph a reading prompt points at ("in paragraph 2", "Paragraph 3 ..."), or null. */
export function paragraphRef(prompt: string): number | null {
  const m = /\bparagraphs?\s+(\d+)/i.exec(prompt);
  return m ? Number(m[1]) : null;
}

/* ---------- answers as text (review) ---------- */
export function optionText(p: EnglishPart, key: string): string {
  const r = p.response;
  return r.type === "short_text" ? key : r.options.find((o) => o.key === key)?.text ?? key;
}
/** The right answer of a part, as the student would read it. */
export function rightAnswerText(p: EnglishPart): string {
  const r = p.response;
  if (r.type === "single_choice") return `${r.correct_key}. ${optionText(p, r.correct_key)}`;
  if (r.type === "multiple_response") return r.correct_keys.map((k) => `${k}. ${optionText(p, k)}`).join(" + ");
  return r.canonical_answer;
}
/** What the student gave, as text ("No answer" when blank). */
export function givenText(p: EnglishPart, a: EnglishAnswer | undefined): string {
  if (!hasAnswer(a)) return "No answer";
  const r = p.response;
  if (r.type === "short_text") return String(a);
  const keys = Array.isArray(a) ? a : [a as string];
  return keys.map((k) => `${k}. ${optionText(p, k)}`).join(" + ");
}

/* ---------- papers ---------- */
export interface TypeScore { type: EnglishQuestionType; right: number; total: number }
/** Adds question scores up per question type, in the order types first appear. */
export function scoreByType(scores: QuestionScore[]): TypeScore[] {
  const m = new Map<EnglishQuestionType, TypeScore>();
  for (const s of scores) {
    const t = m.get(s.type) ?? { type: s.type, right: 0, total: 0 };
    t.right += s.right; t.total += s.total; m.set(s.type, t);
  }
  return [...m.values()];
}
/** Checkpoint pass mark: 80% of scored parts (our assumption, to confirm with William). */
export const PASS_SHARE = 0.8;
export const needToPass = (total: number) => Math.ceil(total * PASS_SHARE - 1e-9);
