/* Where a lesson sits on the map (port slice 2): its island's label and its number among the unit's lessons.
 * Pure; uses the tiny label list, not the island drawings. */
import { ISLANDS } from "../course";
import { MATHS_ISLAND_LABELS } from "../art/island-labels";
import { levelOf, topicOf, type CourseMap } from "./maths-map";

export interface LessonPlace {
  /** "Island 3 · Percentage". */
  islandLabel: string;
  /** The lesson's number on its island (1-based) and how many lessons the island has. */
  position: number;
  count: number;
}

export function lessonPlace(map: CourseMap, unitKey: string, lessonKey: string): LessonPlace {
  const unit = map.units.find((u) => u.stable_key === unitKey);
  const lessons = unit ? [...unit.lessons].sort((a, b) => a.position - b.position) : [];
  const at = lessons.findIndex((l) => l.stable_key === lessonKey);
  const level = levelOf(map.school_level);
  const index = ISLANDS.findIndex((i) => i.level === level && i.code === topicOf(unitKey));
  const islandLabel = index >= 0 ? `Island ${ISLANDS[index]!.n} · ${MATHS_ISLAND_LABELS[index]}` : unit?.title ?? "your island";
  return { islandLabel, position: at >= 0 ? at + 1 : 1, count: Math.max(lessons.length, 1) };
}
