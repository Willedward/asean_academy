/* ------------------------------------------------------------------------------------------------
 * An island's checkpoint from the course map and progress (port slice 4, 3 Dec 2026). Pure: no React, no fetching.
 * What the checkpoint screen needs to describe the island: its number, code and title, its lessons (titles, keys
 * and syllabus outcomes, so a question can point back to the lesson it came from) and the pass mark the server uses.
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { MATHS_ISLAND_LABELS } from "../art/island-labels";
import { ISLANDS } from "../course";
import { levelOf, topicOf, type CourseMap } from "./maths-map";

type Progress = components["schemas"]["ProgressResponse"];

export interface CheckpointPlace {
  unitKey: string;
  courseKey: string;
  /** The island's index in ISLANDS (-1 when the unit has no island), its number on the map, code and title. */
  index: number;
  n: number;
  code: string;
  title: string;
  /** "Island 1 · Numbers". */
  islandLabel: string;
  lessons: { key: string; title: string; outcomes: string[] }[];
  /** The server's pass mark for this checkpoint (percentage) and its length. */
  passingPct: number;
  questionCount: number;
}

/** The island's checkpoint, or null when the unit is not in this course map. */
export function checkpointPlace(map: CourseMap, unitKey: string, progress: Progress | null): CheckpointPlace | null {
  const unit = map.units.find((u) => u.stable_key === unitKey);
  if (!unit) return null;
  const level = levelOf(map.school_level);
  const index = ISLANDS.findIndex((i) => i.level === level && i.code === topicOf(unitKey));
  const island = index >= 0 ? ISLANDS[index]! : null;
  const cp = progress?.checkpoints.find((c) => c.unit_key === unitKey);
  return {
    unitKey,
    courseKey: map.stable_key,
    index,
    n: island?.n ?? unit.position,
    code: island?.code ?? topicOf(unitKey),
    title: unit.title,
    islandLabel: island ? `Island ${island.n} · ${MATHS_ISLAND_LABELS[index]}` : unit.title,
    lessons: [...unit.lessons].sort((a, b) => a.position - b.position).map((l) => ({ key: l.stable_key, title: l.title, outcomes: l.outcomes })),
    passingPct: cp?.passing_percentage ?? 70,
    questionCount: cp?.question_count ?? unit.checkpoint_question_count,
  };
}

/** Questions needed to pass: the server's percentage of the paper, rounded up. */
export const neededToPass = (questions: number, passingPct: number) => Math.ceil((questions * passingPct) / 100);

/** The lesson (0-based) a question's syllabus outcome belongs to, or -1. */
export function lessonForOutcome(place: Pick<CheckpointPlace, "lessons">, outcome: string | undefined): number {
  if (!outcome) return -1;
  return place.lessons.findIndex((l) => l.outcomes.includes(outcome));
}
