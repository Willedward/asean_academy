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
 * - When only the day changes (midnight in the pilot's time zone), the student, their stores and the open screen stay;
 *   today() moves to the new day. A learner in a paper at midnight must not be sent back to the map.
 * - `today` is the server's calendar date (YYYY-MM-DD, e.g. from the API's server_time). It is set here, in the
 *   browser only, before any screen draws, so every screen and rule counts from the server's day, not the device's.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";

import { planStore, type ServerAccess } from "../billing/plan-store";
import { parseServerDay, setToday } from "./dates";
import { resetStudentStores } from "./student-state";

export { parseServerDay };

/** Start a student's state: clear every store, then set the server's day. Browser only (both throw on the server). */
export function startStudentState(today?: string): void {
  resetStudentStores();
  if (today) setToday(parseServerDay(today));
}

export function StudentSession({ studentId, today, access = null, fallback = null, onStart, children }: {
  /** The signed-in student's id. A different id clears every store first. */
  studentId: string;
  /** The server's calendar date, YYYY-MM-DD. */
  today?: string;
  /** Shown on the server and until the browser has started this student's state. */
  fallback?: ReactNode;
  /** Runs in the browser once the stores are clear and today is set, before any screen draws: fill the stores from
   *  the data the server passed down (for example studentStore.setProfile). */
  onStart?: () => void;
  /** The plan from /me (`learner.access`), only while the paywall is on: the free plan's locks and worked solutions
   *  left. Null or absent: the plan store keeps its start, so nothing is locked (as before the paywall). */
  access?: ServerAccess | null;
  children: ReactNode;
}) {
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const ready = readyFor === studentId;
  const start = useEffectEvent(() => { startStudentState(today); if (access) planStore.fromServer(access); onStart?.(); });
  /* keyed by the student alone: a new day must never clear a learner's work or close the screen they are on */
  useEffect(() => {
    start();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser-only start must run before screens draw
    setReadyFor(studentId);
    return () => resetStudentStores();
  }, [studentId]);
  /* midnight passed and the page refetched: the same student goes on, counting from the new day. It is set here, as
     this draws, because the screens below draw next and read today(). Setting the same day again changes nothing, and
     `ready` is only ever true in the browser. */
  if (ready && today) setToday(parseServerDay(today));
  return <>{ready ? children : fallback}</>;
}
