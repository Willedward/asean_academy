import { describe, expect, it } from "vitest";

import { changeLine, countReasons, mainReason, tapReason, total, weekCounts, type Miss, type Reason, type Tap } from "./mistake-rules";
import { sampleTaps } from "./mistake-store";

const m: Miss = { key: "q1", title: "Q", subject: "maths", topic: "T", where: "Review" };
const taps = (...r: [Reason, number][]): Tap[] => r.map(([reason, day], i) => ({ ...m, key: `k${i}`, reason, day }));

describe("mistake reasons", () => {
  it("one answer per question and place: a new tap changes it, the same tap takes it back", () => {
    let l = tapReason([], m, "guess", 10);
    l = tapReason(l, m, "time", 11);
    expect(l).toHaveLength(1);
    expect(l[0]!.reason).toBe("time");
    expect(tapReason(l, m, "time", 11)).toEqual([]);
    expect(tapReason(l, { ...m, where: "Maths mock" }, "time", 11)).toHaveLength(2);
  });
  it("says nothing from too few taps or a tie", () => {
    expect(mainReason({ unknown: 4, careless: 0, time: 0, guess: 0 })).toBeNull();
    expect(mainReason({ unknown: 3, careless: 3, time: 0, guess: 0 })).toBeNull();
    expect(mainReason({ unknown: 1, careless: 4, time: 0, guess: 0 })).toBe("careless");
  });
  it("weeks are 7 days ending today, and older taps fall out", () => {
    const w = weekCounts(taps(["guess", 100], ["guess", 94], ["time", 93], ["time", 72]), 100);
    expect(w.map((x) => total(x.counts))).toEqual([0, 0, 1, 2]);
    expect(w[3]!.label).toBe("This week");
  });
  it("the change line compares shares, and stays quiet with little to go on", () => {
    const old = Array.from({ length: 5 }, (): [Reason, number] => ["unknown", 80]), now = Array.from({ length: 5 }, (): [Reason, number] => ["careless", 99]);
    expect(changeLine(weekCounts(taps(...old, ...now), 100))).toMatch(/none of your misses/);
    expect(changeLine(weekCounts(taps(...now), 100))).toBeNull();
  });
  it("the sample history fits in the 4 weeks shown", () => {
    const s = sampleTaps(100);
    expect(total(countReasons(s))).toBe(weekCounts(s, 100).reduce((a, w) => a + total(w.counts), 0));
  });
});
