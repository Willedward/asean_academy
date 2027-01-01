/* Changing a tutoring session from the family side (23 Dec 2026): move it, cancel it, "the mentor didn't come", and
 * the pack's used-up and ended states. Builds on tutoring-rules.ts (a cancelled session no longer counts as used).
 *
 *   Move or cancel   free up to 24 hours before the start; the session goes back to the pack (cancel) or keeps its
 *                    place (move). Later than that, the family asks in their WhatsApp group. The 24 hours is our
 *                    assumption, to confirm with Alvaro.
 *   Mentor no-show   from 10 minutes after the start until the end of the next day, the family can say the mentor
 *                    didn't come. The session goes back to the pack and the team writes the same day.
 * No React here. // NEW: the backend has no bookings yet. */
import { canBook, dayOf, packStatus, type FamilyPack, type PackStatus, type TutorSession } from "./tutoring-rules";

export const FREE_CHANGE_HOURS = 24;
export const NO_SHOW_WAIT_MIN = 10;
export const SESSION_MIN = 60;

/** Minutes since 1970 for "2026-11-07T10:00" (Jakarta time, read as plain clock time). */
export const minutesOf = (at: string) => dayOf(at) * 1440 + Number(at.slice(11, 13) || 0) * 60 + Number(at.slice(14, 16) || 0);
export const minutesBetween = (from: string, to: string) => minutesOf(to) - minutesOf(from);

/** A session the family changed: why it was cancelled, or the time it was moved from. */
export interface ChangedSession extends TutorSession { why?: "family" | "mentor-missed"; movedFrom?: string }

export type ChangeCheck = { ok: true } | { ok: false; why: "late" | "started" | "not-booked" };

/** Can the family move or cancel this session here? */
export function canChange(s: TutorSession, now: string): ChangeCheck {
  if (s.state !== "booked") return { ok: false, why: "not-booked" };
  const left = minutesBetween(now, s.at);
  if (left <= 0) return { ok: false, why: "started" };
  if (left < FREE_CHANGE_HOURS * 60) return { ok: false, why: "late" };
  return { ok: true };
}

export function cancelSession(list: ChangedSession[], id: string, why: ChangedSession["why"] = "family"): ChangedSession[] {
  return list.map((s) => (s.id === id ? { ...s, state: "cancelled" as const, why } : s));
}

export function moveSession(list: ChangedSession[], id: string, at: string): ChangedSession[] {
  return list.map((s) => (s.id === id ? { ...s, at, movedFrom: s.movedFrom ?? s.at } : s));
}

/** The times a session can move to: the mentor's free times, checked as if this session were not booked yet
 *  (moving does not use up another session). */
export function moveChoices(fp: FamilyPack, list: TutorSession[], id: string, slots: readonly string[], now: string, today: string): string[] {
  const rest = list.filter((s) => s.id !== id);
  const st = packStatus(fp, rest, today);
  const taken = rest.filter((s) => s.state === "booked").map((s) => s.at);
  return slots.filter((at) => canBook(st, at, now, taken).ok);
}

export type NoShow = "too-early" | "open" | "closed";

/** When "the mentor didn't come" shows: 10 minutes after the start, until the end of the next day. */
export function noShowState(s: TutorSession, now: string): NoShow {
  if (s.state !== "booked") return "closed";
  const since = minutesBetween(s.at, now);
  if (since < NO_SHOW_WAIT_MIN) return "too-early";
  if (dayOf(now) > dayOf(s.at) + 1) return "closed";
  return "open";
}

/** The session the family is waiting in right now, if the mentor may not have come. */
export function waitingIn(list: TutorSession[], now: string): TutorSession | null {
  return list.find((s) => s.state === "booked" && noShowState(s, now) === "open") ?? null;
}

export type PackState = "ok" | "used-up" | "ended" | "none";

/** used-up: every session is booked or done but the pack still runs (cancelling one early gives it back).
 *  ended: the last day has passed; sessions not booked by then are gone. */
export function packState(st: PackStatus | null): PackState {
  if (!st) return "none";
  if (st.ended) return "ended";
  return st.left === 0 ? "used-up" : "ok";
}

/** Sessions never booked when the pack ended. */
export const unusedAtEnd = (st: PackStatus) => (st.ended ? Math.max(0, st.pack.sessions - st.used) : 0);
