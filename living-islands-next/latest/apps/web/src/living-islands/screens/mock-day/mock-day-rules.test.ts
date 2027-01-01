import { beforeEach, describe, expect, it } from "vitest";

import { ENGLISH_MOCK_MINUTES } from "../mocks/english-mock-rules";
import { pickMathsMock } from "../mocks/maths-mock-rules";
import { runScore } from "../after-mock/after-mock-rules";
import { BLOCKS, DAYS, PAPERS, bigClock, clockTime, dateText, emptySheet, filled, length, pickEnglish, pickGat, timetable } from "./mock-day-rules";
import { englishQs, mockDayStore as store, papersFor, reportRun } from "./mock-day-store";

const p = papersFor("sec1");

describe("the day", () => {
  it("follows MOE's order, with the 30-minute break before the GAT", () => {
    expect(BLOCKS.map((b) => b.id)).toEqual(["maths", "lunch", "english", "break", "gat"]);
    expect(BLOCKS[3]!.minutes).toBe(30);
  });
  it("keeps our mocks' lengths", () => { expect(BLOCKS.filter((b) => b.paper).map((b) => b.minutes)).toEqual([120, ENGLISH_MOCK_MINUTES, 60]); });
  it("has no gap between one part and the next", () => {
    const t = timetable();
    t.slice(1).forEach((b, i) => expect(b.from).toBe(t[i]!.to));
    expect(clockTime(t.at(-1)!.to)).toBe("15:00");
  });
  it("every day offered is a weekend day in March before the tests", () => {
    for (const d of DAYS) { expect([0, 6]).toContain(new Date(`${d}T12:00:00`).getDay()); expect(d < "2027-04-03" && d.startsWith("2027-03")).toBe(true); }
    expect(dateText(DAYS[0])).toBe("Saturday 20 March");
    expect(dateText(DAYS[0], "id")).toBe("Sabtu, 20 Maret");
  });
  it("writes times", () => { expect([bigClock(7200), bigClock(65), length(90), length(60), length(120), length(30)]).toEqual(["2:00:00", "1:05", "1 hour 30 minutes", "1 hour", "2 hours", "30 minutes"]); });
});

describe("the clock", () => {
  beforeEach(() => store.restart());
  it("starts each part from now and ends after the GAT", () => {
    store.next(1000);
    expect(store.get()).toMatchObject({ at: 0, endsAt: 1000 + 120 * 60000 });
    store.stop(5000);
    expect(store.get().endsAt).toBe(5000);
    for (let i = 1; i < 6; i++) store.next(1000);
    expect(store.get().at).toBe(BLOCKS.length);
  });
});

describe("the answers", () => {
  beforeEach(() => store.clear());
  it("the same letter again clears it", () => {
    expect(pickGat([], 2, 1)).toEqual([-1, -1, 1]);
    expect(pickGat([-1, -1, 1], 2, 1)).toEqual([-1, -1, -1]);
    const many = englishQs(p).flatMap((q) => q.parts).find((x) => x.response.type === "multiple_response");
    if (many) expect(pickEnglish(many, ["B"], "A")).toEqual(["A", "B"]);
    const one = englishQs(p).flatMap((q) => q.parts).find((x) => x.response.type === "single_choice")!;
    expect(pickEnglish(one, "A", "A")).toBe("");
  });
  it("an empty sheet scores nothing and everything counts as blank", () => {
    expect(filled(emptySheet())).toEqual({ maths: 0, english: 0, gat: 0 });
    for (const s of PAPERS) { const r = reportRun(s, p, emptySheet(), false); expect(runScore(r).got).toBe(0); expect(r.items.every((x) => x.blank)).toBe(true); }
  });
  it("marks the printed questions: all right gives full marks", () => {
    const gat = p.gat.map((q) => q.answerIndex), r = reportRun("gat", p, { ...emptySheet(), gat }, false);
    expect(runScore(r)).toEqual({ got: 100, max: 100 });
    store.fillSample("sec1");
    const m = runScore(reportRun("maths", p, store.get().sheet, true));
    expect(m.got).toBeGreaterThan(0); expect(m.got).toBeLessThan(m.max);
  });
  it("the maths paper is not the one the on-screen mock opens with", () => {
    const seen = new Set(pickMathsMock("sec1", 1).map((q) => q.key));
    expect(p.maths.filter((q) => !seen.has(q.key)).length).toBeGreaterThan(p.maths.length / 2);
  });
});
