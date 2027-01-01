/* Phone buzz (haptics) for Living Islands: a soft tap on a right answer and on the reward cards (level up, badge,
 * streak, a Try again question mastered). TRIAL for the GitHub picks (28 Dec 2026), not shipped yet.
 *
 * Plain navigator.vibrate() only (no third-party package; the web-haptics package was dropped on 1 Jan 2027):
 *   Android Chrome / Samsung Internet / Opera: navigator.vibrate().
 *   iPhone Safari: no Vibration API, so iPhones get nothing and the Settings switch says so.
 *   Laptops and desktops: nothing (we never call vibrate there).
 * Research and sources: design/new-design-seven-2026-12-28/picks/haptics/haptics-support.md.
 *
 * Rules:
 *   - It buzzes at the same moment as the matching sound (lib/sfx.ts playSfx calls buzzFor), but it has its own
 *     switch: Sounds start off, the buzz also starts off; students turn it on in Settings.
 *   - Never on a wrong answer, a hint or anything else: only the names in BUZZ below.
 *   - Reduced motion and Lite mode do not turn it off. Reduced motion is about things moving on screen, not touch
 *     (iOS itself keeps system haptics with Reduce Motion on), and Lite mode keeps sounds for the same reason: a
 *     15 to 40 ms tap costs no data and next to no battery. The student's own switch decides.
 *   - Never throws: a buzz must never break a screen. */
import { useSyncExternalStore } from "react";

import type { SfxName } from "./sfx";

/** A buzz: "light" is one tap, "success" two soft taps. */
export type HapticInput = "light" | "success";
/** The navigator.vibrate() pattern for each buzz, in milliseconds (vibrate, pause, vibrate). */
export const PATTERN: Record<HapticInput, number[]> = { light: [15], success: [30, 60, 40] };

/** The moments that buzz, and how. "light" is one 15 ms tap; "success" is two soft taps (30 ms, then 40 ms). */
export const BUZZ: Partial<Record<SfxName, HapticInput>> = {
  right: "light",
  mastered: "success",
  level: "success",
  badge: "success",
  streak: "success",
};

/* ---------- can this device buzz? ---------- */

export type BuzzSupport = "yes" | "no-desktop" | "no-iphone" | "no-browser";

/** The iOS / Safari version from a user agent: Safari's own "Version/x.y" first (iOS 26 freezes the "OS 18_6" part),
 * then the "OS x_y" part (in-app browsers). null when it is not an iPhone or iPad. */
export function iosVersion(ua: string, touchMac = false): number | null {
  if (!/iPhone|iPad|iPod/.test(ua) && !touchMac) return null;
  const v = /Version\/(\d+)(?:\.(\d+))?/.exec(ua) ?? /OS (\d+)_(\d+)/.exec(ua);
  return v ? Number(v[1]) + Number(v[2] ?? 0) / 100 : 0;
}

/** Whether this device can buzz. Pure, so the tests can feed it any phone. */
export function buzzSupport(env: { ua: string; touchPoints: number; coarse: boolean; vibrate: boolean }): BuzzSupport {
  const touchMac = /Macintosh/.test(env.ua) && env.touchPoints > 1; /* iPadOS asks for the desktop site */
  const ios = iosVersion(env.ua, touchMac);
  if (ios !== null) return "no-iphone"; /* Safari has no Vibration API */
  if (env.touchPoints < 1 || !env.coarse) return "no-desktop";
  if (!env.vibrate) return "no-browser";
  if (/Firefox\//.test(env.ua)) return "no-browser"; /* Firefox for Android answers true but never vibrates (MDN) */
  return "yes";
}

let support: BuzzSupport | null = null;
/** This device's support, worked out once. "no-desktop" on the server and in tests without a window. */
export function deviceBuzzSupport(): BuzzSupport {
  if (support) return support;
  if (typeof window === "undefined" || typeof navigator === "undefined") return "no-desktop";
  let coarse = false;
  try { coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false; } catch { /* old browsers */ }
  support = buzzSupport({ ua: navigator.userAgent ?? "", touchPoints: navigator.maxTouchPoints ?? 0, coarse, vibrate: typeof navigator.vibrate === "function" });
  return support;
}
export const canBuzz = () => deviceBuzzSupport() === "yes";

/** The Settings note under "Phone buzz" when the device can't buzz. */
export function buzzNote(s: BuzzSupport): string {
  return s === "no-iphone" ? "Your iPhone does not let websites buzz."
    : s === "no-browser" ? "This browser can't buzz. Chrome on Android can."
    : "Only on phones. A laptop can't buzz.";
}

/* ---------- the "Phone buzz" switch ----------
 * Kept in memory for the preview, like the Sounds switch (lib/audio.ts soundsStore); in the app it is a student
 * setting. Off to start (William, 1 Jan 2027): students turn it on in Settings. */
let wanted = false;
const subs = new Set<() => void>();
export const hapticsStore = {
  get: () => wanted,
  set(next: boolean) { if (next === wanted) return; wanted = next; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
/** The Phone buzz switch, for Settings. */
export function useHapticsSetting(): boolean {
  return useSyncExternalStore(hapticsStore.subscribe, hapticsStore.get, hapticsStore.get);
}

/* ---------- buzzing ---------- */

type Trigger = (input: HapticInput) => unknown;
let trigger: Trigger | null = null;
/** For tests: swap the vibrate call for a spy (null puts the real one back). */
export function setBuzzTrigger(t: Trigger | null) { trigger = t; }
/** For tests: forget the worked-out support, or pretend a device. */
export function setBuzzSupportForTest(s: BuzzSupport | null) { support = s; }

/** Buzz once, if the switch is on, the device can buzz and the tab is visible. Never throws. */
export function buzz(input: HapticInput): void {
  try {
    if (!wanted || !canBuzz()) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (trigger) { void trigger(input); return; }
    if (typeof navigator === "undefined") return;
    navigator.vibrate?.(PATTERN[input]);
  } catch { /* a buzz must never break a screen */ }
}

/** Buzz for a sound's moment, if that sound is one that buzzes (right answers and reward cards only). */
export function buzzFor(name: SfxName): void {
  const input = BUZZ[name];
  if (input !== undefined) buzz(input);
}
