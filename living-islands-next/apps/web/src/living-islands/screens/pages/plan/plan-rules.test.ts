import { describe, expect, it } from "vitest";

import { DEFAULT_DAYS, englishDays, fmtMins, planPace, planRange, planToday, planWeek, weekChips, whereYouAre, type PlanInput } from "./plan-rules";

/* The prototype's sample student: island 3 (N3) lesson 4, E1 lesson 2, 5 study days, April 2027. */
const base: PlanInput = {
  island: 2, lessonsDone: 3, englishModule: 1, englishLesson: 2, gatDailyDone: false, gatDailyGot: 0,
  days: DEFAULT_DAYS[5], mix: "balanced", test: "April 2027", home: "normal", currentLessonState: "practice_completed",
  reviewed: false, mixedDone: false, recheckLessons: [0, 1], finalCheckOpen: false, readiness: { state: "none" },
};

/* Counted from the app's one sample "today", Tuesday 3 November 2026 (QA T2-20; the prototype used Friday 23 October). */
describe("plan rules", () => {
  const p = planPace(base), w = planWeek(base, p);
  it("pace and the time line", () => {
    expect(p.test.weeks).toBe(23);
    expect([p.perWeek, p.planned, p.tight]).toEqual([5, 5, false]);
    expect([p.l1Done, p.l2Done, p.reviewFrom]).toEqual(["mid January", "mid March", "late March"]);
  });
  it("the week", () => {
    expect(w.days.map((d) => d.kind)).toEqual(["past", "today", "next", "next", "next", "rest", "rest"]);
    expect(planRange(w.next[0], w.next[1])).toBe("N4 lessons 1 to 3, the N4 checkpoint, N5 lesson 1");
    const { chips, mins } = weekChips(base, p, w);
    expect([fmtMins(mins[0]), fmtMins(mins[1]), fmtMins(mins[2])]).toEqual(["1 h 40 min", "40 min", "10 min"]);
    expect(chips[0]!.map((c) => c.code ?? c.text)).toEqual(["✓ Review", "✓ N3 · L3", "✓ Today's 5"]);
    expect(chips[1]!.map((c) => c.kind)).toEqual(["rv", "lesson", "rc", "en", "pt5"]);
    expect(chips[3]!.find((c) => c.kind === "en")?.code).toBe("E1 · L3");
  });
  it("today's list", () => {
    const t = planToday(base, p, w)!;
    expect(t.map((x) => x.title)).toEqual(["Review", "Recheck lessons 1 and 2", "Increasing or decreasing a quantity by a given percentage, including the concept of percentage point", "Word class and word family", "Today's 5"]);
    expect(t[2]!.act).toEqual({ kind: "go", label: "Practise again", style: "s", target: "retry:n3:3" });
  });
  it("English days spread out, and where you are", () => {
    expect(englishDays(DEFAULT_DAYS[5], "balanced")).toEqual([1, 3]);
    expect(englishDays(DEFAULT_DAYS[5], "english")).toEqual([0, 2, 4]);
    expect(whereYouAre(base)).toBe("Island 3, lesson 4");
  });
});
