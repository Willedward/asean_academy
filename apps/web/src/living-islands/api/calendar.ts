/* ------------------------------------------------------------------------------------------------
 * Calendar and preference helpers for Me, Plan and the streak page (port slice 6, 3 Dec 2026). Pure, and free of
 * API types, so the preview tooling (which checks an older copy of the API schema) can build the screens that use
 * them. The API mappers live in api/progress.ts (app-only).
 * ---------------------------------------------------------------------------------------------- */
import type { DayLook } from "../components/calm-app/calm-ui";
import type { HomeState } from "../api-types";
import type { MathsData } from "../screens/pages/me/data";
import type { LessonState as PlanLessonState } from "../screens/pages/plan/plan-rules";

export type { DayLook };

/** Whole calendar days from `today` to `day` (both YYYY-MM-DD). */
export function daysBetween(today: string, day: string): number {
  const t = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const d = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  return Math.round((d - t) / 86400000);
}

/* ---------------- calendars ---------------- */


/** This week, Monday first, from the server's practice days. */
export function weekFromDays(today: string, days: ReadonlySet<string>, todayDone = false): DayLook[] {
  const t = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)));
  const idx = (t.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(t.getTime() + (i - idx) * 86400000).toISOString().slice(0, 10);
    if (i > idx) return "later";
    if (i === idx) return todayDone || days.has(d) ? "done" : "today";
    return days.has(d) ? "done" : "missed";
  });
}

/** Mon to Sun of this week: practised that day, as the server recorded (the study plan ticks days off this). */
export const weekPractised = (today: string, days: ReadonlySet<string>): boolean[] => weekFromDays(today, days).map((d) => d === "done");

export interface MonthLook { name: string; days: number; lead: number; today: number; year: number; month: number }
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The month around `today`: its name, length, the blank cells before day 1 (Monday first) and today's date. */
export function monthOf(today: string): MonthLook {
  const year = +today.slice(0, 4), month = +today.slice(5, 7);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  return { name: MONTH_NAMES[month - 1]!, days, lead, today: +today.slice(8, 10), year, month };
}

/** Days in a row up to today (or up to yesterday while today is not done yet). */
export function streakFromDays(today: string, days: ReadonlySet<string>): number {
  const t = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const iso = (n: number) => new Date(t - n * 86400000).toISOString().slice(0, 10);
  let n = days.has(iso(0)) ? 0 : 1, count = 0;
  while (days.has(iso(n))) { count++; n++; }
  return count;
}

/* ---------------- preferences ---------------- */

const LONG_MONTHS = MONTH_NAMES;
/** "2027-04" -> "April 2027"; "unsure" -> "Not sure yet"; anything else -> null (use the default). */
export function testMonthFromApi(value: string | null | undefined): string | null {
  if (value === "unsure") return "Not sure yet";
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? "");
  return m ? `${LONG_MONTHS[+m[2]! - 1]} ${m[1]}` : null;
}
/** "April 2027" -> "2027-04"; "Not sure yet" -> "unsure". */
export function testMonthToApi(label: string): string {
  if (label === "Not sure yet") return "unsure";
  const m = /^([A-Za-z]+) (\d{4})$/.exec(label.trim());
  const i = m ? LONG_MONTHS.indexOf(m[1]!) : -1;
  if (!m || i < 0) throw new Error(`Not a test month: ${label}`);
  return `${m[2]}-${String(i + 1).padStart(2, "0")}`;
}

/* ---------------- Plan page ---------------- */

/**
 * What the Plan page needs to know about today from the learner's data (port slice 6, wiring doc 6.4):
 * "first" before anything is started; "done" when today is a practice day and no review is waiting; "back" after
 * 4 or more days away; otherwise "normal". The current lesson's state comes from the next action.
 */
export function planTodayFromApi(maths: MathsData, today: string, days: ReadonlySet<string>): { home: HomeState; currentLessonState: PlanLessonState } {
  const na = maths.next;
  const row = "k" in na ? maths.lessons.find((l) => l.island === na.island && l.k === na.k) : undefined;
  /* the plan only distinguishes started, practised-not-yet-learned and new */
  const currentLessonState: PlanLessonState = row?.state === "in_progress" || row?.state === "practice_completed" ? row.state : "not_started";
  if (maths.first) return { home: "first", currentLessonState };
  if (days.has(today) && maths.retryTotal === 0) return { home: "done", currentLessonState };
  const last = [...days].filter((d) => d <= today).sort().pop();
  /* no practice day yet: a lesson is open but nothing is practised, so they can't have been away */
  if (last && daysBetween(last, today) >= 4) return { home: "back", currentLessonState };
  return { home: "normal", currentLessonState };
}
