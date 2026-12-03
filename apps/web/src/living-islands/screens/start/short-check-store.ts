/* The short public check's answers and rough band, kept in memory for the preview (phase 21).
 *   answers  saved when the check is handed in, before sign-up (the real page keeps them 24 hours on the device)
 *   result   the rough band, worked out once the parent has created the account
 *   fullDone the full check inside the app is done: Me > Readiness and Plan stop showing the rough band
 * In the app: // NEW (a guest attempt joined to the child's account at sign-up). */
import { useSyncExternalStore } from "react";

import type { Answers } from "./readiness-data";
import type { ShortResult } from "./short-check";
import { useStoreSelector, guardWrite, registerStudentStore } from "../../lib/store";

export interface ShortCheckState { answers: Answers | null; savedAt: number | null; result: ShortResult | null; fullDone: boolean }

const EMPTY: ShortCheckState = { answers: null, savedAt: null, result: null, fullDone: false };
const SAVE_MS = 24 * 3600 * 1000;
let state: ShortCheckState = EMPTY;
const subs = new Set<() => void>();
function set(next: ShortCheckState) { guardWrite("shortCheckStore"); state = next; subs.forEach((f) => f()); }

export const shortCheckStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(EMPTY); },
  /** Handed in before sign-up: kept, not marked, nothing shown. */
  save(answers: Answers, now: number = Date.now()) { set({ answers, savedAt: now, result: null, fullDone: false }); },
  /** Saved answers that are still within the 24 hours. */
  saved(now: number = Date.now()): Answers | null {
    return state.answers && state.savedAt !== null && now - state.savedAt < SAVE_MS ? state.answers : null;
  },
  /** The account exists: mark the saved answers and keep the rough band with the account. */
  unlock(score: (answers: Answers) => ShortResult, now: number = Date.now()): ShortResult | null {
    const a = shortCheckStore.saved(now);
    if (!a) return state.result;
    const result = score(a);
    set({ ...state, result });
    return result;
  },
  /** The full check is done; the rough band steps aside. */
  fullCheckDone() { if (state.result && !state.fullDone) set({ ...state, fullDone: true }); },
};

export function useShortCheck(): ShortCheckState {
  return useSyncExternalStore(shortCheckStore.subscribe, shortCheckStore.get, shortCheckStore.get);
}
/** One part of the state; re-renders only when it changes (audit F-12, lib/store.ts). */
export function useShortCheckSelector<T>(select: (s: ShortCheckState) => T): T {
  return useStoreSelector(shortCheckStore, select);
}
/** The rough band to show in the app (Me > Readiness, Plan), or null once the full check is done. */
export function useRoughBand(): ShortResult | null {
  const s = useShortCheck();
  return s.result && !s.fullDone ? s.result : null;
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("short-check", () => set(EMPTY));
