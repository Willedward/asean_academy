"use client";

import type { ReactNode } from "react";

import { standingHornbillMarkup } from "../../art/hornbill-art";
import { EGG } from "./ob-parts";

/* ------------------------------------------------------------------------------------------------
 * The egg in the nest hatching (prototype v24 eggSvg + hatchEgg, drawn bigger for the first-visit layer):
 *   egg      the egg with a gold pulse ring
 *   wobble   it rocks (li-start-wobble), then a zigzag crack appears
 *   open     the top flies off and fades, the bottom half stays, the chick pops in (li-start-popin)
 * ---------------------------------------------------------------------------------------------- */

export type HatchPhase = "egg" | "wobble" | "crack" | "open";

const D = "#0a2a2c";
const ZIG = "M-13 -14 L -7 -10 L -2 -15 L 3 -10 L 8 -15 L 13 -12";
const WHOLE = "M-13 -2 C -15 -16 -9 -30 0 -30 C 9 -30 15 -16 13 -2 C 10 4 -10 4 -13 -2Z";
const BOTTOM = "M-13 -14 L -7 -10 L -2 -15 L 3 -10 L 8 -15 L 13 -12 C 15 -6 13 0 10 3 C 4 6 -4 6 -10 3 C -13 0 -15 -6 -13 -14Z";

export function HatchScene({ phase, size = 300, bird }: { phase: HatchPhase; size?: number; /** The chick to show once open (default: the still drawing), e.g. <HornbillLayers> so it reacts to taps. */ bird?: ReactNode }) {
  const open = phase === "open";
  return (
    <svg viewBox="-80 -120 160 160" width={size} height={size} aria-hidden style={{ overflow: "visible" }}>
      <g transform="scale(1.6)">
        {!open && <g transform="translate(0 -16)"><circle className="origin-center animate-[li-start-pulse_1.8s_ease-out_infinite] [transform-box:fill-box] motion-reduce:animate-none motion-reduce:opacity-0" cx="0" cy="0" r="34" fill="none" stroke={EGG.gold} strokeWidth="5" /></g>}
        <ellipse cx="0" cy="2" rx="28" ry="10" fill={EGG.woodD} stroke={D} strokeWidth="2.5" />
        {open && (
          <svg x={2 - 32} y={-8 - 62.7} width={64} height={67.2} viewBox="0 0 200 210" style={{ overflow: "visible" }}>
            {bird ? <g className="origin-center animate-[li-start-popin_0.45s_cubic-bezier(.3,1.5,.5,1)_both] [transform-box:fill-box] motion-reduce:animate-none">{bird}</g>
              : <g className="origin-center animate-[li-start-popin_0.45s_cubic-bezier(.3,1.5,.5,1)_both] [transform-box:fill-box]" dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(0, "happy") }} />}
          </svg>
        )}
        <g transform="scale(1.35)">
          <g className={phase === "wobble" || phase === "crack" ? "origin-[50%_100%] animate-[li-start-wobble_.3s_ease-in-out_5] [transform-box:fill-box] motion-reduce:animate-none" : undefined}>
            <path d={open ? BOTTOM : WHOLE} fill={EGG.cream} stroke={D} strokeWidth="3" />
            {!open && <circle cx="-5" cy="-18" r="2.6" fill={EGG.teal} />}
            <circle cx="5" cy="-10" r="2.2" fill={EGG.teal} />
            {!open && <circle cx="3" cy="-22" r="1.8" fill={EGG.gold} />}
            <path d={ZIG} fill="none" stroke={D} strokeWidth="2.5" strokeLinejoin="round" opacity={phase === "crack" ? 1 : 0} />
          </g>
          <g className={`origin-[50%_100%] [transform-box:fill-box] [transition:transform_.7s_cubic-bezier(.2,.8,.3,1),opacity_.7s_ease_.3s] motion-reduce:[transition:none] ${open ? "opacity-0 [transform:translate(-16px,-34px)_rotate(-38deg)]" : ""}`}>
            <path d={`${ZIG} C 12 -24 7 -30 0 -30 C -8 -30 -13 -24 -13 -14Z`} fill={EGG.cream} stroke={D} strokeWidth="3" strokeLinejoin="round" opacity={open ? 1 : 0} />
          </g>
        </g>
        <path d="M-28 1 Q 0 15 28 1" fill="none" stroke={EGG.wood} strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
