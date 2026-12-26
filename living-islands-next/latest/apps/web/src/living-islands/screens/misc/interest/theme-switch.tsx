"use client";

/* ------------------------------------------------------------------------------------------------
 * The small Light / Dark / Auto switch in the landing footer (21 Dec 2026, design/dark-mode-plan-2026-12.md).
 * Auto (the default) follows the phone's own setting. The choice is saved on this device (lib/theme-mode.ts).
 * Styled by .nx .modes in ./landing-css.ts; the footer is dark in both themes, so it has one look.
 * ---------------------------------------------------------------------------------------------- */
import { useThemeMode, type ThemeMode } from "../../../lib/theme-mode";
import type { T } from "./sections";

export function ThemeSwitch({ t }: { t: T }) {
  const [mode, setMode] = useThemeMode();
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
