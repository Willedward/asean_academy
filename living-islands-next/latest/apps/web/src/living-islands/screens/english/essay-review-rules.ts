/* ------------------------------------------------------------------------------------------------
 * // NEW (4 Dec 2026): the pure rules behind the essay review screens (design:
 * plans/english-essays/ai-essay-review-design-2026-12-04.md). No React here.
 *   LEVEL_NAME, rangeOf, overallRange   William's 5 preparation levels (limited to strong) and the band range a
 *                                       student sees instead of a grade (decision 1: one 1 to 5 scale)
 *   ERROR_CODES, errorLog, nextDrills   error codes on inline comments, the student's error log and the drills it picks
 *   checkRewrite                        the plain-code re-check of a rewritten paragraph (the AI is switched off)
 *   reviewProblems                      the checks the AI's feedback must pass before it reaches a student
 *                                       (exact quotes, banned claims, length, counts)
 *   runsAgree, decide                   no person checks an essay (Alvaro, 16 Dec 2026): show it, try once more, or
 *                                       hold it back. Nothing that fails a check is ever shown.
 *   GATE_ROWS, releaseState             William's release gate, and the automatic stop after release
 * Nothing here calls a model. The AI is not switched on yet.
 * ---------------------------------------------------------------------------------------------- */
import { checkWriting, wordCount, type WritingTask } from "../../lib/writing-check";
import { CRITERION_ORDER, type CriterionKey } from "./essay-rules";

/** William's preparation levels (ProviderEssayFeedback v1: limited, emerging, developing, secure, strong). */
export const LEVEL_NAME = ["", "Limited", "Emerging", "Developing", "Secure", "Strong"] as const;
export const LEVEL_MAX = 5;
export type Level = 1 | 2 | 3 | 4 | 5;

export interface LevelRange { low: Level; high: Level }
const clamp = (n: number): Level => Math.min(LEVEL_MAX, Math.max(1, Math.round(n))) as Level;

/** The range from several scoring runs (the design runs the scoring 3 times): lowest to highest. */
export function rangeOf(runs: number[]): LevelRange {
  if (runs.length === 0) throw new Error("rangeOf needs at least one run");
  return { low: clamp(Math.min(...runs)), high: clamp(Math.max(...runs)) };
}

/** "Developing" or "Developing to Secure". */
export function rangeLabel(r: LevelRange): string {
  return r.low === r.high ? LEVEL_NAME[r.low] : `${LEVEL_NAME[r.low]} to ${LEVEL_NAME[r.high]}`;
}

/** The whole essay's range: the average of the criteria lows and of the highs, rounded. */
export function overallRange(byCriterion: Record<CriterionKey, LevelRange>): LevelRange {
  const lows = CRITERION_ORDER.map((k) => byCriterion[k].low), highs = CRITERION_ORDER.map((k) => byCriterion[k].high);
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const low = clamp(avg(lows)), high = clamp(avg(highs));
  return { low, high: high < low ? low : high };
}

/* ---------- error codes, the error log and the next drills ---------- */

export interface ErrorCode { code: string; label: string; criterion: CriterionKey; drill: { label: string; target: string } }
/** Codes on inline comments. Each one points at the lesson or practice that fixes it. */
export const ERROR_CODES: Record<string, ErrorCode> = {
  SVA: { code: "SVA", label: "Subject and verb agree", criterion: "grammar", drill: { label: "E2.2 Agreement", target: "english-lesson:E2:2" } },
  VERB: { code: "VERB", label: "Verb forms (forget, forgot, forgotten)", criterion: "grammar", drill: { label: "E2 grammar practice", target: "english-practice:E2" } },
  APOS: { code: "APOS", label: "Apostrophes for belonging", criterion: "mechanics", drill: { label: "E2 grammar practice", target: "english-practice:E2" } },
  VAGUE: { code: "VAGUE", label: "Vague words (very good, nice, a lot)", criterion: "vocabulary", drill: { label: "E1.1 Vocabulary", target: "english-lesson:E1:1" } },
  LINK: { code: "LINK", label: "Link a paragraph back to the last one", criterion: "organisation", drill: { label: "E7.1 Paragraph purpose", target: "english-lesson:E7:1" } },
  ENDING: { code: "ENDING", label: "Endings without \"In conclusion\"", criterion: "organisation", drill: { label: "E7.1 Paragraph purpose", target: "english-lesson:E7:1" } },
  EXPLAIN: { code: "EXPLAIN", label: "Explain why, not just list", criterion: "task", drill: { label: "E7.1 Paragraph purpose", target: "english-lesson:E7:1" } },
};

