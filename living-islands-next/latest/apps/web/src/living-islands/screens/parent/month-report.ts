/* The monthly parent report (approved by Alvaro on 3 Nov 2026): the numbers behind the email sent on the 1st.
 * Pure functions only, so they can be tested and later run on the server that sends the email:
 *   compareMonths    this month vs last month: study time, active days, questions answered, accuracy
 *   subjectRows      time and accuracy by subject (Maths, English, GAT)
 *   costliestTopics  the 3 topics that cost the most marks this month
 *   oneToWorkOn      the topic with the most marks to gain (the top costly one)
 *   oneThatImproved  the topic whose accuracy rose the most since last month (fair sample sizes only)
 *   cycleDates       the next ASEAN Scholarship dates and the months left to the test (all estimates)
 * Calm on purpose: there is no "behind" or "failing" here, only what moved and where the marks are.
 * The two sample months are made from the sample progress (the islands, English stop and GAT rules the sample
 * student has reached), with counts marked `// NEW` until the API has them. */
import { ISLANDS } from "../../course";
import { ENGLISH_MODULES } from "../../lib/english-index";
import { lessonById, type LessonId } from "../../lib/gat-curriculum";
import { sampleProgress } from "../../sample-progress";
import type { Lang } from "./parent-data";

export type SubjectKey = "maths" | "english" | "gat";
export const SUBJECT_KEYS: SubjectKey[] = ["maths", "english", "gat"];

/** One topic's month: questions asked, right first try, marks each question is worth. */
export interface TopicMonth { subject: SubjectKey; code: string; title: string; asked: number; right: number; marks: number }
export interface SubjectMonth { minutes: number; answered: number; right: number }
export interface MonthStats {
  /** Year and month (0 = January) the numbers are for. */
  y: number; m: number;
  days: number;
  bySubject: Record<SubjectKey, SubjectMonth>;
  topics: TopicMonth[];
}

/* ---------------- small helpers ---------------- */

/** Percent right, rounded; null when nothing was answered (we never show 0% for "no data"). */
export function accuracy(right: number, answered: number): number | null {
  return answered > 0 ? Math.round((right / answered) * 100) : null;
}
export function totals(s: MonthStats): SubjectMonth {
  return SUBJECT_KEYS.reduce((a, k) => ({ minutes: a.minutes + s.bySubject[k].minutes, answered: a.answered + s.bySubject[k].answered, right: a.right + s.bySubject[k].right }), { minutes: 0, answered: 0, right: 0 });
}
/** "6 h 10 min" or "6 j 10 mnt". */
export function fmtTime(min: number, lang: Lang): string {
  const id = lang === "id", h = Math.floor(min / 60), r = Math.round(min % 60);
  const H = id ? " j" : " h", M = id ? " mnt" : " min";
  if (!h) return r + M;
  return r ? h + H + " " + r + M : h + H;
}
const lost = (t: TopicMonth) => Math.max(0, t.asked - t.right) * t.marks;
const key = (t: { subject: SubjectKey; code: string }) => t.subject + "/" + t.code;

/* ---------------- this month vs last month ---------------- */

export type MetricKey = "time" | "days" | "answered" | "accuracy";
/** `diff` is now minus last month (accuracy in points); null when one side has no data. */
export interface MetricRow { k: MetricKey; now: number | null; prev: number | null; diff: number | null }

export function compareMonths(now: MonthStats, prev: MonthStats | null): MetricRow[] {
  const a = totals(now), b = prev ? totals(prev) : null;
  const row = (k: MetricKey, x: number | null, y: number | null): MetricRow => ({ k, now: x, prev: y, diff: x === null || y === null ? null : x - y });
  return [
    row("time", a.minutes, b ? b.minutes : null),
    row("days", now.days, prev ? prev.days : null),
    row("answered", a.answered, b ? b.answered : null),
    row("accuracy", accuracy(a.right, a.answered), b ? accuracy(b.right, b.answered) : null),
  ];
}

/* ---------------- by subject ---------------- */

export interface SubjectRowData { k: SubjectKey; minutes: number; share: number; acc: number | null; prevMinutes: number | null; prevAcc: number | null }

export function subjectRows(now: MonthStats, prev: MonthStats | null): SubjectRowData[] {
  const all = totals(now).minutes;
  return SUBJECT_KEYS.map((k) => {
    const s = now.bySubject[k], p = prev?.bySubject[k];
    return { k, minutes: s.minutes, share: all ? Math.round((s.minutes / all) * 100) : 0, acc: accuracy(s.right, s.answered), prevMinutes: p ? p.minutes : null, prevAcc: p ? accuracy(p.right, p.answered) : null };
  });
}

/* ---------------- the topics ---------------- */

export interface CostlyTopic extends TopicMonth { lost: number; acc: number }

/** The topics that cost the most marks this month: marks missed (questions not right first try x marks each).
 * Ties: lower accuracy first, then the order the topics came in. Topics with nothing lost are left out. */
export function costliestTopics(now: MonthStats, n = 3): CostlyTopic[] {
  return now.topics
    .map((t, i) => ({ t: { ...t, lost: lost(t), acc: accuracy(t.right, t.asked) ?? 0 }, i }))
    .filter((x) => x.t.lost > 0)
    .sort((x, y) => y.t.lost - x.t.lost || x.t.acc - y.t.acc || x.i - y.i)
    .slice(0, n)
    .map((x) => x.t);
}

/** One thing to work on: the topic with the most marks to gain. */
export function oneToWorkOn(now: MonthStats): CostlyTopic | null { return costliestTopics(now, 1)[0] ?? null; }

