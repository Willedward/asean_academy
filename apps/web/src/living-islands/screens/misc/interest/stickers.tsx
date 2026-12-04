"use client";

/* ------------------------------------------------------------------------------------------------
 * Calm islands (1 Dec 2026): the tilted "sticker" artefacts around the hero, and the hornbill with a flag.
 * Each sticker is a coloured card (sea, cream, gold tint, coral tint) holding one real artefact: a crop of a real app
 * screen from ./mockups.tsx, a GAT puzzle, or the hornbill planting a flag. Tilted -6 to 6 degrees with the one soft
 * shadow. They are pictures, not buttons: no hover state, no pointer events (F-072). The group carries one label for
 * screen readers, everything inside is hidden. `backface-visibility: hidden` keeps tiny text in tilted cards from
 * blurring on Windows Chrome (F-090).
 * ---------------------------------------------------------------------------------------------- */
import type { ReactNode } from "react";

import { HornbillPortrait } from "../../../components/hornbills";
import { FLOAT } from "./calm-ui";

const CANVAS_W = 360;

/** A crop of a 360 x 780 app screen, scaled to `w` px wide, showing `h` px from `top` (canvas px). */
export function ScreenCrop({ w, h, top = 0, children, className = "" }: { w: number; h: number; top?: number; children: ReactNode; className?: string }) {
  const k = w / CANVAS_W;
  return (
    <div aria-hidden="true" className={`relative overflow-hidden rounded-[12px] ${className}`} style={{ width: w, height: h }}>
      <div className="absolute left-0 origin-top-left" style={{ width: CANVAS_W, height: 780, top: -top * k, transform: `scale(${k})` }}>{children}</div>
    </div>
  );
}

const TONES = { sea: "bg-[#d5e9e6]", cream: "bg-[#fff3dc]", gold: "bg-[#fbe2a8]", coral: "bg-[#f7d3c4]", white: "bg-white", mint: "bg-[#cdeadf]" } as const;

/** One tilted card. `tilt` in degrees. A still picture. */
export function Sticker({ tone, tilt, className = "", children, caption }: { tone: keyof typeof TONES; tilt: number; className?: string; children: ReactNode; caption?: string }) {
  return (
    <div aria-hidden="true" className={`absolute [backface-visibility:hidden] ${className}`} style={{ rotate: `${tilt}deg` }}>
      <div className={`flex flex-col gap-2 rounded-[20px] p-2.5 ${TONES[tone]} ${FLOAT}`}>
        {children}
        {caption && <span className="px-1 pb-0.5 font-[Figtree,sans-serif] text-[12px] leading-none font-bold tracking-[.02em] text-[#0f3d40]/70">{caption}</span>}
      </div>
    </div>
  );
}

/** A GAT-style pattern puzzle: three shapes and a question mark, with three answer options. Our own drawing. */
export function GatPuzzle({ w = 150 }: { w?: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 rounded-[12px] bg-white p-3 font-[Figtree,sans-serif] text-[#0f3d40]" style={{ width: w }}>
      <span className="text-[11px] font-bold tracking-[.04em] text-[#4e6667]">GAT · 12 / 100</span>
      <svg viewBox="0 0 132 34" width="100%">
        <rect x="2" y="5" width="24" height="24" rx="4" fill="none" stroke="#0f3d40" strokeWidth="2.4" />
        <path d="M46 29 L58 5 L70 29 Z" fill="none" stroke="#0f3d40" strokeWidth="2.4" strokeLinejoin="round" />
        <rect x="80" y="5" width="24" height="24" rx="4" fill="#0f3d40" />
        <rect x="108" y="5" width="22" height="24" rx="5" fill="#e6f0ef" stroke="#1b7f88" strokeWidth="2" strokeDasharray="3 3" />
        <text x="119" y="23" textAnchor="middle" fontSize="15" fontWeight="800" fill="#1b7f88" style={{ fontFamily: "Figtree, sans-serif" }}>?</text>
      </svg>
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`flex h-8 items-center justify-center rounded-[8px] ${i === 1 ? "bg-[#cdeadf] ring-2 ring-[#17796f]" : "bg-[#f4f1ea]"}`}>
            <svg viewBox="0 0 20 20" width="16" height="16">
              {i === 0 && <circle cx="10" cy="10" r="7" fill="none" stroke="#0f3d40" strokeWidth="2" />}
              {i === 1 && <path d="M3 17 L10 3 L17 17 Z" fill="#0f3d40" />}
              {i === 2 && <rect x="3" y="3" width="14" height="14" rx="2" fill="none" stroke="#0f3d40" strokeWidth="2" />}
            </svg>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A small flag on a pole, planted in a sand mound. Coral flag with a white tick. */
function Flag({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 V-92" stroke="#0f3d40" strokeWidth="4" strokeLinecap="round" />
      <path d="M2 -90 C 22 -98 34 -80 58 -86 L 50 -68 L 58 -52 C 34 -46 22 -64 2 -56 Z" fill="#b5462d" />
      <path d="M18 -72 l7 7 13 -14" fill="none" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="0" cy="-94" r="4" fill="#c87a1e" />
    </g>
  );
}

/** The hornbill planting a flag on a small island. Used in the hero sticker and the final call to action. */
export function HornbillFlag({ size = 160, island = "#f6e3b4", sea = "#cfe4e2", className = "" }: { size?: number; island?: string; sea?: string; className?: string }) {
  const k = size / 200;
  return (
    <div aria-hidden="true" className={`relative ${className}`} style={{ width: size, height: size * 0.9 }}>
      <svg viewBox="0 0 200 180" width={size} height={size * 0.9} className="absolute inset-0 overflow-visible">
        <ellipse cx="100" cy="160" rx="92" ry="16" fill={sea} />
        <path d="M14 162 q 8 -5 16 0 t 16 0" stroke="#fff" strokeOpacity=".8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M158 166 q 8 -5 16 0 t 16 0" stroke="#fff" strokeOpacity=".8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <ellipse cx="96" cy="152" rx="66" ry="14" fill={island} />
        <Flag x={146} y={150} s={1.05} />
      </svg>
      <div className="absolute" style={{ left: 22 * k, top: 14 * k }}>
        <HornbillPortrait stage={4} size={128 * k} mood="happy" />
      </div>
    </div>
  );
}
