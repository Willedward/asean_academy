import { describe, expect, it } from "vitest";

import { WEEK_EN, WEEK_ID, clockOf, pctOf, weekFromStreak } from "./calm-ui";

/* Calm islands: the 7-island week row comes from the streak until the API has practice days. */
describe("weekFromStreak", () => {
  const tue = new Date(2026, 10, 3); // Tuesday 3 Nov 2026, the preview's today
  it("marks the days the streak covers, Monday first", () => {
    expect(weekFromStreak(12, false, tue)).toEqual(["done", "today", "later", "later", "later", "later", "later"]);
    expect(weekFromStreak(12, true, tue)).toEqual(["done", "done", "later", "later", "later", "later", "later"]);
  });
  it("leaves earlier days missed when the streak is short", () => {
    const sun = new Date(2026, 10, 8);
    expect(weekFromStreak(2, true, sun)).toEqual(["missed", "missed", "missed", "missed", "missed", "done", "done"]);
    expect(weekFromStreak(0, false, sun)).toEqual(["missed", "missed", "missed", "missed", "missed", "missed", "today"]);
  });
});

describe("result tile values", () => {
  it("formats accuracy and time", () => {
    expect(pctOf(2, 3)).toBe("67%");
    expect(pctOf(0, 0)).toBe("0%");
    expect(clockOf(45)).toEqual({ value: "45", unit: "s" });
    expect(clockOf(185)).toEqual({ value: "3:05", unit: "min" });
  });
});

/* audit F-062 (2 Dec 2026): the week row's words come in both languages, Monday first */
describe("week row words", () => {
  it("has seven days in English and Bahasa", () => {
    for (const w of [WEEK_EN, WEEK_ID]) { expect(w.letters).toHaveLength(7); expect(w.names).toHaveLength(7); }
    expect(WEEK_ID.count(3)).toBe("3 dari 7 hari");
    expect(WEEK_EN.spoken(2, "Monday, Tuesday")).toBe("Practised 2 of 7 days this week: Monday, Tuesday");
  });
});
