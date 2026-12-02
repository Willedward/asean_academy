import { describe, expect, it } from "vitest";

import { LEVELS, LEVEL_WORDS, levelWord, NEW_MASTERY, masteryFrom, mixWeight, nextHint, sampleMastery, slipLine, spotOfIslands, stepMastery, type MasteryEvent } from "./mastery";

const lv = (ev: MasteryEvent[]) => LEVELS[masteryFrom(ev).level];
const strongCp: MasteryEvent = { kind: "checkpoint", passed: true, got: 8, max: 9 };

describe("mastery levels", () => {
  it("New, then Tried once attempted", () => {
    expect(lv([])).toBe("New");
    expect(lv([{ kind: "attempt" }])).toBe("Tried");
    expect(lv([{ kind: "paper", pct: 0.4 }])).toBe("Tried");
  });
  it("Familiar at 60%, Solid at 80% or a passed checkpoint", () => {
    expect(lv([{ kind: "paper", pct: 0.6 }])).toBe("Familiar");
    expect(lv([{ kind: "paper", pct: 0.59 }])).toBe("Tried");
    expect(lv([{ kind: "paper", pct: 0.8 }])).toBe("Solid");
    expect(lv([{ kind: "paper", pct: 0.5 }, { kind: "checkpoint", passed: true, got: 6, max: 8 }])).toBe("Solid");
    expect(lv([{ kind: "paper", pct: 0.7 }, { kind: "checkpoint", passed: false, got: 3, max: 8 }])).toBe("Familiar");
  });
  it("a weaker paper never pulls a level down", () => {
    expect(lv([{ kind: "paper", pct: 0.9 }, { kind: "paper", pct: 0.3 }])).toBe("Solid");
  });
  it("Mastered needs a strong checkpoint and then 2 spaced answers right first try", () => {
    const base: MasteryEvent[] = [{ kind: "paper", pct: 0.8 }, strongCp];
    expect(lv(base)).toBe("Solid");
    expect(lv([...base, { kind: "spaced", clean: true }])).toBe("Solid");
    expect(lv([...base, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }])).toBe("Mastered");
    /* 80% of the lesson's own checkpoint questions also counts as strong */
    expect(lv([{ kind: "paper", pct: 0.8 }, { kind: "checkpoint", passed: true, got: 6, max: 8, lessonPct: 0.8 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }])).toBe("Mastered");
    /* a weaker pass is not enough */
    expect(lv([{ kind: "paper", pct: 0.8 }, { kind: "checkpoint", passed: true, got: 7, max: 9, lessonPct: 0.5 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }])).toBe("Solid");
    /* spaced answers before the checkpoint don't count */
    expect(lv([{ kind: "paper", pct: 0.8 }, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }, strongCp])).toBe("Solid");
  });
  it("a wrong spaced answer drops one level, never below Tried, and says why", () => {
    const m = masteryFrom([{ kind: "paper", pct: 0.9 }, strongCp, { kind: "spaced", clean: true }, { kind: "spaced", clean: true }, { kind: "spaced", clean: false }]);
    expect(LEVELS[m.level]).toBe("Solid");
    expect(slipLine(m)).toMatch(/^Down one step from Mastered/);
    expect(lv([{ kind: "attempt" }, { kind: "spaced", clean: false }])).toBe("Tried");
    expect(lv([{ kind: "paper", pct: 0.6 }, { kind: "spaced", clean: false }, { kind: "spaced", clean: false }])).toBe("Tried");
    expect(slipLine(masteryFrom([{ kind: "paper", pct: 0.9 }]))).toBeNull();
  });
  it("a slip resets the spaced count, and a right answer climbs back up to where it was", () => {
    let m = masteryFrom([{ kind: "paper", pct: 0.9 }, strongCp, { kind: "spaced", clean: true }, { kind: "spaced", clean: false }]);
    expect(m).toMatchObject({ level: 2, spaced: 0, slipFrom: 3 });
    m = stepMastery(m, { kind: "spaced", clean: true });
    expect(m).toMatchObject({ level: 3, spaced: 1 });
    expect(m.slipFrom).toBeUndefined();
    m = stepMastery(m, { kind: "spaced", clean: true });
    expect(LEVELS[m.level]).toBe("Mastered");
  });
  it("hints and mix weights", () => {
    expect(nextHint(NEW_MASTERY)).toMatch(/Start/);
    expect(mixWeight(masteryFrom([{ kind: "paper", pct: 0.6 }]))).toBeGreaterThan(mixWeight(masteryFrom([{ kind: "paper", pct: 0.9 }])));
  });
});

describe("progress words (U-04)", () => {
  it("the five levels show as Started / Learned / Mastered", () => {
    expect(LEVELS.map((_, j) => levelWord(j))).toEqual(["Not started", "Started", "Started", "Learned", "Mastered"]);
    expect(new Set(LEVEL_WORDS.slice(1))).toEqual(new Set(["Started", "Learned", "Mastered"]));
  });
  it("slip lines use the shown words, not the old level names", () => {
    const m = masteryFrom([{ kind: "paper", pct: 0.9 }, { kind: "spaced", clean: false }]);
    expect(slipLine(m)).toMatch(/^Down one step from Learned/);
    expect(nextHint(masteryFrom([{ kind: "attempt" }]))).not.toMatch(/Familiar|Solid|Tried/);
  });
});

describe("sample levels", () => {
  it("Dimas (island 3, 3 lessons done) shows every level and some slips", () => {
    const spot = { island: 2, lessonsDone: 3 };
    const all = [0, 1, 2].flatMap((i) => [0, 1, 2, 3, 4, 5, 6].map((k) => sampleMastery(spot, i, k)));
    expect(new Set(all.map((m) => m.level))).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(all.some((m) => m.slipFrom !== undefined)).toBe(true);
    expect(LEVELS[sampleMastery(spot, 2, 3).level]).toBe("New");
  });
  it("finds where the student is from the map's islands", () => {
    expect(spotOfIslands([{ state: "done" }, { state: "current", lessonsDone: 2 }, { state: "locked" }])).toEqual({ island: 1, lessonsDone: 2 });
    expect(spotOfIslands([{ state: "done" }, { state: "done" }])).toEqual({ island: 2, lessonsDone: 0 });
  });
});
