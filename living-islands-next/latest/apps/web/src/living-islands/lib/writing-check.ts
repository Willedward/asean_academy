// NEW (4 Dec 2026, English lesson rebuild): written tasks inside a lesson. William's content has no response type
// where the student writes their own sentences, so the rebuilt lessons (content/english-lessons-v2.ts) add one per
// section as `writing`. The checks are simple and kind on purpose: length, the words the task needs, a few likely
// slips (Indonesian transfer errors), then a self-check list and model answers. Nothing here gives a mark; the
// lesson score still counts only the marked questions. In the app a human marker or the AI gate can add real
// feedback later (essay playbook s6, feedback-and-ai-marking.md s4.5).

/** The task needs one of these words, for example a joining word ("because", "so") or a key idea. */
export interface WritingNeed { label: string; any: string[]; message: string }
/** A likely slip, found with a regular expression (case-insensitive). Shown as a note, never a hard stop. */
export interface WritingWatch { pattern: string; message: string }
export interface WritingTask {
  key: string;
  /** What to write, in one or two sentences. */
  prompt: string;
  /** Starters the student can tap to add, for example "The list helped us because". */
  starters?: string[];
  /** Text already in the box (a sentence to fix or finish). */
  start_text?: string;
  min_words: number;
  min_sentences?: number;
  needs?: WritingNeed[];
  watch?: WritingWatch[];
  /** The self-check, ticked after the automatic check passes. */
  checklist: string[];
  /** Two or three good answers to compare with, shown after the check. */
  models: string[];
  model_note?: string;
}

export interface WritingState { text: string; tries: number; passed: boolean; ticks: number[]; issues: WritingIssue[]; peek: boolean }
export interface WritingIssue { kind: "length" | "need" | "watch" | "form"; message: string }

export const emptyWriting = (t?: WritingTask): WritingState => ({ text: t?.start_text ?? "", tries: 0, passed: false, ticks: [], issues: [], peek: false });

export const wordCount = (s: string) => (s.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g) ?? []).length;
/** Sentences with at least two words, split on . ! ? */
export const sentenceCount = (s: string) => s.split(/[.!?]+/).filter((x) => wordCount(x) >= 2).length;

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasWord = (text: string, w: string) => new RegExp(`(^|[^A-Za-z])${escape(w)}([^A-Za-z]|$)`, "i").test(text);

/** Everything worth saying about a piece of writing, most important first. */
export function checkWriting(t: WritingTask, text: string): WritingIssue[] {
  const out: WritingIssue[] = [];
  const words = wordCount(text);
  if (words < t.min_words) out.push({ kind: "length", message: words === 0 ? "Write your answer in the box first." : `You have ${words} word${words === 1 ? "" : "s"}. Aim for at least ${t.min_words}.` });
  const sentences = sentenceCount(text);
  if (t.min_sentences && words > 0 && sentences < t.min_sentences) out.push({ kind: "length", message: `I count ${sentences} sentence${sentences === 1 ? "" : "s"}. This task needs ${t.min_sentences}. End each one with a full stop.` });
  if (words === 0) return out;
  for (const n of t.needs ?? []) if (!n.any.some((w) => hasWord(text, w))) out.push({ kind: "need", message: n.message });
  for (const w of t.watch ?? []) if (new RegExp(w.pattern, "i").test(text)) out.push({ kind: "watch", message: w.message });
  const trimmed = text.trim();
  if (/^[a-z]/.test(trimmed)) out.push({ kind: "form", message: "Start with a capital letter." });
  if (!/[.!?”"’']$/.test(trimmed)) out.push({ kind: "form", message: "End with a full stop." });
  if (/(^|[.!?]\s+)i\s/.test(trimmed) || /\si\s/.test(trimmed)) out.push({ kind: "form", message: "Write “I” as a capital letter, even in the middle of a sentence." });
  return out;
}

/** One press of "Check my writing". Length and the needed words must be fixed; notes about slips and capitals
 * stop the student once, then from the second try they can go on (a wrong guess by a regex never traps anyone). */
export function applyWritingCheck(t: WritingTask, s: WritingState): WritingState {
  const issues = checkWriting(t, s.text);
  const tries = s.tries + 1;
  const hard = issues.some((i) => i.kind === "length" || i.kind === "need");
  const passed = issues.length === 0 || (!hard && tries >= 2);
  return { ...s, issues, tries, passed: s.passed || passed };
}

export const writingDone = (t: WritingTask, s: WritingState | undefined) => !!s && s.passed && t.checklist.every((_, i) => s.ticks.includes(i));