export interface Improved extends TopicMonth { acc: number; prevAcc: number; gain: number }
/** One thing that improved: the biggest accuracy rise on a topic practised in both months, with at least
 * `minAsked` questions each month (so 1 of 1 doesn't count as 100%). Not the topic picked to work on.
 * Null when nothing rose: the email then says so plainly instead of inventing a win. */
export function oneThatImproved(now: MonthStats, prev: MonthStats | null, minAsked = 5, skip?: { subject: SubjectKey; code: string } | null): Improved | null {
  if (!prev) return null;
  const before = new Map(prev.topics.map((t) => [key(t), t]));
  let best: Improved | null = null;
  for (const t of now.topics) {
    const p = before.get(key(t));
    if (!p || t.asked < minAsked || p.asked < minAsked || (skip && key(skip) === key(t))) continue;
    const acc = accuracy(t.right, t.asked) ?? 0, prevAcc = accuracy(p.right, p.asked) ?? 0, gain = acc - prevAcc;
    if (gain > 0 && (!best || gain > best.gain)) best = { ...t, acc, prevAcc, gain };
  }
  return best;
}

export interface MonthReport { rows: MetricRow[]; subjects: SubjectRowData[]; costly: CostlyTopic[]; workOn: CostlyTopic | null; improved: Improved | null }
export function monthReport(now: MonthStats, prev: MonthStats | null): MonthReport {
  const costly = costliestTopics(now, 3), workOn = costly[0] ?? null;
  return { rows: compareMonths(now, prev), subjects: subjectRows(now, prev), costly, workOn, improved: oneThatImproved(now, prev, 5, workOn) };
}

/* ---------------- the ASEAN Scholarship dates ---------------- */

export const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "April 2027" to { y: 2027, m: 3 }. "Not sure yet" (or anything else) falls back to April of the coming cycle. */
export function parseTestMonth(t: string, from: { y: number; m: number }): { y: number; m: number } {
  const [mon, yr] = t.split(" "), m = MONTHS_EN.indexOf(mon ?? ""), y = Number(yr);
  if (m >= 0 && Number.isInteger(y)) return { y, m };
  return { y: from.m > 3 ? from.y + 1 : from.y, m: 3 };
}
export function monthsBetween(a: { y: number; m: number }, b: { y: number; m: number }): number { return (b.y - a.y) * 12 + (b.m - a.m); }

export type CycleKey = "open" | "close" | "test" | "interview";
/** One step of the cycle: from month to month (the same for one month), and months away from `from`. */
export interface CycleDate { k: CycleKey; y: number; m: number; toM: number; away: number }
/** The usual cycle (estimates, checked against past years; the real dates come from MOE each year):
 * applications open about January and close about February, selection tests in the student's test month
 * (usually April), interviews about May to early June. Only steps that haven't finished yet. */
export function cycleDates(from: { y: number; m: number }, testMonth: string): CycleDate[] {
  const t = parseTestMonth(testMonth, from), y = t.y;
  const all: CycleDate[] = [
    { k: "open", y, m: 0, toM: 0, away: 0 },
    { k: "close", y, m: 1, toM: 1, away: 0 },
    { k: "test", y, m: t.m, toM: t.m, away: 0 },
    { k: "interview", y, m: 4, toM: 5, away: 0 },
  ];
  return all.map((d) => ({ ...d, away: monthsBetween(from, d) })).filter((d) => monthsBetween(from, { y: d.y, m: d.toM }) >= 0);
}

/* ---------------- the sample months ---------------- */

/** Topic names from where the sample student is: finished and current maths islands, the English stop, GAT rules. */
const isl = (i: number) => ISLANDS[Math.min(Math.max(i, 0), ISLANDS.length - 1)]!;
const MI = sampleProgress.maths.island;
const EN_MOD = ENGLISH_MODULES[sampleProgress.english.module] ?? ENGLISH_MODULES[0]!;
const enL = (i: number) => EN_MOD.lessons[i] ?? EN_MOD.lessons[0]!;
const gat = (id: LessonId) => lessonById(id);
const mt = (i: number, asked: number, right: number): TopicMonth => ({ subject: "maths", code: isl(i).code, title: isl(i).title, asked, right, marks: 2 });
const et = (i: number, asked: number, right: number): TopicMonth => ({ subject: "english", code: enL(i).lesson_code, title: enL(i).title, asked, right, marks: 1 });
const gt = (id: LessonId, asked: number, right: number): TopicMonth => ({ subject: "gat", code: id, title: gat(id).name, asked, right, marks: 1 });

/** October 2026: on the current island, plus the last two islands as review. */
export const SAMPLE_MONTH: MonthStats = { // NEW: sample until the API has it
  y: 2026, m: 9, days: 17,
  bySubject: { maths: { minutes: 220, answered: 80, right: 60 }, english: { minutes: 110, answered: 48, right: 33 }, gat: { minutes: 40, answered: 42, right: 29 } },
  topics: [mt(MI, 46, 30), mt(MI - 1, 24, 21), mt(MI - 2, 10, 9), et(0, 20, 15), et(3, 16, 8), et(2, 12, 10), gt("turn", 24, 14), gt("each", 18, 15)],
};
/** September 2026: the first islands and the start of English and GAT. */
export const SAMPLE_PREV_MONTH: MonthStats = { // NEW: sample until the API has it
  y: 2026, m: 8, days: 12,
  bySubject: { maths: { minutes: 150, answered: 58, right: 41 }, english: { minutes: 70, answered: 22, right: 13 }, gat: { minutes: 25, answered: 20, right: 12 } },
  topics: [mt(MI - 2, 40, 31), mt(MI - 1, 18, 10), et(0, 14, 9), et(1, 8, 4), gt("look", 8, 5), gt("each", 12, 7)],
};
/** The day the email goes out: the 1st of the next month. */
export const SAMPLE_SENT = { y: 2026, m: 10, d: 1 }; // NEW: sample until the API has it
