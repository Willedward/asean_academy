import { afterEach, describe, expect, it } from "vitest";

import { nextBackLine, studentStore, tryAgainCounts } from "../student-store";

afterEach(() => studentStore.reset());

describe("Try again counts (audit F-04)", () => {
  it("due today", () => {
    expect(tryAgainCounts(3, [1, 3])).toEqual({ due: 3, scheduled: 5, next: "today" });
  });
  it("nothing due: the soonest one coming back", () => {
    expect(tryAgainCounts(0, [7, 3, 16])).toEqual({ due: 0, scheduled: 3, next: "in 3 days" });
    expect(tryAgainCounts(0, [1])).toMatchObject({ next: "tomorrow" });
    expect(nextBackLine(tryAgainCounts(0, [1]))).toBe("The next question comes back tomorrow.");
  });
  it("nothing waiting at all", () => {
    expect(tryAgainCounts(0, [])).toEqual({ due: 0, scheduled: 0, next: null });
    expect(nextBackLine(null)).toBe("New questions come back here after your next lesson.");
  });
  it("the student store no longer keeps a copy", () => {
    expect("tryAgain" in studentStore.get()).toBe(false);
  });
});

describe("store selectors (audit F-12)", () => {
  it("a toast leaves the profile object as it was, so a profile selector sees no change", () => {
    const before = studentStore.get().profile;
    studentStore.toast("Hello");
    expect(studentStore.get().profile).toBe(before);
    studentStore.setTestMonth("May 2027");
    expect(studentStore.get().profile).not.toBe(before);
    expect(studentStore.get().profile.testMonth).toBe("May 2027");
  });
});
