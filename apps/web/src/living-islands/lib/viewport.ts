"use client";

import { createContext, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/* ------------------------------------------------------------------------------------------------
 * Phone and tablet layouts (approved by Alvaro on 3 Nov 2026). Most families are on Android phones, so every
 * screen needs a layout that works at phone width, not just the 1280 x 800 desktop stage scaled down.
 *
 * How it works:
 *   - The device is worked out from the width of the app's own box (not the window), so the preview can show a
 *     phone frame inside a desktop browser: under 700 px is "phone", under 1100 px is "tablet", else "desktop".
 *   - Desktop keeps the existing 1280 x 800 stage, scaled to fit (PageFrame and ScaledStage).
 *   - Phone and tablet don't scale: PageFrame and ScaledStage become a normal scrolling box that fills the app,
 *     and each screen reads useDevice() to lay itself out for the width it has. Tablet portrait uses the phone
 *     layout with more room (content up to about 720 px wide, two columns where it helps).
 *   - Lite mode (less motion, no music, sounds only after a tap, static map) is a separate switch: useLite().
 * ---------------------------------------------------------------------------------------------- */

export type Device = "desktop" | "tablet" | "phone";

export const PHONE_MAX = 700;
export const TABLET_MAX = 1100;

export function deviceForWidth(w: number): Device {
  if (w < PHONE_MAX) return "phone";
  if (w < TABLET_MAX) return "tablet";
  return "desktop";
}

/** true for phone and tablet: the screens that don't use the scaled 1280 x 800 stage. */
export const isCompact = (d: Device) => d !== "desktop";

export const DeviceContext = createContext<Device>("desktop");
export const useDevice = () => useContext(DeviceContext);

/** Measures an element's width and turns it into a Device (for the app shell). `initial` is the server's guess, so a
 * phone's first paint already has the phone layout instead of switching from the desktop one after the scripts load. */
export function useMeasuredDevice<T extends HTMLElement>(initial: Device = "desktop"): [RefObject<T | null>, Device] {
  const ref = useRef<T>(null);
  const [device, setDevice] = useState<Device>(initial);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const fit = () => setDevice(deviceForWidth(el.clientWidth));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, device];
}

/* ---------- Lite mode ---------- */

export interface LiteState {
  /** The student's switch (Settings). */
  on: boolean;
  /** Turned on by itself: the device asks for reduced motion or to save data. */
  auto: boolean;
}

export const LiteContext = createContext<{ lite: boolean; state: LiteState; setOn: (on: boolean) => void }>({
  lite: false, state: { on: false, auto: false }, setOn: () => {},
});
/** true when Lite mode applies (switched on, or the device asks for it). */
export const useLite = () => useContext(LiteContext).lite;

/** Whether the browser asks for reduced motion or to save data (the auto part of Lite mode). */
export function deviceAsksForLite(): boolean {
  if (typeof window === "undefined") return false;
  const reduce = prefersReducedMotion();
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false;
  return reduce || save;
}

/* ---------- motion: one switch for "don't animate this" ---------- */

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

/** Whether the browser asks for reduced motion right now (for code outside React). */
export function prefersReducedMotion(): boolean {
  try { return typeof window !== "undefined" && !!window.matchMedia?.(REDUCE_QUERY).matches; } catch { return false; }
}
function subscribeReducedMotion(f: () => void) {
  try {
    const m = window.matchMedia?.(REDUCE_QUERY);
    m?.addEventListener?.("change", f);
    return () => m?.removeEventListener?.("change", f);
  } catch { return () => {}; }
}
/** The browser's reduced-motion setting, kept up to date. */
export const useReducedMotion = () => useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);

/** true when motion should be skipped: Lite mode is on (the student's switch, or the device asks for it) or the
 * browser asks for reduced motion. Use it for JS delays and element.animate() calls, which the .li-lite CSS can't reach. */
export function useStill(): boolean {
  const lite = useLite(), reduce = useReducedMotion();
  return lite || reduce;
}
