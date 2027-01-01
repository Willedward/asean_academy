import { describe, expect, it } from "vitest";

import { GAT_LESSONS, SPOT_COUNT, SPOT_LABELS, drillCount, drillPass, labelChoices, labelOf, lessonOfFamily, spotPuzzle } from "./gat-curriculum";
import { GAT_FAMILIES, make } from "./gatgen";

describe("GAT course (4 Dec 2026)", () => {
  it("3 toolkit lessons, 5 groups, then speed; every lesson has a full note", () => {
    expect(GAT_LESSONS.map((l) => l.part)).toEqual(["toolkit", "toolkit", "toolkit", "group", "group", "group", "group", "group", "test"]);
    for (const l of GAT_LESSONS) {
      expect(l.note.steps.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.note.traps.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.note.quiz, l.id).toHaveLength(3);
      expect(JSON.stringify(l.note), l.id).not.toMatch(/[—–]/);
    }
  });

  it("every puzzle type in the mock mix has a lesson that teaches it (odd one out and number series are extra types)", () => {
    const taught = new Set(GAT_LESSONS.flatMap((l) => l.families));
    expect(GAT_FAMILIES.filter((f) => !taught.has(f.id)).map((f) => f.id)).toEqual(["number", "odd"]);
    expect(lessonOfFamily("slices").id).toBe("turn");
    expect(lessonOfFamily("nested").id).toBe("grids");
  });

  it("which rule was it: the right label is always among 3 different labels", () => {
    for (const l of GAT_LESSONS.filter((x) => x.part !== "test")) for (const kind of new Set(l.kinds)) for (let s = 1; s <= 40; s++) {
      const q = make(kind, s * 7919 + 13, { options: 4 })!, c = labelChoices(q, l, s), right = labelOf(q, l.labelBy);
      expect(c, `${l.id} ${kind} ${s}`).toContain(right);
      expect(new Set(c).size, `${l.id} ${kind} ${s}`).toBe(3);
    }
  });

  it("spot the difference: the two kinds can always get two different labels", () => {
    for (const l of GAT_LESSONS.filter((x) => x.contrast)) {
      const labels = l.contrast!.map((k) => new Set(Array.from({ length: 30 }, (_, s) => labelOf(make(k, s * 7919 + 13, { options: 4 })!, l.labelBy))));
      expect([...labels[1]!].some((x) => !labels[0]!.has(x)) || [...labels[0]!].some((x) => !labels[1]!.has(x)), l.id).toBe(true);
    }
  });

  it("drills: 12 puzzles and 10 to pass, the speed set 20 and 16, one puzzle type 8", () => {
    expect([drillCount("turn"), drillPass(12), drillCount("speed"), drillPass(20), drillCount("slices")]).toEqual([12, 10, 20, 16, 8]);
  });

  it("spot the pattern: all five patterns come up, never the same one twice in a row", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = Array.from({ length: SPOT_COUNT }, (_, n) => spotPuzzle(n, seed).label);
      expect(new Set(run).size, `seed ${seed}`).toBe(SPOT_LABELS.length);
      run.forEach((l, n) => { if (n) expect(l, `seed ${seed} no ${n}`).not.toBe(run[n - 1]); });
    }
  });
});
