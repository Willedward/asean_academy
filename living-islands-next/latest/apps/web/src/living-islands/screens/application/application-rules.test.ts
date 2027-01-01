import { beforeEach, describe, expect, it } from "vitest";

import { AFTER, BEST_MAX, MOE, PARTS, READY, ageFits, bestText, dateState, dayText, daysBetween, newestFirst, nextStep, phaseOf, reminders } from "./application-rules";
import { DEMO_STATES, SAMPLE_BEST, applicationStore as store } from "./application-store";

const { fresh, early, open, press, sent } = DEMO_STATES;

describe("dates", () => {
  it("MOE's weekdays match its dates", () => {
    expect(dayText(MOE.opens, "en", true)).toBe("Monday 4 January");
    expect(dayText(MOE.closes, "id", true)).toBe("Senin, 22 Februari");
    expect(dayText(MOE.test1, "en", true)).toBe("Saturday 3 April");
    expect(dayText(MOE.interview, "id")).toBe("Mei 2027");
  });
  it("the last day is still open, the day after is not", () => {
    expect(phaseOf(fresh.s, "2027-01-03")).toBe("before");
    expect(phaseOf(fresh.s, MOE.opens)).toBe("open");
    expect(phaseOf(fresh.s, MOE.closes)).toBe("open");
    expect(phaseOf(fresh.s, "2027-02-23")).toBe("missed");
    expect(daysBetween("2027-02-17", MOE.closes)).toBe(5);
  });
  it("marks one date as next, months included", () => {
    expect(dateState("opens", "2026-12-04")).toBe("next");
    expect(dateState("opens", "2027-01-05")).toBe("past");
    expect(dateState("tests", "2027-04-04")).toBe("next");
    expect(dateState("interview", "2027-05-31")).toBe("next");
    expect(dateState("interview", "2027-06-01")).toBe("past");
    expect(dateState("result", "2027-08-01")).toBe("past");
  });
});

describe("the one next step", () => {
  it("before opening: the first fact still missing, and papers never hold it up", () => {
    expect(nextStep(early.s, "2026-12-04")).toEqual({ kind: "ready", id: "results", left: 4 });
    const form = READY.filter((x) => x.group === "form").map((x) => x.id);
    expect(nextStep({ ...fresh.s, ready: form }, "2026-12-04")).toEqual({ kind: "wait" });
  });
  it("while open: the next part, then Submit, and all ten ticks are not a submission", () => {
    expect(nextStep(open.s, "2027-01-25")).toEqual({ kind: "part", id: "awards", left: 6 });
    expect(PARTS).toHaveLength(10);
    expect(nextStep(press.s, "2027-02-17")).toEqual({ kind: "submit" });
    expect(nextStep(press.s, "2027-02-23")).toEqual({ kind: "missed" });
  });
  it("after Submit: the steps in order, then the end", () => {
    expect(nextStep(sent.s, "2027-02-18")).toEqual({ kind: "after", id: "ack" });
    expect(nextStep({ ...sent.s, after: AFTER }, "2027-06-20")).toEqual({ kind: "end" });
  });
});

describe("reminders", () => {
  it("stop nagging about the deadline once submitted", () => {
    expect(reminders(fresh.s, "2027-02-15").map((x) => x.id).slice(0, 2)).toEqual(["twodays", "lastday"]);
    expect(reminders(sent.s, "2027-02-15").map((x) => x.id)[0]).toBe("invite");
    expect(reminders(fresh.s, "2027-02-23")).toEqual([]);
  });
});

describe("age", () => {
  it("uses MOE's birth dates for 2027", () => {
    expect(ageFits("sec1", 5, 2014)).toBe("yes");
    expect(ageFits("sec1", 12, 2012)).toBe("no");
    expect(ageFits("sec1", 1, 2013)).toBe("check"); // 1 January is out, 2 January is in
    expect(ageFits("sec1", 1, 2016)).toBe("check");
    expect(ageFits("sec1", 2, 2016)).toBe("no");
    expect(ageFits("sec3", 12, 2013)).toBe("yes");
  });
});

describe("the store", () => {
  beforeEach(() => store.demo("early"));
  it("keeps at most five, newest first, and ignores an empty title", () => {
    store.saveBest({ kind: "cca", title: "  ", year: 2026, did: "" });
    expect(store.get().best).toHaveLength(3);
    for (let i = 0; i < 4; i++) store.saveBest({ kind: "cca", title: `Choir ${i}`, year: 2024, did: "" });
    expect(store.get().best).toHaveLength(BEST_MAX);
    expect(newestFirst([...SAMPLE_BEST].reverse()).map((x) => x.year)).toEqual([2026, 2026, 2025]);
    expect(bestText([{ id: "x", kind: "cca", title: "Choir", year: 2024, did: "" }])).toBe("Choir (2024)");
  });
  it("ticking a later step ticks the earlier ones, and un-submitting clears them", () => {
    store.demo("sent");
    store.after("tests");
    expect(store.get().after).toEqual(["ack", "invite", "tests"]);
    store.after("invite");
    expect(store.get().after).toEqual(["ack"]);
    store.unsubmit();
    expect(store.get()).toMatchObject({ submitted: null, after: [] });
  });
  it("never shows a day before MOE's dates were checked", () => {
    expect(store.today()).toBe(MOE.checked);
    store.demo("press");
    expect(store.today()).toBe("2027-02-17");
  });
});
