import { describe, expect, it } from "vitest";

import { FINAL_CHECK, FIRST_CHECK, compareChecks, nextTopics, strongTopics, words } from "./parent-data";

describe("parent's view numbers (same as the prototype's sample)", () => {
  it("first check: strengths and working on next", () => {
    expect(strongTopics(FIRST_CHECK).map((t) => t.code + t.level)).toEqual(["N11", "N22", "N31", "N51", "N61", "N71"]);
    expect(nextTopics(FIRST_CHECK).map((t) => t.code + t.level + ":" + t.pct)).toEqual(["S12:0", "S22:0", "N52:33"]);
  });
  it("first vs final", () => {
    const c = compareChecks(FIRST_CHECK, FINAL_CHECK);
    expect([c.delta, c.up, c.same, c.down]).toEqual([23.8, 7, 9, 3]);
    expect(c.gains.map((r) => r.code + r.level)).toEqual(["S12", "S22", "N52"]);
    expect(c.work.map((r) => r.code + r.level)).toEqual(["N72", "S11", "N21"]);
  });
  it("Bahasa Indonesia numbers and dates", () => {
    const w = words("id");
    expect(w.num(58.9)).toBe("58,9");
    expect(w.date(23, 9, 2026)).toBe("23 Oktober 2026");
    expect(w.test("March 2027")).toBe("Maret 2027");
  });
});
