/* ------------------------------------------------------------------------------------------------
 * The one source for dates (audit F-05, F-21).
 *   today()     "today" for every screen: Plan, Try again, the league, sign-up, the parent dashboard and the
 *               family's consent records. In the preview it is the fixed sample date, Tuesday 3 November 2026.
 *   now()       the current time of day on today's date, for records that are stamped with a time (consent changes).
 *   setToday()  // NEW: in the app the server sets it once (its own clock), so the client never calls new Date() in render.
 *   the selection test months and the test-day helpers that Plan and Try again both count from.
 * No React here, so rules, stores and tests can import it.
 * ---------------------------------------------------------------------------------------------- */

/** "Today" in the preview: Tuesday 3 November 2026. // NEW: the server's date in the app */
export const SAMPLE_TODAY_DATE = new Date(2026, 10, 3);

let current = SAMPLE_TODAY_DATE;

/** Today's date (a fresh copy, so callers can't change it). */
export function today(): Date {
  return new Date(current.getTime());
}
/** The time right now, on today's date (for records stamped with a time). Call it in event handlers, not in render. */
export function now(): Date {
  const t = new Date();
  return new Date(current.getFullYear(), current.getMonth(), current.getDate(), t.getHours(), t.getMinutes(), t.getSeconds());
}
/** Set "today" (the server's date in the app; tests). Only the date part is kept. */
export function setToday(d: Date): void {
  current = new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
/** Back to the sample date (tests). */
export function resetToday(): void {
  current = SAMPLE_TODAY_DATE;
}

/** A date as a day number (days since 1 Jan 1970, by its calendar date), the unit the Try again ladder counts in. */
export function dayOf(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** The selection test months a student can pick (first visit, Settings, Plan). */
export const TEST_MONTHS = ["March 2027", "April 2027", "May 2027", "Not sure yet"] as const;
export type TestMonth = (typeof TEST_MONTHS)[number];
export const DEFAULT_TEST_MONTH = "April 2027";

/** Test months with a known first day. Indonesia's 2027 tests are planned for 3 and 4 April (MOE's tentative dates, the
 *  same as screens/application/application-rules MOE.test1). // NEW: from the server, so a changed date needs no release */
const KNOWN_TEST_DAY: Partial<Record<string, number>> = { "April 2027": 3 };

/** The day the plan and Try again count to: the known first test day, else the 10th of the month because the real day
 *  isn't known ("Not sure yet" counts to April 2027). A student in another country whose test is also in April counts
 *  to the 3rd too, which is the safe side. */
export function testDayFor(month: string): Date {
  const m = /^([A-Za-z]+) (\d{4})$/.exec(month.trim());
  const i = m ? (MONTHS as readonly string[]).indexOf(m[1]!) : -1;
  if (!m || i < 0) return testDayFor(DEFAULT_TEST_MONTH);
  return new Date(+m[2]!, i, KNOWN_TEST_DAY[month.trim()] ?? 10);
}
/** Whole days from `from` (default: today()) to the test day. */
export function daysToTest(month: string, from: Date = today()): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const t = testDayFor(month);
  return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - a) / 86400000);
}
