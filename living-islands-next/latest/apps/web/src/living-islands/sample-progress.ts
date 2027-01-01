/* The sample progress numbers on their own (F-086, 2 Dec 2026), so a screen that only needs a number (the parent's
 * report reads the island) doesn't pull in map-builder and the 75 kB of island drawings through sample-data.ts.
 * sample-data.ts re-exports both, so older imports keep working. */
import type { MapProgress } from "./types";

/** The sample Word chest's counts: 16 words met, 8 due. Written out (not worked out from lib/words.ts sampleChest())
 *  so the map and its tabs don't import the whole English course (perf P-02); sample-data.test.ts checks them. */
export const SAMPLE_CHEST_COUNTS = { met: 16, due: 8 };

/** Maths: islands 1 and 2 done, on Island 3 lesson 4 of 6. English: E0 done, on E1 lesson 1. GAT: the toolkit and the first two groups learned (5 of 9). */
export const sampleProgress: MapProgress = {
  maths: { island: 2, lessonsDone: 3 },
  english: {
    module: 1,
    lesson: 1,
    done: [0],
    wordsMet: SAMPLE_CHEST_COUNTS.met,
    wordsDue: SAMPLE_CHEST_COUNTS.due,
    board: [
      { label: "Word review", done: true },
      { label: "Reading: one short story", done: true },
      { label: "Sentence task: combine and repair", done: false },
      { label: "Writing: 10-minute paragraph", done: false },
    ],
  },
  gat: { practised: ["look", "say", "check", "each", "turn"], dailyDone: false },
};
