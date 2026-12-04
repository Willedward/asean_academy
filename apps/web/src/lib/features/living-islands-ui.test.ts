import { describe, expect, it } from "vitest";

import { livingIslandsUiEnabled } from "./living-islands-ui";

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
    for (const value of ["1", "true", "YES", " on "]) {
      expect(
        livingIslandsUiEnabled({ ASEAN_ACADEMY_LIVING_ISLANDS_UI: value }),
      ).toBe(true);
    }
  });
});
