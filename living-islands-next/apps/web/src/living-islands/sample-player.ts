/* The sample student from the beta kit (Dimas, Level 7) and the empty new student, in one place (audit F-065,
 * 2 Dec 2026). Screens and shared components never import "@/beta-kit/sample-data" themselves: they read the student
 * store (useStreakDays, playerFor) or this file, so wiring the API means swapping the data here and in sample-data.ts.
 * Kept apart from sample-data.ts on purpose: that file builds the whole map, and the parent report and the
 * celebrations must not pull the map drawings in (PERFORMANCE.md). // NEW: the student profile API. */
import { newPlayer, samplePlayer } from "@/beta-kit/sample-data";

export { newPlayer, samplePlayer };

/** The sample student's first name ("Dimas"). */
export const SAMPLE_FIRST_NAME = samplePlayer.displayName.split(" ")[0] ?? "Dimas";
