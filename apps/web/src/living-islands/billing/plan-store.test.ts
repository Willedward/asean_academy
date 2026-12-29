import { afterEach, describe, expect, it } from "vitest";

import { lockFromApiError, planGate, planStore } from "./plan-store";
import type { LockReason, PlanKind } from "./plan-rules";

/* audit F-19: the one gate every button goes through */
afterEach(() => planStore.reset());

const gate = (kind: PlanKind, target: string) => {
  planStore.reset();
  planStore.setKind(kind);
  const blocked = planGate(target);
  return { blocked, lock: planStore.get().lock };
};

describe("planGate", () => {
  it("the full and beta plans lock nothing and open no sheet", () => {
    for (const kind of ["full", "beta"] as const) {
      for (const t of ["tutor", "checkpoint:n1", "lesson:n1:3", "practise:n1:2", "english-lesson:E1:4", "english-checkpoint:E1"]) {
        expect(gate(kind, t)).toEqual({ blocked: false, lock: null });
      }
    }
  });

  const locked: [string, LockReason][] = [
    ["tutor", "tutor"],
    ["checkpoint:n1", "checkpoint"],
    ["english-checkpoint:E1", "english"],
    ["english-lesson:E1:1", "english"],
    ["english-mocks", "mocks"],
    ["gat-home", "gat"],
    ["lesson:n1:1", "lesson"],
    ["practise:n3:4", "lesson"],
    ["retry:n2:2", "lesson"],
    ["notes:n1:5", "lesson"],
  ];
  it.each(locked)("free plan: %s is blocked and opens the %s sheet", (target, reason) => {
    const r = gate("free", target);
    expect(r.blocked).toBe(true);
    expect(r.lock?.reason).toBe(reason);
  });

  it("free plan: Lesson 1 of each island, bare words and other pages stay open", () => {
    for (const t of ["lesson:n1:0", "practise:n4:0", "checkpoint", "lesson", "map", "plan", "words", "gat-daily"]) {
      expect(gate("free", t)).toEqual({ blocked: false, lock: null });
    }
  });

  it("each blocked tap opens the sheet again (a new n), and closeLock shuts it", () => {
    planStore.setKind("free");
    planGate("tutor");
    const n1 = planStore.get().lock!.n;
    planGate("checkpoint:n2");
    expect(planStore.get().lock).toEqual({ reason: "checkpoint", n: n1 + 1 });
    planStore.closeLock();
    expect(planStore.get().lock).toBeNull();
  });

  it("switching plan clears an open sheet", () => {
    planStore.setKind("free");
    planGate("tutor");
    planStore.setKind("full");
    expect(planStore.get().lock).toBeNull();
  });
});

describe("lockFromApiError", () => {
  it("opens the sheet for the server's plan errors, and leaves other errors alone", () => {
    planStore.setKind("free");
    expect(lockFromApiError({ code: "plan_upgrade_required", details: { feature: "gat" } })).toBe(true);
    expect(planStore.get().lock?.reason).toBe("gat");
    expect(lockFromApiError({ code: "plan_upgrade_required", details: { feature: "all_lessons" } })).toBe(true);
    expect(planStore.get().lock?.reason).toBe("lesson");
    expect(lockFromApiError({ code: "worked_solution_limit_reached", details: { resets_at: "2026-12-20T17:00:00Z" } })).toBe(true);
    expect(planStore.get().lock?.reason).toBe("solutions");
    expect(planStore.get().serverLeft).toBe(0);
    expect(lockFromApiError({ code: "question_not_current" })).toBe(false);
    expect(lockFromApiError(new Error("network"))).toBe(false);
    expect(lockFromApiError(null)).toBe(false);
  });
});
