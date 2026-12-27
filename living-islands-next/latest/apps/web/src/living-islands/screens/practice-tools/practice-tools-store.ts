/* State for the short test, messages and reminders, the tryout and the new settings. In memory for the preview.
 * // NEW: language, reminders and tryout sign-up are profile fields in the API; quiet hours are a parent setting;
 * the inbox is a messages endpoint; wrong keys come from the attempt history. */
import { useSyncExternalStore } from "react";

import type { Question as GatQuestion } from "../../lib/gatgen";
import { DEFAULT_REMINDER_TIME, SAMPLE_QUIET, type Quiet, type Reminders } from "./messages-rules";
import type { Track } from "../../student-store";
import type { PartKind } from "./short-test-rules";
import type { TestAnswer } from "./test-marking";

export type AppLang = "en" | "id";
/** A taken tryout: the answers given (marked when shown) and when. */
export interface TryoutResult { answers: Record<string, TestAnswer>; track: Track }

export interface PracticeToolsState {
  lang: AppLang;
  reminders: Reminders;
  quiet: Quiet;
  /** inbox messages opened */
  read: string[];
  /** questions missed in short tests taken here, by part */
  wrong: Record<PartKind, string[]>;
  wrongGat: GatQuestion[];
  /** tryout ids signed up for, and results of the ones taken */
  signed: string[];
  taken: Record<string, TryoutResult>;
}

const START: PracticeToolsState = {
  lang: "en",
  reminders: { on: true, time: DEFAULT_REMINDER_TIME, days: null },
  quiet: SAMPLE_QUIET,
  read: [],
  wrong: { maths: [], english: [], gat: [] },
  wrongGat: [],
  signed: [],
  taken: {},
};
let state = START;
const subs = new Set<() => void>();
const set = (p: Partial<PracticeToolsState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };

export const practiceToolsStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(START); },
  setLang(lang: AppLang) { set({ lang }); },
  setReminders(r: Partial<Reminders>) { set({ reminders: { ...state.reminders, ...r } }); },
  /** Parent side only: the child's screens never call this. */
  setQuiet(q: Partial<Quiet>) { set({ quiet: { ...state.quiet, ...q } }); },
  markRead(id: string) { if (!state.read.includes(id)) set({ read: [...state.read, id] }); },
  markAllRead(ids: string[]) { set({ read: [...new Set([...state.read, ...ids])] }); },
  /** After a short test: the ones missed this time replace that part's list; right ones drop off. */
  finishedTest(kind: PartKind, tried: string[], wrong: string[], gat: GatQuestion[] = []) {
    const keep = state.wrong[kind].filter((k) => !tried.includes(k));
    set({ wrong: { ...state.wrong, [kind]: [...keep, ...wrong] }, wrongGat: kind === "gat" ? [...state.wrongGat.filter((q) => !gat.includes(q)), ...gat] : state.wrongGat });
  },
  signUp(id: string, on = true) { set({ signed: on ? [...new Set([...state.signed, id])] : state.signed.filter((x) => x !== id) }); },
  tookTryout(id: string, r: TryoutResult) { set({ taken: { ...state.taken, [id]: r }, signed: [...new Set([...state.signed, id])] }); },
};
export const usePracticeTools = () => useSyncExternalStore(practiceToolsStore.subscribe, practiceToolsStore.get, practiceToolsStore.get);
