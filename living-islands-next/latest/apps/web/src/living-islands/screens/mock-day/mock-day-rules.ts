/* ------------------------------------------------------------------------------------------------
 * Mock day: the three papers on paper, in one day, two weeks before the test. Pure.
 * From MOE (selection process FAQ, read 4 Dec 2026): all tests are on one day, in this order: Maths, a lunch break,
 * English, a 30-minute break, then the General Ability Test.
 * Ours, because MOE gives none: the start time, the lunch hour, and the GAT length.
 * The papers keep the lengths and rules of our own mocks (G47 is on hold), so Maths is 120, English 90 and GAT 60 minutes.
 * ---------------------------------------------------------------------------------------------- */
import { MODES, type Question as GatQuestion } from "../../lib/gatgen";
import type { EnglishPart, EnglishQuestion } from "../../lib/english-course";
import { ENGLISH_MOCK_MINUTES } from "../mocks/english-mock-rules";
import { MATHS_MOCKS } from "../mocks/maths-mock-rules";
import type { MockSubject } from "../after-mock/after-mock-rules";

export type BlockId = MockSubject | "lunch" | "break";
export interface Block { id: BlockId; paper: boolean; minutes: number }
export const BLOCKS: Block[] = [
  { id: "maths", paper: true, minutes: MATHS_MOCKS.sec1.minutes },
  { id: "lunch", paper: false, minutes: 60 },
  { id: "english", paper: true, minutes: ENGLISH_MOCK_MINUTES },
  { id: "break", paper: false, minutes: 30 },
  { id: "gat", paper: true, minutes: MODES["2024"].minutes },
];
export const PAPERS: MockSubject[] = ["maths", "english", "gat"];

/** Minutes after midnight. */
export const START = 9 * 60;
export const clockTime = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
export interface Slot extends Block { from: number; to: number }
export function timetable(start = START, blocks = BLOCKS): Slot[] {
  let t = start;
  return blocks.map((b) => { const from = t; t += b.minutes; return { ...b, from, to: t }; });
}

/** The fixed day is the first one; the others are for a family that can't make it. All in March, 1 to 2 weeks before MOE's tests (3 and 4 April 2027, may change). */
export const DAYS = ["2027-03-20", "2027-03-21", "2027-03-27"] as const;
export type MockDate = (typeof DAYS)[number];
const D: Record<"en" | "id", { day: string[]; month: string }> = {
  en: { day: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], month: "March" },
  id: { day: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"], month: "Maret" },
};
export function dateText(d: MockDate, lang: "en" | "id" = "en"): string {
  const day = D[lang].day[new Date(`${d}T12:00:00`).getDay()]!, n = +d.slice(8);
  return lang === "en" ? `${day} ${n} ${D.en.month}` : `${day}, ${n} ${D.id.month}`;
}

/** "1:59:07", "29:30" */
export function bigClock(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
}
export const length = (min: number) => (min % 60 === 0 ? `${min / 60} hour${min === 60 ? "" : "s"}` : min > 60 ? `${Math.floor(min / 60)} hour ${min % 60} minutes` : `${min} minutes`);

/* ---------- the answers typed in afterwards ---------- */

export type EnglishSheet = Record<string, Record<number, string | string[]>>;
export interface Sheet { maths: string[][]; english: EnglishSheet; gat: number[] }
export const emptySheet = (): Sheet => ({ maths: [], english: {}, gat: [] });

const has = (v: string | string[] | undefined) => !!v && (typeof v === "string" ? v.trim() : v).length > 0;
/** Answers filled in on each paper. */
export const filled = (s: Sheet): Record<MockSubject, number> => ({
  maths: s.maths.reduce((a, q) => a + (q ?? []).filter((v) => has(v)).length, 0),
  english: Object.values(s.english).reduce((a, q) => a + Object.values(q).filter(has).length, 0),
  gat: s.gat.filter((x) => x !== undefined && x >= 0).length,
});

/** Tapping the chosen GAT letter again clears it. */
export function pickGat(list: number[], i: number, k: number): number[] {
  const out = Array.from({ length: Math.max(list.length, i + 1) }, (_, j) => list[j] ?? -1);
  out[i] = out[i] === k ? -1 : k;
  return out;
}
/** One English answer: a letter (again to clear), several letters, or a word. */
export function pickEnglish(p: EnglishPart, now: string | string[] | undefined, key: string): string | string[] {
  if (p.response.type !== "multiple_response") return now === key ? "" : key;
  const list = Array.isArray(now) ? now : [];
  return list.includes(key) ? list.filter((x) => x !== key) : [...list, key].sort();
}

/** Demo only: a made-up GAT sheet, weaker later on, the last 6 blank. */
// NEW: sample until the API has it
export const sampleGat = (qs: GatQuestion[]): number[] => qs.map((q, i) => (i >= qs.length - 6 ? -1 : ((i * 41) % 100) / 100 < 0.93 - (i / qs.length) * 0.5 ? q.answerIndex : (q.answerIndex + 1) % q.options.length));
export const sampleEnglishSheet = (qs: EnglishQuestion[], answer: (p: EnglishPart, i: number) => string | string[]): EnglishSheet => {
  let c = 5;
  return Object.fromEntries(qs.map((q) => [q.stable_key, Object.fromEntries(q.parts.map((p) => [p.position, answer(p, c++)]))]));
};
