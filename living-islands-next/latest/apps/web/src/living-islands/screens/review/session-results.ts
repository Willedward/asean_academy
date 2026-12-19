/* ------------------------------------------------------------------------------------------------
 * Results that practice papers and checkpoints hand to the shell (T2-03, T2-04), as pure functions:
 *   checkpointResult   what CheckpointScreen's onResult reports
 *   paperMisses        a PaperResult's questions as Try again entries (spaced-ladder logMisses)
 *   recordPaperResult  a finished paper into the Try again log and the skill meter log, in one call
 *   recordCheckpointResult  the same for a checkpoint
 * The shell keeps the two logs (TryAgainLog, MasteryLog) and passes them back to the screens.
 * ---------------------------------------------------------------------------------------------- */
import { needToPass } from "../../content/course-summary";
import type { Question } from "../../content/types";
import type { MathsIsland } from "../../types";
import { logCheckpoint, logPaper, type MasteryLog } from "./mastery";
import type { TryAgainLog } from "./retry-rules";
import { logMisses, type MissIn } from "./spaced-ladder";

/** What a marked checkpoint reports (onResult). `perLesson[k]` = questions on lesson k right / asked. */
export interface CheckpointResult {
  island: string;
  code: string;
  attempt: number;
  pass: boolean;
  got: number;
  total: number;
  need: number;
  /** missed questions with their lesson (-1 when the lesson isn't known) */
  missed: { q: Question; k: number }[];
  perLesson: { got: number; max: number }[];
}

/** The result of a marked run (pure, for onResult and tests). */
export function checkpointResult(island: Pick<MathsIsland, "key" | "code" | "lessons">, qs: Question[], right: boolean[], attempt: number, lessonFor: (q: Question) => number): CheckpointResult {
  const got = right.filter(Boolean).length, need = needToPass(qs.length);
  const perLesson = island.lessons.map(() => ({ got: 0, max: 0 }));
  qs.forEach((q, i) => { const pl = perLesson[lessonFor(q)]; if (pl) { pl.max++; if (right[i]) pl.got++; } });
  return {
    island: island.key, code: island.code, attempt, pass: got >= need, got, total: qs.length, need,
    missed: qs.flatMap((q, i) => (right[i] ? [] : [{ q, k: lessonFor(q) }])), perLesson,
  };
}

/** One question on a finished paper (practice-paper PaperItem), enough for Try again. */
export interface PaperItemLike { key: string; clean: boolean; gaveUp: boolean }

/**
 * A paper's questions as Try again entries. `questions` is the paper in order; `where(j)` gives the lesson of
 * question j (the paper's own lesson, or for a mixed paper the lesson it was drawn from).
 */
export function paperMisses(items: PaperItemLike[], questions: Question[], where: (j: number) => { i: number; k: number }): MissIn[] {
  return items.flatMap((it, j) => {
    const q = questions.find((x) => x.key === it.key) ?? questions[j];
    return q ? [{ ...where(j), q, gaveUp: it.gaveUp, clean: it.clean }] : [];
  });
}

/** A finished paper: misses into Try again, and the score of the lesson's own questions into the skill meter. */
export function recordPaperResult(
  logs: { tryAgain: TryAgainLog; mastery: MasteryLog },
  r: { items: (PaperItemLike & { got: number; max: number })[] },
  questions: Question[], where: (j: number) => { i: number; k: number; own: boolean }, today: number, testDay?: number,
): { tryAgain: TryAgainLog; mastery: MasteryLog } {
  const tryAgain = logMisses(logs.tryAgain, paperMisses(r.items, questions, where), "practice", today, testDay);
  /* the meter counts the lesson's own questions as a paper (a mixed paper's earlier questions don't move a level) */
  const own = r.items.map((it, j) => ({ it, w: where(j) })).filter((x) => x.w.own);
  const first = own[0]?.w;
  const mastery = first ? logPaper(logs.mastery, first.i, first.k, own.reduce((a, x) => a + x.it.got, 0), own.reduce((a, x) => a + x.it.max, 0)) : logs.mastery;
  return { tryAgain, mastery };
}

/** A marked checkpoint on island i: misses into Try again (step 1, back tomorrow), the result into every lesson's meter. */
export function recordCheckpointResult(logs: { tryAgain: TryAgainLog; mastery: MasteryLog }, i: number, r: CheckpointResult, today: number, testDay?: number): { tryAgain: TryAgainLog; mastery: MasteryLog } {
  const misses: MissIn[] = r.missed.map((x) => ({ i, k: Math.max(0, x.k), q: x.q, gaveUp: false, clean: false }));
  return {
    tryAgain: logMisses(logs.tryAgain, misses, { checkpoint: r.code }, today, testDay),
    mastery: logCheckpoint(logs.mastery, i, r.perLesson.length, r),
  };
}
