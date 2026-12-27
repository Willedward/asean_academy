"use client";

/* ------------------------------------------------------------------------------------------------
 * The hornbill that reacts when it is tapped (onboarding, 28 Dec 2026). Same drawing as HornbillPortrait, split into
 * layers (hornbillParts): the body, the wing, the head and the eye can each move.
 *   idle   a slow bob and a blink every few seconds: plain CSS (start-anim.css, li-hb-*)
 *   tap    one of three reactions in turn: a hop with a wing flap, a head tilt, a happy wiggle; the eyes turn happy
 *          for a second. Motion's small animate (motion/react-mini, about 3.4 KB) runs these: each reaction starts
 *          from wherever the bird is at that moment, so fast taps never make it jump back, which CSS keyframes can't
 *          do, and it stops the animations when the bird leaves the screen.
 *   less motion (prefers-reduced-motion): no movement at all; a tap only swaps to the happy eyes.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAnimate } from "motion/react-mini";

import { hornbillParts, type Stage, type StandMood } from "../art/hornbill-art";

/** How the hornbill feels. To add a mood (thinking, sleepy, proud, confused...): add it here and give it its eyes in
 *  MOOD_EYES (and, if it needs one, a pose class on the layers in HornbillLayers). */
export type HornbillMood = "idle" | "happy";
const MOOD_EYES: Record<HornbillMood, StandMood> = { idle: "calm", happy: "happy" };

/* fill-box origins: the feet for the whole bird, the shoulder for the wing, the neck for the head */
const ORIGIN = {
  all: { transformBox: "fill-box", transformOrigin: "50% 100%" },
  wing: { transformBox: "fill-box", transformOrigin: "80% 12%" },
  head: { transformBox: "fill-box", transformOrigin: "35% 85%" },
} as const;

const prefersLessMotion = () => typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/** Tap reactions for one bird. `tap()` plays the next one; `happy` is true for a second after each tap (show the
 *  "happy" mood while it is). */
export function useHornbillTap() {
  const [scope, animate] = useAnimate<SVGGElement>();
  const [happy, setHappy] = useState(false);
  const turn = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const tap = useCallback(() => {
    setHappy(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHappy(false), 1100);
    const root = scope.current;
    if (prefersLessMotion() || !root) return;
    /* start from where the part is now (mid-reaction after a fast second tap) */
    const move = (part: "all" | "wing" | "head", frames: string[], duration: number) => {
      const el = root.querySelector<SVGGElement>(`[data-hb=${part}]`);
      if (!el) return;
      const now = getComputedStyle(el).transform;
      animate(el, { transform: [now === "none" ? "none" : now, ...frames] }, { duration, ease: "easeInOut" });
    };
    const k = turn.current++ % 3;
    if (k === 0) {
      /* hop: crouch, up, land with a little squash */
      move("all", ["translateY(4px) scaleY(.9)", "translateY(-26px) scaleY(1.06)", "translateY(0) scaleY(.96)", "none"], 0.6);
      move("wing", ["rotate(-40deg)", "rotate(4deg)", "rotate(-32deg)", "none"], 0.6);
    } else if (k === 1) {
      /* curious head tilt */
      move("head", ["rotate(-16deg)", "rotate(10deg)", "rotate(-3deg)", "none"], 0.7);
      move("all", ["scale(1.04)", "none"], 0.35);
    } else {
      /* happy wiggle with a double flap */
      move("all", ["rotate(-7deg)", "rotate(7deg)", "rotate(-4deg)", "none"], 0.6);
      move("wing", ["rotate(-30deg)", "none", "rotate(-30deg)", "none"], 0.6);
    }
  }, [animate, scope]);

  return { scope, tap, happy };
}

/** The bird's layers, to put inside an <svg viewBox="0 0 200 210">. Pass `scope` from useHornbillTap. */
export function HornbillLayers({ stage, mood = "idle", scope }: { stage: Stage; mood?: HornbillMood; scope: React.Ref<SVGGElement> }) {
  const p = hornbillParts(stage, MOOD_EYES[mood]);
  const happy = mood === "happy";
  return (
    <g ref={scope}>
      <g dangerouslySetInnerHTML={{ __html: p.shadow }} />
      <g className="li-hb-idle">
        <g data-hb="all" data-mood={mood} style={ORIGIN.all}>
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
export function TapHornbill({ stage, size, label, mood = "idle", onTap, className, children }: {
  stage: Stage; size: number; label: string;
  /** Its mood between taps (a tap shows "happy" for a second). */
  mood?: HornbillMood;
  /** Called after each tap, e.g. to change the speech bubble. */
  onTap?: () => void; className?: string; children?: ReactNode;
}) {
  const { scope, tap, happy } = useHornbillTap();
  return (
    <button type="button" aria-label={label} onClick={() => { tap(); onTap?.(); }}
      className={`li-hb-btn cursor-pointer rounded-[24px] border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ns-ink ${className ?? ""}`}>
      <svg viewBox="0 0 200 210" width={size} height={size * 1.05} style={{ overflow: "visible" }} aria-hidden>
        <HornbillLayers stage={stage} mood={happy ? "happy" : mood} scope={scope} />
      </svg>
      {children}
    </button>
  );
}
