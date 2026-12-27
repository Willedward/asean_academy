import { describe, expect, it } from "vitest";

import { SPOTLIGHT_STEPS, spotlightTourEnabled } from "./spotlight-tour";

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
    for (const s of SPOTLIGHT_STEPS) {
      expect(s.title.length).toBeLessThanOrEqual(30);
      expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(20);
    }
  });
});
