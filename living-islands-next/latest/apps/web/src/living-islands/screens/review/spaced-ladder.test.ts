import { describe, expect, it } from "vitest";

import type { Question } from "../../content/types";
import { emptyLog } from "./retry-rules";
import { codeOf, samplePool, siblingFor } from "./review-data";
import { isProtected } from "../../content/protected";
import {
  LADDER_DAYS, SAMPLE_TODAY, dayNum, isLadderRow, gapFor, ladderLaterSample, ladderLeft, ladderNext, ladderOutcome, ladderSummary, ladderToday, logLadder, pickSibling, squeeze, stepLabel,
} from "./spaced-ladder";

const q = (key: string, difficulty: number, outcome = "1.1"): Question => ({ key, title: key, difficulty, calc: false, marks: 1, outcome, stem: [], parts: [] });
const T = dayNum("2026-11-03");

describe("spaced ladder: dates", () => {
  it("steps are 1, 3, 7, 16 and 35 days", () => {
    expect(LADDER_DAYS).toEqual([1, 3, 7, 16, 35]);
    expect([1, 2, 3, 4, 5].map(gapFor)).toEqual([1, 3, 7, 16, 35]);
  });
  it("a new miss starts on step 1, back tomorrow", () => {
    expect(ladderNext(0, false, T)).toEqual({ step: 1, days: 1, cleared: false, squeezed: false, due: T + 1 });
  });
  it("right first try climbs one step at a time, and step 5 right clears it", () => {
    let step = 1;
    const days: number[] = [];
    for (let n = 0; n < 4; n++) { const x = ladderNext(step, true, T); days.push(x.days); step = x.step; }
    expect(days).toEqual([3, 7, 16, 35]);
    expect(step).toBe(5);
    expect(ladderNext(5, true, T)).toMatchObject({ cleared: true, days: 0 });
  });
  it("a miss on any step goes back to step 1", () => {
    for (const s of [1, 2, 3, 4, 5]) expect(ladderNext(s, false, T)).toMatchObject({ step: 1, days: 1, cleared: false });
  });
  it("squeezes a step that would land on or after the test date to halfway there", () => {
    expect(squeeze(16, T, T + 40)).toEqual({ days: 16, squeezed: false });
    expect(squeeze(16, T, T + 16)).toEqual({ days: 8, squeezed: true });
    expect(squeeze(35, T, T + 12)).toEqual({ days: 6, squeezed: true });
    expect(squeeze(3, T, T + 2)).toEqual({ days: 1, squeezed: true });
    expect(squeeze(1, T, T + 1)).toEqual({ days: 1, squeezed: true });
    expect(ladderNext(3, true, T, T + 10)).toMatchObject({ step: 4, days: 5, squeezed: true, due: T + 5 });
  });
  it("no test date, or a test date already past, leaves the ladder alone", () => {
    expect(squeeze(35, T)).toEqual({ days: 35, squeezed: false });
    expect(squeeze(35, T, T - 3)).toEqual({ days: 35, squeezed: false });
  });
  it("labels", () => {
    expect(stepLabel(3, 7)).toBe("Step 3 of 5, back in 7 days");
    expect(stepLabel(1, 1)).toBe("Step 1 of 5, back tomorrow");
  });
});

describe("spaced ladder: siblings", () => {
  const orig = q("a", 3);
  it("same outcome and same difficulty first, never the question itself", () => {
    const pool = [orig, q("b", 2), q("c", 3), q("d", 3), q("e", 3, "1.2")];
    expect(pickSibling(orig, pool, 0)!.key).toBe("c");
    expect(pickSibling(orig, pool, 1)!.key).toBe("d");
    expect(pickSibling(orig, pool, 2)!.key).toBe("c");
  });
  it("falls back to the closest difficulty, and to null when nothing fits", () => {
    expect(pickSibling(orig, [q("b", 5), q("c", 2)], 0)!.key).toBe("c");
    expect(pickSibling(orig, [orig, q("e", 3, "1.2")], 0)).toBeNull();
    expect(pickSibling(orig, [q("c", 3)], 0, new Set(["c"]))).toBeNull();
  });
  it("real bank: every lesson question on island 1 has a different sibling on the same outcome", () => {
    for (let k = 0; k < 7; k++) {
      for (const x of samplePool.questionsFor(0, k).slice(0, 3)) {
        const s = siblingFor(0, k, x, 0);
        expect(s, x.key).not.toBeNull();
        expect(s!.key).not.toBe(x.key);
        if (x.outcome) expect(s!.outcome).toBe(x.outcome);
        expect(isProtected(s!.key), s!.key).toBe(false);
      }
    }
  });
});

