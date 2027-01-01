import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_TEST_MONTH, MONTHS, SAMPLE_TODAY_DATE, TEST_MONTHS, dayOf, daysToTest, now, resetToday, setToday, testDayFor, today } from "./dates";
import * as student from "../student-store";
import { MONTHS as PLAN_MONTHS, PLAN_TODAY, TEST_OPTIONS } from "../screens/pages/plan/plan-rules";
import { SAMPLE_TODAY } from "../screens/review/spaced-ladder";
import { secondsLeft, deadlineFor } from "./countdown";
import { MOE, isoDay } from "../screens/application/application-rules";

afterEach(() => resetToday());

describe("one today (audit F-05)", () => {
  it("is the sample Tuesday, 3 November 2026, by default", () => {
    expect(today()).toEqual(new Date(2026, 10, 3));
    expect(today().getDay()).toBe(2);
  });
  it("hands out copies, so nobody can change it", () => {
    today().setFullYear(1999);
    expect(today().getFullYear()).toBe(2026);
  });
  it("can be set (the server's date in the app), keeping only the date", () => {
    setToday(new Date(2027, 0, 15, 18, 30));
    expect(today()).toEqual(new Date(2027, 0, 15));
    expect(daysToTest("April 2027")).toBe(78);
  });
  it("now() is the time right now, on today's date", () => {
    const t = now();
    expect([t.getFullYear(), t.getMonth(), t.getDate()]).toEqual([2026, 10, 3]);
  });
});

describe("one source for dates (audit F-21)", () => {
  it("student-store, the plan rules and the Try again ladder all read lib/dates", () => {
    expect(student.SAMPLE_TODAY_DATE).toBe(SAMPLE_TODAY_DATE);
    expect(student.TEST_MONTHS).toBe(TEST_MONTHS);
    expect(student.daysToTest).toBe(daysToTest);
    expect(PLAN_MONTHS).toBe(MONTHS);
    expect(TEST_OPTIONS).toBe(TEST_MONTHS);
    expect(PLAN_TODAY).toBe(SAMPLE_TODAY_DATE);
    expect(SAMPLE_TODAY).toBe(dayOf(SAMPLE_TODAY_DATE));
  });
  it("dayOf counts calendar days", () => {
    expect(dayOf(new Date(2026, 10, 4)) - dayOf(new Date(2026, 10, 3))).toBe(1);
    expect(dayOf(new Date(1970, 0, 1))).toBe(0);
  });
  it("April 2027 counts to 3 April (MOE's planned date), other months to the 10th, anything else to April 2027", () => {
    expect(testDayFor("May 2027")).toEqual(new Date(2027, 4, 10));
    expect(testDayFor("Not sure yet")).toEqual(testDayFor(DEFAULT_TEST_MONTH));
    expect(daysToTest("April 2027", SAMPLE_TODAY_DATE)).toBe(151);
    expect(isoDay(testDayFor("April 2027"))).toBe(MOE.test1);
  });
});

describe("countdowns from a deadline (audit F-14)", () => {
  it("rounds the seconds left up and never goes below 0", () => {
    const d = deadlineFor(60, 1_000_000);
    expect(secondsLeft(d, 1_000_000)).toBe(60);
    expect(secondsLeft(d, 1_000_001)).toBe(60);
    expect(secondsLeft(d, 1_001_000)).toBe(59);
    expect(secondsLeft(d, 1_059_999)).toBe(1);
    expect(secondsLeft(d, 1_060_000)).toBe(0);
    expect(secondsLeft(d, 2_000_000)).toBe(0);
  });
  it("a tab asleep for 10 minutes still ends on time", () => {
    const d = deadlineFor(300, 0);
    expect(secondsLeft(d, 10 * 60 * 1000)).toBe(0);
  });
});
