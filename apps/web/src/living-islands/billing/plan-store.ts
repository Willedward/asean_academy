/* ------------------------------------------------------------------------------------------------
 * Phase 21: the family's plan, kept in memory for the preview (like student-store and signup-store).
 * In the app: // NEW (the billing API; the payment partner tells it about renewals and cancellations).
 *
 *   kind       free / full / beta. The sample family is on the full plan, so nothing is locked by default;
 *              the Demo menu's "Plan: free / full / beta" switches it.
 *   method     how the parent pays (QRIS, e-wallet, bank transfer, card); cards and linked e-wallets auto-renew
 *   renewsOn   the next renewal (or the day a cancelled plan ends)
 *   cancelled  stops renewing; the plan runs to renewsOn, then drops to free. No refunds.
 *   uses       this session's worked solutions (the free plan has 5 a week, refilled on Monday)
 *   serverLeft in the app: the worked solutions /me said were left this week when the page loaded (null in the
 *              preview, which counts `uses` alone). The server enforces the limit; this is only the number shown.
 *   lock       the "part of the full plan" sheet a student sees, when one is open
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

import { today as todayNow } from "../lib/dates";
import { useStoreSelector, guardWrite, registerStudentStore } from "../lib/store";
import { FREE_SOLUTIONS, addMonth, lockFor, solutionsLeft, usedThisWeek, type LockReason, type PayMethod, type PlanKind } from "./plan-rules";

export interface Receipt { id: string; date: Date; plan: PlanKind; method: PayMethod; note?: { en: string; id: string } }
export interface PlanState {
  kind: PlanKind;
  method: PayMethod;
  renewsOn: Date;
  cancelled: boolean;
  receipts: Receipt[];
  uses: Date[];
  serverLeft: number | null;
  lock: { reason: LockReason; n: number } | null;
}

/** The plan part of /me's `access` (null while the paywall is off). */
export interface ServerAccess { plan: "free" | "practice" | "practice_tutor"; source: string; worked_solutions_left?: number | null }

/** The plan kind for the app from /me: the free plan, free beta, or a paid plan (or staff). */
export const planKindFromAccess = (access: ServerAccess): PlanKind =>
  access.plan === "free" ? "free" : access.source === "free_beta" ? "beta" : "full";

/** The API's plan errors, as the lock sheet they open. */
const LOCK_BY_FEATURE: Record<string, LockReason> = {
  all_lessons: "lesson", english: "english", checkpoints: "checkpoint", mocks: "mocks", gat: "gat", full_planner: "planner",
  tutor: "tutor", lesson_chat: "tutor", essay_feedback: "english",
};

/** The sample family: on the full plan since 3 October, paying with a linked GoPay (auto-renew). // NEW */
const START: PlanState = {
  kind: "full",
  method: "ewallet",
  renewsOn: new Date(2026, 11, 3),
  cancelled: false,
  receipts: [
    { id: "NS-2026-11-0412", date: new Date(2026, 10, 3), plan: "full", method: "ewallet" },
    { id: "NS-2026-10-0198", date: new Date(2026, 9, 3), plan: "full", method: "qris", note: { en: "Creator code: 10% off", id: "Kode kreator: diskon 10%" } },
  ],
  uses: [],
  serverLeft: null,
  lock: null,
};

let state: PlanState = START;
const subs = new Set<() => void>();
function set(next: PlanState) { guardWrite("planStore"); state = next; subs.forEach((f) => f()); }

export const planStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(START); },
  /** Demo menu: Plan free / full / beta. A free plan starts with this week's 5 solutions. */
  setKind(kind: PlanKind) {
    set({ ...state, kind, cancelled: false, lock: null, uses: [], serverLeft: null });
  },
  /** The app: the plan from /me. Nothing is called while the paywall is off (/me has no access), so nothing changes. */
  fromServer(access: ServerAccess) {
    const kind = planKindFromAccess(access);
    set({ ...state, kind, cancelled: false, lock: null, uses: [], serverLeft: kind === "free" ? access.worked_solutions_left ?? null : null });
  },
  /** The server refused a worked solution (worked_solution_limit_reached): none left this week. */
  solutionsUsedUp() { set({ ...state, serverLeft: 0, uses: [] }); },
  /** The sample checkout finished (no payment taken in the preview): full plan from today, a new receipt. */
  checkout(method: PayMethod, today: Date, note?: { en: string; id: string }) {
    const r: Receipt = { id: `NS-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(1000 + state.receipts.length * 37).slice(-4)}`, date: today, plan: "full", method, note };
    set({ ...state, kind: "full", method, cancelled: false, renewsOn: addMonth(today), receipts: [r, ...state.receipts] });
  },
  cancel() { set({ ...state, cancelled: true }); },
  /** Changed their mind before the end date: it renews again. */
  resume() { set({ ...state, cancelled: false }); },
  setMethod(method: PayMethod) { set({ ...state, method }); },
  /** One worked solution used (free plan only). Returns false when none are left. */
  useSolution(today: Date = todayNow()): boolean {
    if (state.kind !== "free") return true;
    if (leftOf(state, today) <= 0) return false;
    set({ ...state, uses: [...state.uses, today] });
    return true;
  },
  showLock(reason: LockReason) { set({ ...state, lock: { reason, n: (state.lock?.n ?? 0) + 1 } }); },
  closeLock() { if (state.lock) set({ ...state, lock: null }); },
};

export function usePlan(): PlanState {
  return useSyncExternalStore(planStore.subscribe, planStore.get, planStore.get);
}
/** One part of the plan state; re-renders only when it changes (audit F-12). */
export function usePlanSelector<T>(select: (s: PlanState) => T): T {
  return useStoreSelector(planStore, select);
}
export const usePlanKind = () => usePlanSelector((s) => s.kind);
export const usePlanLock = () => usePlanSelector((s) => s.lock);
/** Worked solutions left this week for the student (Infinity on full and beta). */
export function useSolutionsLeft(today?: Date): number {
  const kind = usePlanKind(), uses = usePlanSelector((s) => s.uses), serverLeft = usePlanSelector((s) => s.serverLeft);
  return leftOf({ kind, uses, serverLeft }, today ?? todayNow());
}

/** Left this week: the server's number at load (when there is one) less what this page used since. */
function leftOf(s: Pick<PlanState, "kind" | "uses" | "serverLeft">, today: Date): number {
  const before = s.serverLeft === null ? 0 : FREE_SOLUTIONS - s.serverLeft;
  return solutionsLeft(s.kind, before + usedThisWeek(s.uses, today));
}

/**
 * An API error that is a plan limit opens its lock sheet and returns true: plan_upgrade_required (with the feature)
 * and worked_solution_limit_reached. Anything else returns false for the caller to handle.
 */
export function lockFromApiError(error: unknown): boolean {
  const e = error as { code?: unknown; details?: { feature?: unknown } | null } | null;
  if (!e || typeof e.code !== "string") return false;
  if (e.code === "worked_solution_limit_reached") { planStore.solutionsUsedUp(); planStore.showLock("solutions"); return true; }
  if (e.code === "plan_upgrade_required") {
    const feature = typeof e.details?.feature === "string" ? e.details.feature : "";
    planStore.showLock(LOCK_BY_FEATURE[feature] ?? "lesson");
    return true;
  }
  return false;
}

/**
 * The one gate every button goes through: when `target` is locked on this plan, show the "part of the full plan"
 * sheet and return true (the caller then does nothing else).
 */
export function planGate(target: string): boolean {
  const r = lockFor(state.kind, target);
  if (!r) return false;
  planStore.showLock(r);
  return true;
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("plan", () => set(START));
