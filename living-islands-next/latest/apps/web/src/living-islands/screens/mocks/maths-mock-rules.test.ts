import { describe, expect, it } from "vitest";

import { checkAnswer, sampleAnswer } from "../../lib/answer-check";
import { tutorAllowed } from "../tutor-source";
import { MATHS_MOCKS, markMathsMock, mockPace, pickMathsMock, questionMarks, sampleMathsRun } from "./maths-mock-rules";

describe("maths mock picker", () => {
  for (const v of ["sec1", "sec3"] as const) {
    describe(v, () => {
      const paper = pickMathsMock(v, 1);
      const spec = MATHS_MOCKS[v];
      it("has about 30 questions (the planned count, no repeats)", () => {
        const planned = spec.plan.reduce((a, x) => a + x, 0);
        expect(paper.length).toBe(planned);
        expect(paper.length).toBeGreaterThanOrEqual(27);
        expect(paper.length).toBeLessThanOrEqual(35);
        expect(new Set(paper.map((q) => q.key)).size).toBe(paper.length);
      });
      it("is worth about 100 marks", () => {
        const marks = paper.reduce((a, q) => a + questionMarks(q), 0);
        expect(marks).toBeGreaterThanOrEqual(85);
        expect(marks).toBeLessThanOrEqual(115);
      });
      it("goes easy to hard, with about 20% at difficulty 4 to 5 at the end", () => {
        for (let i = 1; i < paper.length; i++) expect(paper[i]!.difficulty).toBeGreaterThanOrEqual(paper[i - 1]!.difficulty);
        const hard = paper.filter((q) => q.difficulty >= 4).length / paper.length;
        expect(hard).toBeGreaterThanOrEqual(0.15);
        expect(hard).toBeLessThanOrEqual(0.3);
        expect(paper.at(-1)!.difficulty).toBeGreaterThanOrEqual(4);
      });
      it("needs no calculator and uses practice questions only", () => {
        expect(paper.every((q) => !q.calc)).toBe(true);
        expect(paper.every((q) => q.bank === "practice")).toBe(true);
      });
      it("spreads topics (no topic over a quarter of the paper)", () => {
        const count = new Map<string, number>();
        paper.forEach((q) => count.set(`${q.level}:${q.topic}`, (count.get(`${q.level}:${q.topic}`) ?? 0) + 1));
        expect(count.size).toBeGreaterThanOrEqual(8);
        expect(Math.max(...count.values())).toBeLessThanOrEqual(Math.ceil(paper.length / 4));
      });
      it("is the same for the same seed, and different for another", () => {
        expect(pickMathsMock(v, 1).map((q) => q.key)).toEqual(paper.map((q) => q.key));
        expect(pickMathsMock(v, 2).map((q) => q.key)).not.toEqual(paper.map((q) => q.key));
      });
    });
  }
  it("Sec 1 is mostly Level 1 with some Level 2; Sec 3 is Level 2 heavy", () => {
    const s1 = pickMathsMock("sec1", 3), s3 = pickMathsMock("sec3", 3);
    const l2 = (p: typeof s1) => p.filter((q) => q.level === 2).length / p.length;
    expect(l2(s1)).toBeGreaterThan(0.1);
    expect(l2(s1)).toBeLessThan(0.3);
    expect(l2(s3)).toBeGreaterThan(0.6);
  });
  it("marks a run: full marks for right answers, by topic, blanks counted", () => {
    const paper = pickMathsMock("sec1", 1);
    const run = sampleMathsRun(paper, (q, j) => sampleAnswer(q.parts[j]!.response));
    const m = markMathsMock(paper, run.answers, (q, j, v) => checkAnswer(q.parts[j]!.response, v), (q) => q.topic);
    expect(m.max).toBe(paper.reduce((a, q) => a + questionMarks(q), 0));
    expect(m.got).toBeGreaterThan(0);
    expect(m.got).toBeLessThan(m.max);
    expect(m.answered).toBe(paper.length - 4);
    expect(m.byTopic.reduce((a, t) => a + t.max, 0)).toBe(m.max);
    const all = paper.map((q) => q.parts.map((p) => sampleAnswer(p.response)));
    expect(markMathsMock(paper, all, (q, j, v) => checkAnswer(q.parts[j]!.response, v), (q) => q.topic).got).toBe(m.max);
  });
  it("shares the 2 hours by marks", () => {
    expect(mockPace(100, 100, 120)).toBe(7200);
    expect(mockPace(3, 100, 120)).toBeCloseTo(216);
  });
  it("never allows the AI tutor in a mock", () => {
    for (const p of ["maths-mock", "english-mock", "essay-checkpoint", "gat-mock"] as const) expect(tutorAllowed(p)).toBe(false);
  });
});
