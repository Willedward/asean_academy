import { describe, expect, it } from "vitest";

import { isGuess, mathsPace, paceLabel, paceSummary } from "./pacing";

describe("pacing and the guess check", () => {
  it("gives maths 1.5 minutes a mark", () => {
    expect(mathsPace(2)).toBe(180);
    expect(paceLabel(180)).toBe("about 3 min");
  });
  it("only calls a quick wrong answer a guess", () => {
    expect(isGuess(4, 60, false)).toBe(true);
    expect(isGuess(4, 60, true)).toBe(false);
    expect(isGuess(40, 180, false)).toBe(false);
    expect(isGuess(25, 180, false)).toBe(true); // under 30 s on a 3-minute question
  });
  it("sums up a paper with tips", () => {
    const s = paceSummary([{ seconds: 5, pace: 90, right: false }, { seconds: 400, pace: 180, right: true }, { seconds: 100, pace: 90, right: true }]);
    expect(s.guesses).toEqual([0]);
    expect(s.slow).toEqual([1]);
    expect(s.tips.length).toBeGreaterThanOrEqual(2);
  });
});
