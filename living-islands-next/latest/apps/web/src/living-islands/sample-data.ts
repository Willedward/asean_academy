/* Sample data for the Living Islands preview: Dimas, Level 7 (fledgling hornbill), on Maths Island 3.
 * Numbers match the prototype and the parent email so every screen tells the same story.
 * In the app, build MapProgress from the learning API (see types.ts for which fields exist today) and call buildMap(). */
import { samplePlayer } from "./sample-player";

import { buildMap } from "./map-builder";
import type { MapState, SubjectMeta, Subject } from "./types";
import { SAMPLE_CHEST_COUNTS, sampleProgress } from "./sample-progress";

export { SAMPLE_CHEST_COUNTS, sampleProgress };

export const SUBJECTS: Record<Subject, SubjectMeta> = {
  english: { key: "english", label: "English", accent: "#e07a5f", fill: "#b5462d", region: "Harbour town of words" },
  maths: { key: "maths", label: "Maths", accent: "#2fb5a5", fill: "#17796f", region: "The islands" },
  patterns: { key: "patterns", label: "GAT", accent: "#c87a1e", fill: "#94560f", region: "Pattern Atoll" },
};

export const sampleMap: MapState = buildMap(samplePlayer, sampleProgress, "maths");
