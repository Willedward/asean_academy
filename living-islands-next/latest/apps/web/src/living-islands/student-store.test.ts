import { describe, expect, it } from "vitest";

import { practiceCount } from "./content/sample-course";
import { SAMPLE_PROFILE, daysToTest, nextBackLine, playerFor, questsDone, questsWith, rankFor, studentStore, testDayFor } from "./student-store";

describe("student store", () => {
  it("Me > Settings keeps the display name (not a blank one) and the reminder and Holiday pause switches", () => {
    studentStore.setName("  Budi   Santoso ");
    expect(studentStore.get().profile).toMatchObject({ fullName: "Budi Santoso", firstName: "Budi" });
    studentStore.setName("   ");
    expect(studentStore.get().profile.fullName).toBe("Budi Santoso");
    studentStore.setSwitch("holidayPause", true); studentStore.setSwitch("reminder", false);
    expect(studentStore.get().profile).toMatchObject({ holidayPause: true, reminder: false });
    studentStore.reset();
    expect(studentStore.get().profile.fullName).toBe(SAMPLE_PROFILE.fullName);
  });
  it("the test day is 3 April for April 2027 (else the 10th), and Plan and Try again count the same days", () => {
    expect(testDayFor("April 2027")).toEqual(new Date(2027, 3, 3));
    expect(testDayFor("Not sure yet")).toEqual(new Date(2027, 3, 3));
    expect(daysToTest("April 2027", new Date(2026, 10, 3))).toBe(151);
    expect(daysToTest("March 2027", new Date(2026, 10, 3))).toBe(127);
  });
  it("ranks follow the level", () => {
    expect(rankFor(1)).toBe("Applicant");
    expect(rankFor(7)).toBe("Test-taker");
    expect(rankFor(10)).toBe("Shortlisted");
  });
  it("the sample student keeps his numbers and adds this session's XP to both totals", () => {
    const p = playerFor(SAMPLE_PROFILE, { xpGained: 45 });
    expect(p.displayName).toBe("Dimas Saputra");
    expect(p.intake).toBe("Sec 1 entry");
    expect(p.xpTotal).toBe(1285);
    expect(p.xpThisWeek).toBe(395);
  });
  it("a new student starts fresh, with the name and track from sign-up", () => {
    studentStore.start({ firstName: " Ayu ", hornbillName: "Kiki", track: "sec3", testMonth: "March 2027" });
    const s = studentStore.get();
    expect(s.profile).toMatchObject({ firstName: "Ayu", hornbillName: "Kiki", track: "sec3", testMonth: "March 2027", fresh: true });
    const p = playerFor(s.profile, { level: 1 });
    expect(p).toMatchObject({ displayName: "Ayu", intake: "Sec 3 entry", level: 1, rankTitle: "Applicant", xpTotal: 0, bestStreakDays: 0 });
    studentStore.reset();
    expect(studentStore.get().profile.firstName).toBe("Dimas");
  });
  it("the plan is kept until a new student starts", () => {
    studentStore.setPlan({ days: [true, true, true, false, false, false, false], mix: "balanced", set: true });
    expect(studentStore.get().plan?.set).toBe(true);
    studentStore.start({ firstName: "Budi", hornbillName: "", track: "sec1", testMonth: "April 2027" });
    expect(studentStore.get().plan).toBeNull();
    expect(studentStore.get().profile.hornbillName).toBe("Enggi");
    studentStore.reset();
  });
  it("quests count today's work", () => {
    const base = [{ title: "Answer 5 questions", got: 4, need: 5, target: "lesson" }, { title: "Finish a lesson section", got: 0, need: 1, target: "lesson" }, { title: "Clear 2 Try again questions", got: 2, need: 2, target: "review" }];
    expect(questsDone(base)).toBe(1);
    const q = questsWith(base, { answered: 9, firstTry: 3, lessons: 1, cleared: 0 });
    expect(q.map((x) => x.got)).toEqual([5, 1, 2]);
    expect(questsDone(q)).toBe(3);
  });
  it("says when the next Try again question comes back, never a fixed weekday (QA T2-10)", () => {
    expect(nextBackLine({ due: 0, scheduled: 3, next: "tomorrow" })).toBe("The next question comes back tomorrow.");
    expect(nextBackLine({ due: 0, scheduled: 3, next: "in 3 days" })).toBe("The next question comes back in 3 days.");
    expect(nextBackLine(null)).not.toMatch(/day\b|Saturday/);
  });
  it("one practice paper length for the lesson, today's plan and Me > Progress (QA T2-12)", () => {
    expect(practiceCount(0, 0)).toBeGreaterThanOrEqual(3);
    expect(practiceCount(15, 0)).toBeNull();
  });
});
