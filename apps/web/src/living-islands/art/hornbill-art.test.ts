import { describe, expect, it } from "vitest";

import { spotGeometry } from "../components/hornbills";
import { flyingHornbillMarkup } from "./flying-hornbill-art";
import { hbcBody, hornbillParts, stageForLevel, standingHornbillMarkup } from "./hornbill-art";

describe("hornbill art", () => {
  it("maps levels to the five growth stages", () => {
    expect([1, 4, 5, 9, 10, 14, 15, 19, 20, 30].map(stageForLevel)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it("draws every stage standing and flying", () => {
    for (const st of [0, 1, 2, 3, 4] as const) {
      expect(standingHornbillMarkup(st)).toContain("<path");
      expect(flyingHornbillMarkup(st)).toContain('class="hfwing hfnear"');
    }
  });
  it("puts the feet at the bottom of the standing drawing", () => {
    const g = spotGeometry({ x: 100, y: 200, size: 64, face: 1 });
    expect(g.cx).toBeCloseTo(132);
    expect(g.feetY).toBeCloseTo(265.28);
  });
});

describe("hornbillParts", () => {
  it("joins back into exactly the same drawing as hbcBody, for every stage and mood", () => {
    for (const st of [0, 1, 2, 3, 4] as const) for (const mood of ["calm", "happy", "sleep"] as const) {
      const p = hornbillParts(st, mood);
      expect(p.body + p.wing + p.front + p.head + p.eye).toBe(hbcBody(st, mood));
    }
  });
});
