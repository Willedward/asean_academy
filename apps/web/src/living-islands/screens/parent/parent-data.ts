/* The parent's view: words and sample numbers (prototype pvmod.js, v25 version, plus regmod.js v25.15 PV_SUBJ).
 * A private link, no sign-in, scores only, never answers. It stops after 30 days or when the student turns it off.
 * Backend ask (READINESS.md): POST /diagnostics/sessions/{id}/share, not built yet. Everything below that the API
 * doesn't have yet is marked `// NEW: sample until the API has it`. */
import { SAMPLE_READINESS, SELECTION_TEST, groupPct, type Band } from "../pages/me/data";

export type Lang = "en" | "id";
export type ReportKind = "first" | "progress";
export type LinkStatus = "active" | "off" | "expired";

/* ---------------- words ---------------- */

const MON: Record<Lang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  id: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
};
export const DAY: Record<Lang, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  id: ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"],
};
const BAND_WORDS: Record<Band, [string, string]> = { getting_started: ["Getting started", "Baru memulai"], on_track: ["On track", "Sesuai jalur"], ahead: ["Ahead", "Lebih maju"] };
/** Free call times (V2). */
export const SLOTS: [string, string][] = [ // NEW: sample until the API has it
  ["Sat 24 Oct, 10:00 WIB", "Sab 24 Okt, 10.00 WIB"],
  ["Sun 25 Oct, 19:00 WIB", "Min 25 Okt, 19.00 WIB"],
  ["Wed 28 Oct, 19:30 WIB", "Rab 28 Okt, 19.30 WIB"],
];

/** The prototype's tr(), pvNum(), pvBand(), pvDate() and pvTest() for one language. */
export function words(lang: Lang) {
  const id = lang === "id";
  return {
    lang,
    t: (en: string, ind: string) => (id ? ind : en),
    num: (x: number | string) => (id ? String(x).replace(".", ",") : String(x)),
    band: (b: Band) => BAND_WORDS[b][id ? 1 : 0],
    date: (d: number, m: number, y?: number, short?: boolean) => {
      let n = MON[lang][m] ?? ""; if (short) n = n.slice(0, 3);
      return d + " " + n + (y ? " " + y : "");
    },
    test: (t: string) => {
      const x = t === "Not sure yet" ? "April 2027" : t;
      return id ? x.replace("March", "Maret").replace("May", "Mei") : x;
    },
    slot: (i: number) => SLOTS[i]?.[id ? 1 : 0] ?? "",
  };
}
export type Words = ReturnType<typeof words>;

/* ---------------- the two readiness checks ---------------- */

export interface Topic { code: string; title: string; level: 1 | 2 }
export interface TopicScore extends Topic { pct: number }
export interface CheckResult { pct: number; band: Band; got?: number; max?: number; groups: TopicScore[] }

/** Topics in the order the readiness form asks them (the order ties are broken in). */
const FORM_ORDER: [string, 1 | 2][] = [
  ["N1", 1], ["N2", 1], ["N2", 2], ["N3", 1], ["N4", 1], ["N5", 1], ["N5", 2], ["N6", 1], ["N6", 2], ["N7", 1], ["N7", 2],
  ["G1", 1], ["G2", 2], ["G4", 2], ["G5", 1], ["G5", 2], ["S1", 1], ["S1", 2], ["S2", 2],
];
/** Final readiness check per topic, in FORM_ORDER (the prototype's sample final check). */
const FINAL_PCT = [67, 50, 100, 100, 100, 100, 100, 100, 100, 100, 40, 50, 100, 50, 50, 100, 40, 100, 100]; // NEW: sample until the API has it

function topicOf(code: string, level: 1 | 2) {
  const g = SAMPLE_READINESS.groups.find((x) => x.code === code && x.level === level);
  return { code, level, title: g?.title ?? code, pct: g ? groupPct(g) : 0 };
}
/** The first readiness check (start of the beta), same sample as Me > Readiness. */
export const FIRST_CHECK: CheckResult = {
  got: SAMPLE_READINESS.got, max: SAMPLE_READINESS.max, pct: SAMPLE_READINESS.pct, band: SAMPLE_READINESS.band,
  groups: FORM_ORDER.map(([c, l]) => topicOf(c, l)),
};
/** The final readiness check (end of the beta). */
export const FINAL_CHECK: CheckResult = { // NEW: sample until the API has it
  pct: 82.7, band: "ahead",
  groups: FORM_ORDER.map(([c, l], i) => ({ ...topicOf(c, l), pct: FINAL_PCT[i] ?? 0 })),
};
export const CHECK_DATE = { d: 23, m: 9, y: 2026 }; // NEW: sample until the API has it (first check: 23 October 2026)

