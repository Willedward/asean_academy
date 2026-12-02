/* ------------------------------------------------------------------------------------------------
 * The student's profile from the learning API (port slice 1, 3 Dec 2026). Pure: no React, no fetching.
 * The API knows the name, email and target track today. The hornbill's name, the test month and the look arrive
 * with the learner preferences endpoint (backend extensions §2); until then they take the app's defaults.
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { DEFAULT_TEST_MONTH } from "../lib/dates";
import type { StudentProfile, Track } from "../student-store";

export type ApiProfile = components["schemas"]["ProfileResponse"];

export const DEFAULT_HORNBILL_NAME = "Enggi";

/**
 * The track shown on the journey card. Every course in this product prepares for the Sec 3-entry test (Secondary 1
 * and 2 content together), so that is the default; only an explicit Sec 1 track reads as Sec 1 entry.
 */
export function trackFromApi(targetTrack: string | null | undefined): Track {
  return /^sec1(-entry)?$/.test(targetTrack?.trim() ?? "") ? "sec1" : "sec3";
}

/** The name to greet the student with: their display name, or the part of their email before the @. */
export function displayNameFromApi(profile: Pick<ApiProfile, "display_name" | "email">): string {
  return profile.display_name?.trim() || profile.email.split("@")[0] || "Student";
}

/** The profile every screen reads (student-store). A signed-in learner never starts from the sample's numbers. */
export function studentProfileFromApi(profile: ApiProfile): StudentProfile {
  const fullName = displayNameFromApi(profile);
  return {
    firstName: fullName.split(/\s+/)[0] ?? fullName,
    fullName,
    hornbillName: DEFAULT_HORNBILL_NAME,
    track: trackFromApi(profile.target_track),
    testMonth: DEFAULT_TEST_MONTH,
    outfit: null,
    fresh: true,
  };
}
