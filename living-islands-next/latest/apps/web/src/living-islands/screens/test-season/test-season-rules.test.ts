import { describe, expect, it } from "vitest";

import {
  BUSY, MIN_LOAD, SAMPLE_RECAP, addDays, comeback, homePhase, longDay, missedDays, mondayOf, planState, planWeeks, shareText, weekLabel, weekNote, whatsappLink,
} from "./test-season-rules";

const base = { today: "2026-11-03", exams: [] as string[], remaining: 60 };

describe("dates", () => {
  it("finds the Monday and labels weeks", () => {
    expect(mondayOf("2027-04-03")).toBe("2027-03-29");
    expect(mondayOf("2027-03-29")).toBe("2027-03-29");
    expect(weekLabel("2027-02-08")).toBe("8 to 14 Feb");
    expect(weekLabel("2027-03-29")).toBe("29 Mar to 4 Apr");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(longDay("2027-04-03")).toBe("Saturday 3 April");
  });
});

describe("busy weeks", () => {
  it("lists Ramadan, Eid and TKA as approximate and the test days from MOE", () => {
    expect(BUSY.filter((b) => b.approx).map((b) => b.kind)).toEqual(["ramadan", "eid", "tka"]);
    expect(BUSY.find((b) => b.kind === "test")).toMatchObject({ from: "2027-04-03", to: "2027-04-04", approx: false });
    expect(BUSY.find((b) => b.kind === "ramadan")).toMatchObject({ from: "2027-02-08", to: "2027-03-09" });
  });
  it("never stops a week, and keeps every lesson", () => {
    const w = planWeeks({ ...base, exams: ["2026-12-07"] });
    expect(w[0]!.monday).toBe("2026-11-02");
    expect(w[w.length - 1]!.monday).toBe("2027-03-29");
    expect(w.every((r) => r.load >= MIN_LOAD && r.minutes >= 10)).toBe(true);
    expect(w.reduce((s, r) => s + r.lessons, 0)).toBe(60);
  });
  it("makes busy weeks lighter and gives them fewer lessons", () => {
    const w = planWeeks({ ...base, exams: ["2026-12-09"] });
    const at = (m: string) => w.find((r) => r.monday === m)!;
    expect(at("2026-12-07")).toMatchObject({ why: ["exams"], load: 0.5 });
    expect(at("2027-02-15")).toMatchObject({ why: ["ramadan"], load: 0.7, approx: true });
    expect(at("2027-03-08").why).toEqual(["ramadan", "eid"]);
    expect(at("2027-03-08").load).toBe(0.3);
    expect(at("2026-11-09").lessons).toBeGreaterThan(at("2027-03-08").lessons);
    expect(at("2026-11-09").minutes).toBeGreaterThan(at("2027-02-15").minutes);
  });
  it("keeps the last two weeks for review, lighter each week, then the test week", () => {
    const w = planWeeks(base).slice(-3);
    expect(w.map((r) => r.kind)).toEqual(["review", "review", "test"]);
    expect(w.map((r) => r.lessons)).toEqual([0, 0, 0]);
    expect(w[0]!.load).toBeGreaterThan(w[1]!.load);
    expect(w[2]!.why).toEqual(["tka", "test"]);
    expect(weekNote(w[0]!)).toMatch(/^Review only/);
    expect(weekNote(w[2]!)).toMatch(/^Test week/);
  });
  it("says when dates are approximate", () => {
    const r = planWeeks(base).find((x) => x.monday === "2027-02-08")!;
    expect(weekNote(r)).toBe("Lighter: Ramadan (dates approximate).");
  });
});

describe("home around the test", () => {
  it("moves from normal to test week, tomorrow, test day and after", () => {
    expect(homePhase("2027-03-28")).toBe("normal");
    expect(homePhase("2027-03-29")).toBe("test-week");
    expect(homePhase("2027-04-01")).toBe("test-week");
    expect(homePhase("2027-04-02")).toBe("test-tomorrow");
    expect(homePhase("2027-04-03")).toBe("test-day");
    expect(homePhase("2027-04-04")).toBe("test-day");
    expect(homePhase("2027-04-05")).toBe("after");
  });
});

describe("plan states", () => {
  it("counts missed days and picks the state", () => {
    expect(missedDays("2027-01-05", "2027-01-01")).toBe(3);
    expect(planState("2027-01-03", "2027-01-01")).toBe("ok");
    expect(planState("2027-01-05", "2027-01-01")).toBe("replan");
    expect(planState("2027-01-11", "2027-01-01")).toBe("welcome-back");
    expect(planState("2027-04-06", "2027-04-01")).toBe("passed");
  });
});

describe("welcome back", () => {
  it("gives a lighter week and an earned streak repair", () => {
    const c = comeback("2027-01-11", "2027-01-01", 12, 5);
    expect(c).toMatchObject({ missed: 9, days: 3, minutes: 20, lessonsPerDay: 1, canRepair: true, repairNeed: 3, repairBy: "2027-01-17" });
  });
  it("goes lighter still after two weeks, and can't repair a tiny or very old streak", () => {
    expect(comeback("2027-01-20", "2027-01-01", 12, 5)).toMatchObject({ days: 2, lessonsPerDay: 0, minutes: 15 });
    expect(comeback("2027-01-11", "2027-01-01", 2, 5).canRepair).toBe(false);
    expect(comeback("2027-03-01", "2027-01-01", 20, 5).canRepair).toBe(false);
  });
});

describe("recap", () => {
  it("talks about effort only, and builds a WhatsApp link", () => {
    const t = shareText(SAMPLE_RECAP);
    expect(t).toContain("64 lessons");
    expect(t).toContain("39 hours");
    expect(t).not.toMatch(/rank|percentile|top \d|chance|odds|—/i);
    expect(whatsappLink("a b&c")).toBe("https://wa.me/?text=a%20b%26c");
  });
});
