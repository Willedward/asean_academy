/* ------------------------------------------------------------------------------------------------
 * The family's plan and payments, kept in memory for the preview (like student-store and signup-store).
 * Redrawn 24 Dec 2026 to William's real flow (rules in pay-rules.ts). In the app: // NEW (the payments API, AccessView
 * on /me, parent/children, me/parent-link-code).
 *
 *   kind       free / full / beta: what the locks look at. The sample family is on a paid plan, so nothing is locked
 *              by default; the Demo menu's "Plan: free / full / beta" switches it.
 *   tier       which paid plan: Practice, or Practice + AI Tutor (Practice has no AI tutor)
 *   endsOn     the last day of paid access (null on free). Nothing renews by itself.
 *   betaEndsOn the free beta's end date staff set in Admin (null: no end yet)
 *   payments   the parent's payments, newest first, each with its status (waiting, approved, rejected, ...)
 *   codes      parent link codes children have shared (24 hours, once); linked: children on this parent's account
 *   uses       this session's worked solutions (the free plan has 5 a week, refilled on Monday)
 *   lock       the "part of the full plan" sheet a student sees, when one is open
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

import { today as todayNow } from "../lib/dates";
import { useStoreSelector } from "../lib/store";
import { lockForTier, solutionsLeft, usedThisWeek, type LockReason, type PlanKind } from "./plan-rules";
import {
  accessEnd, addDays, checkLinkCode, makeLinkCode, makeReference, priceOf, sampleCode, withCode,
  type Length, type LinkCode, type LinkResult, type PayMethod, type PayStatus, type Tier,
} from "./pay-rules";

export interface Payment {
  ref: string;
  /** The private status token (the part after #t= in the status link). */
  token: string;
  tier: Tier; length: Length; method: PayMethod;
  /** The plan price, the 3-digit code and what was paid (price + code). An upgrade's base is the difference. */
  base: number; code: number; amount: number;
  status: PayStatus;
  submitted: Date;
  decided?: Date;
  startsOn?: Date; endsOn?: Date;
  reason?: { en: string; id: string };
  childEmail: string; parentName: string;
  /** The payment this one upgrades. */
  upgradeOf?: string;
  /** The child's sign-up code while the invitation waits (approved, child has no account yet). */
  onboarding?: string;
}
export interface PlanState {
  kind: PlanKind;
  tier: Tier;
  length: Length;
  endsOn: Date | null;
  betaEndsOn: Date | null;
  payments: Payment[];
  codes: LinkCode[];
  linked: string[];
  uses: Date[];
  lock: { reason: LockReason; n: number } | null;
}

export const SAMPLE_CHILD_EMAIL = "dimas.saputra@example.com";
export const SAMPLE_PARENT = "Rahma Sari";

const pay = (p: Omit<Payment, "ref" | "token" | "code" | "amount"> & { seed: string }): Payment => {
  const { seed, ...rest } = p;
  const code = sampleCode(seed);
  return { ...rest, ref: makeReference(seed), token: `tok-${seed}`, code, amount: withCode(p.base, code) };
};

/** The sample family: Practice in September, Practice + AI Tutor since 27 October (one month, approved). */
const START: PlanState = {
  kind: "full",
  tier: "practice_tutor",
  length: "monthly",
  endsOn: new Date(2026, 10, 26),
  betaEndsOn: null,
  payments: [
    pay({ seed: "oct", tier: "practice_tutor", length: "monthly", method: "qris", base: priceOf("practice_tutor", "monthly"), status: "approved", submitted: new Date(2026, 9, 26), decided: new Date(2026, 9, 27), startsOn: new Date(2026, 9, 27), endsOn: new Date(2026, 10, 26), childEmail: SAMPLE_CHILD_EMAIL, parentName: SAMPLE_PARENT }),
    pay({ seed: "sep", tier: "practice", length: "monthly", method: "qris", base: priceOf("practice", "monthly"), status: "approved", submitted: new Date(2026, 8, 26), decided: new Date(2026, 8, 27), startsOn: new Date(2026, 8, 27), endsOn: new Date(2026, 9, 26), childEmail: SAMPLE_CHILD_EMAIL, parentName: SAMPLE_PARENT }),
  ],
  codes: [],
  linked: ["Dimas"],
  uses: [],
  lock: null,
};

let state: PlanState = START;
const subs = new Set<() => void>();
function set(next: PlanState) { state = next; subs.forEach((f) => f()); }
const patchPay = (ref: string, f: (p: Payment) => Payment) => state.payments.map((p) => (p.ref === ref ? f(p) : p));

export interface NewPayment { tier: Tier; length: Length; method: PayMethod; childEmail: string; parentName: string; code?: number; upgradeOf?: string; base?: number }

