import { describe, expect, it } from "vitest";

import { activeOfStarted, change, changeText, minutesPerActive, soFar, weekEnd, weekMinutes } from "./weekly-rules";
import { SAMPLE_WEEKS as W } from "./weekly-data";

describe("founders' weekly numbers", () => {
  it("runs Monday to Sunday", () => { expect(weekEnd(W[0]!)).toBe("2026-11-29"); });
  it("adds weeks up for the so-far counts", () => {
    expect(soFar(W, 0, "invited")).toBe(12);
    expect(soFar(W, 2, "invited")).toBe(55);
    expect(soFar(W, 4, "paid")).toBe(9);
  });
  it("compares with last week", () => {
    expect(change(W, 0, (w) => w.active)).toBeNull();
    expect(change(W, 3, (w) => w.active)).toBe(2);
    expect(changeText(2)).toBe("+2 on last week");
    expect(changeText(-4)).toBe("4 fewer than last week");
    expect(changeText(0)).toBe("Same as last week");
    expect(changeText(null)).toBe("");
  });
  it("counts minutes and active out of started", () => {
    expect(weekMinutes(W[1]!)).toBe(720);
    expect(minutesPerActive(W[1]!)).toBe(65);
    expect(minutesPerActive({ ...W[0]!, active: 0 })).toBe(0);
    expect(activeOfStarted(W, 2)).toEqual({ active: 17, of: 25 });
  });
  it("never has more active children than have started", () => {
    W.forEach((_, i) => { const a = activeOfStarted(W, i); expect(a.active).toBeLessThanOrEqual(a.of); });
  });
});
