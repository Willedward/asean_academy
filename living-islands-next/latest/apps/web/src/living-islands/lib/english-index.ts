/* The small English index the map and the home pages read (perf P-02): module titles, their lessons (codes, stable
 * keys, titles) and which lessons are written. It is generated from content/english-course.json by
 * preview/scripts/make-course-summary.mjs, so the map never imports the 750 kB course. Lessons, questions, passages and
 * forms stay in lib/english-course.ts, which only the English screens import.
 * In the app this is the English API's catalogue (or a small JSON chunk next to the map route).
 * lib/english-index.test.ts checks it against the full course. */
import index from "../content/english-index.json";
import type { CatalogueModule } from "./english-course";

interface EnglishIndex { source: string; modules: CatalogueModule[]; written: string[] }
const I = index as unknown as EnglishIndex;
const WRITTEN: ReadonlySet<string> = new Set(I.written);

export const ENGLISH_INDEX_SOURCE = I.source;
/** The catalogue's modules (E0 to E9) with their lessons, as in lib/english-course.ts ENGLISH_MODULES. */
export const ENGLISH_MODULES: CatalogueModule[] = I.modules;

export function englishModule(code: string): CatalogueModule | undefined {
  return ENGLISH_MODULES.find((m) => m.module_code === code);
}

/** True when the lesson is written (15 of 51 on 2 Nov); the rest are still being written by William's team. */
export const lessonWritten = (stableKey: string) => WRITTEN.has(stableKey);

/** Short subtitles for the harbour stops (decided 3 Nov 2026: a small subtitle under the code and title,
 * tested with students). DRAFT wording by Claude, for William to check (W75). */
export const MODULE_NICKNAME: Record<string, string> = {
  E0: "Know the Paper", E1: "Word Detective", E2: "Sentence Builder", E3: "Story Gaps", E4: "Missing Words",
  E5: "Passage Map", E6: "Plan It", E7: "Build Paragraphs", E8: "Sharpen Language", E9: "Write Under Time",
};
