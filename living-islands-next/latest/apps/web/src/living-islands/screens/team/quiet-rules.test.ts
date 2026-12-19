import { describe, expect, it } from "vitest";

import { TODAY } from "../tutoring/tutoring-data";
import { backOn, isSetAside, lastActive, message, reasonFor, reasonText, split, type QuietStudent } from "./quiet-rules";
import { SAMPLE_STUDENTS } from "./quiet-store";

const kid = (p: Partial<QuietStudent>): QuietStudent => ({ id: "x", name: "Ayu", parent: "Ibu Ayu", lang: "id", entry: "Sec 1", joined: "2026-09-01", last: {}, ...p });
const by = (id: string) => SAMPLE_STUDENTS.find((s) => s.id === id)!;

describe("needs a hello", () => {
  it("counts maths, English and GAT together", () => {
    expect(reasonFor(by("dion"), TODAY)).toBeNull();
    expect(lastActive(by("dion"))).toBe("2026-11-02");
    expect(reasonFor(kid({ last: { maths: { on: "2026-10-01", what: "" }, gat: { on: "2026-10-28", what: "" } } }), TODAY)).toBeNull();
  });
  it("is quiet from 7 days, never started from 3 days, stuck from 3 tries", () => {
    expect(reasonFor(kid({ last: { gat: { on: "2026-10-27", what: "" } } }), TODAY)).toMatchObject({ kind: "quiet", days: 7 });
    expect(reasonFor(kid({ joined: "2026-11-01" }), TODAY)).toBeNull();
    expect(reasonFor(kid({ joined: "2026-10-31" }), TODAY)).toMatchObject({ kind: "never", days: 3 });
    const stuck = { subject: "maths" as const, what: ["A", "B"] as [string, string], tries: 2, on: TODAY };
    expect(reasonFor(kid({ stuck }), TODAY)).toBeNull();
    expect(reasonFor(kid({ stuck: { ...stuck, tries: 3 } }), TODAY)?.kind).toBe("stuck");
  });
  it("says when someone went quiet after being stuck", () => {
    expect(reasonText(by("bima"), TODAY)).toBe("Nothing in maths, English or GAT for 13 days. Stopped after 3 tries at the Island 1 checkpoint.");
    expect(message(by("bima"), TODAY, "en")).toContain("the Island 1 checkpoint");
  });
  it("puts stuck first, then the longest wait, and leaves out who is fine", () => {
    const { todo, aside, fine } = split(SAMPLE_STUDENTS, {}, TODAY);
    expect(todo.map((x) => x.s.id)).toEqual(["raka", "alya", "keisha", "farel", "tiara", "bima", "salma"]);
    expect(aside).toEqual([]);
    expect(fine).toBe(3);
  });
  it("brings people back after a message or a snooze, and after Solved only for a new reason", () => {
    const r = reasonFor(by("tiara"), TODAY)!, m = (kind: "messaged" | "snoozed" | "solved") => ({ kind, on: TODAY, key: r.key });
    expect(backOn(m("messaged"))).toBe("2026-11-07");
    expect(isSetAside(r, m("messaged"), "2026-11-06")).toBe(true);
    expect(isSetAside(r, m("messaged"), "2026-11-07")).toBe(false);
    expect(isSetAside(r, m("snoozed"), "2026-11-09")).toBe(true);
    expect(isSetAside(r, m("solved"), "2027-03-01")).toBe(true);
    expect(isSetAside({ ...r, key: "quiet-2026-12-01" }, m("solved"), "2026-12-20")).toBe(false);
  });
  it("writes to the parent in both languages, with the child's name", () => {
    for (const s of SAMPLE_STUDENTS) for (const l of ["en", "id"] as const) {
      const t = message(s, TODAY, l);
      expect(t).toContain(s.parent); expect(t).toContain(s.name); expect(t).not.toMatch(/—|undefined/);
    }
  });
});
