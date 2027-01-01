import { describe, expect, it } from "vitest";

import { DAY_ORDER, canApply, isOutcome, makeDay, nextRoutes, type Answers } from "./season-rules";

const a = (born: string, grade: Answers["grade"], more: Partial<Answers> = {}): Answers => ({ born, grade, indonesian: true, sgSchool: false, ...more });

describe("can my child apply (MOE's 2027 rules)", () => {
  it("both ends of each birth range count", () => {
    expect(canApply(a("2013-01-02", "SMP 1"))).toEqual({ kind: "yes", track: "sec1" });
    expect(canApply(a("2016-01-01", "SD 6"))).toEqual({ kind: "yes", track: "sec1" });
    expect(canApply(a("2011-01-02", "SMP 3"))).toEqual({ kind: "yes", track: "sec3" });
    expect(canApply(a("2014-01-01", "SMP 2"))).toEqual({ kind: "yes", track: "sec3" });
    expect(canApply(a("2011-01-01", "SMP 3"))).toEqual({ kind: "no", why: ["old"] });
  });
  it("the ranges overlap, so the grade decides the route", () => {
    expect(canApply(a("2013-06-10", "SMP 1"))).toMatchObject({ track: "sec1" });
    expect(canApply(a("2013-06-10", "SMP 2"))).toMatchObject({ track: "sec3" });
  });
  it("age and grade must fit together", () => {
    expect(canApply(a("2012-05-01", "SMP 1"))).toEqual({ kind: "no", why: ["mismatch"] });
    expect(canApply(a("2014-05-01", "SMP 2"))).toEqual({ kind: "no", why: ["mismatch"] });
  });
  it("younger children wait", () => {
    expect(canApply(a("2016-01-02", "SD 6"))).toEqual({ kind: "later" });
    expect(canApply(a("2015-07-01", "SD 5"))).toEqual({ kind: "later" });
  });
  it("nationality and a Singapore school place come first", () => {
    expect(canApply(a("2014-05-01", "SD 6", { indonesian: false, sgSchool: true }))).toEqual({ kind: "no", why: ["nation", "sg"] });
  });
  it("refuses days that don't exist", () => {
    expect(makeDay(2014, 2, 30)).toBeNull();
    expect(makeDay(2014, 5, 9)).toBe("2014-05-09");
  });
});

describe("the rest of the season", () => {
  it("keeps MOE's order of the day", () => expect(DAY_ORDER.map((x) => x.id)).toEqual(["maths", "lunch", "english", "break", "gat"]));
  it("offers another try only where a grade still has a route next year", () => {
    expect(nextRoutes("sec1", "SD 6")).toEqual(["again1", "again3", "home", "aeis"]);
    expect(nextRoutes("sec1", "SMP 1")).toEqual(["again3", "home", "aeis"]);
    expect(nextRoutes("sec3", "SMP 3")).toEqual(["home", "aeis"]);
  });
  it("knows its views", () => { expect(isOutcome("plan-b")).toBe(true); expect(isOutcome("x")).toBe(false); });
});
