"use client";
/* ------------------------------------------------------------------------------------------------
 * StudentSession (audit F-024, 2 Dec 2026): the one place the app starts and ends a signed-in student's state.
 * Wrap every student screen in it (the Living Islands layout), keyed by the signed-in student:
 *
 *   <StudentSession studentId={me.profile.learner_id} today={serverToday} fallback={<Loading />}>
 *     ...student screens...
 *   </StudentSession>
 *
 * - Nothing about the student is drawn on the server: the server and the first browser pass show `fallback`.
 *   Student data is filled in by the browser from the API (lib/store.ts rule 1), so a server render can never hold
 *   one family's data, and the first browser pass matches the server's HTML (no hydration mismatch).
 * - When `studentId` changes (sign out, then a brother or sister signs in) or the session ends, every student store
 *   goes back to its start (resetStudentStores), so nobody sees the last student's numbers.
 * - `today` is the server's calendar date (YYYY-MM-DD, e.g. from the API's server_time). It is set here, in the
 *   browser only, before any screen draws, so every screen and rule counts from the server's day, not the device's.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";

import { setToday } from "./dates";
import { resetStudentStores } from "./student-state";

/** "2026-12-02" as that calendar date (local midnight, so the day never shifts with the device's time zone). */
export function parseServerDay(day: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (!m) throw new Error(`StudentSession: today must be YYYY-MM-DD, got "${day}"`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Start a student's state: clear every store, then set the server's day. Browser only (both throw on the server). */
export function startStudentState(today?: string): void {
  resetStudentStores();
  if (today) setToday(parseServerDay(today));
}

export function StudentSession({ studentId, today, fallback = null, onStart, children }: {
  /** The signed-in student's id. A different id clears every store first. */
  studentId: string;
  /** The server's calendar date, YYYY-MM-DD. */
  today?: string;
  /** Shown on the server and until the browser has started this student's state. */
  fallback?: ReactNode;
  /** Runs in the browser once the stores are clear and today is set, before any screen draws: fill the stores from
   *  the data the server passed down (for example studentStore.setProfile). */
  onStart?: () => void;
  children: ReactNode;
}) {
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const key = `${studentId}|${today ?? ""}`;
  const fill = useEffectEvent(() => onStart?.());
  useEffect(() => {
    startStudentState(today);
    fill();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser-only start must run before screens draw
    setReadyFor(key);
    return () => resetStudentStores();
  }, [key, today]);
  return <>{readyFor === key ? children : fallback}</>;
}
