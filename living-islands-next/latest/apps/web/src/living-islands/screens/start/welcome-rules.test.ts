import { describe, expect, it } from "vitest";

import course from "../../content/sample-course.json";
import english from "../../content/english-course.json";
import type { UpNext } from "../../types";
import { DAY_COUNTS, MIX_ORDER, englishDays, patternDays, planPace, planToday, planWeek } from "../pages/plan/plan-rules";
import { PATTERN_RIGHT } from "./welcome-try-pattern";
import TRY from "./welcome-try.json";
import { CHECK_PARTS, partEndedAt, partOf, partStarts } from "./readiness-parts";
import { FIRST_FORM } from "./readiness-data";
import { checkStatus } from "./readiness-store";
import { newCheckRun } from "./check-flow";
import { SAFE, countdownLine, daysLine, firstStep, freshPlanInput, mixFor, planFromWelcome, startUpNext, type HomeStart } from "./welcome-rules";

describe("the readiness check in parts", () => {
  const n = FIRST_FORM.items.length;
  it("6 parts of 6 or 7 questions that cover all 38", () => {
    const s = partStarts(n), sizes = s.map((x, i) => (s[i + 1] ?? n) - x);
    expect(sizes).toEqual([7, 7, 6, 6, 6, 6]);
    expect(sizes.reduce((a, b) => a + b)).toBe(38);
    expect([partOf(0, n), partOf(6, n), partOf(7, n), partOf(37, n)]).toEqual([1, 1, 2, CHECK_PARTS]);
    expect([partEndedAt(0, n), partEndedAt(6, n), partEndedAt(7, n), partEndedAt(14, n)]).toEqual([0, 0, 1, 2]);
  });
});

describe("answers", () => {
  it("skipping everything gives Balanced, 5 days and April 2027 as the guess", () => {
    const p = planFromWelcome(SAFE);
    expect([p.mix, p.days.filter(Boolean).length, p.set]).toEqual(["balanced", 5, true]);
    expect(countdownLine(SAFE.testMonth)).toContain("April 2027");
  });
  it("the countdown is the real number of days for Indonesia, and weeks for another country", () => {
    expect(countdownLine("April 2027")).toContain("151 days");
    expect(countdownLine("April 2027", false)).not.toContain("3 April");
  });
  it("the line under the days is the Plan page's own pace", () => {
    for (const d of DAY_COUNTS) for (const m of MIX_ORDER) expect(daysLine(d, m, "April 2027")).toContain(`about ${planPace(freshPlanInput(d, m, "April 2027")).perDay} maths`);
  });
  it("patterns gives two pattern lessons a week, away from English days when it can", () => {
    for (const d of DAY_COUNTS) {
      const x = freshPlanInput(d, mixFor("patterns"), "April 2027"), pt = patternDays(x.days, x.mix), en = englishDays(x.days, x.mix);
      expect(pt).toHaveLength(2);
      if (d >= 4) expect(pt.some((k) => en.includes(k))).toBe(false);
    }
    expect(patternDays([true, true, true, true, true, true, true], "balanced")).toEqual([]);
  });
  it("a new student's first day has no review, recheck or Practise again", () => {
    const x = freshPlanInput(5, "balanced", "April 2027"), p = planPace(x), t = planToday(x, p, planWeek(x, p))!;
    expect(t.some((k) => /review|recheck/i.test(k.title))).toBe(false);
    expect(t.some((k) => k.act?.kind === "go" && k.act.target === "lesson:n1:0")).toBe(true);
  });
});

describe("the first card on Home", () => {
  const up: UpNext = { eyebrow: "", title: "Island 1", detail: "", primary: { label: "Continue", target: "lesson" }, secondary: { label: "See quests", target: "quests" } };
  const none = checkStatus({ run: null, later: false });
  const home = (s: Partial<HomeStart>) => startUpNext(up, { seenTest: false, island: 0, lessonsDone: 0, check: none, ...s });
  it("follows how ready the student feels, and matches the last welcome button", () => {
    for (const feel of ["new", "papers"] as const) expect(home({ feel }).primary.target).toBe(firstStep(feel).target);
    for (const feel of ["tried", "unsure", undefined] as const) expect(home({ feel })).toBe(up);
    expect(home({ feel: "new", seenTest: true })).toBe(up);
  });
  it("puts the check first after lesson 1, then second once it is closed, until it is done", () => {
    expect(home({ lessonsDone: 1 }).primary).toEqual({ label: "Start part 1", target: "readiness" });
    expect(home({ lessonsDone: 1 }).secondary).toEqual({ label: "Go to lesson 2", target: "lesson" });
    const part2 = checkStatus({ run: { ...newCheckRun("first"), started: true, n: 7, part: 1 }, later: true });
    const later = home({ lessonsDone: 1, check: part2 });
    expect([later.primary.target, later.secondary]).toEqual(["lesson", { label: "Starting point: part 2 of 6", target: "readiness" }]);
    expect(home({ island: 3, lessonsDone: 0, check: part2 }).secondary?.target).toBe("readiness");
    expect(home({ lessonsDone: 1, check: { ...part2, state: "done" } })).toBe(up);
  });
});

describe("Try one uses real questions", () => {
  it("the copies match the course", () => {
    expect(TRY.maths).toEqual((course as unknown as { questions: Record<string, unknown> }).questions[TRY.maths.key]);
    const all = Object.values((english as unknown as { questions: Record<string, { stable_key: string; parts: unknown }> }).questions);
    expect(TRY.english.parts).toEqual(all.find((q) => q.stable_key === TRY.english.stable_key)!.parts);
  });
  it("the puzzle has 4 choices and a right one", () => { expect(PATTERN_RIGHT).toBeGreaterThanOrEqual(0); expect(PATTERN_RIGHT).toBeLessThan(4); });
});
