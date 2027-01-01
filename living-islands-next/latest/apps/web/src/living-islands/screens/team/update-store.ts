/* Sample families for the parent update sender, and the log of what each family got. Kept in memory for the preview.
 * // NEW: in the app this needs lessons and minutes per subject for the last 7 days, the newest mock, and a table of
 * sent updates (family, day, language, text, who sent it). */
import { useSyncExternalStore } from "react";

import type { SentUpdate, UpdateFamily } from "./update-rules";

/** The preview's "today" for the team pages. */
export const UPDATE_TODAY = "2026-12-21"; // NEW

export const UPDATE_FAMILIES: UpdateFamily[] = [ // NEW: every name here is made up
  { id: "dimas", child: "Dimas", parent: "Ibu Rahma", lang: "id", entry: "Sec 1", week: { lessons: 5, minutes: { maths: 52, english: 24, gat: 12 } },
    lastMock: { on: "2026-12-19", name: ["maths short paper", "Matematika, versi pendek"], got: 31, max: 50, prev: 26 }, focus: ["redo the Island 3 practice paper, questions 4 to 6", "ulangi latihan Pulau 3, soal 4 sampai 6"] },
  { id: "alya", child: "Alya", parent: "Ibu Ratna", lang: "id", entry: "Sec 1", week: { lessons: 3, minutes: { maths: 40, english: 18 } },
    lastMock: { on: "2026-12-13", name: ["maths short paper", "Matematika, versi pendek"], got: 22, max: 50 } },
  { id: "raka", child: "Raka", parent: "Mr Hendra", lang: "en", entry: "Sec 3", week: { lessons: 6, minutes: { maths: 35, english: 48, gat: 20 } },
    lastMock: { on: "2026-12-20", name: ["full mock", "lengkap"], got: 58, max: 100, prev: 61 }, focus: ["the English summary lesson again", "pelajaran ringkasan bahasa Inggris sekali lagi"] },
  { id: "keisha", child: "Keisha", parent: "Ibu Maya", lang: "id", entry: "Sec 1", week: { lessons: 2, minutes: { maths: 20, gat: 10 } } },
  { id: "tiara", child: "Tiara", parent: "Ibu Lestari", lang: "id", entry: "Sec 3", week: { lessons: 0, minutes: {} },
    lastMock: { on: "2026-12-06", name: ["GAT short paper", "GAT, versi pendek"], got: 14, max: 25 } },
  { id: "nara", child: "Nara", parent: "Mrs Puspita", lang: "en", entry: "Sec 1", week: { lessons: 4, minutes: { maths: 30, english: 22, gat: 15 } },
    lastMock: { on: "2026-12-18", name: ["maths short paper", "Matematika, versi pendek"], got: 40, max: 50, prev: 40 } },
];

const START: SentUpdate[] = [
  { familyId: "raka", on: "2026-12-14", lang: "en", by: "Alvaro", text: "Hello Mr Hendra, this is the NextScholar team. Here is Raka's week in the app (the last 7 days).\n\nRaka finished 4 lessons, 71 minutes in all (maths 30, English 31, GAT 10).\n\nLast mock (full mock, 6 Dec): 61 of 100.\n\nOur suggestion for next week: one English summary lesson.\n\nIf you have any questions, just reply to this message." },
  { familyId: "nara", on: "2026-12-17", lang: "en", by: "William", text: "Hello Mrs Puspita, this is the NextScholar team. (Sample of an earlier update.)" },
  { familyId: "dimas", on: "2026-12-07", lang: "id", by: "Alvaro", text: "Halo Ibu Rahma, ini tim NextScholar. (Contoh kabar sebelumnya.)" },
];

let log: SentUpdate[] = START;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const updateStore = {
  get: () => log,
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  reset() { log = START; emit(); },
  sent(u: SentUpdate) { log = [u, ...log]; emit(); },
  /** Undo: takes the newest entry for that family off again. */
  unsend(familyId: string, on: string) { const i = log.findIndex((x) => x.familyId === familyId && x.on === on); if (i >= 0) { log = log.filter((_, k) => k !== i); emit(); } },
};
export const useUpdateLog = () => useSyncExternalStore(updateStore.subscribe, updateStore.get, updateStore.get);
