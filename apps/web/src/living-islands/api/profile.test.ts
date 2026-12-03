import { describe, expect, it } from "vitest";

import { DEFAULT_TEST_MONTH } from "../lib/dates";
import { displayNameFromApi, studentProfileFromApi, trackFromApi, type ApiProfile } from "./profile";

const profile = (over: Partial<ApiProfile> = {}): ApiProfile => ({
  learner_id: "l1", email: "dimas.putra@example.test", display_name: "Dimas Putra", role: "student", target_track: "sec3-entry", ...over,
});

describe("profile", () => {
  it("uses the display name, or the email before the @", () => {
    expect(displayNameFromApi(profile())).toBe("Dimas Putra");
    expect(displayNameFromApi(profile({ display_name: "  " }))).toBe("dimas.putra");
  });
  it("reads Sec 3 entry for every course track, Sec 1 only when asked for", () => {
    expect(trackFromApi("sec3-entry")).toBe("sec3");
    expect(trackFromApi("g3-sec1-math")).toBe("sec3");
    expect(trackFromApi(null)).toBe("sec3");
    expect(trackFromApi("sec1-entry")).toBe("sec1");
  });
  it("starts a signed-in learner fresh, never with the sample student's numbers", () => {
    expect(studentProfileFromApi(profile())).toEqual({
      firstName: "Dimas", fullName: "Dimas Putra", hornbillName: "Enggi", track: "sec3", testMonth: DEFAULT_TEST_MONTH, outfit: null, fresh: true,
    });
  });
});
