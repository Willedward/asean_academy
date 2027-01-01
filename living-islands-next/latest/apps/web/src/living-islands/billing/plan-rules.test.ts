import { describe, expect, it } from "vitest";

import {
  COMPARE, FREE_SOLUTIONS, LOCK_COPY, LOCK_NOTE, LOCK_NOTE_ID, SHOW_PARENT, YOURS_NOW, englishLessonOpen,
  lessonOpen, lockFor, lockForTier, nextMonday, solutionsLeft, solutionsLine, usedThisWeek, weekStart,
} from "./plan-rules";
import { planGate, planStore } from "./plan-store";

const TUE = new Date(2026, 10, 3); // Tuesday 3 Nov 2026, the preview's today

describe("what's free", () => {
  it("full and beta open everything", () => {
    for (const k of ["full", "beta"] as const) {
      for (const t of ["tutor", "checkpoint:n3", "english-checkpoint:x", "lesson:n3:4", "english-lesson:E1:3", "practise:n1:2"]) expect(lockFor(k, t), t).toBeNull();
    }
  });
  it("Lesson 1 of each island and stop is open on free, and its practice too", () => {
    expect(lessonOpen("free", 0)).toBe(true);
    expect(lessonOpen("free", 1)).toBe(false);
    expect(englishLessonOpen("free", 1)).toBe(true);
    expect(englishLessonOpen("free", 2)).toBe(false);
    for (const t of ["lesson:n3:0", "practise:n3:0", "retry:n1:0", "notes:n2:0", "english-lesson:E4:1", "english-lesson:E1"]) expect(lockFor("free", t), t).toBeNull();
  });
  it("lessons after Lesson 1 are locked on free, with their practice and notes", () => {
    for (const t of ["lesson:n3:3", "practise:n3:1", "retry:n1:5", "notes:n2:1", "english-lesson:E5:2"]) expect(lockFor("free", t), t).toBe("lesson");
  });
  it("checkpoints and the tutor are locked on free", () => {
    expect(lockFor("free", "checkpoint:n3")).toBe("checkpoint");
    expect(lockFor("free", "english-checkpoint:english-checkpoint-e3-banked-cloze-a-v1")).toBe("checkpoint");
    expect(lockFor("free", "tutor")).toBe("tutor");
  });
  it("everything not decided stays open on free (readiness, practice pages, mocks, GAT, words)", () => {
    for (const t of ["readiness", "plan", "practise", "checkpoint", "lesson", "gat-home", "mock:maths:sec1", "words", "review", "english-practice:E4", "parent-view:first"]) expect(lockFor("free", t), t).toBeNull();
  });
  it("every lock has a title and a line, and the student note never names a price", () => {
    for (const c of Object.values(LOCK_COPY)) { expect(c.title.length).toBeGreaterThan(3); expect(c.line).not.toMatch(/Rp|price|pay/i); }
    expect(LOCK_NOTE).toBe("Your parent can turn this on.");
    expect(SHOW_PARENT.en).toBe("Show my parent");
    for (const t of [LOCK_NOTE, LOCK_NOTE_ID, SHOW_PARENT.en, SHOW_PARENT.id]) expect(t).not.toMatch(/Rp|price|pay|bayar|harga|ask|minta/i);
  });
  it("Practice has no AI tutor; Practice + AI Tutor opens it", () => {
    expect(lockForTier("full", "practice", "tutor")).toBe("tutor");
    expect(lockForTier("full", "practice_tutor", "tutor")).toBeNull();
    expect(lockForTier("full", "practice", "checkpoint:n3")).toBeNull();
    expect(lockForTier("free", "practice_tutor", "checkpoint:n3")).toBe("checkpoint");
  });
  it("no em dashes in the copy", () => {
    const all = JSON.stringify([LOCK_COPY, COMPARE, LOCK_NOTE, LOCK_NOTE_ID, SHOW_PARENT, YOURS_NOW]);
    expect(all).not.toMatch(/\u2014/);
  });
});

