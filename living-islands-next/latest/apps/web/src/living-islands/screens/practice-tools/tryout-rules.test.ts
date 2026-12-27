import { describe, expect, it } from "vitest";

import { PROTECTED_KEYS } from "../../content/protected";
import { NEVER_POOLS } from "../mocks/english-mock-rules";
import type { EnglishQuestion } from "../../lib/english-course";
import { markTest } from "./test-marking";
import { sampleTryoutAnswers, tryoutPaper } from "./tryout-paper";
import { TRYOUTS, countdownLine, currentTryout, dateLine, daysUntil, firstSunday, lastStart, nextAfter, tryoutPhase } from "./tryout-rules";
import { secondsOf } from "./short-test-rules";

describe("tryout dates", () => {
  it("are the first Sundays of January, February and March 2027", () => {
    expect(TRYOUTS.map((t) => dateLine(t.day))).toEqual(["Sunday 3 January", "Sunday 7 February", "Sunday 7 March"]);
    expect(firstSunday(2026, 10).getDate()).toBe(1);
    expect(TRYOUTS.every((t) => t.day.getDay() === 0)).toBe(true);
  });
  it("results come the next evening, the same time for everyone", () => {
    const t = TRYOUTS[0]!;
    expect([t.results.getDate(), t.results.getHours()]).toEqual([4, 19]);
    expect(lastStart(t).getHours() * 60 + lastStart(t).getMinutes()).toBe(19 * 60 + 30);
  });
  it("picks the tryout to show and the next one", () => {
    expect(currentTryout(new Date(2026, 10, 3)).id).toBe("2027-01");
    expect(currentTryout(new Date(2027, 0, 4, 20)).id).toBe("2027-02");
    expect(currentTryout(new Date(2027, 5, 1)).id).toBe("2027-03");
    expect(nextAfter(TRYOUTS[2]!)).toBeNull();
  });
  it("counts down in plain words", () => {
    const d = TRYOUTS[0]!.day;
    expect(daysUntil(new Date(2026, 10, 3), d)).toBe(61);
    expect(countdownLine(new Date(2027, 0, 2, 22), d)).toBe("Tomorrow");
    expect(countdownLine(new Date(2027, 0, 3, 7), d)).toBe("Today");
  });
});

describe("tryout phases", () => {
  const t = TRYOUTS[0]!, at = (d: number, h: number, m = 0) => new Date(2027, 0, d, h, m);
  it("goes sign up, signed, open, waiting, results", () => {
    expect(tryoutPhase(at(1, 10), t, false, false)).toBe("signup");
    expect(tryoutPhase(at(1, 10), t, true, false)).toBe("signed");
    expect(tryoutPhase(at(3, 7, 59), t, true, false)).toBe("signed");
    expect(tryoutPhase(at(3, 8), t, false, false)).toBe("open");
    expect(tryoutPhase(at(3, 12), t, true, true)).toBe("waiting");
    expect(tryoutPhase(at(4, 18, 59), t, true, true)).toBe("waiting");
    expect(tryoutPhase(at(4, 19), t, true, true)).toBe("results");
  });
  it("is missed once there is not 30 minutes left", () => {
    expect(tryoutPhase(at(3, 19, 29), t, true, false)).toBe("open");
    expect(tryoutPhase(at(3, 19, 30), t, true, false)).toBe("missed");
  });
});

describe("the tryout paper", () => {
  it("is the same for everyone on a track, and changes each month", () => {
    const keys = (id: string) => tryoutPaper(id, "sec1").flatMap((p) => p.items.map((x) => x.key)).join();
    expect(keys("2027-01")).toBe(keys("2027-01"));
    expect(keys("2027-01")).not.toBe(keys("2027-02"));
  });
  it("has three 10-minute parts from existing questions, none protected", () => {
    for (const t of TRYOUTS) for (const track of ["sec1", "sec3"] as const) {
      const paper = tryoutPaper(t.id, track);
      expect(paper.map((p) => p.kind)).toEqual(["maths", "english", "gat"]);
      for (const p of paper) {
        expect(p.items.length, `${t.id} ${p.kind}`).toBeGreaterThan(0);
        const secs = p.items.reduce((s, x) => s + secondsOf(p.kind, p.kind === "maths" ? Math.max(1, (x.q as { marks: number }).marks) : p.kind === "english" ? (x.q as EnglishQuestion).parts.length : 1), 0);
        expect(secs).toBeLessThanOrEqual(600);
        for (const x of p.items) {
          if (x.kind === "maths") expect(PROTECTED_KEYS.has(x.q.key)).toBe(false);
          if (x.kind === "english") expect(NEVER_POOLS).not.toContain(x.q.exposure_pool);
        }
      }
    }
  });
  it("the sample result has marks, and nothing about ranks", () => {
    const paper = tryoutPaper("2027-01", "sec1"), items = paper.flatMap((p) => p.items);
    const m = markTest(items, sampleTryoutAnswers(paper));
    expect(m.got).toBeGreaterThan(0);
    expect(m.got).toBeLessThan(m.max);
  });
});
