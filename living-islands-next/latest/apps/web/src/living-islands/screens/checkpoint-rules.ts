/* ------------------------------------------------------------------------------------------------
 * Checkpoint marking, in one place (audit F-08). The checkpoint screen marks a real attempt with it, and the map's
 * Demo checkpoint ("answered with all the right answers" / "half of them wrong") builds its run with it, so the two
 * can't disagree when the pass mark or the answer check changes.
 *   newRun          a fresh attempt: no answers, nothing locked, on the intro
 *   markCheckpoint  which questions are right (every part must be right), how many, and pass or not (needToPass: 70%)
 *   demoRun         the Demo menu's run: answered, locked and on the "Marking" step
 * Pure, so it can run on the server too (audit F-02: marking moves to the server in the app).
 * ---------------------------------------------------------------------------------------------- */
import { needToPass } from "../content/course-summary";
import type { Question } from "../content/types";
import { checkAnswer, sampleAnswer } from "../lib/answer-check";

export { needToPass };

export interface CheckpointMark { right: boolean[]; got: number; pass: boolean }

export interface CheckpointRun {
  attempt: number;
  stage: "intro" | "q" | "marking" | "result" | "answers";
  n: number;
  ans: string[][];
  locked: boolean[];
  msg?: string;
  result?: CheckpointMark;
}

export const newRun = (questions: Question[], attempt: number): CheckpointRun => ({
  attempt, stage: "intro", n: 0, ans: questions.map((q) => q.parts.map(() => "")), locked: questions.map(() => false),
});

/** One question is right when every part of it is right. */
export const questionRight = (q: Question, vals: string[]) => q.parts.every((p, j) => checkAnswer(p.response, vals[j] ?? ""));

/** Mark a checkpoint: `ans[k][j]` is the answer to part j of question k. */
export function markCheckpoint(qs: Question[], ans: string[][]): CheckpointMark {
  const right = qs.map((q, k) => questionRight(q, ans[k] ?? []));
  const got = right.filter(Boolean).length;
  return { right, got, pass: got >= needToPass(qs.length) };
}

/** Demo answers: every answer right (pass), or the first half wrong ("0") and the rest right. */
export function demoAnswers(qs: Question[], pass: boolean): string[][] {
  return qs.map((q, k) => q.parts.map((p) => (pass || k >= qs.length / 2 ? sampleAnswer(p.response) : "0")));
}

/** The Demo menu's checkpoint: answered, locked and marking. With no questions it is just a new run. */
export function demoRun(qs: Question[], attempt: number, pass: boolean): CheckpointRun {
  const run = newRun(qs, attempt);
  if (!qs.length) return run;
  const ans = demoAnswers(qs, pass);
  return { ...run, ans, locked: qs.map(() => true), result: markCheckpoint(qs, ans), stage: "marking" };
}
