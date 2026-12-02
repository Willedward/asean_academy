/* The one maths count, on its own (F-086, 2 Dec 2026): Me and the parent's report need it without map-builder.ts,
 * which pulls in the 75 kB of island drawings. map-builder.ts re-exports it. */
import { ISLANDS } from "./course";
import type { MapProgress } from "./types";

const TOTAL_ISLANDS = ISLANDS.length;

export interface MathsTally { lessonsDone: number; lessonsTotal: number; islandsDone: number; islandsTotal: number; pct: number }
/** The one maths count (critique 8 Nov 2026): lessons done and islands done out of the whole course. The map's tab
 *  ring, the journey card and Me > Progress all read this, so laptop and phone show the same numbers. */
export function mathsTally(p: MapProgress["maths"]): MathsTally {
  const cur = Math.max(0, Math.min(TOTAL_ISLANDS, p.island));
  const lessonsTotal = ISLANDS.reduce((a, i) => a + i.lessons.length, 0);
  const onCurrent = cur < TOTAL_ISLANDS ? Math.min(Math.max(0, p.lessonsDone), ISLANDS[cur]!.lessons.length) : 0;
  /* the API's list of done islands when there is one (port slice 1); otherwise every island before the current one */
  const doneIslands = p.done ? [...new Set(p.done)].filter((i) => i >= 0 && i < TOTAL_ISLANDS && i !== cur) : ISLANDS.slice(0, cur).map((_, i) => i);
  const lessonsDone = doneIslands.reduce((a, i) => a + ISLANDS[i]!.lessons.length, 0) + onCurrent;
  return { lessonsDone, lessonsTotal, islandsDone: doneIslands.length, islandsTotal: TOTAL_ISLANDS, pct: lessonsTotal ? Math.round((lessonsDone / lessonsTotal) * 100) : 0 };
}
