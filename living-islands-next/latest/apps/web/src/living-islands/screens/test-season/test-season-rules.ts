/* ------------------------------------------------------------------------------------------------
 * The test season, student side (23 Dec 2026, missing screens 22 Dec rows 4, 14 and 15, Plan row of section 5).
 * No React, so the screens and the tests read the same numbers.
 *   BUSY        the weeks that are busy for every child: Ramadan, Eid, TKA week, the test days. Most are approximate.
 *   planWeeks() every week from now to the test, with how much of a normal week it gets. Busy weeks get lighter,
 *               never empty. The last two weeks before the test are review only, and lighter again.
 *   homePhase() which home a student sees: normal, test this week, test tomorrow, test day, after the test.
 *   planState() the plan's missing states: missed 3 days or more (re-plan), long gap (welcome back), test passed.
 *   comeback()  the lighter week after a long gap, and whether the old streak can be repaired.
 *   recap       the "Your 4 months" card: sample numbers only, the share text and the WhatsApp link.
 * Rules kept: no ranks, no percentiles and no odds of passing. A busy week never stops the plan.
 * Sources: MOE's tentative test days (screens/application/application-rules MOE, read 4 Dec 2026). Ramadan 1448 H is
 * expected about 8 February to 9 March 2027, so Eid about 10 March 2027 (Kemenag sets the real day by sighting the moon).
 * TKA SMP week about 29 March to 1 April 2027 from press reports, not confirmed by the ministry yet.
 * ---------------------------------------------------------------------------------------------- */
import { MOE, daysBetween, isoDay, type Day } from "../application/application-rules";

export type { Day };

/* ---------------- dates ---------------- */

