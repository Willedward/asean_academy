"use client";

/* ------------------------------------------------------------------------------------------------
 * Calm islands (1 Dec 2026): the tilted "sticker" artefacts around the hero, and the hornbill with a flag.
 * Each sticker is a coloured card (sea, cream, gold tint, coral tint) holding one real artefact: a crop of a real app
 * screen from ./mockups.tsx, a GAT puzzle, or the hornbill planting a flag. Tilted -6 to 6 degrees with the one soft
 * shadow. They are pictures, not buttons: no hover state, no pointer events (F-072). The group carries one label for
 * screen readers, everything inside is hidden. `backface-visibility: hidden` keeps tiny text in tilted cards from
 * blurring on Windows Chrome (F-090).
 * ---------------------------------------------------------------------------------------------- */
import type { CSSProperties, ReactNode } from "react";

import { HornbillPortrait } from "../../../components/hornbills";
import { FLOAT } from "./calm-ui";

const CANVAS_W = 360;

/** A crop of a 360 x 780 app screen, scaled to `w` px wide, showing `h` px from `top` (canvas px). */
export function ScreenCrop({ w, h, top = 0, pan = false, children, className = "" }: { w: number; h: number; top?: number;
  /** 20 Dec 2026: the screen inside slowly scrolls a little, as if someone were using it (hero only, see landing-motion.ts). */
  pan?: boolean; children: ReactNode; className?: string }) {
  const k = w / CANVAS_W;
  return (
    <div aria-hidden="true" className={`relative overflow-hidden rounded-[12px] ${className}`} style={{ width: w, height: h }}>
      <div className={`absolute left-0 origin-top-left${pan ? " ns-pan" : ""}`} style={{ width: CANVAS_W, height: 780, top: -top * k, transform: `scale(${k})` }}>{children}</div>
    </div>
  );
}

const TONES = { sea: "bg-[#d5e9e6]", cream: "bg-[#fff3dc]", gold: "bg-[#fbe2a8]", coral: "bg-[#f7d3c4]", white: "bg-white", mint: "bg-[#cdeadf]" } as const;

/* 20 Dec 2026: how each hero card drifts (seconds, px, px, degrees) and how far it follows the mouse on a laptop.
   Different numbers per card so they never move in step. Only used when motion is allowed (landing-motion.ts). */
const DRIFT: [number, number, number, number, number][] = [
  [7.4, 6, 9, 1.4, 14], [8.6, -7, 7, -1.2, 9], [6.8, 5, 10, -1.6, 16], [9.2, -6, 8, 1.2, 11], [7.9, 4, 6, 1, 6], [8.2, -5, 9, -1.3, 12],
];

/** One tilted card. `tilt` in degrees. A still picture; in the hero it may drift (`drift` = its place in the group). */
export function Sticker({ tone, tilt, className = "", children, caption, drift }: { tone: keyof typeof TONES; tilt: number; className?: string; children: ReactNode; caption?: string; drift?: number }) {
  const d = drift === undefined ? undefined : DRIFT[drift % DRIFT.length]!;
  const vars = d && ({ "--i": drift, "--dur": `${d[0]}s`, "--dx": `${d[1]}px`, "--dy": `${d[2]}px`, "--dr": `${d[3]}deg`, "--depth": d[4] } as CSSProperties);
  return (
    <div aria-hidden="true" className={`ns-art absolute [backface-visibility:hidden] ${d ? "ns-card" : ""} ${className}`} style={{ rotate: `${tilt}deg`, ...vars }}>
      <div className={`flex flex-col gap-2 rounded-[20px] p-2.5 ${TONES[tone]} ${FLOAT} ${d ? "ns-drift" : ""}`}>
        {children}
        {caption && <span className="px-1 pb-0.5 font-[Figtree,sans-serif] text-[12px] leading-none font-bold tracking-[.02em] text-[#0f3d40]/70">{caption}</span>}
      </div>
    </div>
  );
}

/** One little picture of the puzzle below: a half-black circle with a triangle beside it (angles in degrees, 0 = up). */
function GatMini({ half, at }: { half: number; at: number }) {
  return (
    <svg viewBox="0 0 32 32" width="100%" className="block">
      <g transform={`rotate(${half} 16 16)`}><circle cx="16" cy="16" r="7.5" fill="#fff" stroke="#0f3d40" strokeWidth="1.6" /><path d="M16 8.5 A7.5 7.5 0 0 1 16 23.5 Z" fill="#0f3d40" /></g>
      <path d="M16 1.6 L19 6.4 H13 Z" fill="#0f3d40" transform={`rotate(${at} 16 16)`} />
    </svg>
  );
}
/** A GAT-style 3x3 picture grid with 4 choices (4 Dec 2026, the format a recent winner describes). Our own puzzle: the triangle
 *  moves a quarter turn each step, and each row has the same three circles in a new order. The answer is B. */
export function GatPuzzle({ w = 150 }: { w?: number }) {
  const grid: [number, number][] = [[0, 0], [90, 90], [180, 180], [90, 90], [180, 180], [0, 270], [180, 180], [0, 270]];
  const choices: [number, number][] = [[90, 270], [90, 0], [0, 0], [0, 270]];
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 rounded-[12px] bg-white p-3 font-[Figtree,sans-serif] text-[#0f3d40]" style={{ width: w }}>
      <span className="text-[11px] font-bold tracking-[.04em] text-[#4e6667]">GAT · 12 / 100</span>
      <div className="mx-auto grid w-[82%] grid-cols-3 gap-px border border-[#b9c4c2] bg-[#b9c4c2]">
        {grid.map(([h, p], i) => <span key={i} className="bg-white p-0.5"><GatMini half={h} at={p} /></span>)}
        <span className="flex items-center justify-center bg-[#e6f0ef] text-[15px] font-extrabold text-[#1b7f88]">?</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {choices.map(([h, p], i) => <span key={i} className={`rounded-[7px] p-0.5 ${i === 1 ? "bg-[#cdeadf] ring-2 ring-[#17796f]" : "bg-[#f4f1ea]"}`}><GatMini half={h} at={p} /></span>)}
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
