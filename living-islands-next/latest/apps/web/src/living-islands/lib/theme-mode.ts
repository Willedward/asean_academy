/* ------------------------------------------------------------------------------------------------
 * Dark mode, the one place the mode logic lives (21 Dec 2026, design/dark-mode-plan-2026-12.md).
 *
 *   mode   "auto" (default: follow the phone's setting) | "light" | "dark"   saved in localStorage "ns-theme"
 *   theme  what is drawn: "light" | "dark"                                    <html data-theme="...">
 *
 * <html data-theme-mode> carries the chosen mode, <html data-theme> the result. lib/theme-boot.js sets the same two
 * attributes before the first paint (no cream flash); this module keeps them right after that: when someone picks a
 * mode, and when the phone switches while on "auto".
 *
 * One shared store (22 Dec 2026, phase 2), so the landing footer, Me > Settings and the app root always agree. The app
 * calls useThemeMode() once at its root, which keeps the attributes right on every screen; a switch calls it again.
 * Who reads data-theme: the landing (screens/misc/interest/landing-dark.ts) and the app screens (look-dark.css, generated,
 * and dark-extra.css). To change the behaviour (for example, always follow the phone) change only this file and theme-boot.js.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type Theme = "light" | "dark";

export const THEME_KEY = "ns-theme";
export const THEME_MODES: ThemeMode[] = ["light", "dark", "auto"];
/** The browser bar colour per theme (the page background). */
const BAR: Record<Theme, string> = { light: "#fffaf0", dark: "#0b2b2d" };

const media = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function readMode(): ThemeMode {
  try { const v = localStorage.getItem(THEME_KEY); return v === "light" || v === "dark" ? v : "auto"; } catch { return "auto"; }
}
export function saveMode(m: ThemeMode) {
  try { if (m === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, m); } catch { /* storage blocked: the choice lasts this visit */ }
}
export function resolveTheme(m: ThemeMode, systemDark = !!media()?.matches): Theme {
  return m === "auto" ? (systemDark ? "dark" : "light") : m;
}
export function applyTheme(m: ThemeMode) {
  if (typeof document === "undefined") return;
  const t = resolveTheme(m), d = document.documentElement;
  if (d.getAttribute("data-theme") !== t) d.setAttribute("data-theme", t);
  if (d.getAttribute("data-theme-mode") !== m) d.setAttribute("data-theme-mode", m);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[t]);
}

let mode: ThemeMode | null = null;
const subs = new Set<() => void>();
const current = () => (mode ??= readMode());
export const themeStore = {
  get: current,
  set(m: ThemeMode) { mode = m; saveMode(m); applyTheme(m); subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

/** The current mode and a setter that saves and applies it. On "auto" it follows the phone live. */
export function useThemeMode(): [ThemeMode, (m: ThemeMode) => void] {
  const m = useSyncExternalStore(themeStore.subscribe, current, () => "auto" as ThemeMode);
  useEffect(() => {
    applyTheme(m);
    if (m !== "auto") {
      /* a page that shows the app inside itself (the preview viewer) may set data-theme too: the person's own choice wins */
      if (typeof MutationObserver === "undefined") return;
      const mo = new MutationObserver(() => applyTheme(m));
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => mo.disconnect();
    }
    const mq = media(); if (!mq) return;
    const on = () => applyTheme("auto");
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, [m]);
  return [m, themeStore.set];
}
