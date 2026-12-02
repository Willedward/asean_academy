import { describe, expect, it } from "vitest";

import type { Question } from "../../content/types";
import { lessonAt, practiceFor } from "../../content/sample-course";
import { mixPaper, pickLessons, type MixLesson } from "./mixed-practice";
import { dailyMixed, outcomesFor, sampleMixed } from "./review-data";

const qs = (tag: string, n = 9): Question[] => Array.from({ length: n }, (_, j) => ({ key: `${tag}-${j}`, title: tag, difficulty: 1 + (j % 5), calc: false, marks: 1, stem: [], parts: [] }));
const L = (i: number, k: number, weight: number, n = 9): MixLesson => ({ i, k, weight, questions: qs(`${i}.${k}`, n) });
const cur = { i: 2, k: 1, questions: qs("cur") };

describe("mixed practice", () => {
  it("3 from this lesson, 6 from earlier lessons, no repeats", () => {
    const p = mixPaper(cur, [L(0, 0, 3), L(0, 1, 3), L(1, 0, 3), L(1, 1, 3), L(2, 0, 3)]);
    expect(p).toHaveLength(9);
    expect(p.filter((x) => x.current)).toHaveLength(3);
    expect(p.filter((x) => !x.current)).toHaveLength(6);
    expect(new Set(p.map((x) => x.q.key)).size).toBe(9);
  });
  it("spreads this lesson's questions through the paper", () => {
    const p = mixPaper(cur, [L(0, 0, 3), L(0, 1, 3), L(1, 0, 3), L(1, 1, 3)]);
    expect(p.map((x, j) => (x.current ? j : -1)).filter((j) => j >= 0)).toEqual([0, 3, 6]);
  });
  it("spreads the earlier ones across islands", () => {
    const picks = pickLessons([L(0, 0, 3), L(0, 1, 3), L(0, 2, 3), L(1, 0, 3), L(3, 0, 3)], 6);
    expect(new Set(picks.map((l) => l.i))).toEqual(new Set([0, 1, 3]));
    const per = (i: number) => picks.filter((l) => l.i === i).length;
    expect(Math.max(per(0), per(1), per(3)) - Math.min(per(0), per(1), per(3))).toBeLessThanOrEqual(1);
  });
  it("weights to weak or due lessons", () => {
    const picks = pickLessons([L(0, 0, 1), L(0, 1, 1), L(1, 0, 8), L(1, 1, 1)], 3);
    expect(picks[0]).toMatchObject({ i: 1, k: 0 });
    const many = pickLessons([L(0, 0, 1), L(1, 0, 9)], 6);
    expect(many.filter((l) => l.i === 1).length).toBeGreaterThan(many.filter((l) => l.i === 0).length);
  });
  it("only this lesson when nothing earlier is finished", () => {
    const p = mixPaper(cur, []);
    expect(p).toHaveLength(9);
    expect(p.every((x) => x.current)).toBe(true);
  });
  it("a new round gives different questions", () => {
    const e = [L(0, 0, 3), L(1, 0, 3), L(1, 1, 3)];
    const a = mixPaper(cur, e, 1).map((x) => x.q.key), b = mixPaper(cur, e, 2).map((x) => x.q.key);
    expect(a).not.toEqual(b);
  });
});

describe("mixed practice on the real course", () => {
  const spot = { island: 2, lessonsDone: 3 };
  it("the first paper on a lesson stays on that lesson", () => {
    const l = lessonAt(2, 1)!;
    const outs = outcomesFor(2, 1);
    expect(practiceFor(l, 0).length).toBeGreaterThanOrEqual(9);
    practiceFor(l, 0).forEach((q) => expect(outs).toContain(q.outcome));
  });
  it("Practise again on N3 lesson 3 mixes in earlier lessons from more than one island", () => {
    const p = sampleMixed(2, 2, 1, spot);
    expect(p).toHaveLength(9);
    expect(p.filter((x) => x.current)).toHaveLength(3);
    const old = p.filter((x) => !x.current);
    expect(old).toHaveLength(6);
    expect(new Set(old.map((x) => x.i)).size).toBeGreaterThanOrEqual(2);
    old.forEach((x) => expect(x.i * 10 + x.k).not.toBe(22));
  });
  it("the daily mixed review mixes too", () => {
    const p = dailyMixed(spot);
    expect(p).toHaveLength(9);
    expect(p.filter((x) => x.current)).toHaveLength(3);
  });
});