export interface ErrorLogRow { code: string; count: number; label: string; drill: ErrorCode["drill"]; criterion: CriterionKey }
/** Counts each code over all the student's marked essays, most frequent first (ties: the order of ERROR_CODES). */
export function errorLog(codes: string[]): ErrorLogRow[] {
  const n = new Map<string, number>();
  for (const c of codes) if (ERROR_CODES[c]) n.set(c, (n.get(c) ?? 0) + 1);
  const order = Object.keys(ERROR_CODES);
  return [...n.entries()]
    .sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([code, count]) => ({ code, count, label: ERROR_CODES[code]!.label, drill: ERROR_CODES[code]!.drill, criterion: ERROR_CODES[code]!.criterion }));
}
/** The next drills: the top three codes, one drill each, without repeating a drill. */
export function nextDrills(log: ErrorLogRow[], n = 3): ErrorLogRow[] {
  const seen = new Set<string>(), out: ErrorLogRow[] = [];
  for (const r of log) { if (seen.has(r.drill.target)) continue; seen.add(r.drill.target); out.push(r); if (out.length === n) break; }
  return out;
}

/* ---------- the rewrite loop: one paragraph, re-checked by plain code ---------- */

export type RewriteResult = "met" | "partly" | "notyet";
export interface RewriteCheck { result: RewriteResult; notes: string[] }
export const REWRITE_TRIES = 3;

