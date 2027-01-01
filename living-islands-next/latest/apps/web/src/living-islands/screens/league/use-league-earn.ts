"use client";

/* Phase 22: the one hook the app shell uses to turn work into league points (living-islands-preview.tsx).
 *   earn({ correct })   each XP-earning action reports its right answers: practice papers, Try again, rechecks,
 *                       English lessons, practice and checkpoints, word review, GAT drills, lessons and mocks
 *   mastery             every time the session's skill meter log changes, each skill that went up a level adds
 *                       POINTS_PER_LEVEL_UP (diffed here, so no screen has to report it)
 * The daily cap and "only while in the league" live in leagueStore.earn. When the cap is reached, the shell's toast
 * says so once. */
import { useCallback, useEffect, useEffectEvent, useRef } from "react";

import type { MasteryLog } from "../review/mastery";
import type { MathsSpot } from "../review/retry-rules";
import { studentStore } from "../../student-store";
import { DAILY_CAP, levelsGained } from "./league-rules";
import { leagueStore, useLeagueSelector } from "./league-store";

/* the rule itself is in league-rules.ts (tested there); kept exported here for older imports */
export { levelsGained };

export function useLeagueEarn(mLog: MasteryLog, spot: MathsSpot): (e: { correct?: number }) => void {
  const prev = useRef(mLog);
  /* reads the spot at the time of the change, without re-running when only the spot moves */
  const award = useEffectEvent((before: MasteryLog, after: MasteryLog) => {
    const up = levelsGained(spot, before, after);
    if (up) leagueStore.earn({ levelsUp: up });
  });
  useEffect(() => {
    const before = prev.current;
    prev.current = mLog;
    if (before === mLog) return;
    /* a cleared log (Back to the sample) is not a level change */
    if (!Object.keys(mLog).length) return;
    award(before, mLog);
  }, [mLog]);

  const capHit = useLeagueSelector((s) => s.capHit);
  const seen = useRef(capHit);
  useEffect(() => {
    if (capHit > seen.current) studentStore.toast(`${DAILY_CAP} league points today, the most for one day. Nice work!`);
    seen.current = capHit;
  }, [capHit]);

  return useCallback((e: { correct?: number }) => { if (e.correct) leagueStore.earn({ correct: e.correct }); }, []);
}
