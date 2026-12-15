/* The student's first readiness check, kept while they do other things (4 Dec 2026). Leaving halfway keeps the answers,
 * so Home, Plan, Me and the parent page can say "2 of 6 parts done" and the check carries on at the same question.
 * In memory for the preview. In the app: // NEW (GET /diagnostics/next already resumes an attempt; it needs the parts). */
import { useSyncExternalStore } from "react";

import type { CheckRun } from "./check-flow";

export interface ReadinessState {
  run: CheckRun | null;
  /** The student closed the check, so Home stops putting it first and keeps a quieter link. */
  later: boolean;
}
const EMPTY: ReadinessState = { run: null, later: false };
let state: ReadinessState = EMPTY;
const subs = new Set<() => void>();
function set(next: ReadinessState) { state = next; subs.forEach((f) => f()); }

export const readinessStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(EMPTY); },
  save(run: CheckRun) { set({ ...state, run }); },
  putOff() { if (!state.later) set({ ...state, later: true }); },
};
export function useReadiness(): ReadinessState {
  return useSyncExternalStore(readinessStore.subscribe, readinessStore.get, readinessStore.get);
}

export interface CheckStatus { state: "none" | "progress" | "done"; partsDone: number; later: boolean }
export function checkStatus(s: ReadinessState): CheckStatus {
  const run = s.run;
  return { state: run?.first ? "done" : run?.started ? "progress" : "none", partsDone: run?.part ?? 0, later: s.later };
}
