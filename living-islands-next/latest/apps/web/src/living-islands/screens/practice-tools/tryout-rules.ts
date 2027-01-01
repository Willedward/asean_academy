/* ------------------------------------------------------------------------------------------------
 * The monthly tryout (missing screens 22 Dec 2026, row 9): the first Sunday of January, February and March 2027.
 * The same 30-minute short paper for everyone on a track, taken any time in the day's window, results the next
 * evening, then the after-a-mock page. Like Ruangguru's Mega Tryout, but with NO ranks, percentiles or odds (our rule):
 * results are your own marks only.
 *   window   8 am to 8 pm on the Sunday (the family's time zone). You need 30 minutes, so the last start is 7:30 pm.
 *   results  Monday 7 pm, the same time for everyone, so nobody passes answers on to a friend who has not taken it.
 * // NEW: sign-up, the window and results come from a tryout endpoint; the server keeps the clock.
 * ---------------------------------------------------------------------------------------------- */
import { MONTHS } from "../../lib/dates";

export const TRYOUT_MINUTES = 30;
export const OPEN_HOUR = 8, CLOSE_HOUR = 20, RESULTS_HOUR = 19;

/** The first Sunday of a month (month 0 = January). */
export function firstSunday(year: number, month: number): Date {
  const d = new Date(year, month, 1);
  return new Date(year, month, 1 + ((7 - d.getDay()) % 7));
}

export interface Tryout { id: string; name: string; day: Date; opens: Date; closes: Date; results: Date }

export function tryoutFor(year: number, month: number): Tryout {
  const day = firstSunday(year, month), at = (h: number, plus = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + plus, h);
  return { id: `${year}-${String(month + 1).padStart(2, "0")}`, name: `${MONTHS[month]} tryout`, day, opens: at(OPEN_HOUR), closes: at(CLOSE_HOUR), results: at(RESULTS_HOUR, 1) };
}

/** The three tryouts of the 2027 season: January, February and March. */
export const TRYOUTS: Tryout[] = [0, 1, 2].map((m) => tryoutFor(2027, m));

/** The tryout to show: the first one whose results are not out yet, else the last one. */
export const currentTryout = (now: Date, list = TRYOUTS): Tryout => list.find((t) => now < t.results) ?? list[list.length - 1]!;
export const nextAfter = (t: Tryout, list = TRYOUTS): Tryout | null => list[list.findIndex((x) => x.id === t.id) + 1] ?? null;

export type TryoutPhase = "signup" | "signed" | "open" | "waiting" | "results" | "missed";
export const PHASES: TryoutPhase[] = ["signup", "signed", "open", "waiting", "results", "missed"];
export const isPhase = (s: string | undefined): s is TryoutPhase => PHASES.includes(s as TryoutPhase);

/** Where the student is with one tryout. Taking it counts as signing up. */
export function tryoutPhase(now: Date, t: Tryout, signedUp: boolean, taken: boolean): TryoutPhase {
  if (taken) return now >= t.results ? "results" : "waiting";
  if (now >= t.opens && now < lastStart(t)) return "open";
  if (now >= lastStart(t)) return "missed";
  return signedUp ? "signed" : "signup";
}
/** The last time you can start and still get the full 30 minutes. */
export const lastStart = (t: Tryout) => new Date(t.closes.getTime() - TRYOUT_MINUTES * 60000);

/** Whole calendar days from `now` to `d` (0 = today). */
export function daysUntil(now: Date, d: Date): number {
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()), b = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((b - a) / 86400000);
}
export function countdownLine(now: Date, d: Date): string {
  const n = daysUntil(now, d);
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Sunday 3 January" */
export const dateLine = (d: Date) => `${DAY[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
