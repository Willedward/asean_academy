import { forwardRef } from "react";

import { flyingHornbillMarkup } from "../art/flying-hornbill-art";
import { standingHornbillMarkup, type Stage, type StandMood } from "../art/hornbill-art";
import type { HornbillSpot } from "../types";

/** The flight stages, in order. Each one is a CSS state in living-islands.css (.li-fly.st-*). */
export type FlightStage = "takeoff" | "cruise" | "glide" | "land" | "hover" | "touch";

/** The hornbill standing on its spot in a region. Its 200 x 210 drawing is scaled to `spot.size` wide. */
export const StandingHornbill = forwardRef<SVGGElement, {
  stage: Stage;
  spot: HornbillSpot;
  mood?: StandMood;
  hidden?: boolean;
  label?: string;
}>(function StandingHornbill({ stage, spot, mood = "calm", hidden, label }, innerRef) {
  const w = spot.size, h = spot.size * 1.05;
  return (
    <svg
      className="li-rest"
      viewBox="0 0 200 210"
      width={w}
      height={h}
      style={{ left: spot.x, top: spot.y, opacity: hidden ? 0 : 1, overflow: "visible" }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* the inner group is what the landing bounce animates (scaled from the feet) */}
      <g ref={innerRef} className="li-rest-inner" transform={spot.face < 0 ? "translate(200 0) scale(-1 1)" : undefined}>
        <g dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(stage, mood) }} />
      </g>
      {/* asleep (back after a break): three z's drift up from its head */}
      {mood === "sleep" && [0, 1, 2].map((k) => (
        <g key={k} transform={`translate(${150 + k * 28} ${-14 - k * 38})`}>
          <text className="li-zz" style={{ animationDelay: `${k * 0.6}s` }} x={0} y={0} fontSize={40 + k * 10} fill="#0f3d40" stroke="#fff" strokeWidth={10} paintOrder="stroke">z</text>
        </g>
      ))}
    </svg>
  );
});

/** The flying hornbill (120 x 120 box). Position it with the Web Animations API on the outer element. */
export const FlyingHornbill = forwardRef<HTMLDivElement, {
  stage: Stage;
  flight: FlightStage;
  /** Facing left while flying (flipped drawing). */
  left: boolean;
  hidden: boolean;
  turnRef?: React.Ref<HTMLDivElement>;
}>(function FlyingHornbill({ stage, flight, left, hidden, turnRef }, ref) {
  const cls = ["li-fly", `st-${flight}`, left ? "l" : "", stage === 0 ? "chick" : ""].filter(Boolean).join(" ");
  return (
    <div ref={ref} className={cls} hidden={hidden} aria-hidden>
      <div className="li-flap">
        <div className="li-turn" ref={turnRef}>
          <div className="li-tilt" dangerouslySetInnerHTML={{ __html: flyingHornbillMarkup(stage) }} />
        </div>
      </div>
    </div>
  );
});

/** Where a standing bird's feet and middle are, in stage units, plus the flying sprite scale that matches its height. */
export function spotGeometry(spot: HornbillSpot) {
  const k = spot.size / 200;
  return {
    cx: spot.x + 100 * k,
    feetY: spot.y + 204 * k,
    /* the flying sprite is drawn smaller than the standing art; this makes their heights match at the swap */
    flyScale: ((172 * k) / 82) * 1.2,
  };
}

/** The standing hornbill as a plain inline picture (not positioned), e.g. beside a lesson or a practice question. */
export function HornbillPortrait({ stage, size, mood = "calm", className }: { stage: Stage; size: number; mood?: StandMood; className?: string }) {
  return (
    <svg viewBox="0 0 200 210" width={size} height={size * 1.05} className={className} style={{ overflow: "visible" }} aria-hidden
      dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(stage, mood) }} />
  );
}
