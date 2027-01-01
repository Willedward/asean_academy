/* The small maths summary the map, the island view and the home pages read (perf P-01): lesson keys and titles, how
 * many questions the first practice paper has, how many the checkpoint has, and the mock lengths. It is generated from
 * the full content by preview/scripts/make-course-summary.mjs, so the map never imports sample-course.json or the
 * 2.5 MB maths bank. Lessons, practice papers and checkpoints get the full content through CourseSource.
 * In the app this is the learning API's course outline (or a small JSON chunk next to the map route).
 * content/course-summary.test.ts checks it against the full content. */
import data from "./course-summary.json";

export interface SummaryLesson { key: string; title: string; practice: number | null }
export interface SummaryIsland { code: string; lessons: (SummaryLesson | null)[]; checkpoint: number | null }
export interface MockLength { questions: number; marks: number }
export interface CourseSummary { source: string; islands: SummaryIsland[]; mocks: { sec1: MockLength; sec3: MockLength } }

export const courseSummary = data as unknown as CourseSummary;

/** Right answers needed to pass a checkpoint of n questions (70%, rounded up): 6 of 8, 5 of 7. */
export const needToPass = (n: number) => Math.ceil(n * 0.7 - 1e-9);

/** How many questions island i's checkpoint has (8 on most islands, 7 on G1), or null when it has none yet. */
export function checkpointSize(island: number): number | null {
  return courseSummary.islands[island]?.checkpoint ?? null;
}

/** How many questions the first practice paper on island i, lesson k has (QA T2-12: one count everywhere), or null
 *  when the lesson isn't written yet. */
export function practiceCount(island: number, k: number): number | null {
  return courseSummary.islands[island]?.lessons[k]?.practice ?? null;
}

/** The written lesson's title, or null when it isn't written yet. */
export function lessonTitle(island: number, k: number): string | null {
  return courseSummary.islands[island]?.lessons[k]?.title ?? null;
}
