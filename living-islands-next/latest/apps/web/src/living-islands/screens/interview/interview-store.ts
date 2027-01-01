/* The child's practice recordings. They live in this page's memory only: nothing is uploaded or saved, and they are gone
 * when the app is closed. The newest is kept for each question, with its self-check. */
import { useSyncExternalStore } from "react";

import type { CheckId } from "./interview-rules";

export interface Take { cardId: string; q: string; secs: number; /** A blob: address, or none when the microphone wasn't used. */ url?: string; checks: CheckId[] }
interface State { takes: Take[] }
let state: State = { takes: [] };
const subs = new Set<() => void>();
const set = (takes: Take[]) => { state = { takes }; subs.forEach((f) => f()); };
const free = (t?: Take) => { if (t?.url) URL.revokeObjectURL(t.url); };

export const interviewStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Newest first. A new take of the same question replaces the old one. */
  save(t: Take) { free(state.takes.find((x) => x.cardId === t.cardId)); set([t, ...state.takes.filter((x) => x.cardId !== t.cardId)]); },
  check(cardId: string, id: CheckId) { set(state.takes.map((t) => (t.cardId !== cardId ? t : { ...t, checks: t.checks.includes(id) ? t.checks.filter((x) => x !== id) : [...t.checks, id] }))); },
  remove(cardId: string) { free(state.takes.find((x) => x.cardId === cardId)); set(state.takes.filter((x) => x.cardId !== cardId)); },
  reset() { state.takes.forEach(free); set([]); },
};
export const useInterview = () => useSyncExternalStore(interviewStore.subscribe, interviewStore.get, interviewStore.get);