/** Lowest topics first; the first three are "Working on next" (prototype dgScore recs). */
export function nextTopics(r: CheckResult, n = 3): TopicScore[] { return r.groups.slice().sort((a, b) => a.pct - b.pct).slice(0, n); }
/** Topics at 80% and up. */
export function strongTopics(r: CheckResult): TopicScore[] { return r.groups.filter((x) => x.pct >= 80); }

export interface CompareRow extends Topic { pa: number; pb: number; d: number }
/** First vs final (prototype egCompare). */
export function compareChecks(a: CheckResult, b: CheckResult) {
  const key = (t: Topic) => t.code + "/" + t.level;
  const map = new Map<string, CompareRow>();
  a.groups.forEach((x) => map.set(key(x), { code: x.code, title: x.title, level: x.level, pa: x.pct, pb: 0, d: 0 }));
  b.groups.forEach((x) => { const r = map.get(key(x)) ?? { code: x.code, title: x.title, level: x.level, pa: 0, pb: 0, d: 0 }; r.pb = x.pct; map.set(key(x), r); });
  const rows = [...map.values()].map((r) => ({ ...r, d: r.pb - r.pa }));
  const up = rows.filter((r) => r.d > 0).length, down = rows.filter((r) => r.d < 0).length;
  const gains = rows.slice().sort((x, y) => y.d - x.d).filter((r) => r.d > 0).slice(0, 3);
  const work = rows.slice().sort((x, y) => x.pb - y.pb || x.d - y.d).slice(0, 3);
  return { rows, up, down, same: rows.length - up - down, gains, work, delta: Math.round((b.pct - a.pct) * 10) / 10 };
}

/* ---------------- the student and the plan ---------------- */

export const SELECTION_TEST_MONTH = SELECTION_TEST;
/** A study plan as the parent sees it. The prototype's sample student hasn't set one up (PLAN.set false). */
export interface ParentPlan { days: boolean[]; perDay: number }
export const SAMPLE_PLAN: ParentPlan | null = null; // NEW: sample until the API has it
export const SAMPLE_PARENT = "ibu.rahma@email.com"; // NEW: sample until the API has it (the demo's parent)

/* ---------------- the monthly email (V2-22; the report contents approved 3 Nov 2026, numbers in month-report.ts) ---------------- */

/** Where the student is in each subject, the line under each subject row (it needs the island). */
export function subjectLine(k: string, lang: Lang, isl: { n: number; title: string }): string {
  const id = lang === "id";
  if (k === "maths") return id ? "Sekarang di Pulau " + isl.n + ", " + isl.title + ". Pulau 1 dan 2 selesai." : "Now on Island " + isl.n + ", " + isl.title + ". Islands 1 and 2 finished.";
  if (k === "english") return id ? "Kosakata (E1). 48 kata baru dipelajari, 15 sudah dikuasai." : "Vocabulary (E1). 48 new words met, 15 now known well.";
  return id ? "Teka-teki harian di 14 hari. 5 dari 8 pelajaran GAT selesai; tes berwaktu pertama: 63 dari 100." : "Daily puzzles on 14 days. 5 of 8 GAT lessons done; first timed mock: 63 of 100.";
}

/* ---------------- notes for reviewers (the right-hand panel in phone view) ---------------- */

export const NOTES = {
  msg: ["In the beta, the student sends the link: Share with a parent, then Send on WhatsApp. The message is written for them, in the language they pick.", "In V2 it can come from NextScholar automatically, if the student added a parent at sign-up (roadmap V2-04).", "Tap the link preview to open the report."],
  report: ["No sign-in. The link is the key, like a shared Google Doc link.", "Scores only: band, topic scores, next topics and study days. Never answers or mistakes.", "Calm on purpose: no game look, no sounds, fades only.", "EN / ID switch. Topic names stay in English, as in the test.", "The free call card is V2 (roadmap 5.2), shown here so we can design it now."],
  progress: ["After the final check: the band change, both scores and the biggest gains.", "A dip is worded kindly. Never \"failed\" or \"weak\".", "Same rules: no sign-in, scores only, stops after 30 days."],
  gone: ["After 30 days, or when the student turns the link off in Me, Settings.", "Shows no name and no score, so an old link gives nothing away."],
  email: ["Roadmap V2-22, on the 1st of every month, to every family whose parent turned on the monthly report at sign-up or on their dashboard. Sample numbers.", "Approved 3 Nov 2026: one thing to work on and one that improved, this month vs last, time and accuracy by subject, the next dates and test countdown (estimates), the 3 topics costing the most marks, and a PDF copy.", "Never: AI tutor chats, essays or notes. Every email has a stop link.", "Calm wording: what moved and where the marks are, never \"behind\"."],
};
