/* The preview's question source for Try again and the recheck: the repo snapshot (content/sample-course.json) for
 * lessons and practice questions, and the units' adaptive_reserve pools (reserve-questions.json, extracted from the
 * prototype's RESV) for recheck and "similar" questions. In the app, the review queue and recheck session APIs
 * serve the questions instead. */
import { ISLANDS } from "../../course";
import { lessonAt, lessonBank, practiceFor, sampleCourse, sampleSource } from "../../content/sample-course";
import type { Question } from "../../content/types";
import reserve from "./reserve-questions.json";
import { finishedLessons, todaysReview, type MathsSpot, type ReviewPool } from "./retry-rules";
import { mixWeight, sampleMastery } from "./mastery";
import { mixPaper, type MixLesson, type MixedQ } from "./mixed-practice";
import { pickSibling } from "./spaced-ladder";

const RESERVE = reserve as unknown as { units: Record<string, Question[]>; assets: Record<string, string> };

/** Practice questions for island i, lesson k (prototype questionsFor). */
export function questionsFor(i: number, k: number): Question[] {
  const l = lessonAt(i, k);
  return l ? practiceFor(l) : [];
}

/** Syllabus outcomes taught in lesson k of island i (e.g. ["3.1"]). */
export const outcomesFor = (i: number, k: number): string[] => sampleCourse.checkpoints[i]?.outcomes[k] ?? [];

/** Reserve questions of island i that test lesson k's outcomes: the units' reserve pools, then the rest of
 *  William's full bank for that lesson (3 Nov 2026), skipping the lesson's own practice paper. */
export function reserveFor(i: number, k: number): Question[] {
  const code = ISLANDS[i]?.code.toLowerCase(), outs = outcomesFor(i, k);
  if (!code || (ISLANDS[i]?.level ?? 2) !== 1) return [];
  const own = (RESERVE.units[code] ?? []).filter((q) => !!q.outcome && outs.includes(q.outcome));
  const l = lessonAt(i, k), onPaper = new Set((l ? practiceFor(l) : []).map((q) => q.key)), seen = new Set(own.map((q) => q.key));
  return own.concat((l ? lessonBank(l) : []).filter((q) => !onPaper.has(q.key) && !seen.has(q.key)));
}

/** T3-02: questions for "new versions" in Try again and for mixed practice. William's bank for the lesson, never a
 *  checkpoint or recheck question (lessonBank leaves those out); the ones not on the lesson's first paper first. */
export function practiceExtras(i: number, k: number): Question[] {
  const l = lessonAt(i, k);
  if (!l) return [];
  const onPaper = new Set(practiceFor(l).map((q) => q.key));
  return lessonBank(l).filter((q) => !onPaper.has(q.key));
}
const practiceAll = (i: number, k: number): Question[] => { const l = lessonAt(i, k); return l ? lessonBank(l) : []; };

export const samplePool: ReviewPool = {
  lessonCounts: ISLANDS.map((x) => x.lessons.length),
  questionsFor,
  /* prototype taSimilar: a one-part question for the same lesson (T3-02: from the practice bank, not the reserve) */
  similar: (i, k, q, n) => {
    const c = practiceExtras(i, k).filter((x) => x.key !== q.key && x.parts.length === 1);
    return c.length ? c[n % c.length]! : null;
  },
};

export const codeOf = (i: number) => ISLANDS[i]?.code ?? "";
export const lessonTitle = (i: number, k: number) => ISLANDS[i]?.lessons[k] ?? "";

/** Diagrams: the snapshot's own first, then the reserve pool's. */
export function sampleReviewAsset(key: string): { src: string; alt: string } | null {
  const a = sampleSource.asset(key);
  if (a) return a;
  const svg = RESERVE.assets[key];
  if (!svg) return null;
  const alt = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(svg)?.[1] ?? /<title[^>]*>([\s\S]*?)<\/title>/.exec(svg)?.[1] ?? "Diagram";
  return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, alt };
}

/* ---------------- phase 18: siblings and mixed practice (// NEW) ---------------- */

/** A sibling for a Try again comeback: same outcome, closest difficulty, from William's practice bank (T3-02: never a
 *  checkpoint or recheck question). Questions off the first paper first, then any other practice question. */
export const siblingFor = (i: number, k: number, q: Question, n: number): Question | null =>
  pickSibling(q, practiceExtras(i, k), n) ?? pickSibling(q, practiceAll(i, k), n);

/** Earlier finished lessons for a mixed paper, weighted by mastery (weak or slipped first) and +3 when due in Try again.
 *  Questions come from practiceExtras (T3-02: no checkpoint or recheck questions). */
export function mixLessons(spot: MathsSpot, skip?: [number, number]): MixLesson[] {
  const due = new Set(todaysReview(spot, samplePool, codeOf).map((x) => `${x.i}:${x.k}`));
  return finishedLessons(spot, samplePool.lessonCounts)
    .filter(([i, k]) => !(skip && i === skip[0] && k === skip[1]))
    .map(([i, k]) => {
      const own = practiceExtras(i, k);
      return { i, k, weight: mixWeight(sampleMastery(spot, i, k)) + (due.has(`${i}:${k}`) ? 3 : 0), questions: own.length ? own : questionsFor(i, k) };
    })
    .filter((l) => l.questions.length);
}

/** "Practise again" on island i, lesson k (round 1+): 3 from the lesson, 6 from earlier finished lessons. */
export function sampleMixed(i: number, k: number, round: number, spot: MathsSpot): MixedQ[] {
  const l = lessonAt(i, k);
  if (!l) return [];
  return mixPaper({ i, k, questions: practiceFor(l, round) }, mixLessons(spot, [i, k]), round);
}

/** The daily mixed review: the last finished lesson as "this lesson", mixed with earlier ones. */
export function dailyMixed(spot: MathsSpot, seed = 1): MixedQ[] {
  const done = finishedLessons(spot, samplePool.lessonCounts).filter(([i, k]) => questionsFor(i, k).length);
  const last = done[done.length - 1];
  if (!last) return [];
  const [i, k] = last;
  return mixPaper({ i, k, questions: questionsFor(i, k) }, mixLessons(spot, [i, k]), seed);
}
