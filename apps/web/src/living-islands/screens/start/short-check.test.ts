import { describe, expect, it } from "vitest";

import { emptyAnswers, topicLabel } from "./readiness-data";
import { FIRST_FORM, sampleVals } from "./readiness-sample";
import {
  SAMPLE_SHORT_RIGHT, SHORT_FORM, SHORT_PICKS, aboutMinutes, buildShortForm, isStillSaved, sampleShortAnswers, scoreShort, shortMinutes,
} from "./short-check";
import { shortCheckStore } from "./short-check-store";

const strand = (g: string) => (topicLabel(g).code[0] ?? "")!;
/** Answers that get exactly the questions in `right` correct (others wrong). */
const answersFor = (right: number[]) => SHORT_FORM.items.map((q, k) => sampleVals(q, right.includes(k)));
/** The indexes of a set of questions worth exactly `marks` (greedy from the start). */
function rightFor(marks: number): number[] {
  // find a subset of SHORT_FORM worth exactly `marks` (small search)
  const m = SHORT_FORM.items.map((q) => q.marks);
  const n = m.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    let s = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) s += m[i]!;
    if (s === marks) return [...Array(n).keys()].filter((i) => mask & (1 << i));
  }
  throw new Error(`no subset worth ${marks}`);
}

describe("the short form", () => {
  it("has 12 to 15 questions, all from the first check, no repeats", () => {
    expect(SHORT_FORM.items.length).toBeGreaterThanOrEqual(12);
    expect(SHORT_FORM.items.length).toBeLessThanOrEqual(15);
    expect(new Set(SHORT_PICKS).size).toBe(SHORT_PICKS.length);
    for (const q of SHORT_FORM.items) expect(FIRST_FORM.items).toContain(q);
  });
  it("spreads across topics: one question per topic group, both levels, every strand", () => {
    const groups = SHORT_FORM.items.map((q) => q.group);
    expect(new Set(groups).size).toBe(groups.length);
    const l1 = SHORT_FORM.items.filter((q) => topicLabel(q.group).level === 1).length;
    const l2 = SHORT_FORM.items.length - l1;
    expect(l1).toBeGreaterThanOrEqual(5);
    expect(l2).toBeGreaterThanOrEqual(4);
    expect(l1).toBeGreaterThanOrEqual(l2);
    const strands = new Set(groups.map(strand));
    expect([...strands].sort()).toEqual(["G", "N", "S"]);
  });
  it("goes from easy to harder: Level 1 before Level 2, fewer marks first within a level", () => {
    const it = SHORT_FORM.items;
    for (let k = 1; k < it.length; k++) {
      const a = it[k - 1]!, b = it[k]!, la = topicLabel(a.group).level, lb = topicLabel(b.group).level;
      expect(la <= lb).toBe(true);
      if (la === lb) expect(a.marks <= b.marks).toBe(true);
    }
    expect(it[0]!.marks).toBe(2);
    expect(Math.max(...it.map((q) => q.marks))).toBe(it[it.length - 1]!.marks);
  });
  it("needs no calculator", () => {
    expect(SHORT_FORM.items.every((q) => !q.calc)).toBe(true);
  });
  it("takes about 15 minutes at the full check's pace", () => {
    const m = shortMinutes(SHORT_FORM);
    expect(m).toBeGreaterThanOrEqual(13);
    expect(m).toBeLessThanOrEqual(17);
    expect(SHORT_FORM.minutes).toBe(15);
    expect(shortMinutes(FIRST_FORM)).toBe(FIRST_FORM.minutes);
    expect(aboutMinutes(16)).toBe(15);
    expect(aboutMinutes(18)).toBe(20);
    expect(aboutMinutes(1)).toBe(5);
  });
  it("is the same form every time", () => {
    expect(buildShortForm().items.map((q) => q.key)).toEqual(SHORT_FORM.items.map((q) => q.key));
  });
});

describe("the rough band", () => {
  const max = SHORT_FORM.items.reduce((a, q) => a + q.marks, 0);
  it("nothing answered is Getting started, everything right is Ahead", () => {
    const none = scoreShort(emptyAnswers(SHORT_FORM));
    expect(none).toMatchObject({ band: "getting_started", got: 0, max, answered: 0, total: SHORT_FORM.items.length });
    const all = scoreShort(answersFor([...SHORT_FORM.items.keys()]));
    expect(all).toMatchObject({ band: "ahead", got: max, pct: 100, answered: SHORT_FORM.items.length });
  });
  it("wrong answers count as answered but earn nothing", () => {
    const r = scoreShort(answersFor([]));
    expect(r.answered).toBe(SHORT_FORM.items.length);
    expect(r.got).toBe(0);
  });
  it("switches band at 50% and 80% of the marks", () => {
    const half = max / 2, eighty = Math.ceil(max * 0.8);
    expect(scoreShort(answersFor(rightFor(half - 1))).band).toBe("getting_started");
    expect(scoreShort(answersFor(rightFor(half))).band).toBe("on_track");
    expect(scoreShort(answersFor(rightFor(eighty - 1))).band).toBe("on_track");
    expect(scoreShort(answersFor(rightFor(eighty))).band).toBe("ahead");
  });
  it("the sample child is On track", () => {
    const r = scoreShort(sampleShortAnswers());
    expect(r.band).toBe("on_track");
    expect(r.got).toBe(SAMPLE_SHORT_RIGHT.reduce((a, k) => a + SHORT_FORM.items[k]!.marks, 0));
  });
});

describe("saved before sign-up", () => {
  it("keeps answers for 24 hours", () => {
    const t = 1_000_000;
    expect(isStillSaved(t, t + 23.9 * 3600_000)).toBe(true);
    expect(isStillSaved(t, t + 24 * 3600_000)).toBe(false);
  });
  it("shows nothing until unlock, then the band; the full check retires it", () => {
    shortCheckStore.reset();
    shortCheckStore.save(sampleShortAnswers(), 0);
    expect(shortCheckStore.get().result).toBeNull();
    expect(shortCheckStore.saved(3600_000)).not.toBeNull();
    expect(shortCheckStore.saved(25 * 3600_000)).toBeNull();
    const r = shortCheckStore.unlock(scoreShort, 3600_000);
    expect(r?.band).toBe("on_track");
    shortCheckStore.fullCheckDone();
    expect(shortCheckStore.get().fullDone).toBe(true);
    shortCheckStore.reset();
  });
});
