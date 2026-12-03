import { describe, expect, it } from "vitest";

import { masteryFromState } from "../lib/mastery";
import type { LearningHome, LiveIsland } from "./maths-map";
import {
  daysBetween, mathsDataFromApi, monthOf, nextDueLine, planTodayFromApi, streakFromDays, testMonthFromApi,
  testMonthToApi, weekFromDays, type ApiProgress,
} from "./progress";

const lesson = (key: string, over = {}) => ({ key, title: key, href: `/lessons/${key}`, done: false, unlocked: true, unlockReason: null, available: true, ...over });
const n1: LiveIsland = {
  index: 0, key: "n1", enrolled: true, courseKey: "g3-sec1-math", unitKey: "g3-sec1-n1", courseOrder: 0, lessonsDone: 1, done: false,
  lessons: [lesson("n1-lesson-01", { done: true }), lesson("n1-lesson-02")],
  checkpoint: { questions: 8, state: "locked", sessionId: null },
};
const islands: LiveIsland[] = [n1];

const lessonRow = (lesson_key: string, position: number, state: ApiProgress["lessons"][number]["state"], over = {}) => ({
  lesson_key, lesson_title: `Lesson ${position}`, position, state, course_key: "g3-sec1-math", unlocked: true, checkpoint_passed: false,
  question_count: 9, resolved_count: 9, correct_count: 8, gave_up_count: 1, retry_question_count: 2, eventual_correct_percentage: 88.9,
  last_session_id: null, unlock_reason: null, updated_at: null, ...over,
});
const progress = {
  learner_id: "l1", course_key: "g3-sec1-math", courses: [], proficiency_threshold: 80, checkpoint_required_for_mastery: true,
  next_retry_due_at: null, scheduled_retry_count: 3,
  lessons: [lessonRow("n1-lesson-01", 1, "proficient"), lessonRow("n1-lesson-02", 2, "practice_completed", { resolved_count: 4, correct_count: 2 })],
  checkpoints: [{ course_key: "g3-sec1-math", unit_key: "g3-sec1-n1", state: "available", available: true, passing_percentage: 80, question_count: 8, last_percentage: 62.5, last_session_id: "s1" }],
} as unknown as ApiProgress;
const home = (over: Partial<LearningHome> = {}) => ({
  unresolved_retry_count: 2, scheduled_retry_count: 3, next_retry_due_at: "2026-12-04T03:00:00Z",
  clock: { server_time: "2026-12-03T02:00:00Z", timezone: "Asia/Jakarta", local_date: "2026-12-03", week_start: "2026-11-30", policy_key: null },
  next_action: { type: "retry_practice", title: "Practise lesson 2 again", description: "One more round.", href: "/practice/x", lesson_key: "n1-lesson-02", unit_key: "g3-sec1-n1" },
  ...over,
}) as unknown as LearningHome;

describe("mathsDataFromApi", () => {
  const d = mathsDataFromApi(progress, home(), islands, { island: 0, lessonsDone: 1, done: [] });

  it("uses the learner's own lesson rows and keeps unenrolled islands locked", () => {
    expect(d.first).toBe(false);
    expect(d.lessons.filter((l) => l.island === 0).map((l) => [l.state, l.pct, l.retry])).toEqual([["proficient", 89, 2], ["practice_completed", 89, 2]]);
    const n2 = d.lessons.filter((l) => l.island === 1);
    expect(n2.length).toBeGreaterThan(0);
    expect(n2.every((l) => l.state === "not_started" && !l.unlocked)).toBe(true);
  });
  it("has a checkpoint row for every island, with the last score", () => {
    expect(d.checkpoints).toHaveLength(19);
    expect(d.checkpoints[0]).toEqual({ island: 0, state: "available", questionCount: 8, lastPct: 63, hasQuestions: true });
    expect(d.checkpoints[5]!.state).toBe("locked");
  });
  it("takes reviews and the next step from the learning home", () => {
    expect(d).toMatchObject({ retryTotal: 2, scheduled: 3, nextDue: "tomorrow" });
    expect(d.next).toEqual({ type: "retry_practice", title: "Practise lesson 2 again", description: "One more round.", island: 0, k: 1 });
  });
  it("maps resume and pending-content actions, and falls back when a lesson cannot be placed", () => {
    const resume = mathsDataFromApi(progress, home({ next_action: { type: "resume_practice", title: "t", description: "d", href: "/p", lesson_key: "n1-lesson-01", unit_key: null } as LearningHome["next_action"] }), islands, { island: 0, lessonsDone: 1 });
    expect(resume.next).toMatchObject({ type: "continue_lesson", k: 0 });
    const lost = mathsDataFromApi(progress, home({ next_action: { type: "start_lesson", title: "t", description: "d", href: "/p", lesson_key: "x-lesson-99", unit_key: null } as LearningHome["next_action"] }), islands, { island: 0, lessonsDone: 1 });
    expect(lost.next.type).toBe("course_complete");
  });
  it("is 'first' for a learner who has started nothing", () => {
    const fresh = { ...progress, lessons: progress.lessons.map((l) => ({ ...l, state: "not_started" as const })) };
    expect(mathsDataFromApi(fresh, home(), islands, { island: 0, lessonsDone: 0 }).first).toBe(true);
  });
});

