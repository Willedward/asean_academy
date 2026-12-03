/* ------------------------------------------------------------------------------------------------
 * The GAT course (study plan of 2 Nov 2026): 3 toolkit lessons, then 5 rule groups, in Klauer's order
 * (spot what is the same, follow a change, build whole grids). Replaces the 14 one-per-family rule lessons.
 * Each lesson runs the same 6 steps: try first, worked example, spot the difference, finish it, two alone
 * (each followed by "which rule was it?"). The puzzles come from gatgen; this file only says which.
 * Study plan: https://claude.ai/artifact/EkcxhaFXujdA8kBs4HPjiy
 * ---------------------------------------------------------------------------------------------- */

import { GAT_FAMILIES, familyOfKind, type Question } from "./gatgen";
import { GAT_LESSONS, type GatLesson, type LabelBy } from "./gat-curriculum-data";
export * from "./gat-curriculum-data";

export function lessonById(id: string): GatLesson {
  return GAT_LESSONS.find((l) => l.id === id) ?? GAT_LESSONS[0]!;
}
/** The lesson that teaches a puzzle family (for "Learn it" from mock results). */
export function lessonOfFamily(famId: string): GatLesson {
  return GAT_LESSONS.find((l) => l.part === "group" && l.families.includes(famId)) ?? GAT_LESSONS[0]!;
}

const FEATURE_LABEL: Record<string, string> = { shape: "Shape", size: "Size", fill: "Shading", count: "Number", rot: "Direction", position: "Position" };
/** The answer to "which rule was it?" for a puzzle, in this lesson's terms. */
export function labelOf(q: Question, by: LabelBy): string {
  if (by === "family") return GAT_FAMILIES.find((f) => f.kinds.includes(q.kind))?.name ?? "";
  if (q.type === "motion") return "Position";
  const r = q.rules[0];
  if (q.type === "2x2" && r?.detail) return FEATURE_LABEL[r.detail[0]] ?? "Shading";
  if (q.type === "odd" && r?.kind === "even") return "Number";
  return FEATURE_LABEL[r?.attr ?? ""] ?? familyOfKind(q.kind).name;
}
/** Three labels to choose from for "which rule was it?": the right one and two others from the same lesson (or the checklist). */
export function labelChoices(q: Question, lesson: GatLesson, seed: number): string[] {
  const right = labelOf(q, lesson.labelBy);
  const pool = lesson.labelBy === "family"
    ? lesson.families.map((f) => GAT_FAMILIES.find((x) => x.id === f)?.name ?? f)
    : ["Shape", "Size", "Shading", "Number", "Direction", "Position"];
  const others = pool.filter((x) => x !== right);
  const a = others[seed % others.length]!, b = others[(seed + 1 + Math.floor(others.length / 2)) % others.length]!;
  const three = [...new Set([right, a, b])];
  while (three.length < 3) { const x = others.find((o) => !three.includes(o)); if (!x) break; three.push(x); }
  return three.sort((x, y) => ((x.length * 7 + seed) % 5) - ((y.length * 7 + seed) % 5));
}