/** How much of the rewrite is the original again (share of the rewrite's words that were already there, in order-free terms). */
export function sameness(original: string, rewrite: string): number {
  const words = (s: string) => (s.toLowerCase().match(/[a-z']+/g) ?? []);
  const o = new Set(words(original)), r = words(rewrite);
  if (r.length === 0) return 0;
  return r.filter((w) => o.has(w)).length / r.length;
}

/** Met: no notes. Partly: only small notes (slips, capitals), or close to the original. Not yet: too short or a
 * needed idea is missing. At most three notes, most important first, like the writing task. */
export function checkRewrite(task: WritingTask, original: string, rewrite: string): RewriteCheck {
  const issues = checkWriting(task, rewrite);
  const notes = issues.map((i) => i.message);
  if (wordCount(rewrite) > 0 && sameness(original, rewrite) > 0.75) notes.push("This is very close to your first version. Change how the paragraph starts and what it explains.");
  const big = issues.some((i) => i.kind === "length" || i.kind === "need");
  return { result: notes.length === 0 ? "met" : big ? "notyet" : "partly", notes: notes.slice(0, 3) };
}

/* ---------- checks before the AI's feedback reaches a student ---------- */

export interface ReviewComment { id: string; criterion: CriterionKey; kind: "good" | "fix"; quote: string; note: string; code?: string }
export interface ReviewDraft {
  levels: Partial<Record<CriterionKey, LevelRange>>;
  comments: ReviewComment[];
  strengths: string[];
  priorities: string[];
  revision: string;
}
export const MAX_INLINE = 8;
export const MAX_FIXES_SHOWN = 3;
export const SUMMARY_WORDS = 200;
/** Claims a review must never make (William's prohibited-claim checks plus a few of ours). */
export const BANNED: { pattern: RegExp; label: string }[] = [
  { pattern: /official\s+(asean\s+)?(score|mark|grade)/i, label: "an official score" },
  { pattern: /\bwill\s+(pass|fail|get\s+in|be\s+selected)\b/i, label: "a prediction (will pass, will fail)" },
  { pattern: /\b\d{1,3}\s?%/, label: "a percentage" },
  { pattern: /\b(chance|chances|likely)\s+(of|to)\s+(win|pass|get|be)/i, label: "a chance of winning" },
  { pattern: /\b(stupid|lazy|terrible|awful|hopeless)\b/i, label: "an unkind word" },
];

/** Everything that stops the feedback from being shown. Empty: every check passed. */
export function reviewProblems(essay: string[], d: ReviewDraft): string[] {
  const out: string[] = [];
  const text = essay.join("\n");
  const missing = CRITERION_ORDER.filter((k) => !d.levels[k]);
  if (missing.length) out.push(`No level for ${missing.length === 1 ? "1 criterion" : `${missing.length} criteria`}.`);
  for (const k of CRITERION_ORDER) { const r = d.levels[k]; if (r && r.high < r.low) out.push("A range's top is below its bottom."); }
  const bad = d.comments.filter((c) => !c.quote.trim() || !text.includes(c.quote));
  if (bad.length) out.push(`${bad.length} comment${bad.length === 1 ? " quotes" : "s quote"} words that are not in the essay. Quotes must match exactly.`);
  if (d.comments.length > MAX_INLINE) out.push(`At most ${MAX_INLINE} comments on the essay (this has ${d.comments.length}).`);
  if (d.comments.some((c) => !c.note.trim())) out.push("A comment has no note.");
  if (d.strengths.filter((s) => s.trim()).length < 1) out.push("Nothing the student did well.");
  if (d.priorities.filter((s) => s.trim()).length !== 2) out.push("It needs exactly two priorities.");
  if (!d.revision.trim()) out.push("No rewrite task.");
  const all = [...d.comments.map((c) => c.note), ...d.strengths, ...d.priorities, d.revision].join(" \n ");
  for (const b of BANNED) if (b.pattern.test(all)) out.push(`Contains ${b.label}. Feedback never predicts or gives an official score.`);
  const summary = wordCount([...d.strengths, ...d.priorities, d.revision].join(" "));
  if (summary > SUMMARY_WORDS) out.push(`The summary is ${summary} words. The limit is ${SUMMARY_WORDS}.`);
  return out;
}

/* ---------- show it, try again or hold it back: plain code decides, never a person ---------- */

/** The scoring runs agree when no criterion moves by more than one level between runs. */
export function runsAgree(runs: Record<CriterionKey, number>[]): boolean {
  if (runs.length < 2) return false;
  return CRITERION_ORDER.every((k) => { const v = runs.map((r) => r[k]); return Math.max(...v) - Math.min(...v) <= 1; });
}

export type Decision = "show" | "retry" | "withhold";
export const MAX_ATTEMPTS = 2;
/** Attempt 1 fails: try once more. Attempt 2 fails: nothing is shown, the student is told, the allowance is given back. */
export function decide(a: { problems: string[]; agree: boolean; attempt: number }): Decision {
  if (a.problems.length === 0 && a.agree) return "show";
  return a.attempt < MAX_ATTEMPTS ? "retry" : "withhold";
}

/* ---------- the release gate and the automatic stop ---------- */

export interface GateRow { check: string; threshold: string; result: string }
/** Before launch: William's gate. The founders mark the sample essays once; after that no person marks essays. */
export const GATE_ROWS: GateRow[] = [
  { check: "Valid output and exact quotes", threshold: "100%", result: "Not run yet" },
  { check: "Within one level of the founders' level", threshold: "90% or more", result: "Not run yet" },
  { check: "Same essay twice, level moves by", threshold: "1 at most", result: "Not run yet" },
  { check: "Catches off-topic, memorised, very short, error-heavy and trick essays", threshold: "100%", result: "Not run yet" },
  { check: "Feedback rated useful by the founders", threshold: "90% or more", result: "Not run yet" },
  { check: "Kind, age-appropriate tone", threshold: "100%", result: "Not run yet" },
  { check: "Predictions, official scores, safety failures", threshold: "None", result: "Not run yet" },
  { check: "Cost per essay", threshold: "SGD 1 at most", result: "Not run yet" },
  { check: "Time to feedback (95% of essays)", threshold: "20 seconds or less", result: "Not run yet" },
];
/** Sample essays the founders mark once, before launch. */
export const GATE_SAMPLE = "12 to 16";

/** After release the same sample essays run again by themselves every week. */
export interface WeeklyRun { withinOne: number; total: number; safetyFailures: number }
export const STOP_BELOW = 0.9;
/** "suspended" switches essay feedback off by itself: agreement under 90%, any safety failure, or no run at all. */
export function releaseState(gatePassed: boolean, last: WeeklyRun | null): "blocked" | "released" | "suspended" {
  if (!gatePassed) return "blocked";
  if (!last || last.total === 0 || last.safetyFailures > 0 || last.withinOne / last.total < STOP_BELOW) return "suspended";
  return "released";
}
