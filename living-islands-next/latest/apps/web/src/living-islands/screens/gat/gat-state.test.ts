import { describe, expect, it } from "vitest";

import { initialState, startSet } from "./gat-state";

describe("Today's 5 (glitch check 25 Dec)", () => {
  it("the first round today earns XP; a round after it is done is practice", () => {
    expect(startSet(initialState(false), "daily").practice).toBe(false);
    expect(startSet(initialState(true, 4), "daily").practice).toBe(true);
    expect(startSet(initialState(true, 4), "drill").practice).toBe(false);
  });
});
