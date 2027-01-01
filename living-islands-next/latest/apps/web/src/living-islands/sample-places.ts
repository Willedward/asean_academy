/* Kept for older imports. Since phase 3 the tap targets are built from progress by map-builder.ts
 * (course content in course.ts); these are the sample student's. */
import { sampleMap } from "./sample-data";

export const mathsPlaces = sampleMap.regions.maths.places;
export const englishPlaces = sampleMap.regions.english.places;
export const gatPlaces = sampleMap.regions.patterns.places;
export const gatRules = gatPlaces.flatMap((p) => (p.kind === "islet" ? [p.rule] : []));