describe("spaced ladder: today's review and the list", () => {
  const spot = { island: 2, lessonsDone: 3 };
  it("today's items carry a step and come back as new versions", () => {
    const items = ladderToday(spot, samplePool, codeOf, siblingFor);
    expect(items).toHaveLength(5);
    expect(items.map((x) => x.step)).toEqual([1, 1, 3, 1, 4]);
    items.forEach((x) => { expect(x.gap).toBe(gapFor(x.step)); expect(x.sim).toBe(x.q.key !== x.orig.key); });
    expect(items.filter((x) => x.sim).length).toBeGreaterThanOrEqual(4);
    expect(new Set(items.map((x) => x.q.key)).size).toBe(5);
  });
  it("outcomes and the summary", () => {
    expect(ladderOutcome({ step: 3 }, false, true, T)).toMatchObject({ kind: "up", st: 4, days: 16, txt: "Step 4 of 5, back in 16 days" });
    expect(ladderOutcome({ step: 3 }, true, false, T)).toMatchObject({ kind: "gave", st: 1, days: 1 });
    expect(ladderOutcome({ step: 4 }, false, false, T)).toMatchObject({ kind: "help", st: 1, days: 1 });
    expect(ladderOutcome({ step: 5 }, false, true, T)).toMatchObject({ kind: "clear", days: 0 });
    expect(ladderOutcome({ step: 4 }, false, true, T, T + 12).sub).toMatch(/fits before your test/);
    const res = [ladderOutcome({ step: 5 }, false, true, T), ladderOutcome({ step: 1 }, false, true, T), ladderOutcome({ step: 2 }, true, false, T)];
    expect(ladderSummary(res)).toBe("1 cleared, 1 moved up, 1 back to step 1");
  });
  it("logs a review with each row's step", () => {
    const items = ladderToday(spot, samplePool, codeOf, siblingFor).slice(0, 2);
    const log = logLadder(emptyLog(), items, [ladderOutcome(items[0]!, false, true, T), ladderOutcome(items[1]!, true, false, T)]);
    expect(log.later.map((r) => (isLadderRow(r) ? r.step : 0))).toEqual([2, 1]);
    expect(log.later[0]).toMatchObject({ right: "In 3 days", days: 3 });
  });
  it("Save and leave keeps the answered questions, and the review resumes after them", () => {
    const all = ladderToday(spot, samplePool, codeOf, siblingFor);
    const part = logLadder(emptyLog(), all.slice(0, 1), [ladderOutcome(all[0]!, false, true, T)], false);
    expect(part.done).toBe(false);
    expect(ladderLeft(all, part).map((x) => x.q.key)).toEqual(all.slice(1).map((x) => x.q.key));
    const rest = ladderLeft(all, part);
    const full = logLadder(part, rest, rest.map((x) => ladderOutcome(x, false, true, T)));
    expect(full.done).toBe(true);
    expect(full.ran).toHaveLength(all.length);
    expect(ladderLeft(all, full)).toEqual([]);
  });
  it("the sample list has one question on each step, squeezed when the test is near", () => {
    const far = ladderLaterSample(spot, samplePool, SAMPLE_TODAY);
    expect(far.map((r) => [r.step, r.days])).toEqual([[1, 1], [2, 3], [3, 7], [4, 16], [5, 35]]);
    const near = ladderLaterSample(spot, samplePool, SAMPLE_TODAY, SAMPLE_TODAY + 12);
    expect(near.map((r) => r.days)).toEqual([1, 3, 7, 6, 6]);
    expect(near.map((r) => r.squeezed)).toEqual([false, false, false, true, true]);
  });
});