describe("worked solutions: 5 a week, refill on Monday", () => {
  it("counts down on free, unlimited on full", () => {
    expect(solutionsLeft("free", 0)).toBe(FREE_SOLUTIONS);
    expect(solutionsLeft("free", 3)).toBe(2);
    expect(solutionsLeft("free", 9)).toBe(0);
    expect(solutionsLeft("full", 99)).toBe(Infinity);
    expect(solutionsLeft("beta", 99)).toBe(Infinity);
  });
  it("the line", () => {
    expect(solutionsLine(3)).toBe("3 of 5 worked solutions left this week, more on Monday");
    expect(solutionsLine(0)).toMatch(/No worked solutions left this week\. More on Monday\. Hints are still free\./);
    expect(solutionsLine(Infinity)).toBe("");
  });
  it("next Monday and the week start", () => {
    expect(nextMonday(TUE)).toEqual(new Date(2026, 10, 9));
    expect(nextMonday(new Date(2026, 10, 8))).toEqual(new Date(2026, 10, 9)); // Sunday
    expect(nextMonday(new Date(2026, 10, 9))).toEqual(new Date(2026, 10, 16)); // a Monday: the next one
    expect(weekStart(TUE)).toEqual(new Date(2026, 10, 2));
    expect(weekStart(new Date(2026, 10, 8))).toEqual(new Date(2026, 10, 2));
  });
  it("uses from last week don't count (the Monday refill)", () => {
    const uses = [new Date(2026, 9, 30), new Date(2026, 10, 1), new Date(2026, 10, 2), TUE];
    expect(usedThisWeek(uses, TUE)).toBe(2);
    expect(usedThisWeek(uses, new Date(2026, 10, 9))).toBe(0);
  });
  it("the store counts per session and stops at 5", () => {
    planStore.reset();
    expect(planStore.useSolution(TUE)).toBe(true); // full: never counted
    expect(planStore.get().uses.length).toBe(0);
    planStore.setKind("free");
    for (let i = 0; i < 5; i++) expect(planStore.useSolution(TUE)).toBe(true);
    expect(planStore.useSolution(TUE)).toBe(false);
    expect(planStore.useSolution(new Date(2026, 10, 9))).toBe(true); // Monday: refilled
    planStore.reset();
  });
});

describe("the gate", () => {
  it("shows the lock sheet and stops the button only when locked", () => {
    planStore.reset();
    expect(planGate("checkpoint:n3")).toBe(false);
    expect(planStore.get().lock).toBeNull();
    planStore.setKind("free");
    expect(planGate("lesson:n3:0")).toBe(false);
    expect(planGate("checkpoint:n3")).toBe(true);
    expect(planStore.get().lock?.reason).toBe("checkpoint");
    planStore.closeLock();
    expect(planStore.get().lock).toBeNull();
    planStore.reset();
  });
});

describe("paying (William's flow: plan-store)", () => {
  it("a payment waits, then approval opens the plan; nothing renews by itself", () => {
    planStore.reset();
    planStore.setKind("free");
    planStore.restore({ ...planStore.get(), payments: [] }); // a new family: no earlier month still running
    const p = planStore.submit({ tier: "practice", length: "monthly", method: "qris", childEmail: "a@b.co", parentName: "Rahma", code: 47 }, TUE);
    expect(p).toMatchObject({ status: "awaiting_approval", base: 299_000, amount: 299_047, code: 47 });
    expect(planStore.get().kind).toBe("free");
    planStore.decide(p.ref, "approved", TUE);
    expect(planStore.get()).toMatchObject({ kind: "full", tier: "practice", endsOn: new Date(2026, 11, 2) });
    expect(planGate("tutor")).toBe(true); // Practice: no AI tutor
    planStore.closeLock();
    planStore.decide(p.ref, "refunded", TUE);
    expect(planStore.get().kind).toBe("free");
    planStore.reset();
  });
  it("a rejected payment goes back to waiting with a new screenshot", () => {
    planStore.reset();
    const p = planStore.submit({ tier: "practice_tutor", length: "until_test", method: "bank_transfer", childEmail: "a@b.co", parentName: "Rahma" }, TUE);
    planStore.decide(p.ref, "rejected", TUE, { en: "Wrong amount", id: "Jumlah salah" });
    expect(planStore.get().payments[0]).toMatchObject({ status: "rejected", reason: { en: "Wrong amount" } });
    planStore.reupload(p.ref, TUE);
    expect(planStore.get().payments[0]).toMatchObject({ status: "awaiting_approval", reason: undefined });
    planStore.reset();
  });
  it("access ending moves the family back to free", () => {
    planStore.reset();
    planStore.setEnds(new Date(2026, 10, 1), TUE);
    expect(planStore.get().kind).toBe("free");
    planStore.reset();
  });
});
