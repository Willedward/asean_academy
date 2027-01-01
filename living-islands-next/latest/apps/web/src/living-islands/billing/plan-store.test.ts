import { afterEach, describe, expect, it } from "vitest";

import { planGate, planStore } from "./plan-store";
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
    ["english-checkpoint:E1", "checkpoint"],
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

describe("a family that just signed up (glitch check 25 Dec)", () => {
  it("starts on the free plan with none of the sample family's payments", () => {
    planStore.newFamily();
    expect(planStore.get()).toMatchObject({ kind: "free", endsOn: null, payments: [], linked: [] });
    planStore.reset();
    expect(planStore.get().kind).toBe("full");
  });
});
