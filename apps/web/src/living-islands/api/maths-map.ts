/* ------------------------------------------------------------------------------------------------
 * The maths map from the learning API (port slice 1, 3 Dec 2026).
 * Turns the API's course maps and learning home into the few numbers the map is drawn from (MapProgress.maths) and a
 * lookup of where each island's lessons live in the real app. Pure functions: no React, no fetching.
 *
 * Matching: an API unit belongs to the island with the same level and syllabus code ("g3-sec1-n3" in a Secondary 1
 * course is island N3 of Level 1). Matching by topic, not by position, keeps this right whichever order the islands
 * are drawn in: Secondary 2 is drawn in syllabus order while the course unlocks G2, S2, N2, G4, G5, N5, N6, N7, S1
 * (docs/plan/platform/LIVING_ISLANDS_PORT_EXECUTION_2026_12.md, "Slice 1 findings").
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { ISLANDS } from "../course";
import type { MapProgress } from "../api-types";

export type CourseMap = components["schemas"]["CourseMapResponse"];
export type LearningHome = components["schemas"]["LearningHomeResponse"];
type LessonMap = components["schemas"]["CourseLessonMap"];

/** A lesson is done on the map once it is Learned: proficient, or mastered after the checkpoint. */
const LESSON_DONE = new Set<LessonMap["progress_state"]>(["proficient", "mastered"]);

export interface LiveLesson {
  key: string;
  title: string;
  /** The lesson's page in the app today, e.g. "/lessons/g3-sec1-n1-l1". */
  href: string;
  done: boolean;
  unlocked: boolean;
  /** Why it is locked, as the API's code (e.g. "prerequisite_not_proficient"), when it is. */
  unlockReason: string | null;
  /** False while the lesson's content is still being written or reviewed. */
  available: boolean;
}

/** One island of the map with what the API knows about it. `enrolled` is false when the learner's courses don't
 *  include this island's level, so it has no lessons to open. */
export interface LiveIsland {
  /** Position in ISLANDS (the order the map draws). */
  index: number;
  /** The island's key in ISLANDS, e.g. "n3" or "l2g2". */
  key: string;
  enrolled: boolean;
  courseKey: string | null;
  unitKey: string | null;
  /** The unit's place in the learner's courses (Level 1 first, then the course's own order); -1 when not enrolled. */
  courseOrder: number;
  lessons: LiveLesson[];
  /** How many lessons are done in a row from the first one: the map's "lessons done" on this island. */
  lessonsDone: number;
  /** Every lesson done and the checkpoint passed (or the unit has no checkpoint). */
  done: boolean;
  checkpoint: { questions: number; state: "locked" | "available" | "in_progress" | "passed" | null; sessionId: string | null };
}

/** "g3-sec1-n3" -> "N3". */
export function topicOf(unitKey: string): string {
  return (unitKey.split("-").pop() ?? "").toUpperCase();
}
/** "secondary_1" -> 1, "secondary_2" -> 2. */
export function levelOf(schoolLevel: string): 1 | 2 | null {
  return schoolLevel === "secondary_1" ? 1 : schoolLevel === "secondary_2" ? 2 : null;
}

const NOT_ENROLLED = (index: number, key: string): LiveIsland => ({
  index, key, enrolled: false, courseKey: null, unitKey: null, courseOrder: -1, lessons: [], lessonsDone: 0, done: false,
  checkpoint: { questions: 0, state: null, sessionId: null },
});

/**
 * Every island of the map, in drawing order, joined to the learner's course maps.
 * `unmatched` lists API units with no island (a new topic, or a key that changed): they are never dropped silently.
 */
