/* ------------------------------------------------------------------------------------------------
 * Essays handed in and waiting for an alumnus to mark them (QA T2-14). Kept in memory for the preview, like
 * misc/celebrate-store.ts; in the app this comes from the human-marking API. Essay practice and the essay
 * checkpoint add to it when the student hands in; the Harbour board, the essay start screen and the
 * composition stop pages show what is waiting.
 * ---------------------------------------------------------------------------------------------- */
import { useSyncExternalStore } from "react";
import { guardWrite, registerStudentStore } from "../../lib/store";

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

/** How long marking takes, as the screens say it. */
export const MARKING_BACK = "back in about 3 days";

let list: HandedIn[] = [];
let nextId = 1;
const subs = new Set<() => void>();

export const essayStore = {
  get: (): HandedIn[] => list,
  add(e: Omit<HandedIn, "id">) { guardWrite("essayStore"); list = [...list, { ...e, id: nextId++ }]; subs.forEach((f) => f()); },
  reset() { guardWrite("essayStore"); list = []; nextId = 1; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

/** Essays waiting for marking (all, or one stop's). */
export function useEssays(code?: string): HandedIn[] {
  const all = useSyncExternalStore(essayStore.subscribe, essayStore.get, essayStore.get);
  return code ? all.filter((e) => e.code === code) : all;
}

/** "E6 essay, final: School newsletter" / "Essay mock: Prompt name" (U-20: the mock is not an island checkpoint). */
export function essayLabel(e: HandedIn): string {
  return e.from === "checkpoint" ? `Essay mock: ${e.prompt}` : `${e.code} essay, ${e.kind}: ${e.prompt}`;
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("essay", () => essayStore.reset());
