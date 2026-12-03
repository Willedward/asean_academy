import { describe, expect, it } from "vitest";

import { ISLANDS } from "../../../course";
import { DEFAULT_DAYS, englishDays, fmtMins, planPace, planRange, planSeq, planToday, planWeek, todayIndex, weekChips, weekDates, whereYouAre, type PlanInput, type PlanLive } from "./plan-rules";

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

describe("a real learner's plan", () => {
  /* Friday 4 December 2026; practised on Tuesday and Wednesday */
  const live = (over: Partial<PlanLive> = {}): PlanLive => ({ today: new Date(2026, 11, 4), order: ISLANDS.map((_, i) => i), reviewDue: 0, practised: [false, true, true, false, false, false, false], ...over });
  const input = (over: Partial<PlanInput> = {}): PlanInput => ({
    island: 1, lessonsDone: 1, englishModule: 1, englishLesson: 2, gatDailyDone: false, gatDailyGot: 0,
    days: [true, true, true, true, true, false, false], mix: "balanced", test: "April 2027", home: "normal", currentLessonState: "not_started",
    reviewed: false, mixedDone: false, recheckLessons: null, finalCheckOpen: false, readiness: { state: "none" }, live: live(), ...over,
  });
  const text = (x: PlanInput) => { const p = planPace(x), w = planWeek(x, p); return JSON.stringify([planToday(x, p, w), weekChips(x, p, w).chips]); };

  it("counts from the server's day, not the sample's 3 November", () => {
    expect(todayIndex(input())).toBe(4);
    expect(planPace(input()).test.days).toBe(127);
    expect(weekDates(live().today).map((d) => d.getDate())).toEqual([30, 1, 2, 3, 4, 5, 6]);
  });
  it("ticks off only days the server recorded, and never guesses which lessons were done", () => {
    const x = input(), p = planPace(x), w = planWeek(x, p);
    expect(w.days.map((d) => d.kind)).toEqual(["missed", "past", "past", "missed", "today", "rest", "rest"]);
    expect(weekChips(x, p, w).chips[1]).toEqual([{ kind: "rv", ok: true, text: "✓ Practised" }]);
  });
  it("only plans things the app has", () => {
    expect(text(input({ live: live({ reviewDue: 3 }) }))).not.toMatch(/Today's 5|puzzle|Recheck|Mixed review|XP/);
  });
  it("puts review first only when questions are due", () => {
    const first = (due: number) => { const x = input({ live: live({ reviewDue: due }) }), p = planPace(x); return planToday(x, p, planWeek(x, p))![0]!; };
    expect(first(0).title).not.toBe("Review");
    expect(first(12)).toMatchObject({ title: "Review", done: false, sub: expect.stringContaining("5 questions") });
  });
  it("follows the order the course opens islands, with done ones behind the learner", () => {
    const g2 = ISLANDS.findIndex((i) => i.key === "l2g2"), s2 = ISLANDS.findIndex((i) => i.key === "l2s2"), n2 = ISLANDS.findIndex((i) => i.key === "l2n2");
    const x = input({ island: s2, lessonsDone: ISLANDS[s2]!.lessons.length - 1, live: live({ order: [g2, s2, n2] }) }), p = planPace(x);
    expect(p.pos).toBe(ISLANDS[g2]!.lessons.length + 1 + x.lessonsDone);
    const seq = planSeq(x.live!.order);
    expect(seq.slice(p.pos, p.pos + 3).map((s) => `${s.t}:${s.i}`)).toEqual([`lesson:${s2}`, `cp:${s2}`, `lesson:${n2}`]);
  });
  it("has nothing left when every island the learner is enrolled in is done", () => {
    const x = input({ island: 10, live: live({ order: [0, 1] }) });
    expect(planPace(x).rem).toBe(0);
  });
});
