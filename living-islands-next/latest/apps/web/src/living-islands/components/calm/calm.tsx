/* ------------------------------------------------------------------------------------------------
 * "Calm islands" (Dec 2026, design/calm-islands-direction-2026-12.md): small shared pieces for the study pages,
 * Progress, Readiness and the parent's report. Bemark-style data cards made calm: a waffle grid of squares, a range
 * bar with a marker against a target band, Fraunces page titles, and numbered section labels.
 * Plain Tailwind, no state. Colours (from ./tokens.ts, spelled out in the classes for Tailwind): ink #0f3d40,
 * mint #17796f (done, right), sea #e6f0ef, hairline #e4e1d8, muted #4e6667, coral #b5462d (small accents only).
 * Audit F-018 (2 Dec 2026): StatTile (imported by nothing) is in living-islands-next/_archive/dead-ui-2026-12-02/.
 * ---------------------------------------------------------------------------------------------- */
import type { ReactNode } from "react";

import { DISPLAY_FACE } from "./tokens";

/** Fraunces for display numbers and page titles (the preview bundles it; the app uses next/font/google). */
export const DISPLAY = DISPLAY_FACE;
/** A page title: Fraunces 600, tight tracking. Size is added by the caller (laptop stage vs phone). */
export const PAGE_TITLE = `${DISPLAY} m-0 font-semibold leading-[1.08] tracking-[-0.02em] text-[#0f3d40] text-balance`;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** A numbered section label: "01 Review". `tone` dark is for labels on a dark teal tile. */
export function SectionLabel({ n, children, tone = "light", className = "" }: { n?: number; children?: ReactNode; tone?: "light" | "dark" | "gold"; className?: string }) {
  const box = tone === "dark" ? "bg-white/12 text-white" : tone === "gold" ? "bg-white/70 text-[#0f3d40]" : "bg-[#e6f0ef] text-[#0f3d40]";
  const num = tone === "dark" ? "text-[#9fd8cf]" : "text-[#17796f]";
  return (
    <span className={`inline-flex flex-none items-center gap-1.5 self-start whitespace-nowrap rounded-full px-2.5 py-[3px] text-[13px] font-bold leading-[1.3] ${box} ${className}`} data-calm-label aria-hidden={children === undefined || undefined}>
      {n !== undefined && <b className={`font-bold tabular-nums ${num}`}>{pad2(n)}</b>}
      {children !== undefined && <span>{children}</span>}
    </span>
  );
}

/** A grid of squares: the first `got` filled in mint, the rest empty. One square per question or mark. */
export function WaffleGrid({ got, max, cols = 10, size = 10, gap = 3, label, className = "" }: {
  got: number; max: number; cols?: number; size?: number; gap?: number;
  /** Read out instead of the default "63 of 100". */
  label?: string; className?: string;
}) {
  const n = Math.max(0, Math.round(max)), g = Math.max(0, Math.min(n, Math.round(got)));
  return (
    <span role="img" aria-label={label ?? `${g} of ${n}`} className={`grid w-max ${className}`} style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap }} data-waffle>
      {Array.from({ length: n }, (_, i) => (
        /* audit F-052: empty squares get a 1px inset edge (#a9a496, 3:1 on white), so the count can be seen */
        <i key={i} className={`block rounded-[2px] ${i < g ? "bg-[#17796f]" : "bg-[#f3f1ea] [box-shadow:inset_0_0_0_1px_#a9a496]"}`} style={{ width: size, height: size }} />
      ))}
    </span>
  );
}

/** A range bar: a track from min to max, a shaded target band, and a marker for where the student is now. */
export function RangeBar({ value, min = 0, max = 100, band, nowLabel, bandLabel, ticks, unit = "%", legend = true, className = "" }: {
  value: number; min?: number; max?: number;
  /** The target band [from, to], in the same units as value. */
  band: [number, number];
  nowLabel: string; bandLabel: string;
  /** Tick values under the track (default min and max). */
  ticks?: number[]; unit?: string;
  /** false: no legend row under the bar (for small cards; the labels stay in the accessible name). */
  legend?: boolean; className?: string;
}) {
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min || 1)) * 100))}%`;
  const ts = ticks ?? [min, max];
  return (
    <div className={`flex flex-col gap-1.5 ${className}`} role="img" aria-label={`${nowLabel}. Target: ${bandLabel}.`} data-rangebar>
      <div className="relative h-[34px]" aria-hidden>
        {/* the target band. Audit F-052: a 1px mint outline so the band reads against white and the track (WCAG 1.4.11) */}
        <span className="absolute top-[18px] h-3 rounded-full bg-[#cfe5e1] [box-shadow:inset_0_0_0_1px_#17796f]" style={{ left: pos(band[0]), width: `calc(${pos(band[1])} - ${pos(band[0])})` }} />
        {/* the track */}
        <span className="absolute inset-x-0 top-[22px] h-1 rounded-full bg-[#e4e1d8]" />
        <span className="absolute left-0 top-[22px] h-1 rounded-full bg-[#17796f]" style={{ width: pos(value) }} />
        {/* now */}
        <span className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: pos(value) }}>
          <span className="whitespace-nowrap rounded-full bg-[#0f3d40] px-2 py-[1px] text-[13px] font-bold leading-[1.35] text-white tabular-nums">{Math.round(value)}{unit}</span>
          <span className="mt-[3px] block size-[10px] rounded-full border-2 border-white bg-[#0f3d40] shadow-[0_0_0_1px_#0f3d40]" />
        </span>
      </div>
      <div className="relative h-4 text-[12px] font-semibold text-[#4e6667] tabular-nums" aria-hidden>
        {ts.map((t, i) => (
          <span key={i} className={`absolute top-0 whitespace-nowrap ${i === 0 ? "" : i === ts.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: pos(t) }}>{t}{unit}</span>
        ))}
      </div>
      {legend && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#4e6667]" aria-hidden>
        <span className="inline-flex items-center gap-1.5"><i className="block size-2.5 rounded-full bg-[#0f3d40]" />{nowLabel}</span>
        <span className="inline-flex items-center gap-1.5"><i className="block h-2.5 w-4 rounded-full bg-[#cfe5e1] [box-shadow:inset_0_0_0_1px_#17796f]" />{bandLabel}</span>
      </div>}
    </div>
  );
}
