/* ------------------------------------------------------------------------------------------------
 * The student's profile from the learning API (port slice 1, 3 Dec 2026). Pure: no React, no fetching.
 * Name, email and track come from the profile; the hornbill's name and the test month from the learner's saved
 * preferences (GET /me preferences, backend extensions §2), with the app's defaults until they save one.
 * ---------------------------------------------------------------------------------------------- */
import type { components } from "@/lib/api/schema";

import { DEFAULT_TEST_MONTH } from "../lib/dates";
import { testMonthFromApi } from "./calendar";

/** The saved preferences the profile reads (GET /me preferences); only these two fields matter here. */
export interface ProfilePreferences { hornbill_name?: string | null; test_month?: string | null }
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
export function studentProfileFromApi(profile: ApiProfile, preferences?: ProfilePreferences | null): StudentProfile {
  const fullName = displayNameFromApi(profile);
  return {
    firstName: fullName.split(/\s+/)[0] ?? fullName,
    fullName,
    hornbillName: preferences?.hornbill_name?.trim() || DEFAULT_HORNBILL_NAME,
    track: trackFromApi(profile.target_track),
    testMonth: testMonthFromApi(preferences?.test_month) ?? DEFAULT_TEST_MONTH,
    outfit: null,
    fresh: true,
  };
}
