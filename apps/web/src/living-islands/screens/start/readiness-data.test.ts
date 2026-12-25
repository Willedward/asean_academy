import { describe, expect, it } from "vitest";

import { noWeakSpot, tutorsRead, type ReadinessResult } from "./readiness-data";

const group = (g: string, pct: number) => ({ g, got: pct, max: 100, pct, wrong: [], t: { code: g, level: 1 as const, title: g } });
const result = (pcts: number[]): ReadinessResult => {
  const groups = pcts.map((p, k) => group(`T${k}`, p));
  const start = { g: "T0", t: groups[0]!.t, isl: 0, lk: 0, lesson: "L", lessonKey: "l", pct: pcts[0]!, got: pcts[0]!, max: 100 };
  return { got: 0, max: 0, pct: Math.min(...pcts), band: "ahead", groups, recs: [start], start, strengths: [] } as unknown as ReadinessResult;
};

describe("the readiness report's tutor's read", () => {
  it("does not invent a biggest fix when every topic is ready", () => {
    expect(noWeakSpot(result([100, 90]))).toBe(true);
    expect(tutorsRead(result([100, 90]))).not.toMatch(/biggest fix|Level 2 topics are where/);
  });

  it("names the biggest fix when a topic is weak", () => {
    expect(noWeakSpot(result([60, 100]))).toBe(false);
    expect(tutorsRead(result([60, 100]))).toMatch(/Your biggest fix is T0/);
  });
});