export const planStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(START); },
  /** A family that just signed up: the free plan, with no payments, codes or linked child from the sample family
   *  (glitch check 25 Dec: a new parent saw the sample's paid plan on the dashboard). */
  newFamily() { set({ ...START, kind: "free", endsOn: null, payments: [], codes: [], linked: [], uses: [], lock: null }); },
  /** Put a saved state back (a demo screen that changed the plan, on close). */
  restore(s: PlanState) { set(s); },
  /** Demo menu: Plan free / full / beta. A free plan starts with this week's 5 solutions. */
  setKind(kind: PlanKind) {
    set({ ...state, kind, lock: null, uses: [], endsOn: kind === "full" ? state.endsOn ?? START.endsOn : kind === "free" ? null : state.endsOn });
  },
  setTier(tier: Tier) { set({ ...state, tier, lock: null }); },
  /** "I've paid": a new payment waiting for a founder to check it. Returns it (the page opens its status link). */
  submit(n: NewPayment, today: Date): Payment {
    const seed = `${today.getTime()}-${state.payments.length}-${n.tier}-${n.length}`;
    const base = n.base ?? priceOf(n.tier, n.length);
    const code = n.code ?? sampleCode(seed);
    const p: Payment = { ref: makeReference(seed), token: `tok-${seed}`, tier: n.tier, length: n.length, method: n.method, base, code, amount: withCode(base, code), status: "awaiting_approval", submitted: today, childEmail: n.childEmail, parentName: n.parentName, upgradeOf: n.upgradeOf };
    set({ ...state, payments: [p, ...state.payments] });
    return p;
  },
  /** A founder's decision, or time passing (expired). Approve opens the plan; refund ends the access it gave. */
  decide(ref: string, status: PayStatus, today: Date, reason?: { en: string; id: string }) {
    const p = state.payments.find((x) => x.ref === ref);
    if (!p) return;
    if (status === "approved") {
      const old = p.upgradeOf ? state.payments.find((x) => x.ref === p.upgradeOf) : undefined;
      const endsOn = old?.endsOn && p.length === "monthly" ? old.endsOn : accessEnd(today, p.length);
      const fresh = !state.linked.length;
      set({ ...state, kind: "full", tier: p.tier, length: p.length, endsOn, lock: null,
        payments: patchPay(ref, (x) => ({ ...x, status, decided: today, startsOn: today, endsOn, reason: undefined, onboarding: fresh ? "JOIN-7QK4" : undefined })) });
      return;
    }
    if (status === "refunded") {
      const active = state.payments.find((x) => x.status === "approved" && x.ref !== ref && x.endsOn && x.endsOn >= today);
      set({ ...state, kind: active ? state.kind : "free", endsOn: active ? active.endsOn ?? null : null, payments: patchPay(ref, (x) => ({ ...x, status, decided: today })) });
      return;
    }
    set({ ...state, payments: patchPay(ref, (x) => ({ ...x, status, decided: today, reason: status === "rejected" ? reason : x.reason })) });
  },
  /** A new screenshot after a rejection: back to waiting. */
  reupload(ref: string, today: Date) { set({ ...state, payments: patchPay(ref, (x) => ({ ...x, status: "awaiting_approval", submitted: today, reason: undefined, decided: undefined })) }); },
  /** Demo: move the end of paid access (renewal reminder, plan ended and back to free). */
  setEnds(endsOn: Date | null, today: Date) {
    const ended = !endsOn || endsOn < today;
    set({ ...state, endsOn, kind: ended ? (state.kind === "beta" ? "beta" : "free") : "full", lock: null });
  },
  setBetaEnds(betaEndsOn: Date | null) { set({ ...state, betaEndsOn }); },
  /** A child taps "Share a code": a new one-time code; the child's older unused codes stop working. */
  shareCode(child: string, now: Date): LinkCode {
    const c: LinkCode = { code: makeLinkCode(`${child}-${now.getTime()}-${state.codes.length}`), child, madeAt: now, used: false };
    set({ ...state, codes: [c, ...state.codes.filter((x) => x.child !== child || x.used)] });
    return c;
  },
  /** A parent typed a code on /parent. */
  link(raw: string, now: Date): LinkResult {
    const r = checkLinkCode(raw, state.codes, state.linked, now);
    if (r.ok) set({ ...state, codes: state.codes.map((c) => (c.child === r.child && !c.used ? { ...c, used: true } : c)), linked: state.linked.includes(r.child) ? state.linked : [...state.linked, r.child] });
    return r;
  },
  /** Demo: a code made `hours` ago (to show the expired state). */
  ageCodes(hours: number) { set({ ...state, codes: state.codes.map((c) => ({ ...c, madeAt: new Date(c.madeAt.getTime() - hours * 3_600_000) })) }); },
  setLinked(linked: string[]) { set({ ...state, linked }); },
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

/** The newest payment, the one the status page shows by default. */
export const latestPayment = (s: PlanState) => s.payments[0];
export const sampleDayBefore = (d: Date, n: number) => addDays(d, -n);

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
  const r = lockForTier(state.kind, state.tier, target);
  if (!r) return false;
  planStore.showLock(r);
  return true;
}
