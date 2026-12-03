/* ------------------------------------------------------------------------------------------------
 * What the AI tutor panel reads (phase 17, 3 Nov 2026): a small subject-neutral "tutor source", built by one adapter
 * per kind of question, so the panel (tutor-panel.tsx) doesn't hard-code maths.
 *   maths practice / Try again   mathsTutorSource: William's hints, mark-scheme lines with their marks, the guess check
 *   maths lesson "Check yourself" recallTutorSource: no hints in the content, the feedback is the explanation
 *   English (lessons, skill practice) englishTutorSource: each part's hint, the rationale of the option the student
 *                                 picked ("why your choice doesn't fit") and, after a try, the correct explanation
 * Teach-safe rule: hints and "why not" lines never hold the right answer. English rationales sometimes name the
 * right word ("less precise than ‘clouds drifted’"), so those sentences are dropped (hideAnswer). Explain lines only
 * cover parts the student has really tried: maths, a sent answer that wasn't a quick guess, or done (not a clue alone,
 * T3-07); English, a checked part that isn't waiting for its second go (T3-25).
 * Where the tutor may appear is a rule here too (tutorAllowed): practice and lessons only, never checkpoints, checks,
 * mocks or the readiness check (William: protected forms get no hints and no tutoring).
 * ---------------------------------------------------------------------------------------------- */
import type { ContentBlock, LessonSection, Question } from "../content/types";
import type { EnglishPart, EnglishQuestion } from "../lib/english-course";
import type { EnglishAnswer, EnglishQState } from "./english/english-marking";

/* ---------- where the tutor may appear ---------- */
/** The only places that may show the AI tutor. */
export type TutorPlace = "maths-practice" | "maths-try-again" | "maths-lesson" | "english-practice" | "english-lesson";
/** Places that must never show it: protected forms and tests. */
export type NoTutorPlace = "maths-checkpoint" | "english-checkpoint" | "english-check" | "gat-mock" | "readiness-check"
  /* phase 18: the full mocks and the essay checkpoint are exam conditions too */
  | "maths-mock" | "english-mock" | "essay-checkpoint";
const PLACES: ReadonlySet<string> = new Set<TutorPlace>(["maths-practice", "maths-try-again", "maths-lesson", "english-practice", "english-lesson"]);
/** True only for practice and lesson places. Screens ask this before showing the button; TutorPanel needs a TutorPlace. */
export const tutorAllowed = (place: TutorPlace | NoTutorPlace): place is TutorPlace => PLACES.has(place);

/* ---------- the source ---------- */
/** Maths content blocks, or plain English text. */
export type TutorText = ContentBlock[] | string;
export interface TutorLine { text: TutorText; mark?: string; label?: string }

export interface TutorSource {
  subject: "maths" | "english";
  title: string;
  /** how many parts (or gaps) the question has */
  parts: number;
  partWord: "part" | "gap";
  /** total marks (maths); null when the question isn't marked that way (English, lesson checks) */
  marks: number | null;
  /** the mark-scheme shape, e.g. ["M1", "A1"] (maths) */
  markScheme: string[];
  /** clues for Teach mode, most useful first; never the answer */
  hints: TutorLine[];
  /** why the student's own answer doesn't fit, without the right answer (English) */
  whyNot: TutorLine[];
  /** Explain mode: the answer with its reasoning, only for parts already tried */
  explain: TutorLine[];
  tried: boolean;
  wrong: number;
  /** the first wrong answer came too fast to be a real try (the guess check, W81) */
  quick: boolean;
  /** exam pace in seconds, when known */
  pace: number | null;
  /** what the hint button is called on this screen */
  clueWord: "clue" | "hint";
  /** the reply to "Give me one like this" */
  similar: string;
}

/* ---------- maths practice and Try again ---------- */
/** One part: wrong answers sent, whether the first one was a quick guess, and done (right or given up). */
export interface MathsPartTry { wrong: number; guess?: boolean; done: boolean }
export interface MathsTutorState {
  /** wrong tries, clues used and done, summed over the question's parts */
  wrong: number;
  clues: number;
  done: boolean;
  quick: boolean;
  pace: number;
  /** per part, in order (T3-07). Without it the whole question counts as one part. */
  parts?: MathsPartTry[];
}
/** T3-07: a part is tried once a real answer was sent on it (a wrong answer that wasn't a quick guess), or it is done
 *  (right, or given up after 2 wrong tries). A clue alone doesn't count. */
