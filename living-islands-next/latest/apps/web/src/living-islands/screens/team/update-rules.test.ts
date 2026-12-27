import { describe, expect, it } from "vitest";

import { buildUpdate, isDue, lastSent, minutesLine, mockLine, nextStep, totalMinutes, type SentUpdate, type UpdateFamily } from "./update-rules";
import { UPDATE_FAMILIES } from "./update-store";

const base: UpdateFamily = {
  id: "x", child: "Dimas", parent: "Ibu Rahma", lang: "id", entry: "Sec 1",
  week: { lessons: 5, minutes: { maths: 52, english: 24, gat: 12 } },
  lastMock: { on: "2026-12-19", name: ["maths short paper", "Matematika, versi pendek"], got: 31, max: 50, prev: 26 },
  focus: ["redo paper 3", "ulangi latihan 3"],
};

describe("parent update numbers", () => {
  it("adds the minutes and lists only subjects with time", () => {
    expect(totalMinutes(base)).toBe(88);
    expect(minutesLine({ ...base, week: { lessons: 2, minutes: { maths: 20, gat: 10 } } }, "en")).toBe("maths 20, GAT 10");
    expect(minutesLine(base, "id")).toBe("Matematika 52, Bahasa Inggris 24, GAT 12");
  });
  it("writes the mock as marks with the change, never a rank", () => {
    expect(mockLine(base, "en")).toBe("Last mock (maths short paper, 19 Dec): 31 of 50, up from 26.");
    expect(mockLine(base, "id")).toBe("Hasil tryout terakhir (Matematika, versi pendek, 19 Des): benar 31 dari 50, naik dari 26.");
    expect(mockLine({ ...base, lastMock: { ...base.lastMock!, prev: 35 } }, "en")).toContain("35 last time");
    expect(mockLine({ ...base, lastMock: undefined }, "en")).toBeNull();
  });
});

describe("next step", () => {
  it("asks for one short lesson after a quiet week", () => {
    expect(nextStep({ ...base, week: { lessons: 0, minutes: {} } }, "en").kind).toBe("restart");
  });
  it("suggests the first short mock when there is none", () => {
    expect(nextStep({ ...base, lastMock: undefined }, "en").kind).toBe("first-mock");
  });
  it("names a subject that got no time", () => {
    const s = nextStep({ ...base, week: { lessons: 3, minutes: { maths: 40, english: 18 } } }, "id");
    expect(s.kind).toBe("subject"); expect(s.subject).toBe("gat");
  });
  it("uses the app's suggestion, then falls back to keeping the rhythm", () => {
    expect(nextStep(base, "en").text).toBe("redo paper 3");
    expect(nextStep({ ...base, focus: undefined }, "en").kind).toBe("keep");
  });
});

describe("the message", () => {
  it("has the real numbers and one next step in Bahasa", () => {
    const m = buildUpdate(base, "id");
    expect(m).toContain("Halo Ibu Rahma");
    expect(m).toContain("5 pelajaran, total 88 menit");
    expect(m).toContain("Saran kami untuk minggu depan: ulangi latihan 3.");
  });
  it("stays gentle when nothing was done", () => {
    const m = buildUpdate({ ...base, week: { lessons: 0, minutes: {} } }, "en");
    expect(m).toContain("didn't study in the app this week");
    expect(m).not.toMatch(/0 minutes/);
  });
  it("never says rank, percentile, odds or chance, and has no em dashes", () => {
    for (const f of UPDATE_FAMILIES) for (const l of ["en", "id"] as const) {
      const m = buildUpdate(f, l);
      expect(m).not.toMatch(/rank|percentil|peringkat|odds|chance|peluang|peserta terbaik|—/i);
    }
  });
});

describe("the log", () => {
  const log: SentUpdate[] = [
    { familyId: "a", on: "2026-12-10", lang: "id", text: "", by: "A" },
    { familyId: "a", on: "2026-12-16", lang: "id", text: "", by: "A" },
  ];
  it("finds the newest update", () => { expect(lastSent(log, "a")?.on).toBe("2026-12-16"); expect(lastSent(log, "b")).toBeNull(); });
  it("is due 7 days after the last one, or when never sent", () => {
    expect(isDue(log, "a", "2026-12-22")).toBe(false);
    expect(isDue(log, "a", "2026-12-23")).toBe(true);
    expect(isDue(log, "b", "2026-12-23")).toBe(true);
  });
});