const toDate = (d: Day) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
/** The day `n` days after `d`. */
export const addDays = (d: Day, n: number): Day => { const x = toDate(d); x.setDate(x.getDate() + n); return isoDay(x); };
/** The Monday of the week `d` is in. */
export const mondayOf = (d: Day): Day => addDays(d, -((toDate(d).getDay() + 6) % 7));

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "8 Feb" */
export const shortDay = (d: Day) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`;
/** "Saturday 3 April" */
export const longDay = (d: Day) => `${DAY[toDate(d).getDay()]} ${+d.slice(8, 10)} ${MONTH[+d.slice(5, 7) - 1]}`;
/** "8 to 14 Feb", "29 Mar to 4 Apr" */
export function weekLabel(monday: Day): string {
  const sun = addDays(monday, 6);
  return monday.slice(5, 7) === sun.slice(5, 7) ? `${+monday.slice(8, 10)} to ${shortDay(sun)}` : `${shortDay(monday)} to ${shortDay(sun)}`;
}

/* ---------------- busy weeks ---------------- */

export type BusyKind = "exams" | "ramadan" | "eid" | "tka" | "test";
export interface Busy {
  kind: BusyKind;
  name: string;
  from: Day;
  to: Day;
  /** Shown as "dates approximate". */
  approx: boolean;
  /** Why it is shown on the step. */
  note: string;
  /** Share of a normal week the plan keeps (1 = normal). Never 0: a busy week is lighter, not stopped. */
  load: number;
}

/** The busy weeks every child shares. The child adds their own school exams on top. */
export const BUSY: readonly Busy[] = [
  { kind: "ramadan", name: "Ramadan", from: "2027-02-08", to: "2027-03-09", approx: true, load: 0.7, note: "If you fast, shorter sessions fit the day better. Kemenag sets the real start." },
  { kind: "eid", name: "Eid al-Fitr", from: "2027-03-10", to: "2027-03-14", approx: true, load: 0.3, note: "Lebaran and family time. Today's 5 and Review only, about 10 minutes a day." },
  { kind: "tka", name: "TKA week (SMP)", from: "2027-03-29", to: "2027-04-01", approx: true, load: 0.5, note: "From press reports. Check the date with your school." },
  { kind: "test", name: "ASEAN Scholarship tests", from: MOE.test1, to: MOE.test2, approx: false, load: 0.2, note: "MOE's tentative dates for Indonesia." },
];
/** How much of a normal week the child's own exam week keeps. */
export const EXAM_LOAD = 0.5;
/** The last two weeks before the test: review only, and lighter. Index 0 = two weeks before, 1 = the week before. */
export const LAST_WEEKS_LOAD = [0.8, 0.6] as const;
/** The lowest a week ever goes (Today's 5 and Review still happen). */
export const MIN_LOAD = 0.2;

/** Does the week starting `monday` touch the range? */
const touches = (monday: Day, from: Day, to: Day) => from <= addDays(monday, 6) && to >= monday;

export type WeekKind = "learn" | "review" | "test" | "after";
export interface PlanWeekRow {
  monday: Day;
  label: string;
  kind: WeekKind;
  /** Share of a normal week, 0.2 to 1. */
  load: number;
  /** What made it lighter, most important first. */
  why: BusyKind[];
  approx: boolean;
  /** New lessons this week (0 in the review weeks and the test week). */
  lessons: number;
  /** Minutes a study day, rounded to 5. */
  minutes: number;
}

export interface WeeksInput {
  /** Today, the plan starts on its Monday. */
  today: Day;
  /** The first test day. */
  test?: Day;
  /** Mondays of the child's school exam weeks. */
  exams: Day[];
  /** Lessons and checkpoints still to do. */
  remaining: number;
  /** Minutes on a normal study day. */
  dayMinutes?: number;
}

/** Every week from this one to the test week. Lessons are shared out by each week's load, so a light week sends its
 *  lessons to the normal ones, and the total always comes to `remaining`. */
export function planWeeks({ today, test = MOE.test1, exams, remaining, dayMinutes = 35 }: WeeksInput): PlanWeekRow[] {
  const first = mondayOf(today), testWeek = mondayOf(test), rows: PlanWeekRow[] = [];
  const examSet = new Set(exams.map(mondayOf));
  for (let m = first; m <= testWeek; m = addDays(m, 7)) {
    const left = Math.round(daysBetween(m, testWeek) / 7);
    const kind: WeekKind = left === 0 ? "test" : left <= 2 ? "review" : "learn";
    const why: BusyKind[] = [];
    let load = 1, approx = false;
    if (examSet.has(m)) { why.push("exams"); load = Math.min(load, EXAM_LOAD); }
    for (const b of BUSY) if (touches(m, b.from, b.to)) {
      if (b.kind === "test" && kind !== "test") continue;
      why.push(b.kind); load = Math.min(load, b.load); approx ||= b.approx;
    }
    if (kind === "review") load = Math.min(load, LAST_WEEKS_LOAD[2 - left]!);
    rows.push({ monday: m, label: weekLabel(m), kind, load: Math.max(MIN_LOAD, load), why, approx, lessons: 0, minutes: 0 });
  }
  shareLessons(rows, remaining);
  for (const r of rows) r.minutes = Math.max(10, Math.round((dayMinutes * r.load) / 5) * 5);
  return rows;
}

/** Share lessons across the learning weeks by load (largest remainder, so the sum is exact). */
function shareLessons(rows: PlanWeekRow[], remaining: number) {
  const learn = rows.filter((r) => r.kind === "learn");
  const total = learn.reduce((s, r) => s + r.load, 0);
  if (!learn.length || remaining <= 0) return;
  const raw = learn.map((r) => (remaining * r.load) / total);
  learn.forEach((r, i) => { r.lessons = Math.floor(raw[i]!); });
  let left = remaining - learn.reduce((s, r) => s + r.lessons, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (left <= 0) break; learn[i]!.lessons++; left--; }
}

/** How a week reads in the plan: "Lighter: Ramadan (dates approximate)". */
export function weekNote(r: PlanWeekRow): string {
  if (r.kind === "test") return "Test week. Rest, Today's 5 and a short Review.";
  const names = r.why.map((k) => (k === "exams" ? "your school exams" : BUSY.find((b) => b.kind === k)!.name));
  if (r.kind === "review") return "Review only, no new lessons" + (names.length ? ". Also " + names.join(" and ") : "") + ".";
  if (!names.length) return "A normal week.";
  return "Lighter: " + names.join(" and ") + (r.approx ? " (dates approximate)" : "") + ".";
}

/* ---------------- the home around the test ---------------- */

export type HomePhase = "normal" | "test-week" | "test-tomorrow" | "test-day" | "after";
/** "test-week" from the Monday of the test week (and never more than 6 days ahead), "test-tomorrow" the day before,
 *  "test-day" on either test day, "after" from the day after the last test day. */
export function homePhase(today: Day, test1: Day = MOE.test1, test2: Day = MOE.test2): HomePhase {
  if (today > test2) return "after";
  if (today >= test1) return "test-day";
  const n = daysBetween(today, test1);
  if (n === 1) return "test-tomorrow";
  if (n <= 6 && today >= mondayOf(test1)) return "test-week";
  return "normal";
}

/** The calm checklist for the days just before the test. Only things the child can do; no new topics. */
export const WEEK_LIST = [
  ["Sleep at the same time each night", "Your memory sorts what you learned while you sleep."],
  ["One short Review a day", "About 15 minutes. No new lessons this week."],
  ["Read the test-day kit with your family", "What to bring, when to leave and the order of the day."],
  ["Check the email from MOE", "It has your place and time. Look in spam too."],
  ["Do something you enjoy", "A walk, a game, time with friends. It helps."],
] as const;
export const TOMORROW_LIST = [
  ["Pack your bag tonight", "Pens, pencils, the email from MOE and your ID."],
  ["A light dinner and an early night", "No studying after dinner."],
  ["Set two alarms", "And agree when you leave home."],
  ["Breakfast in the morning", "Something you know sits well."],
] as const;

/* ---------------- the plan's missing states ---------------- */

export type PlanState = "ok" | "replan" | "welcome-back" | "passed";
/** Days since the last study day decide it: 3 to 6 days = re-plan, 7 or more = welcome back. After the last test day the
 *  plan has ended. (One or two missed days are already handled by the plan's "back" home.) */
export function planState(today: Day, lastStudy: Day, test2: Day = MOE.test2): PlanState {
  if (today > test2) return "passed";
  const gap = daysBetween(lastStudy, today) - 1;
  if (gap >= 7) return "welcome-back";
  if (gap >= 3) return "replan";
  return "ok";
}
/** Whole days missed: studied on the 1st, today is the 5th, so 3 days missed. */
export const missedDays = (today: Day, lastStudy: Day) => Math.max(0, daysBetween(lastStudy, today) - 1);

/* ---------------- welcome back ---------------- */

export interface Comeback {
  missed: number;
  /** Study days in the lighter week. */
  days: number;
  /** Minutes a day. */
  minutes: number;
  /** New lessons a day (0 = Review only). */
  lessonsPerDay: number;
  /** The old streak can come back. */
  canRepair: boolean;
  /** Study days to finish this week to repair it. */
  repairNeed: number;
  /** The last day to do them. */
  repairBy: Day;
}
/** Streak repair is earned, never bought: finish the lighter week's study days within 7 days and the old streak comes
 *  back. Only for a gap of up to 30 days and a streak of at least 3. */
export const REPAIR_MAX_GAP = 30;
export function comeback(today: Day, lastStudy: Day, oldStreak: number, studyDays: number): Comeback {
  const missed = missedDays(today, lastStudy), long = missed >= 14;
  const days = Math.max(2, Math.min(3, studyDays) - (long ? 1 : 0));
  return {
    missed, days, minutes: long ? 15 : 20, lessonsPerDay: long ? 0 : 1,
    canRepair: oldStreak >= 3 && missed <= REPAIR_MAX_GAP, repairNeed: days, repairBy: addDays(today, 6),
  };
}

/* ---------------- after the test: the recap ---------------- */

export interface Recap {
  name: string;
  months: number;
  lessons: number;
  minutes: number;
  /** Best mock as marks, never a rank. */
  bestMock: { subject: string; got: number; max: number };
  longestStreak: number;
  words: number;
}
/** // NEW: sample until the API has it */
export const SAMPLE_RECAP: Recap = { name: "Dimas", months: 4, lessons: 64, minutes: 2340, bestMock: { subject: "Maths", got: 31, max: 40 }, longestStreak: 23, words: 214 };

/** "39 hours" or "45 min". */
export const hoursText = (m: number) => (m >= 120 ? `${Math.round(m / 60)} hours` : `${m} min`);
/** The message that goes with the card. About effort only, no result and no rank. */
export function shareText(r: Recap): string {
  return `My ${r.months} months with NextScholar: ${r.lessons} lessons, ${hoursText(r.minutes)} of practice and a ${r.longestStreak}-day streak. The test is done. Now I wait for the result.`;
}
/** "1 lesson", "3 lessons" */
export const lessonsText = (n: number) => `${n} ${n === 1 ? "lesson" : "lessons"}`;
export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