export const partTried = (p: MathsPartTry) => p.done || p.wrong - (p.guess ? 1 : 0) > 0;

export function mathsTutorSource(q: Question, st: MathsTutorState): TutorSource {
  const sol = q.parts.flatMap((p) => p.solution ?? []);
  const tries = st.parts ?? [{ wrong: st.wrong, guess: st.quick, done: st.done }];
  const triedPart = (k: number) => partTried(st.parts ? tries[k] ?? { wrong: 0, done: false } : tries[0]!);
  const many = q.parts.length > 1;
  /* Explain only shows the working of parts already tried */
  const explain = q.parts.flatMap((p, k) => (triedPart(k) ? (p.solution ?? []).map((s, j) => ({
    text: s.content, mark: s.mark_type ? `${s.mark_type}${s.mark_value}` : undefined, label: many && j === 0 && p.label ? `Part (${p.label})` : undefined,
  })) : []));
  return {
    subject: "maths", title: q.title, parts: q.parts.length, partWord: "part", marks: q.marks,
    markScheme: sol.filter((s) => s.mark_type).map((s) => `${s.mark_type}${s.mark_value}`),
    hints: q.parts.flatMap((p) => (p.hints ?? []).map((h) => ({ text: h.content, label: q.parts.length > 1 && p.label ? `Part (${p.label})` : undefined }))),
    whyNot: [],
    explain,
    tried: q.parts.some((_, k) => triedPart(k)), wrong: st.wrong, quick: st.quick, pace: st.pace,
    clueWord: "hint", similar: "Practise again after this paper: every new paper takes fresh questions on the same idea from the full bank.",
  };
}

/* ---------- maths lesson "Check yourself" ---------- */
export interface RecallTutorState { tries: number; ok: boolean }
export function recallTutorSource(s: Extract<LessonSection, { type: "active_recall" }>, st: RecallTutorState): TutorSource {
  const tried = st.tries > 0 || st.ok;
  return {
    subject: "maths", title: s.title, parts: 1, partWord: "part", marks: null, markScheme: [],
    hints: [{ text: "Look back at the worked example just above. Which step matches this question?" }],
    whyNot: [], explain: tried && s.feedback?.length ? [{ text: s.feedback }] : [],
    tried, wrong: st.tries, quick: false, pace: null,
    clueWord: "hint", similar: "The practice paper after this lesson has more like this one, starting easy.",
  };
}

/* ---------- English ---------- */
const lower = (s: string) => s.toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The text of the right answer(s) of a part, for hiding them. */
export function answerTexts(p: EnglishPart): string[] {
  const r = p.response;
  if (r.type === "short_text") return [r.canonical_answer, ...r.accepted_alternatives];
  const keys = r.type === "single_choice" ? [r.correct_key] : r.correct_keys;
  return r.options.filter((o) => keys.includes(o.key)).map((o) => o.text);
}
/** Common short words that turn up in any sentence; unquoted, they don't give an answer away. */
const COMMON = new Set("with that from this than then when what which while were have been they them their there these those would could should also into onto only some such very most more much each over".split(" "));
/** Does this text give an answer away? A quoted answer always counts; an unquoted one when it is 4+ letters and not a
 * common word (so "is" in "This is ungrammatical" or "with" in a hint doesn't). */
