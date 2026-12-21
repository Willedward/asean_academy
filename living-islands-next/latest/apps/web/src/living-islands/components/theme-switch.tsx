"use client";

/* Light / Dark / Auto, for Me > Settings (dark mode phase 2, 22 Dec 2026). Auto, the default, follows the phone's own setting.
 * Saved on this device by lib/theme-mode.ts; the landing footer has its own small version of the same switch. */
import { useThemeMode, type ThemeMode } from "../lib/theme-mode";

const WORDS = {
  en: { label: "Theme", light: "Light", dark: "Dark", auto: "Auto", hint: "Auto follows your phone's setting." },
  id: { label: "Tampilan", light: "Terang", dark: "Gelap", auto: "Otomatis", hint: "Otomatis mengikuti pengaturan ponselmu." },
} as const;

export function ThemeSwitch({ lang = "en", className = "" }: { lang?: "en" | "id"; className?: string }) {
  const [mode, setMode] = useThemeMode();
  const w = WORDS[lang];
  return (
    <div className={`items-center gap-2 ${className}`} role="group" aria-label={w.label} title={w.hint}>
      <span className="text-[14px] font-bold text-[#4e6667]" aria-hidden="true">{w.label}</span>
      <div className="flex gap-1 rounded-full border border-[#e4e1d8] bg-white p-1">
        {(["light", "dark", "auto"] as ThemeMode[]).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
            className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[14px] font-bold max-[699px]:min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] ${mode === m ? "bg-[#0f3d40] text-white" : "text-[#0f3d40] hover:bg-[#e6f0ef]"}`}>
            {w[m]}
          </button>
        ))}
      </div>
    </div>
  );
}
