"use client";

import NumberFlow from "@number-flow/react";
import { useEffect, useState } from "react";
import { useStill } from "../lib/viewport";

/* ------------------------------------------------------------------------------------------------
 * A number that rolls to its new value when it changes in front of the student (XP, streak days, a paper score).
 * NumberFlow (MIT, Maxwell Barvian) does the rolling; see THIRD-PARTY-NOTICES.md.
 *   - Same font, size and weight as the text round it, with tabular figures, so nothing shifts while it rolls.
 *   - `from`: roll up from this number when the part first appears (a score on a result screen). Without it the
 *     first value shows as it is and only later changes roll.
 *   - Lite mode or reduced motion: no rolling, the new number just appears.
 *   - Written as en-US with a thousands comma, like toLocaleString("en-US") everywhere else in the app.
 * ------------------------------------------------------------------------------------------------ */

const TIMING = { duration: 750, easing: "cubic-bezier(.2,.8,.3,1)" };

export function RollingNumber({ value, from, delay = 250, prefix, className }: { value: number; from?: number; delay?: number; /** e.g. "+" for XP gained, kept inside the number so it needs no gap */ prefix?: string; className?: string }) {
  const still = useStill();
  const [shown, setShown] = useState(from !== undefined && !still ? from : value);
  useEffect(() => {
    if (still || shown === value) { setShown(value); return; }
    /* a first roll-up waits a moment so the student sees it start; later changes roll at once */
    const t = window.setTimeout(() => setShown(value), from !== undefined && shown === from ? delay : 0);
    return () => window.clearTimeout(t);
  }, [value, still]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <NumberFlow value={shown} locales="en-US" prefix={prefix} animated={!still} respectMotionPreference
      transformTiming={TIMING} spinTiming={TIMING} willChange={false}
      className={["tabular-nums", className].filter(Boolean).join(" ")} />
  );
}