describe("dates", () => {
  it("counts days and words for the next review in the pilot timezone", () => {
    expect(daysBetween("2026-12-03", "2026-12-05")).toBe(2);
    /* 17:30 UTC on the 3rd is 00:30 on the 4th in Jakarta */
    expect(nextDueLine("2026-12-03T17:30:00Z", "2026-12-03", "Asia/Jakarta")).toBe("tomorrow");
    expect(nextDueLine("2026-12-02T01:00:00Z", "2026-12-03", "Asia/Jakarta")).toBe("today");
    expect(nextDueLine("2026-12-10T01:00:00Z", "2026-12-03", "Asia/Jakarta")).toBe("in 7 days");
    expect(nextDueLine(null, "2026-12-03", "Asia/Jakarta")).toBeNull();
  });
  it("builds this week from practice days, Monday first", () => {
    /* 3 Dec 2026 is a Thursday */
    expect(weekFromDays("2026-12-03", new Set(["2026-11-30", "2026-12-02"]))).toEqual(["done", "missed", "done", "today", "later", "later", "later"]);
    expect(weekFromDays("2026-12-03", new Set(["2026-12-03"]))[3]).toBe("done");
  });
  it("describes the month and the streak", () => {
    expect(monthOf("2026-12-03")).toEqual({ name: "December", days: 31, lead: 1, today: 3, year: 2026, month: 12 });
    expect(streakFromDays("2026-12-03", new Set(["2026-12-01", "2026-12-02"]))).toBe(2);
    expect(streakFromDays("2026-12-03", new Set(["2026-12-02", "2026-12-03"]))).toBe(2);
    expect(streakFromDays("2026-12-03", new Set(["2026-11-30"]))).toBe(0);
  });
});

describe("preferences", () => {
  it("translates the test month both ways", () => {
    expect(testMonthFromApi("2027-04")).toBe("April 2027");
    expect(testMonthFromApi("unsure")).toBe("Not sure yet");
    expect(testMonthFromApi(null)).toBeNull();
    expect(testMonthToApi("March 2027")).toBe("2027-03");
    expect(testMonthToApi("Not sure yet")).toBe("unsure");
    expect(() => testMonthToApi("Someday")).toThrow();
  });
});

describe("plan and progress words", () => {
  const d = mathsDataFromApi(progress, home(), islands, { island: 0, lessonsDone: 1 });
  it("works out today's state for the plan", () => {
    expect(planTodayFromApi(d, "2026-12-03", new Set(["2026-12-02"]))).toEqual({ home: "normal", currentLessonState: "practice_completed" });
    expect(planTodayFromApi(d, "2026-12-03", new Set(["2026-11-20"])).home).toBe("back");
    /* a lesson opened but nothing practised yet is not "away" */
    expect(planTodayFromApi(d, "2026-12-03", new Set()).home).toBe("normal");
    expect(planTodayFromApi({ ...d, retryTotal: 0 }, "2026-12-03", new Set(["2026-12-03"])).home).toBe("done");
    expect(planTodayFromApi({ ...d, first: true }, "2026-12-03", new Set()).home).toBe("first");
  });
  it("maps lesson states to the three words", () => {
    expect(["not_started", "in_progress", "practice_completed", "proficient", "mastered"].map((s) => masteryFromState(s as never).level)).toEqual([0, 1, 1, 3, 4]);
  });
});
