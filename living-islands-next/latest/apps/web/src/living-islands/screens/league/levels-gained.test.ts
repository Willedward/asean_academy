import { describe, expect, it } from "vitest";

import { logPaper, logSpaced, masteryAt, type MasteryLog } from "../review/mastery";
import { levelsGained } from "./league-rules";
import { levelsGained as fromHook } from "./use-league-earn";

/* audit F-19: league points for skill steps up come from levelsGained */
const spot = { island: 2, lessonsDone: 4 }; /* the sample: Island 3, lesson 4 of 6 */
const level = (i: number, k: number, log: MasteryLog) => masteryAt(spot, i, k, log).level;

describe("levelsGained", () => {
  it("is 0 when nothing changed, or for the same log", () => {
    const log = logPaper({}, 2, 4, 8, 10);
    expect(levelsGained(spot, {}, {})).toBe(0);
    expect(levelsGained(spot, log, log)).toBe(0);
  });

  it("counts the levels a lesson went up, from its sample history", () => {
    const after = logPaper({}, 2, 4, 10, 10);
    const up = level(2, 4, after) - level(2, 4, {});
    expect(up).toBeGreaterThan(0);
    expect(levelsGained(spot, {}, after)).toBe(up);
  });

  it("adds up across lessons and only looks at lessons the new log touched", () => {
    const a = logPaper({}, 2, 4, 10, 10);
    const b = logPaper(a, 2, 5, 10, 10);
    const one = levelsGained(spot, {}, a), both = levelsGained(spot, {}, b);
    expect(both).toBe(one + (level(2, 5, b) - level(2, 5, {})));
    /* from a to b only lesson 5 changed */
    expect(levelsGained(spot, a, b)).toBe(level(2, 5, b) - level(2, 5, a));
  });

  it("a step down never takes points away", () => {
    /* a lesson done before (Island 1, lesson 1) missed when it came back */
    const before: MasteryLog = {};
    const after = logSpaced(logSpaced(before, 0, 0, false), 0, 0, false);
    expect(level(0, 0, after)).toBeLessThanOrEqual(level(0, 0, before));
    expect(levelsGained(spot, before, after)).toBe(0);
  });

  it("is the same function the shell's hook uses", () => {
    expect(fromHook).toBe(levelsGained);
  });
});
