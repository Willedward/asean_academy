/* Sample students for "Needs a hello", and what the team marked and wrote. Kept in memory for the preview.
 * // NEW: in the app this needs one activity date across maths, English and GAT, and a marks and notes table. */
import { useSyncExternalStore } from "react";

import type { Mark, QuietStudent } from "./quiet-rules";

export const SAMPLE_STUDENTS: QuietStudent[] = [ // NEW: every name here is made up
  { id: "alya", name: "Alya", parent: "Ibu Ratna", lang: "id", entry: "Sec 1", joined: "2026-09-28", last: { maths: { on: "2026-11-01", what: "Island 2, lesson 6" }, english: { on: "2026-10-25", what: "Words review" } }, stuck: { subject: "maths", what: ["the Island 2 checkpoint", "ujian akhir Pulau 2"], tries: 4, on: "2026-11-02" } },
  { id: "raka", name: "Raka", parent: "Bapak Hendra", lang: "en", entry: "Sec 3", joined: "2026-10-05", last: { english: { on: "2026-10-30", what: "Lesson 2" }, gat: { on: "2026-10-31", what: "Daily GAT" } }, stuck: { subject: "english", what: ["English lesson 3", "pelajaran 3 bahasa Inggris"], tries: 3, on: "2026-10-31" } },
  { id: "keisha", name: "Keisha", parent: "Ibu Maya", lang: "id", entry: "Sec 1", joined: "2026-10-22", last: {} },
  { id: "farel", name: "Farel", parent: "Bapak Dedi", lang: "id", entry: "Sec 1", joined: "2026-10-30", last: {} },
  { id: "tiara", name: "Tiara", parent: "Ibu Lestari", lang: "id", entry: "Sec 3", joined: "2026-09-12", last: { maths: { on: "2026-10-14", what: "Island 3, lesson 1" }, english: { on: "2026-10-10", what: "Lesson 4" }, gat: { on: "2026-10-13", what: "Daily GAT" } } },
  { id: "bima", name: "Bima", parent: "Ibu Kartika", lang: "en", entry: "Sec 1", joined: "2026-09-20", last: { maths: { on: "2026-10-18", what: "Island 1, lesson 5" } }, stuck: { subject: "maths", what: ["the Island 1 checkpoint", "ujian akhir Pulau 1"], tries: 3, on: "2026-10-21" } },
  { id: "salma", name: "Salma", parent: "Bapak Irfan", lang: "id", entry: "Sec 1", joined: "2026-10-01", last: { gat: { on: "2026-10-26", what: "GAT lesson 2" } } },
  { id: "dion", name: "Dion", parent: "Ibu Sinta", lang: "id", entry: "Sec 3", joined: "2026-09-15", last: { maths: { on: "2026-10-12", what: "Island 4, lesson 2" }, english: { on: "2026-11-02", what: "Lesson 6" } } },
  { id: "nara", name: "Nara", parent: "Ibu Puspita", lang: "en", entry: "Sec 1", joined: "2026-11-02", last: {} },
  { id: "yoga", name: "Yoga", parent: "Bapak Surya", lang: "id", entry: "Sec 1", joined: "2026-09-30", last: { maths: { on: "2026-11-03", what: "Island 2, lesson 2" } } },
];

interface State { marks: Record<string, Mark>; notes: Record<string, string> }
const START: State = { marks: {}, notes: { tiara: "Sample note: school exams until the end of October." } };
let state: State = START;
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const quietStore = {
  get: () => state,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { set(START); },
  /** Puts back an earlier mark, or none: Undo. */
  mark(id: string, m: Mark | undefined) { const marks = { ...state.marks }; if (m) marks[id] = m; else delete marks[id]; set({ marks }); },
  note(id: string, text: string) { set({ notes: { ...state.notes, [id]: text } }); },
};
export const useQuiet = () => useSyncExternalStore(quietStore.subscribe, quietStore.get, quietStore.get);
