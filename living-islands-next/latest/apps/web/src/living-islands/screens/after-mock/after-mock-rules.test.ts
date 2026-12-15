import { describe, expect, it } from "vitest";

import { PROTECTED_KEYS } from "../../content/protected";
import { NEVER_POOLS } from "../mocks/english-mock-rules";
import { englishSet, mathsSet, missLine, runScore, sameWeek, studyDays, topicsLost, type MockItem, type MockRun } from "./after-mock-rules";
import { ENGLISH_ALL, MATHS_BANK, afterMockStore, sampleRun } from "./after-mock-store";

const it1 = (n: number, topicId: string, got: number, max: number, blank = false): MockItem => ({ key: `k${n}`, n, topicId, topic: topicId, got, max, blank });

describe("topicsLost", () => {
  it("orders by marks lost, not by percentage, and counts blanks apart", () => {
    const t = topicsLost([it1(1, "a", 0, 2), it1(2, "b", 3, 6), it1(3, "b", 0, 1, true), it1(4, "c", 4, 4)]);
    expect(t.map((x) => [x.id, x.lost])).toEqual([["b", 4], ["a", 2]]);
    expect(missLine(t[0]!)).toBe("1 wrong, 1 left blank");
  });
  it("a tie goes to the topic where a bigger share was lost", () => {
    expect(topicsLost([it1(1, "a", 8, 10), it1(2, "b", 0, 2)]).map((x) => x.id)).toEqual(["b", "a"]);
  });
  it("is empty for a perfect paper", () => { expect(topicsLost([it1(1, "a", 2, 2)])).toEqual([]); });
});

describe("the sets are made from the misses and can be answered", () => {
  it("maths: 9 new questions, only from the 3 costliest topics, none protected or from the paper", () => {
    const run = sampleRun("maths"), set = mathsSet(run, MATHS_BANK), ids = topicsLost(run.items).slice(0, 3).map((t) => t.id);
    const keys = set.map((x) => x.q.key), paper = new Set(run.items.map((x) => x.key));
    expect(set).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const x of set) {
      const b = MATHS_BANK.find((q) => q.key === x.q.key)!;
      expect(ids).toContain(`${b.level}:${b.topic}`);
      expect(paper.has(b.key) || PROTECTED_KEYS.has(b.key)).toBe(false);
    }
  });
  it("english: weak kinds only, never a protected pool, and an already seen one is marked", () => {
    const run = sampleRun("english"), set = englishSet(run, ENGLISH_ALL), ids = topicsLost(run.items).slice(0, 3).map((t) => t.id), paper = new Set(run.items.map((x) => x.key));
    expect(set.length).toBeGreaterThan(0);
    for (const x of set) {
      expect(ids).toContain(x.q.question_type);
      expect(NEVER_POOLS).not.toContain(x.q.exposure_pool);
      expect(paper.has(x.q.stable_key)).toBe(x.again);
    }
    expect(new Set(set.map((x) => x.q.question_type)).size).toBe(ids.length);
  });
  it("a perfect paper gives no set", () => {
    const run: MockRun = { ...sampleRun("maths") }; run.items = run.items.map((x) => ({ ...x, got: x.max }));
    expect(mathsSet(run, MATHS_BANK)).toEqual([]);
  });
  it("gat: the sample has 100 puzzles", () => { expect(runScore(sampleRun("gat")).max).toBe(100); });
});

describe("the week", () => {
  const tue = new Date(2026, 10, 3), weekdays = [true, true, true, true, true, false, false];
  it("starts tomorrow and skips rest days", () => {
    expect(studyDays(weekdays, tue, 3).map((d) => d.getDate())).toEqual([4, 5, 6]);
    expect(studyDays(weekdays, new Date(2026, 10, 6), 2).map((d) => d.getDate())).toEqual([9, 10]);
    expect(studyDays(weekdays.map(() => false), tue, 1)[0]!.getDate()).toBe(4);
  });
  it("knows Sunday ends the week", () => {
    expect(sameWeek(new Date(2026, 10, 8), tue)).toBe(true);
    expect(sameWeek(new Date(2026, 10, 9), tue)).toBe(false);
  });
  it("a new mock clears the days added from the last one", () => {
    afterMockStore.plan("maths", true); afterMockStore.finished(sampleRun("maths"));
    expect(afterMockStore.get().planned.maths).toBe(false);
  });
});
