"use client";

/* ------------------------------------------------------------------------------------------------
 * The small Light / Dark / Auto switch in the landing footer (21 Dec 2026, design/dark-mode-plan-2026-12.md).
 * Auto (the default) follows the phone's own setting. The choice is saved on this device (ns-theme).
 * Styled by .nx .modes in ./landing-css.ts; the footer is dark in both themes, so it has one look.
 * ---------------------------------------------------------------------------------------------- */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { T } from "./sections";

type ThemeMode = "light" | "dark" | "auto";
const ThemeContext = createContext<{ mode: ThemeMode; setMode: (next: ThemeMode) => void }>({
  mode: "auto", setMode: () => {},
});

export function LandingTheme({ children, onKeyDown }: { children: ReactNode; onKeyDown: React.KeyboardEventHandler<HTMLDivElement> }) {
  const [mode, update] = useState<ThemeMode>("auto");
  const [prefersDark, setPrefersDark] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ns-theme");
      if (saved === "light" || saved === "dark") update(saved);
    } catch { /* Storage may be blocked. */ }
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!query) return;
    const sync = () => setPrefersDark(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);
  const setMode = (next: ThemeMode) => {
    update(next);
    try { localStorage.setItem("ns-theme", next); } catch { /* Keep the choice for this visit. */ }
  };
  const theme = mode === "auto" ? (prefersDark ? "dark" : "light") : mode;
  return (
    <ThemeContext.Provider value={{ mode, setMode }}>
      <div className="ns-land contents" data-theme={theme} onKeyDown={onKeyDown}>{children}</div>
    </ThemeContext.Provider>
  );
}

export function ThemeSwitch({ t }: { t: T }) {
  const { mode, setMode } = useContext(ThemeContext);
  const opts: [ThemeMode, string][] = [["light", t("Light", "Terang")], ["dark", t("Dark", "Gelap")], ["auto", t("Auto", "Otomatis")]];
  return (
    <div className="modes">
      <span id="nx-modes-l">{t("Theme", "Tampilan")}</span>
      <span className="seg" role="group" aria-labelledby="nx-modes-l" aria-describedby="nx-modes-h">
        {opts.map(([m, l]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{l}</button>)}
      </span>
      <span className="vh" id="nx-modes-h">{t("Auto follows your phone's setting.", "Otomatis mengikuti pengaturan ponsel Anda.")}</span>
    </div>
  );
}
