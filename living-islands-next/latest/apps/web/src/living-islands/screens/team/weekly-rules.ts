/* Founders' weekly numbers (NextScholar team, 23 Dec 2026): one week at a time, Monday to Sunday. Invited, started,
 * active this week, minutes by subject, mocks taken, paid. "New" counts are for the week; "so far" adds every week
 * up to it. No React here. // NEW: in the app these come from one weekly query over invitations, sign-ups, activity
 * and payments. */
import { addDays } from "../tutoring/tutoring-rules";
import type { Subject } from "./quiet-rules";
import { SUBJECTS } from "./quiet-rules";

export interface Week {
  /** The Monday the week starts. */
  start: string;
  /** Invitations sent this week. */
  invited: number;
  /** Children who finished their first lesson this week. */
  started: number;
  /** Children who did at least one thing in any subject this week. */
  active: number;
  minutes: Record<Subject, number>;
  mocks: number;
  /** Families whose payment was approved this week. */
  paid: number;
}

export type Count = "invited" | "started" | "paid";
export const COUNT_NAME: Record<Count, string> = { invited: "Invited", started: "Started", paid: "Paid" };

export const weekEnd = (w: Week) => addDays(w.start, 6);
export const weekMinutes = (w: Week) => SUBJECTS.reduce((a, s) => a + w.minutes[s], 0);

/** Every week up to and including week i, added up. */
export function soFar(weeks: readonly Week[], i: number, k: Count): number {
  return weeks.slice(0, i + 1).reduce((a, w) => a + w[k], 0);
}

/** This week minus last week, or null for the first week. */
export function change(weeks: readonly Week[], i: number, pick: (w: Week) => number): number | null {
  const prev = weeks[i - 1], cur = weeks[i];
  return prev && cur ? pick(cur) - pick(prev) : null;
}

/** "+3 on last week", "2 fewer than last week", "Same as last week", or "" for the first week. */
export function changeText(d: number | null): string {
  if (d === null) return "";
  if (d === 0) return "Same as last week";
  return d > 0 ? `+${d} on last week` : `${-d} fewer than last week`;
}

/** Of everyone who started so far, how many were active this week ("12 of 20"). */
export function activeOfStarted(weeks: readonly Week[], i: number): { active: number; of: number } {
  return { active: weeks[i]?.active ?? 0, of: soFar(weeks, i, "started") };
}

/** Average minutes per active child this week, rounded. */
export const minutesPerActive = (w: Week) => (w.active ? Math.round(weekMinutes(w) / w.active) : 0);
