"use client";

/* ------------------------------------------------------------------------------------------------
 * Countdowns worked out from a deadline (audit F-14), for the timed maths mock and the GAT mocks.
 * The old timers took 1 off every second with setInterval. Browsers slow intervals down in background tabs, so a
 * 60-minute mock could run long. Here the deadline is fixed when the clock starts, and each tick reads the time left
 * from it, so a slow or skipped tick only makes the display late, never the end.
 *   running false -> true  starts (or restarts) the clock from the `left` it has now; while it is stopped (for example
 *                          on the "you left questions blank" page), the time left stays where it was, as before.
 *   onTick(left)           whenever the whole seconds left change
 *   onEnd()                once, from the tick that reaches 0 (not from an effect watching `left`)
 * // NEW: for a real mock the server keeps the deadline too (William), so a reload or a changed clock can't add time.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useEffectEvent } from "react";

/** Whole seconds from `now` to `deadline` (both in ms), rounded up and never below 0. */
export function secondsLeft(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000 - 1e-9));
}

/** The deadline for `left` seconds from `now`. */
export const deadlineFor = (left: number, now: number) => now + Math.max(0, left) * 1000;

export function useCountdown(o: { running: boolean; left: number; onTick: (left: number) => void; onEnd: () => void; tickMs?: number }): void {
  const { running, tickMs = 250 } = o;
  const startLeft = useEffectEvent(() => o.left);
  const tick = useEffectEvent((left: number) => o.onTick(left));
  const end = useEffectEvent(() => o.onEnd());
  useEffect(() => {
    if (!running) return;
    const from = startLeft(), deadline = deadlineFor(from, Date.now());
    let last = from, done = false;
    const check = () => {
      if (done) return;
      const left = secondsLeft(deadline, Date.now());
      if (left !== last) { last = left; tick(left); }
      if (left <= 0) { done = true; window.clearInterval(id); end(); }
    };
    const id = window.setInterval(check, tickMs);
    /* a tab coming back to the front catches up straight away */
    document.addEventListener("visibilitychange", check);
    if (from <= 0) check();
    return () => { done = true; window.clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [running, tickMs]);
}
