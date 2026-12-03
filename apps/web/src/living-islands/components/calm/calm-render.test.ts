import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RangeBar } from "./calm";
import { QuizProgress, ThinBar, clockOf } from "../calm-app/calm-ui";

/* Audit F-068 (2 Dec 2026): the Calm pieces' numbers. Rendered to HTML on the server (no browser needed). */
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const now = (markup: string) => markup.match(/left:(-?[\d.]+)%/g)?.map((m) => Number(m.slice(5, -1))) ?? [];

describe("clockOf", () => {
  it("shows hours past an hour", () => {
    expect(clockOf(3600)).toEqual({ value: "1:00", unit: "h" });
    expect(clockOf(3600 + 41 * 60 + 30)).toEqual({ value: "1:41", unit: "h" });
  });
  it("rounds and never goes below 0", () => {
    expect(clockOf(59.6)).toEqual({ value: "1:00", unit: "min" });
    expect(clockOf(-5)).toEqual({ value: "0", unit: "s" });
  });
});

describe("QuizProgress", () => {
  const pct = (props: Parameters<typeof QuizProgress>[0]) => Number(html(createElement(QuizProgress, props)).match(/aria-valuenow="(\d+)"/)?.[1]);
  it("counts the questions before this one", () => {
    expect(pct({ at: 1, total: 10 })).toBe(0);
    expect(pct({ at: 5, total: 10 })).toBe(40);
  });
  it("uses value when given, clamped to 0..100", () => {
    expect(pct({ at: 1, total: 4, value: 0.5 })).toBe(50);
    expect(pct({ at: 1, total: 4, value: 1.7 })).toBe(100);
    expect(pct({ at: 1, total: 4, value: -1 })).toBe(0);
  });
  it("draws one segment a question for short rounds, with a screen-reader name", () => {
    const m = html(createElement(QuizProgress, { at: 3, total: 4, segments: ["done", "wrong", "now", ""] }));
    expect(m).toContain('aria-label="Question 3 of 4"');
    expect(m.match(/<i /g)?.length).toBe(4);
  });
  it("does not divide by zero", () => {
    expect(pct({ at: 1, total: 0 })).toBe(0);
  });
});

describe("ThinBar", () => {
  it("clamps to 0..100", () => {
    expect(html(createElement(ThinBar, { value: 2, label: "x" }))).toContain('aria-valuenow="100"');
    expect(html(createElement(ThinBar, { value: -0.2, label: "x" }))).toContain('aria-valuenow="0"');
  });
});

describe("RangeBar", () => {
  const bar = (value: number, band: [number, number] = [60, 80]) =>
    html(createElement(RangeBar, { value, band, nowLabel: `Now ${value}`, bandLabel: "60 to 80" }));
  it("keeps the marker and band inside the track", () => {
    for (const v of [-20, 0, 55, 100, 140]) for (const x of now(bar(v, [-10, 120]))) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); }
  });
  it("places the marker by value", () => {
    expect(now(bar(55)).some((x) => Math.abs(x - 55) < 1e-9)).toBe(true);
  });
  it("names the value and the target for screen readers", () => {
    expect(bar(55)).toContain('aria-label="Now 55. Target: 60 to 80."');
  });
  it("copes with min equal to max", () => {
    const m = html(createElement(RangeBar, { value: 5, min: 5, max: 5, band: [5, 5], nowLabel: "a", bandLabel: "b" }));
    expect(now(m).every((x) => Number.isFinite(x))).toBe(true);
  });
});
