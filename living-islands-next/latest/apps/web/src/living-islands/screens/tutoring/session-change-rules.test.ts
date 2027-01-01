import { describe, expect, it } from "vitest";

import { canChange, cancelSession, minutesBetween, moveChoices, moveSession, noShowState, packState, unusedAtEnd, waitingIn, type ChangedSession } from "./session-change-rules";
import { packStatus, type FamilyPack } from "./tutoring-rules";

const NOW = "2026-11-03T16:00";
const fp: FamilyPack = { packId: "pack4", bought: "2026-10-20" };
const s = (id: string, at: string, state: ChangedSession["state"] = "booked"): ChangedSession => ({ id, tutorId: "rina", at, state, pack: fp.bought });

describe("move or cancel", () => {
  it("counts minutes across days", () => { expect(minutesBetween("2026-11-03T16:00", "2026-11-04T10:00")).toBe(18 * 60); });
  it("is free up to 24 hours before", () => {
    expect(canChange(s("a", "2026-11-04T16:00"), NOW)).toEqual({ ok: true });
    expect(canChange(s("a", "2026-11-04T15:59"), NOW)).toEqual({ ok: false, why: "late" });
    expect(canChange(s("a", "2026-11-03T15:00"), NOW)).toEqual({ ok: false, why: "started" });
    expect(canChange(s("a", "2026-11-07T10:00", "done"), NOW)).toEqual({ ok: false, why: "not-booked" });
  });
  it("gives a cancelled session back to the pack", () => {
    const list = [s("a", "2026-10-22T16:00", "done"), s("b", "2026-11-07T10:00")];
    expect(packStatus(fp, list, "2026-11-03").left).toBe(2);
    expect(packStatus(fp, cancelSession(list, "b"), "2026-11-03").left).toBe(3);
  });
  it("moves a session and remembers where it was", () => {
    const m = moveSession([s("b", "2026-11-07T10:00")], "b", "2026-11-08T10:00");
    expect(m[0]).toMatchObject({ at: "2026-11-08T10:00", movedFrom: "2026-11-07T10:00", state: "booked" });
  });
  it("offers times as if the session were free again, even with no sessions left", () => {
    const list = [s("a", "2026-10-22T16:00", "done"), s("b", "2026-10-27T16:00", "done"), s("c", "2026-11-02T16:00", "done"), s("d", "2026-11-07T10:00")];
    expect(packStatus(fp, list, "2026-11-03").left).toBe(0);
    const slots = ["2026-11-03T10:00", "2026-11-07T10:00", "2026-11-09T16:00", "2026-11-25T16:00"];
    /* past, its own time (fine to keep), inside the pack, after the pack's last day (20 Nov) */
    expect(moveChoices(fp, list, "d", slots, NOW, "2026-11-03")).toEqual(["2026-11-07T10:00", "2026-11-09T16:00"]);
  });
});

describe("the mentor didn't come", () => {
  it("opens 10 minutes after the start and closes after the next day", () => {
    expect(noShowState(s("a", "2026-11-03T15:55"), NOW)).toBe("too-early");
    expect(noShowState(s("a", "2026-11-03T15:50"), NOW)).toBe("open");
    expect(noShowState(s("a", "2026-11-02T10:00"), NOW)).toBe("open");
    expect(noShowState(s("a", "2026-11-01T10:00"), NOW)).toBe("closed");
    expect(noShowState(s("a", "2026-11-03T15:00", "done"), NOW)).toBe("closed");
  });
  it("finds the session being waited in", () => {
    expect(waitingIn([s("a", "2026-11-07T10:00"), s("b", "2026-11-03T15:45")], NOW)?.id).toBe("b");
    expect(waitingIn([s("a", "2026-11-07T10:00")], NOW)).toBeNull();
  });
  it("gives the session back", () => {
    const list = cancelSession([s("b", "2026-11-03T15:45")], "b", "mentor-missed");
    expect(list[0]).toMatchObject({ state: "cancelled", why: "mentor-missed" });
    expect(packStatus(fp, list, "2026-11-03").left).toBe(4);
  });
});

describe("pack states", () => {
  it("says used up, ended or fine", () => {
    const four = ["2026-10-22", "2026-10-27", "2026-11-02", "2026-11-07"].map((d, i) => s(`x${i}`, `${d}T10:00`));
    expect(packState(packStatus(fp, four, "2026-11-03"))).toBe("used-up");
    expect(packState(packStatus(fp, four.slice(0, 2), "2026-11-03"))).toBe("ok");
    const ended = packStatus(fp, four.slice(0, 1), "2026-11-25");
    expect(packState(ended)).toBe("ended");
    expect(unusedAtEnd(ended)).toBe(3);
    expect(packState(null)).toBe("none");
  });
});
