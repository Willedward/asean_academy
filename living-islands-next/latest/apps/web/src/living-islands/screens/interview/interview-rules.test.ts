import { describe, expect, it } from "vitest";

import { SAMPLE_BEST } from "../application/application-store";
import { BANK, THEMES } from "./interview-bank";
import { CHECKS, SAMPLE_SHEET, cardById, cardsFor, clock, dailyCard, followUps, micProblem, nextFix } from "./interview-rules";

describe("interview practice", () => {
  it("has the 58 questions, each with a hint and a theme", () => {
    expect(BANK).toHaveLength(58);
    expect(new Set(BANK.map((x) => x.q)).size).toBe(58);
    for (const x of BANK) expect(x.tip.length, x.q).toBeGreaterThan(10);
    expect(THEMES.reduce((n, t) => n + cardsFor(t.id, []).length, 0)).toBe(58);
    for (const t of THEMES) expect(cardsFor(t.id, []).length, t.name).toBeGreaterThan(0);
  });
  it("never claims to know what the panel asks, and has no em dashes", () => {
    expect(JSON.stringify([BANK, THEMES, SAMPLE_SHEET])).not.toMatch(/they will ask|—/i);
  });
  it("gives every question one day before any comes back", () => {
    expect(new Set(Array.from({ length: 58 }, (_, d) => dailyCard(20000 + d).id)).size).toBe(58);
  });
  it("makes three follow-ups for each thing on the child's list", () => {
    const f = followUps(SAMPLE_BEST);
    expect(f).toHaveLength(SAMPLE_BEST.length * 3);
    expect(f[0]!.about).toBe("Second place, Bandung city maths olympiad, 2026");
    expect(cardById(f[4]!.id, SAMPLE_BEST)).toEqual(f[4]);
    expect(followUps([])).toEqual([]);
    expect(followUps([{ ...SAMPLE_BEST[0]!, did: " " }])[0]!.tip).toContain("haven't written");
  });
  it("suggests the first thing not ticked", () => {
    expect(nextFix([])).toBe(CHECKS[0].fix);
    expect(nextFix(["asked", "me"])).toBe(CHECKS[1].fix);
    expect(nextFix(CHECKS.map((c) => c.id))).toBeNull();
  });
  it("turns browser errors into one of three reasons", () => {
    expect(micProblem({ name: "NotAllowedError" })).toBe("blocked");
    expect(micProblem({ name: "NotFoundError" })).toBe("none");
    expect(micProblem(new Error("unsupported"))).toBe("unsupported");
    expect(micProblem(null)).toBe("unsupported");
  });
  it("links the sample sheet to real questions", () => {
    for (const f of SAMPLE_SHEET.fix) expect(cardById(f.practise, [])).toBeTruthy();
    expect(cardById("q14", [])!.q).toContain("Singapore");
    expect(cardById("q58", [])!.q).toContain("questions for us");
  });
  it("writes the clock", () => { expect([clock(0), clock(9.6), clock(90)]).toEqual(["0:00", "0:09", "1:30"]); });
});
