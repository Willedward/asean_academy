/* ------------------------------------------------------------------------------------------------
 * Essays handed in and waiting for their AI feedback (QA T2-14; AI only since 16 Dec 2026). Kept in memory for the preview, like
 * misc/celebrate-store.ts; in the app this comes from the essay feedback API. Essay practice and the essay
 * checkpoint add to it when the student hands in; the Harbour board, the essay start screen and the
 * composition stop pages show what is waiting.
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";

export interface HandedIn {
  id: number;
  /** "E6" to "E9" for essay practice; "checkpoint" for the essay checkpoint. */
  code: string;
  from: "practice" | "checkpoint";
  kind: "draft" | "final";
  /** The prompt's short name. */
  prompt: string;
  words: number;
  photo: boolean;
}

/** How long feedback takes, as the screens say it. */
export const FEEDBACK_WAIT = "usually ready in about a minute";

let list: HandedIn[] = [];
let nextId = 1;
const subs = new Set<() => void>();

export const essayStore = {
  get: (): HandedIn[] => list,
  add(e: Omit<HandedIn, "id">) { list = [...list, { ...e, id: nextId++ }]; subs.forEach((f) => f()); },
  reset() { list = []; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

/** Essays waiting for feedback (all, or one stop's). */
export function useEssays(code?: string): HandedIn[] {
  const all = useSyncExternalStore(essayStore.subscribe, essayStore.get, essayStore.get);
  return code ? all.filter((e) => e.code === code) : all;
}

/** "E6 essay, final: School newsletter" / "Essay mock: Prompt name" (U-20: the mock is not an island checkpoint). */
export function essayLabel(e: HandedIn): string {
  return e.from === "checkpoint" ? `Essay mock: ${e.prompt}` : `${e.code} essay, ${e.kind}: ${e.prompt}`;
}
