import { describe, expect, it } from "vitest";

import { PROTECTED_KEYS } from "../../content/protected";
import { NEVER_POOLS } from "../mocks/english-mock-rules";
import { sampleTaps } from "../review/mistake-store";
import { gatGrids, isGrid, missesFor, poolFor, wrongFor } from "./short-test-pools";
import { MINUTE_CHOICES, PART_KINDS, buildShortTest, rankTopics, secondsOf, suggestedTopics, testLine, type Item } from "./short-test-rules";
import { asTest, markTest } from "./test-marking";
import { answerFor } from "./sample-answers";
import { sampleRun } from "../after-mock/after-mock-store";
import type { BankQuestion } from "../../content/maths-bank";
import type { EnglishQuestion } from "../../lib/english-course";

const fake = (key: string, topic: string, cost = 1, difficulty = 1): Item<null> => ({ key, topic, topicName: topic.toUpperCase(), difficulty, cost, q: null });
const POOL = ["a", "b", "c"].flatMap((t) => Array.from({ length: 10 }, (_, i) => fake(`${t}${i}`, t, 1 + (i % 3), i)));

describe("buildShortTest", () => {
  it("never goes over the time, and fills most of it", () => {
    for (const minutes of MINUTE_CHOICES) {
      const b = buildShortTest({ kind: "maths", minutes, pool: POOL, wrong: [], includeWrong: false, topics: [], ranked: rankTopics(POOL, new Map()) });
      expect(b.seconds).toBeLessThanOrEqual(minutes * 60);
      expect(b.seconds).toBeGreaterThan(minutes * 60 - 3 * 70);
      expect(new Set(b.items.map((x) => x.key)).size).toBe(b.items.length);
    }
  });
  it("weak topics go first: with little time the weakest topic gets the first slot", () => {
    const ranked = rankTopics(POOL, new Map([["c", 4], ["b", 1]]));
    expect(ranked.map((t) => t.id)).toEqual(["c", "b", "a"]);
    expect(suggestedTopics(ranked)).toEqual(["c", "b"]);
    const one = buildShortTest({ kind: "maths", minutes: 1, pool: POOL.filter((x) => x.cost === 1), wrong: [], includeWrong: false, topics: [], ranked });
    expect(one.items[0]!.topic).toBe("c");
  });
  it("only uses the topics picked", () => {
    const b = buildShortTest({ kind: "gat", minutes: 10, pool: POOL, wrong: [], includeWrong: false, topics: ["b"], ranked: rankTopics(POOL, new Map()) });
    expect(b.items.length).toBeGreaterThan(5);
    expect(b.items.every((x) => x.topic === "b")).toBe(true);
  });
  it("ones I got wrong come first but take at most half the time", () => {
    const wrong = POOL.filter((x) => x.topic === "a");
    const b = buildShortTest({ kind: "maths", minutes: 10, pool: POOL, wrong, includeWrong: true, topics: [], ranked: rankTopics(POOL, new Map()) });
    const again = b.items.filter((x) => x.again);
    expect(again.length).toBeGreaterThan(0);
    expect(again.reduce((s, x) => s + secondsOf("maths", x.cost), 0)).toBeLessThanOrEqual(300);
    const off = buildShortTest({ kind: "maths", minutes: 10, pool: POOL, wrong, includeWrong: false, topics: [], ranked: rankTopics(POOL, new Map()) });
    expect(off.items.some((x) => x.again)).toBe(false);
  });
  it("always has one question, even a long one", () => {
    const b = buildShortTest({ kind: "english", minutes: 10, pool: [fake("long", "x", 20)], wrong: [], includeWrong: false, topics: [], ranked: [{ id: "x", name: "X", misses: 0 }] });
    expect(b.items.length).toBe(1);
  });
  it("is the same for the same seed and changes with another", () => {
    const go = (seed: number) => buildShortTest({ kind: "maths", minutes: 20, pool: POOL, wrong: [], includeWrong: false, topics: [], ranked: rankTopics(POOL, new Map()), seed }).items.map((x) => x.key).join();
    expect(go(1)).toBe(go(1));
    expect(go(1)).not.toBe(go(2));
  });
  it("writes the plain summary line", () => {
    expect(testLine("maths", { items: [POOL[0]!, POOL[1]!].map((x) => ({ ...x, again: false })), seconds: 210, cost: 3 })).toBe("2 questions · 3 marks · about 4 minutes");
  });
});

describe("the pools only use questions that already exist", () => {
  it("maths: the open practice bank, no calculator, never checkpoint or recheck questions", () => {
    for (const track of ["sec1", "sec3"] as const) {
      const p = poolFor("maths", track);
      expect(p.length).toBeGreaterThan(100);
      for (const it of p) { const q = it.q as BankQuestion; expect(PROTECTED_KEYS.has(q.key)).toBe(false); expect(q.calc).toBe(false); expect(q.bank).toBe("practice"); if (track === "sec1") expect(q.level).toBe(1); }
    }
  });
  it("English: cloze only, never protected pools", () => {
    const p = poolFor("english", "sec1");
    expect(p.length).toBeGreaterThan(0);
    for (const it of p) { const q = it.q as EnglishQuestion; expect(q.question_type).toMatch(/cloze/); expect(NEVER_POOLS).not.toContain(q.exposure_pool); }
  });
  it("GAT: 3 by 3 grids from the generator", () => {
    expect(gatGrids().length).toBeGreaterThan(40);
    expect(poolFor("gat", "sec1").every((x) => isGrid(x.q as never))).toBe(true);
  });
  it("finds the ones you got wrong in the last mock, for every part", () => {
    for (const kind of PART_KINDS) {
      const w = wrongFor(kind, "sec1", sampleRun(kind), []);
      const pool = new Set(poolFor(kind, "sec1").map((x) => x.topic));
      if (kind !== "english") expect(w.length, kind).toBeGreaterThan(0);
      expect(w.every((x) => pool.has(x.topic)), kind).toBe(true);
    }
  });
  it("counts misses per topic from the tapped reasons", () => {
    const pool = poolFor("maths", "sec1"), m = missesFor("maths", pool, sampleTaps(20000), undefined, 20000);
    expect([...m.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(3);
    expect(rankTopics(pool, m)[0]!.name).toMatch(/Percentage|Numbers|Ratio/);
  });
  it("marks a built test: right answers get every mark", () => {
    for (const kind of PART_KINDS) {
      const pool = poolFor(kind, "sec1");
      const items = asTest(kind, buildShortTest({ kind, minutes: 10, pool, wrong: [], includeWrong: false, topics: [], ranked: rankTopics(pool, new Map()) }).items);
      const m = markTest(items, Object.fromEntries(items.map((t) => [t.key, answerFor(t, true)])));
      if (kind !== "english") expect(m.got, kind).toBe(m.max);
      expect(m.max, kind).toBeGreaterThan(0);
      const none = markTest(items, {});
      expect(none.got).toBe(0);
      expect(none.wrongKeys.length).toBe(items.length);
    }
  });
});
