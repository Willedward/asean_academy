/* The repo's Level 1 maths content (notes, 3 practice questions per lesson, diagrams), snapshot from
 * asean_academy_latest @ f81d0ae. Draft unless marked reviewed. Used by the preview only. */
import data from "./sample-course.json";
import type { CourseContent, Lesson, Question } from "./types";
import { bankAsset, bankFor, bankPaper } from "./maths-bank";
import { unprotected } from "./protected";

export const sampleCourse = data as unknown as CourseContent;

export function lessonAt(island: number, k: number): Lesson | null {
  const key = sampleCourse.islands[island]?.[k];
  return key ? (sampleCourse.lessons[key] ?? null) : null;
}

/** Where a lesson sits: island index, lesson index, topic code and the outcomes it teaches. */
export function placeOf(lessonKey: string): { i: number; k: number; code: string; outcomes: string[] } | null {
  for (let i = 0; i < sampleCourse.islands.length; i++) {
    const k = sampleCourse.islands[i]!.indexOf(lessonKey);
    if (k >= 0) return { i, k, code: sampleCourse.checkpoints[i]?.code ?? "", outcomes: sampleCourse.checkpoints[i]?.outcomes[k] ?? [] };
  }
  return null;
}

/** The lesson's hand-picked practice questions (3 per lesson in the snapshot). */
export function startersFor(lesson: Lesson): Question[] {
  return (sampleCourse.practice[lesson.key] ?? []).flatMap((q) => (sampleCourse.questions[q] ? [sampleCourse.questions[q]!] : []));
}

/** Questions from William's full bank that test this lesson's outcomes (about 15 per lesson). */
export function lessonBank(lesson: Lesson) {
  const p = placeOf(lesson.key);
  return p ? bankFor(1, p.code, p.outcomes) : [];
}

/** A practice paper of required_practice questions (9 by default): the 3 starters, then the full bank on a
 *  difficulty ladder (3 Nov 2026). Round 1+ is "Practise again" with fresh questions.
 *  T3-02: a starter that is also a checkpoint or recheck question is left out, and the bank fills its place. */
export function practiceFor(lesson: Lesson, round = 0): Question[] {
  const starters = unprotected(startersFor(lesson)), pool = lessonBank(lesson);
  if (!pool.length) return starters;
  return bankPaper(pool, starters, lesson.required_practice ?? 9, round);
}

/** How many questions the first practice paper on island i, lesson k has (QA T2-12: one count everywhere), or null
 *  when the lesson isn't written yet. Worked out from the full content; the map and pages read content/course-summary.ts. */
export function practiceCount(island: number, k: number): number | null {
  const l = lessonAt(island, k);
  return l ? practiceFor(l).length : null;
}

/** Diagrams are SVG markup in the snapshot; in the app they come from /api/v1/content-assets/... */
export function sampleAsset(key: string): { src: string; alt: string } | null {
  const svg = sampleCourse.assets[key] ?? bankAsset(key);
  if (!svg) return null;
  const alt = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(svg)?.[1] ?? /<title[^>]*>([\s\S]*?)<\/title>/.exec(svg)?.[1] ?? "Diagram";
  return { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, alt };
}

/** One rule for passing, kept with the small summary the map reads (content/course-summary.ts). */
export { needToPass } from "./course-summary";

/** How many questions island i's checkpoint has (8 on most islands, 7 on G1), or null when it has none yet.
 *  Worked out from the full content; the map and pages read the same number from content/course-summary.ts. */
export function checkpointSize(island: number): number | null {
  const n = sampleCourse.checkpoints[island]?.forms[0]?.length ?? 0;
  return n || null;
}

import type { CourseSource } from "./types";
export function checkpointFor(island: number, attempt: number) {
  const c = sampleCourse.checkpoints[island];
  if (!c) return null;
  return {
    questions: c.forms[attempt % c.forms.length] ?? [],
    lessonFor: (q: Question) => c.outcomes.findIndex((o) => !!q.outcome && o.includes(q.outcome)),
  };
}

export const sampleSource: CourseSource = { lesson: lessonAt, practice: practiceFor, asset: sampleAsset, checkpoint: checkpointFor };