export function liveIslands(maps: CourseMap[], home: LearningHome | null): { islands: LiveIsland[]; unmatched: string[] } {
  const islands: LiveIsland[] = ISLANDS.map((isl, index) => NOT_ENROLLED(index, isl.key));
  const unmatched: string[] = [];
  const ordered = [...maps].sort((a, b) => (levelOf(a.school_level) ?? 9) - (levelOf(b.school_level) ?? 9));
  let order = 0;
  for (const map of ordered) {
    const level = levelOf(map.school_level);
    for (const unit of [...map.units].filter((u) => !u.stable_key.endsWith("-mixed")).sort((a, b) => a.position - b.position)) {
      const index = ISLANDS.findIndex((isl) => isl.level === level && isl.code === topicOf(unit.stable_key));
      if (index < 0) { unmatched.push(unit.stable_key); continue; }
      const lessons: LiveLesson[] = [...unit.lessons].sort((a, b) => a.position - b.position).map((l) => ({
        key: l.stable_key,
        title: l.title,
        href: l.href,
        done: LESSON_DONE.has(l.progress_state),
        unlocked: l.unlocked,
        unlockReason: typeof l.unlock_reason === "string" ? l.unlock_reason : null,
        available: l.availability === "available",
      }));
      const firstOpen = lessons.findIndex((l) => !l.done);
      const lessonsDone = firstOpen < 0 ? lessons.length : firstOpen;
      const cp = home?.checkpoints.find((c) => c.unit_key === unit.stable_key);
      const questions = unit.checkpoint_question_count;
      const allDone = lessons.length > 0 && lessonsDone === lessons.length;
      islands[index] = {
        index,
        key: ISLANDS[index]!.key,
        enrolled: true,
        courseKey: map.stable_key,
        unitKey: unit.stable_key,
        courseOrder: order++,
        lessons,
        lessonsDone,
        done: allDone && (questions === 0 || cp?.state === "passed"),
        checkpoint: { questions, state: cp?.state ?? null, sessionId: typeof cp?.last_session_id === "string" ? cp.last_session_id : null },
      };
    }
  }
  return { islands, unmatched };
}

/**
 * Where the learner is on the maths map.
 * The current island is the one the API's next action points at; otherwise the first island not done yet, in the
 * order the learner's courses unlock them. With every enrolled island done, it is the first island of a level the
 * learner is not enrolled in, or past the end (Singapore) when all 19 are done.
 */
export function mathsProgress(islands: LiveIsland[], home: LearningHome | null): MapProgress["maths"] {
  const done = islands.filter((i) => i.done).map((i) => i.index);
  const inCourseOrder = islands.filter((i) => i.enrolled).sort((a, b) => a.courseOrder - b.courseOrder);
  const nextUnit = typeof home?.next_action?.unit_key === "string" ? home.next_action.unit_key : null;
  const current =
    inCourseOrder.find((i) => !i.done && i.unitKey === nextUnit)
    ?? inCourseOrder.find((i) => !i.done)
    ?? islands.find((i) => !i.enrolled);
  /* staff accounts: the server opens everything (unlock_all); students never get the key */
  const staff = home?.unlock_all === true ? { unlockAll: true } : {};
  if (!current) return { island: islands.length, lessonsDone: 0, done, ...staff };
  return { island: current.index, lessonsDone: current.lessonsDone, done, ...staff };
}

/**
 * The learner's islands for the study plan: done ones first, then the one they are on, then the rest in the order their
 * course opens them. Islands of a level they are not enrolled in are left out, so the plan never sends them there.
 */
export function planIslandOrder(islands: LiveIsland[], at: MapProgress["maths"]): number[] {
  const mine = islands.filter((i) => i.enrolled).sort((a, b) => a.courseOrder - b.courseOrder);
  const done = mine.filter((i) => i.done && i.index !== at.island), here = mine.filter((i) => i.index === at.island);
  return [...done, ...here, ...mine.filter((i) => !i.done && i.index !== at.island)].map((i) => i.index);
}

/** English and GAT on the map until their slices read the API: a fresh start, nothing done. */
export const EMPTY_ENGLISH: MapProgress["english"] = { module: 0, lesson: 1, done: [], wordsMet: 0, wordsDue: 0, board: [], hideWordTools: true };
export const EMPTY_GAT: MapProgress["gat"] = { practised: [], dailyDone: false };

export interface LiveMap {
  progress: MapProgress;
  islands: LiveIsland[];
  unmatched: string[];
}

/** Everything the map needs from the API responses. */
export function liveMap(maps: CourseMap[], home: LearningHome | null, english: MapProgress["english"] = EMPTY_ENGLISH): LiveMap {
  const { islands, unmatched } = liveIslands(maps, home);
  return { progress: { maths: mathsProgress(islands, home), english, gat: EMPTY_GAT }, islands, unmatched };
}
