import { describe, expect, it } from "vitest";

import { checkAnswer, sampleAnswer } from "../lib/answer-check";
import { bankPaper, ladder, mathsBank } from "./maths-bank";
import { lessonBank, practiceFor, sampleCourse, startersFor } from "./sample-course";
import { CHECKPOINT_KEYS, PROTECTED_KEYS, RECHECK_KEYS, isProtected, unprotected } from "./protected";
import { lessonAt } from "./sample-course";
import { practiceExtras, samplePool, siblingFor, dailyMixed, sampleMixed } from "../screens/review/review-data";
import { pickMathsMock } from "../screens/mocks/maths-mock-rules";

describe("William's full maths bank", () => {
  it("has all 2,052 questions, each with a unique key", () => {
    expect(mathsBank.count).toBe(2052);
    expect(Object.keys(mathsBank.questions).length).toBe(2052);
  });
  it("accepts every real answer in the bank", () => {
    const bad: string[] = [];
    Object.values(mathsBank.questions).forEach((q) => q.parts.forEach((p) => { if (!checkAnswer(p.response, sampleAnswer(p.response))) bad.push(`${q.key} ${p.response.comparison_mode}`); }));
    expect(bad).toEqual([]);
  });
  it("has every diagram a question points at", () => {
    const missing: string[] = [];
    const walk = (x: unknown) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { const o = x as Record<string, unknown>; if (o.type === "asset_ref" && !mathsBank.assets[o.asset_key as string] && !sampleCourse.assets[o.asset_key as string]) missing.push(o.asset_key as string); Object.values(o).forEach(walk); } };
    walk(mathsBank.questions);
    expect(missing).toEqual([]);
  });
  it("gives every Level 1 lesson a 9-question paper: the 3 starters first, then a climb", () => {
    for (const keys of sampleCourse.islands) for (const key of keys) {
      const l = sampleCourse.lessons[key]!, paper = practiceFor(l), starters = unprotected(startersFor(l)).map((q) => q.key);
      expect(lessonBank(l).length, key).toBeGreaterThanOrEqual(l.required_practice ?? 9);
      expect(paper.length, key).toBe(l.required_practice ?? 9);
      expect(new Set(paper.map((q) => q.key)).size, key).toBe(paper.length);
      starters.forEach((s) => expect(paper.map((q) => q.key), key).toContain(s));
      expect(Math.max(...paper.map((q) => q.difficulty)), key).toBeGreaterThanOrEqual(3);
    }
  });
  it("Practise again gives fresh questions", () => {
    const l = sampleCourse.lessons[sampleCourse.islands[0]![0]!]!;
    const a = practiceFor(l, 0).map((q) => q.key), b = practiceFor(l, 1).map((q) => q.key);
    /* every fresh question is used before a repeat (T3-02 leaves fewer questions per lesson) */
    const fresh = lessonBank(l).length - a.length;
    expect(b.filter((k) => a.includes(k)).length).toBeLessThanOrEqual(Math.max(3, a.length - fresh));
    for (const r of [1, 2, 3, 5]) expect(practiceFor(l, r).length).toBe(l.required_practice ?? 9);
  });
  it("spreads difficulty evenly", () => {
    expect(ladder(6, 2)).toEqual([2, 3, 3, 4, 4, 5]);
    expect(bankPaper([], [], 9)).toEqual([]);
  });
});

describe("protected questions stay out of practice and mocks (T3-02)", () => {
  it("knows the checkpoint and recheck questions", () => {
    expect(CHECKPOINT_KEYS.size).toBe(158);
    expect(RECHECK_KEYS.size).toBeGreaterThan(200);
    expect(PROTECTED_KEYS.size).toBe(CHECKPOINT_KEYS.size + RECHECK_KEYS.size);
  });
  it("never puts one in a practice paper or Practise again, on any lesson or round", () => {
    const bad: string[] = [];
    sampleCourse.islands.forEach((keys, i) => keys.forEach((key, k) => {
      const l = sampleCourse.lessons[key]!;
      for (const r of [0, 1, 2, 3]) practiceFor(l, r).forEach((q) => { if (isProtected(q.key)) bad.push(`${key} r${r} ${q.key}`); });
      for (const r of [1, 2, 3]) sampleMixed(i, k, r, { island: i, lessonsDone: k + 1 }).forEach((x) => { if (isProtected(x.q.key)) bad.push(`${key} mix${r} ${x.q.key}`); });
      practiceExtras(i, k).forEach((q) => { if (isProtected(q.key)) bad.push(`${key} extra ${q.key}`); });
      expect(lessonAt(i, k)).not.toBeNull();
    }));
    expect(bad).toEqual([]);
  }, 30_000); /* walks every lesson and round of the bundled bank: slow under a full parallel run */
  it("never serves one as a Try again new version or in the mixed review", () => {
    const bad: string[] = [];
    sampleCourse.islands.forEach((keys, i) => keys.forEach((_, k) => {
      samplePool.questionsFor(i, k).forEach((q, n) => {
        const s = siblingFor(i, k, q, n), t = samplePool.similar(i, k, q, n);
        if (s && isProtected(s.key)) bad.push(`sib ${s.key}`);
        if (t && isProtected(t.key)) bad.push(`similar ${t.key}`);
      });
    }));
    for (const seed of [1, 2, 3]) dailyMixed({ island: 9, lessonsDone: 2 }, seed).forEach((x) => { if (isProtected(x.q.key)) bad.push(`daily ${x.q.key}`); });
    expect(bad).toEqual([]);
  });
  it("never puts one in a maths mock", () => {
    for (const v of ["sec1", "sec3"] as const) for (let seed = 1; seed <= 5; seed++) {
      const qs = pickMathsMock(v, seed);
      expect(qs.length).toBeGreaterThanOrEqual(30);
      expect(qs.filter((q) => isProtected(q.key)).map((q) => q.key)).toEqual([]);
    }
  });
});
