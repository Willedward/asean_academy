import { describe, expect, it } from "vitest";

import { SPOTLIGHT_STEPS, SPOTLIGHT_STEPS_BY_LANG, spotlightTourEnabled } from "./spotlight-tour";

describe("spotlight tour", () => {
  it("is off unless a deployment turns it on", () => {
    expect(spotlightTourEnabled(undefined)).toBe(false);
    expect(spotlightTourEnabled("")).toBe(false);
    expect(spotlightTourEnabled("false")).toBe(false);
    expect(spotlightTourEnabled("true")).toBe(true);
    expect(spotlightTourEnabled(" ON ")).toBe(true);
  });
  it("stays short: 3 to 5 cards, each one short enough for a child to read", () => {
    expect(SPOTLIGHT_STEPS.length).toBeGreaterThanOrEqual(3);
    expect(SPOTLIGHT_STEPS.length).toBeLessThanOrEqual(5);
    for (const s of [...SPOTLIGHT_STEPS_BY_LANG.en, ...SPOTLIGHT_STEPS_BY_LANG.id]) {
      expect(s.title.length).toBeLessThanOrEqual(30);
      expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
  });
  it("is in English by default, with the same cards in Bahasa Indonesia", () => {
    expect(SPOTLIGHT_STEPS).toBe(SPOTLIGHT_STEPS_BY_LANG.en);
    expect(SPOTLIGHT_STEPS[0]!.title).toBe("Welcome to your islands!");
    expect(SPOTLIGHT_STEPS_BY_LANG.id.map((s) => s.target)).toEqual(SPOTLIGHT_STEPS_BY_LANG.en.map((s) => s.target));
  });
});
