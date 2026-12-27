"use client";

/* ------------------------------------------------------------------------------------------------
 * The hornbill that reacts when it is tapped (onboarding, 28 Dec 2026). Same drawing as HornbillPortrait, split into
 * layers (hornbillParts): the body, the wing, the head and the eye can each move.
 *   idle   a slow bob and a blink every few seconds: plain CSS (start-anim.css, li-hb-*)
 *   tap    one of three reactions in turn: a hop with a wing flap, a head tilt, a happy wiggle; the eyes turn happy
 *          for a second. Motion (motion/react) runs these, because a second tap must pick up from wherever the bird
 *          is now instead of jumping back to the start, which CSS keyframes can't do.
 *   less motion (prefers-reduced-motion): no movement at all; a tap only swaps to the happy eyes.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAnimate, useReducedMotion } from "motion/react";

import { hornbillParts, type Stage } from "../art/hornbill-art";

/* fill-box origins: the feet for the whole bird, the shoulder for the wing, the neck for the head */
const ORIGIN = {
  all: { transformBox: "fill-box", transformOrigin: "50% 100%" },
  wing: { transformBox: "fill-box", transformOrigin: "80% 12%" },
  head: { transformBox: "fill-box", transformOrigin: "35% 85%" },
} as const;

/** Tap reactions for one bird. `tap()` plays the next one; `happy` is true for a second after each tap. */
export function useHornbillTap() {
  const [scope, animate] = useAnimate<SVGGElement>();
  const reduce = useReducedMotion();
  const [happy, setHappy] = useState(false);
  const turn = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const tap = useCallback(() => {
    setHappy(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHappy(false), 1100);
    if (reduce || !scope.current) return;
    const k = turn.current++ % 3;
    const spring = { type: "spring", stiffness: 420, damping: 14 } as const;
    if (k === 0) {
      /* hop: crouch, up, land with a little squash */
      animate("[data-hb=all]", { y: [null, 4, -26, 0], scaleY: [null, 0.9, 1.06, 1] }, { duration: 0.55, ease: "easeOut" });
      animate("[data-hb=wing]", { rotate: [null, -40, 4, -32, 0] }, { duration: 0.6, ease: "easeInOut" });
    } else if (k === 1) {
      /* curious head tilt, settles on a spring */
      animate("[data-hb=head]", { rotate: [null, -16, 10, 0] }, { duration: 0.65, ease: "easeInOut" });
      animate("[data-hb=all]", { scale: [null, 1.04, 1] }, spring);
    } else {
      /* happy wiggle with both kinds of flap */
      animate("[data-hb=all]", { rotate: [null, -7, 7, -4, 0] }, { duration: 0.6, ease: "easeInOut" });
      animate("[data-hb=wing]", { rotate: [null, -30, 0, -30, 0] }, { duration: 0.6, ease: "easeInOut" });
    }
  }, [animate, reduce, scope]);

  return { scope, tap, happy };
}

/** The bird's layers, to put inside an <svg viewBox="0 0 200 210">. Pass `scope` from useHornbillTap. */
export function HornbillLayers({ stage, happy, scope }: { stage: Stage; happy: boolean; scope: React.Ref<SVGGElement> }) {
  const p = hornbillParts(stage, happy ? "happy" : "calm");
  return (
    <g ref={scope}>
      <g dangerouslySetInnerHTML={{ __html: p.shadow }} />
      <g className="li-hb-idle">
        <g data-hb="all" style={ORIGIN.all}>
          <g dangerouslySetInnerHTML={{ __html: p.body }} />
          <g data-hb="wing" style={ORIGIN.wing} dangerouslySetInnerHTML={{ __html: p.wing }} />
          <g dangerouslySetInnerHTML={{ __html: p.front }} />
          <g data-hb="head" style={ORIGIN.head}>
            <g dangerouslySetInnerHTML={{ __html: p.head }} />
            <g className={happy ? undefined : "li-hb-blink"} dangerouslySetInnerHTML={{ __html: p.eye }} />
          </g>
        </g>
      </g>
    </g>
  );
}

/** A tappable hornbill on its own: a real button (keyboard and screen readers can use it too). */
export function TapHornbill({ stage, size, label, onTap, className, children }: {
  stage: Stage; size: number; label: string;
  /** Called after each tap, e.g. to change the speech bubble. */
  onTap?: () => void; className?: string; children?: ReactNode;
}) {
  const { scope, tap, happy } = useHornbillTap();
  return (
    <button type="button" aria-label={label} onClick={() => { tap(); onTap?.(); }}
      className={`li-hb-btn cursor-pointer rounded-[24px] border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ns-ink ${className ?? ""}`}>
      <svg viewBox="0 0 200 210" width={size} height={size * 1.05} style={{ overflow: "visible" }} aria-hidden>
        <HornbillLayers stage={stage} happy={happy} scope={scope} />
      </svg>
      {children}
    </button>
  );
}
