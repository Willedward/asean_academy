/* Pacing and the guess check (W81, decided 3 Nov 2026: worked out in the app, not added to William's bank).
 * Like a running coach's split times: each question gets a rough "exam pace", and we compare.
 *   Maths: about 1.5 minutes per mark (a draft rule from Singapore-style papers; tune it with real timings).
 *   GAT mock: about 36 seconds a question (100 questions in 60 minutes; 60 in 60 until 1 Dec 2026).
 * The guess check: a wrong answer given much faster than anyone could read the question is probably a guess, so it
 * is shown as "quick, maybe a guess" and is never counted as a misconception (the AI tutor and the readiness
 * results read it too). */

export const MATHS_SECONDS_PER_MARK = 90;
export const GAT_SECONDS_PER_QUESTION = 36;

/** Exam pace for a maths question, in seconds. */
export const mathsPace = (marks: number) => Math.max(1, marks) * MATHS_SECONDS_PER_MARK;

/** Too fast to have read and worked it: under 10 seconds, or under a sixth of the exam pace (whichever is longer). */
export function isGuess(seconds: number, pace: number, right: boolean): boolean {
  return !right && seconds > 0 && seconds < Math.max(10, pace / 6);
}

/** "about 3 min" / "about 45 s" for the question's pace chip. */
export function paceLabel(seconds: number): string {
  return seconds >= 60 ? `about ${Math.round(seconds / 60)} min` : `about ${Math.round(seconds)} s`;
}

/** "4 min 05 s" / "38 s" */
export function took(seconds: number): string {
  const s = Math.round(seconds);
  return s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

/** guess: already decided at answer time (maths checks the first wrong answer); otherwise worked out from the time. */
export interface PaceItem { seconds: number; pace: number; right: boolean; guess?: boolean }

export interface PaceSummary {
  used: number;
  pace: number;
  /** used / pace, e.g. 0.8 = a bit faster than exam pace */
  ratio: number;
  guesses: number[];
  slow: number[];
  tips: string[];
}

/** The pacing read for a finished paper or mock: total time against exam pace, likely guesses, and up to 3 tips. */
export function paceSummary(items: PaceItem[]): PaceSummary {
  const used = items.reduce((a, x) => a + x.seconds, 0), pace = items.reduce((a, x) => a + x.pace, 0);
  const ratio = pace ? used / pace : 0;
  const guesses = items.flatMap((x, i) => ((x.guess ?? isGuess(x.seconds, x.pace, x.right)) ? [i] : []));
  const slow = items.flatMap((x, i) => (x.seconds > x.pace * 2 ? [i] : []));
  const tips: string[] = [];
  if (guesses.length) tips.push(`${guesses.length === 1 ? "One wrong answer was" : `${guesses.length} wrong answers were`} very quick, so ${guesses.length === 1 ? "it looks" : "they look"} like a guess. Read each question twice before you answer.`);
  if (ratio > 1.1) tips.push(`You took ${took(used)}, about ${Math.round((ratio - 1) * 100)}% over exam pace (${took(pace)}). That's fine while learning; speed comes with practice.`);
  else if (ratio > 0 && ratio < 0.5) { if (!guesses.length) tips.push(`You finished in ${took(used)}, well inside exam pace (${took(pace)}). Use spare time in the test to check your working.`); }
  else if (ratio > 0) tips.push(`You took ${took(used)} against an exam pace of ${took(pace)}. Right on track.`);
  if (slow.length) tips.push(`${slow.length === 1 ? "One question" : `${slow.length} questions`} took more than twice the exam pace. In the test, move on and come back to ${slow.length === 1 ? "it" : "them"} at the end.`);
  return { used, pace, ratio, guesses, slow, tips: tips.slice(0, 3) };
}
