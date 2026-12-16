import { describe, expect, it } from "vitest";

import {
  BETA_FREE, priceSet, FEATURES, FREE_SOLUTIONS, LOCK_COPY, LOCK_HEADLINE, LOCK_HEADLINE_ID, LOCK_NOTE, LOCK_NOTE_ID, PLANS_HREF, SEE_PLANS, SHOW_PARENT, YOURS_NOW, METHOD_ORDER, PRICE, addMonth, autoRenews, checkCode, englishLessonOpen, firstMonthTotal,
  lessonOpen, lockFor, nextMonday, reminderDay, solutionsLeft, solutionsLine, usedThisWeek, weekStart,
} from "./plan-rules";
import { planGate, planStore } from "./plan-store";

const TUE = new Date(2026, 10, 3); // Tuesday 3 Nov 2026, the preview's today

describe("what's free", () => {
  it("full and beta open everything", () => {
    for (const k of ["full", "beta"] as const) {
      for (const t of ["tutor", "checkpoint:n3", "english-checkpoint:x", "lesson:n3:4", "english-lesson:E1:3", "practise:n1:2"]) expect(lockFor(k, t), t).toBeNull();
    }
  });
  it("Lesson 1 of each maths island is open on free, and its practice too", () => {
    expect(lessonOpen("free", 0)).toBe(true);
    expect(lessonOpen("free", 1)).toBe(false);
    for (const t of ["lesson:n3:0", "practise:n3:0", "retry:n1:0", "notes:n2:0"]) expect(lockFor("free", t), t).toBeNull();
  });
  it("lessons after Lesson 1 are locked on free, with their practice and notes", () => {
    for (const t of ["lesson:n3:3", "practise:n3:1", "retry:n1:5", "notes:n2:1"]) expect(lockFor("free", t), t).toBe("lesson");
  });
  it("English is locked on free (the plans page: no English practice), but not its readiness check", () => {
    expect(englishLessonOpen("free", 1)).toBe(false);
    expect(englishLessonOpen("full", 1)).toBe(true);
    for (const t of ["english-lesson:E4:1", "english-lesson:E1", "english-practice:E4", "english-checkpoint:english-checkpoint-e3-banked-cloze-a-v1", "english-essay"]) expect(lockFor("free", t), t).toBe("english");
    expect(lockFor("free", "english-readiness")).toBeNull();
  });
  it("checkpoints, mocks, GAT and the tutor are locked on free", () => {
    expect(lockFor("free", "checkpoint:n3")).toBe("checkpoint");
    expect(lockFor("free", "tutor")).toBe("tutor");
    for (const t of ["mock:maths:sec1", "mock:english", "english-mocks"]) expect(lockFor("free", t), t).toBe("mocks");
    for (const t of ["gat-home", "gat-mock", "gat-drill:series", "rules"]) expect(lockFor("free", t), t).toBe("gat");
  });
  it("everything else stays open on free (readiness, practice pages, words, review)", () => {
    for (const t of ["readiness", "plan", "practise", "checkpoint", "lesson", "words", "review", "parent-view:first"]) expect(lockFor("free", t), t).toBeNull();
  });
  it("every lock has a title and a line, and the student note never names a price", () => {
    for (const c of Object.values(LOCK_COPY)) { expect(c.title.length).toBeGreaterThan(3); expect(c.line).not.toMatch(/Rp|price|pay/i); }
    expect(`${LOCK_HEADLINE} ${LOCK_NOTE}`).toBe("This is part of the full course. Ask your parent to choose a plan.");
    expect(`${LOCK_HEADLINE_ID} ${LOCK_NOTE_ID}`).toBe("Ini bagian dari kursus lengkap. Minta orang tuamu memilih paket.");
    expect(PLANS_HREF).toBe("/plans");
    expect(SHOW_PARENT.en).toBe("Show my parent");
    for (const t of [LOCK_HEADLINE, LOCK_HEADLINE_ID, LOCK_NOTE, LOCK_NOTE_ID, SEE_PLANS.en, SEE_PLANS.id]) expect(t).not.toMatch(/Rp|price|pay|bayar|harga/i);
  });
  it("while the price is not set, parents see the beta line (U-15)", () => {
    expect(priceSet(null)).toBe(false);
    expect(priceSet(99000)).toBe(true);
    expect(BETA_FREE.line.en).toBe("Free in the first small beta. A bigger beta later costs less than launch. We'll show you the price and ask before anything is charged.");
    expect(BETA_FREE.line.id).toMatch(/^Gratis di beta kecil pertama\./);
  });
  it("no em dashes in the copy", () => {
    const all = JSON.stringify([LOCK_COPY, FEATURES, LOCK_NOTE, LOCK_NOTE_ID, SHOW_PARENT, YOURS_NOW, BETA_FREE]);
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
    expect(solutionsLine(3)).toBe("3 worked solutions left this week");
    expect(solutionsLine(1)).toBe("1 worked solution left this week");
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
  it("in the app, the count starts from the server's number", () => {
    planStore.fromServer({ plan: "free", source: "none", worked_solutions_left: 2 });
    expect(planStore.get().kind).toBe("free");
    expect(planStore.useSolution(TUE)).toBe(true);
    expect(planStore.useSolution(TUE)).toBe(true);
    expect(planStore.useSolution(TUE)).toBe(false);
    planStore.fromServer({ plan: "practice", source: "paid", worked_solutions_left: null });
    expect(planStore.get()).toMatchObject({ kind: "full", serverLeft: null });
    planStore.fromServer({ plan: "practice_tutor", source: "free_beta" });
    expect(planStore.get().kind).toBe("beta");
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

describe("paying", () => {
  it("prices aren't set yet", () => { expect(PRICE).toBeNull(); expect(firstMonthTotal(PRICE, checkCode("RAKA10"))).toBeNull(); });
  it("QRIS is first; cards and e-wallets auto-renew, QRIS and bank transfer get a reminder", () => {
    expect(METHOD_ORDER[0]).toBe("qris");
    expect(autoRenews("card")).toBe(true); expect(autoRenews("ewallet")).toBe(true);
    expect(autoRenews("qris")).toBe(false); expect(autoRenews("va")).toBe(false);
  });
  it("renewal a month on, the reminder 3 days before", () => {
    expect(addMonth(new Date(2026, 10, 3))).toEqual(new Date(2026, 11, 3));
    expect(addMonth(new Date(2027, 0, 31))).toEqual(new Date(2027, 1, 28));
    expect(reminderDay(new Date(2026, 11, 3))).toEqual(new Date(2026, 10, 30));
  });
  it("cancel stops renewing and resume undoes it", () => {
    planStore.reset();
    planStore.cancel(); expect(planStore.get().cancelled).toBe(true);
    planStore.resume(); expect(planStore.get().cancelled).toBe(false);
    planStore.setKind("free");
    planStore.checkout("qris", TUE);
    expect(planStore.get()).toMatchObject({ kind: "full", method: "qris", cancelled: false, renewsOn: new Date(2026, 11, 3) });
    expect(planStore.get().receipts.length).toBe(3);
    planStore.reset();
  });
});

describe("discount codes", () => {
  it("a creator code: 10% off one month", () => {
    const c = checkCode(" raka10 ");
    expect(c).toMatchObject({ ok: true, kind: "creator", pctOff: 10, credit: 0 });
    expect(firstMonthTotal(200_000, c)).toBe(180_000);
  });
  it("a webinar ticket: Rp 100.000 credited in full", () => {
    const c = checkCode("WEB-0042");
    expect(c).toMatchObject({ ok: true, kind: "webinar", pctOff: 0, credit: 100_000 });
    expect(firstMonthTotal(200_000, c)).toBe(100_000);
  });
  it("the first 10 webinar buyers also get 20% off the first month", () => {
    const c = checkCode("web-0007");
    expect(c).toMatchObject({ ok: true, pctOff: 20, credit: 100_000 });
    expect(c.lines.length).toBe(2);
    expect(firstMonthTotal(200_000, c)).toBe(60_000);
    expect(checkCode("WEB-0010").pctOff).toBe(20);
    expect(checkCode("WEB-0011").pctOff).toBe(0);
  });
  it("never below zero, and unknown or empty codes say so", () => {
    expect(firstMonthTotal(80_000, checkCode("WEB-0042"))).toBe(0);
    expect(checkCode("NOPE").ok).toBe(false);
    expect(checkCode("NOPE").error?.en).toMatch(/don't know/);
    expect(checkCode("").error?.en).toMatch(/Type a code/);
    expect(checkCode("WEB-0000").ok).toBe(false);
    expect(firstMonthTotal(200_000, checkCode("NOPE"))).toBe(200_000);
  });
});
