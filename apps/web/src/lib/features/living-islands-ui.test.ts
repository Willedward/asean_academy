import { describe, expect, it } from "vitest";

import { livingIslandsUiEnabled, newLearnerPath } from "./living-islands-ui";

describe("livingIslandsUiEnabled", () => {
  it("is off unless a deployment opts in", () => {
    expect(livingIslandsUiEnabled({})).toBe(false);
    expect(
      livingIslandsUiEnabled({ ASEAN_ACADEMY_LIVING_ISLANDS_UI: "false" }),
    ).toBe(false);
    expect(
      livingIslandsUiEnabled({ ASEAN_ACADEMY_LIVING_ISLANDS_UI: "maybe" }),
    ).toBe(false);
  });

  it("accepts an explicit opt-in", () => {
    for (const value of ["1", "true", "YES", " on ", "default"]) {
      expect(
        livingIslandsUiEnabled({ ASEAN_ACADEMY_LIVING_ISLANDS_UI: value }),
      ).toBe(true);
    }
  });
});

describe("newLearnerPath", () => {
  const go = (path: string, value = "default") =>
    newLearnerPath(path, { ASEAN_ACADEMY_LIVING_ISLANDS_UI: value });

  it("forwards old learner pages to the same thing in the new design", () => {
    expect(go("/learn")).toBe("/islands");
    expect(go("/courses/g3-sec1-math")).toBe("/islands");
    expect(go("/diagnostics")).toBe("/islands/readiness");
    expect(go("/diagnostics/abc/result")).toBe("/islands/readiness/abc");
    expect(go("/lessons/n1-lesson-01")).toBe("/islands/lessons/n1-lesson-01");
    expect(go("/practice/abc")).toBe("/islands/practice/abc");
    expect(go("/english/diagnostics/abc")).toBe("/islands/english/readiness/abc");
    expect(go("/english/essays/abc")).toBe("/islands/english/essays/abc");
  });

  it("leaves staff, sign-in, API and new pages alone", () => {
    for (const path of ["/", "/login", "/onboarding", "/admin/content", "/islands", "/islands/gat", "/api/v1/learn", "/learning"])
      expect(go(path)).toBeNull();
  });

  it("does nothing unless the new design is the default", () => {
    expect(go("/learn", "true")).toBeNull();
    expect(go("/learn", "false")).toBeNull();
    expect(newLearnerPath("/learn", {})).toBeNull();
  });
});
