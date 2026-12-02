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
 *   lock       the "part of the full plan" sheet a student sees, when one is open
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

import { today as todayNow } from "../lib/dates";
import { useStoreSelector, guardWrite, registerStudentStore } from "../lib/store";
import { addMonth, lockFor, solutionsLeft, usedThisWeek, type LockReason, type PayMethod, type PlanKind } from "./plan-rules";

export interface Receipt { id: string; date: Date; plan: PlanKind; method: PayMethod; note?: { en: string; id: string } }
export interface PlanState {
  kind: PlanKind;
  method: PayMethod;
  renewsOn: Date;
  cancelled: boolean;
  receipts: Receipt[];
  uses: Date[];
  lock: { reason: LockReason; n: number } | null;
}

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
    set({ ...state, kind, cancelled: false, lock: null, uses: [] });
  },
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
    if (solutionsLeft(state.kind, usedThisWeek(state.uses, today)) <= 0) return false;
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
  const kind = usePlanKind(), uses = usePlanSelector((s) => s.uses);
  return solutionsLeft(kind, usedThisWeek(uses, today ?? todayNow()));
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
