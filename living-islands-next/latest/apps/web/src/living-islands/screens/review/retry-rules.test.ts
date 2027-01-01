import { describe, expect, it } from "vitest";

import type { Question } from "../../content/types";
import { checkAnswer, sampleAnswer } from "../../lib/answer-check";
import {
  RC_N, emptyLog, finishedLessons, lessonsLabel, logRecheck, logReview, outcomeSummary, pickRecheck, recheckOffer, recheckPassed, recheckXp,
  recordRecheck, rcKey, retryOutcome, todaysReview, type ReviewPool,
} from "./retry-rules";
import reserve from "./reserve-questions.json";
import { codeOf, questionsFor, reserveFor, samplePool } from "./review-data";

const fakeQ = (key: string): Question => ({ key, title: key, difficulty: 1, calc: false, marks: 2, stem: [], parts: [] });
const fakePool: ReviewPool = {
  lessonCounts: [3, 2, 4],
  questionsFor: (i, k) => [0, 1, 2].map((n) => fakeQ(`q${i}-${k}-${n}`)),
  similar: (i, k, q) => fakeQ(`${q.key}-sim`),
};

describe("William's retry ladder", () => {
  it("gave up: back in 2 days, from the start of the ladder", () => {
    for (const st of [0, 1, 2]) expect(retryOutcome({ st, iv: 14 }, true, false)).toMatchObject({ days: 2, st: 0, kind: "gave" });
  });
  it("right after wrong tries or clues: the same gap again, same step", () => {
    expect(retryOutcome({ st: 0, iv: 4 }, false, false)).toMatchObject({ days: 4, st: 0, kind: "help", txt: "Back in 4 days" });
    expect(retryOutcome({ st: 1, iv: 7 }, false, false)).toMatchObject({ days: 7, st: 1, kind: "help" });
  });
  it("right first try: 7 days, then 14, then cleared", () => {
    expect(retryOutcome({ st: 0, iv: 2 }, false, true)).toMatchObject({ days: 7, st: 1, kind: "up" });
    expect(retryOutcome({ st: 1, iv: 7 }, false, true)).toMatchObject({ days: 14, st: 2, kind: "up" });
    expect(retryOutcome({ st: 2, iv: 14 }, false, true)).toMatchObject({ days: 0, st: 3, kind: "clear", txt: "Cleared!" });
  });
  it("sums up a review like the prototype", () => {
    const res = [retryOutcome({ st: 2, iv: 14 }, false, true), retryOutcome({ st: 0, iv: 2 }, false, true), retryOutcome({ st: 0, iv: 2 }, true, false)];
    expect(outcomeSummary(res)).toBe("1 cleared, 1 moved up, 1 back in 2 days");
  });
});

describe("today's review", () => {
  it("lists finished lessons up to where you are", () => {
    expect(finishedLessons({ island: 1, lessonsDone: 1 }, [3, 2, 4])).toEqual([[0, 0], [0, 1], [0, 2], [1, 0]]);
    expect(finishedLessons({ island: 0, lessonsDone: 0 }, [3, 2, 4])).toEqual([]);
    expect(finishedLessons({ island: 3, lessonsDone: 0 }, [3, 2, 4])).toHaveLength(9);
  });
  it("serves at most 5, no repeats, similar questions from the second comeback", () => {
    const items = todaysReview({ island: 2, lessonsDone: 2 }, fakePool, () => "X");
    expect(items.length).toBeLessThanOrEqual(5);
    expect(new Set(items.map((x) => x.orig.key)).size).toBe(items.length);
    items.forEach((x) => expect(x.sim).toBe(x.st >= 1));
  });
  it("only says 'missed in the checkpoint' for islands you have sailed past", () => {
    todaysReview({ island: 2, lessonsDone: 2 }, fakePool, codeOf).forEach((x) => { if (x.why.w === "cp") expect(x.i).toBeLessThan(2); });
  });
  it("works on the real course: Dimas on island 3 gets 5 real questions", () => {
    const items = todaysReview({ island: 2, lessonsDone: 3 }, samplePool, codeOf);
    expect(items).toHaveLength(5);
    expect(items.map((x) => x.q.title)).toContain("Highest common factor");
  });
  it("logs a finished review: cleared and coming back later", () => {
    const items = todaysReview({ island: 2, lessonsDone: 2 }, fakePool, () => "X").slice(0, 2);
    const log = logReview(emptyLog(), items, [retryOutcome({ st: 2, iv: 14 }, false, true), retryOutcome({ st: 0, iv: 2 }, true, false)]);
    expect(log.done).toBe(true);
    expect(log.cleared).toHaveLength(1);
    expect(log.later[0]).toMatchObject({ right: "In 2 days", st: 0 });
    expect(logRecheck(log, 2, [{ k: 0, q: fakeQ("m") }]).later[0]).toMatchObject({ why: "From a recheck", right: "In 2 days" });
  });
});

describe("recheck", () => {
  it("opens 2 weeks after proficient, at most 2 lessons", () => {
    const o = recheckOffer({ island: 2, lessonsDone: 3 }, 6, true, {});
    expect(o.ready).toEqual({ i: 2, ks: [0, 1], ago: 18 });
    expect(o.soon).toEqual({ ks: [2], days: 4 });
  });
  it("a missed recheck waits 7 days; a passed one is mastered and gone", () => {
    let rec = recordRecheck({}, 2, [0, 1], 3, 5);
    expect(rec[rcKey(2, 0)]).toMatchObject({ tries: 1, wait: 7 });
    expect(recheckOffer({ island: 2, lessonsDone: 3 }, 6, true, rec).soon).toMatchObject({ days: 4 });
    rec = recordRecheck(rec, 2, [0, 1], 4, 5);
    expect(rec[rcKey(2, 1)]).toMatchObject({ tries: 2, passed: true, wait: 0 });
    expect(recheckOffer({ island: 2, lessonsDone: 3 }, 6, true, rec).ready).toBeNull();
  });
  it("pass with 4 of 5, +50 XP on top of 10 per right answer", () => {
    expect(recheckPassed(4)).toBe(true);
    expect(recheckPassed(3)).toBe(false);
    expect(recheckXp(4)).toBe(90);
    expect(recheckXp(3)).toBe(30);
  });
  it("picks 5 different reserve questions, and different ones on a retry", () => {
    const a = pickRecheck([0, 1], 0, (k) => reserveFor(2, k), (k) => questionsFor(2, k));
    const b = pickRecheck([0, 1], 1, (k) => reserveFor(2, k), (k) => questionsFor(2, k));
    expect(a).toHaveLength(RC_N);
    expect(new Set(a.map((x) => x.q.key)).size).toBe(RC_N);
    expect(a.map((x) => x.k)).toEqual([0, 0, 0, 1, 1]);
    expect(b.map((x) => x.q.key)).not.toEqual(a.map((x) => x.q.key));
    for (let i = 0; i < 10; i++) expect(pickRecheck([0, 1], 0, (k) => reserveFor(i, k), (k) => questionsFor(i, k))).toHaveLength(RC_N);
  });
  it("labels lessons like the prototype", () => {
    expect(lessonsLabel([2])).toBe("Lesson 3");
    expect(lessonsLabel([0, 1])).toBe("Lessons 1 and 2");
  });
  it("every reserve question's own answer is marked right", () => {
    const all = Object.values((reserve as unknown as { units: Record<string, Question[]> }).units).flat();
    for (const q of all) for (const p of q.parts) expect(checkAnswer(p.response, sampleAnswer(p.response)), q.key).toBe(true);
  });
});