export function revealsAnswer(text: string, answers: string[]): boolean {
  const t = lower(text);
  return answers.some((a0) => {
    const a = lower(a0.trim());
    if (!a) return false;
    if (new RegExp(`[‘“'"]${esc(a)}([^a-z]|$)`).test(t)) return true;
    return a.length >= 4 && !COMMON.has(a) && new RegExp(`(^|[^a-z])${esc(a)}([^a-z]|$)`).test(t);
  });
}
/** Drops the sentences that give the answer away; "" when nothing safe is left. */
export function hideAnswer(text: string, answers: string[]): string {
  const bits = text.match(/[^.!?]+[.!?]*["”’']?\s*/g) ?? [text];
  return bits.filter((b) => !revealsAnswer(b, answers)).join("").trim();
}

const optText = (p: EnglishPart, k: string) => (p.response.type === "short_text" ? "" : p.response.options.find((o) => o.key === k)?.text ?? k);

/** Why the student's wrong answer doesn't fit, teach-safe (no right answer in it). */
function whyNotFor(p: EnglishPart, a: EnglishAnswer | undefined): string | null {
  const r = p.response, ans = answerTexts(p);
  if (a === undefined) return null;
  if (r.type === "single_choice") {
    if (typeof a !== "string" || a === r.correct_key) return null;
    const why = hideAnswer(r.choice_rationales[a] ?? "", ans);
    return why ? `You picked ${a}, “${optText(p, a)}”. ${why}` : `You picked ${a}, “${optText(p, a)}”. Try it in the sentence and read it aloud. Does it really fit?`;
  }
  if (r.type === "multiple_response") {
    const got = Array.isArray(a) ? a : [];
    const bad = got.filter((k) => !r.correct_keys.includes(k));
    const lines = bad.map((k) => { const why = hideAnswer(r.choice_rationales[k] ?? "", ans); return `${k}, “${optText(p, k)}”: ${why || "this one doesn't fit the task."}`; });
    const short = r.correct_keys.length - got.filter((k) => r.correct_keys.includes(k)).length;
    if (short > 0) lines.push(`You need ${r.correct_keys.length} answers, and ${short === 1 ? "one right one is" : `${short} right ones are`} still missing.`);
    return lines.length ? lines.join(" ") : null;
  }
  const typed = typeof a === "string" ? a.trim() : "";
  return typed ? `“${typed}” doesn't fit here. Read the words just before and after it: what kind of word is missing?` : null;
}

export interface EnglishTutorState {
  /** exam pace in seconds, when known (English has no pace rule yet) */
  pace?: number | null;
  quick?: boolean;
}
/** The tutor source for one English question in learn mode. Hints for the parts the student got wrong come first,
 * then the unchecked ones; parts already right are left out. */
export function englishTutorSource(q: EnglishQuestion, s: EnglishQState, opts: EnglishTutorState = {}): TutorSource {
  const gap = q.question_type === "banked_cloze" || q.question_type === "open_cloze";
  const many = q.parts.length > 1;
  const label = (p: EnglishPart) => (many ? `${gap ? "Gap" : "Part"} ${p.position}` : undefined);
  const checked = (p: EnglishPart) => p.position in s.marked;
  const secondRight = (p: EnglishPart) => s.second?.[p.position] === true;
  const wrongNow = (p: EnglishPart) => checked(p) && s.marked[p.position] === false && !secondRight(p);
  const order = [...q.parts.filter(wrongNow), ...q.parts.filter((p) => !checked(p))];
  const hints: TutorLine[] = [];
  for (const p of order) {
    const h = hideAnswer(p.hint ?? "", answerTexts(p));
    if (h) hints.push({ text: h, label: label(p) });
  }
  const whyNot: TutorLine[] = [];
  for (const p of q.parts.filter(wrongNow)) {
    const w = whyNotFor(p, s.missed?.[p.position] ?? s.answers[p.position]);
    if (w) whyNot.push({ text: w, label: label(p) });
  }
  /* T3-25: a part in its second go keeps Explain closed until the second check or "Show the answer" */
  const settled = (p: EnglishPart) => checked(p) && s.second?.[p.position] !== "trying";
  const tried = q.parts.some(settled);
  const wrong = q.parts.filter((p) => checked(p) && s.marked[p.position] === false).length + q.parts.filter((p) => s.second?.[p.position] === false).length;
  return {
    subject: "english", title: q.title, parts: q.parts.length, partWord: gap ? "gap" : "part", marks: null, markScheme: [],
    hints, whyNot,
    explain: tried ? q.parts.filter(settled).map((p) => ({ text: p.correct_explanation, label: label(p) })) : [],
    tried, wrong, quick: !!opts.quick, pace: opts.pace ?? null,
    clueWord: "hint", similar: "Skill practice takes fresh questions of this kind each time. Try a round after this.",
  };
}
