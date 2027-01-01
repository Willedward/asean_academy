"use client";

import { useEffect, useRef } from "react";

/* Cloud bank for the subject switch. Puffs roll in from the edges, soft clouds drift across while "flying",
 * then the puffs slide outward (staying solid until the end, so the island never looks washed white).
 * Positions are in the 1280 x 800 stage.
 *
 * Perf P-07: each puff is its own HTML box holding a still SVG drawing, and only the boxes move (transform and
 * opacity), so Chrome draws each puff once and the compositor moves it. Animating SVG <g> elements repainted the
 * whole full-screen layer every frame. Nine bigger puffs cover the same ground the fourteen did. */

/** [x, y, radius] of each puff in the 1280 x 800 stage. */
const SPOTS: [number, number, number][] = [
  [100, 120, 270], [580, 70, 290], [1090, 100, 285], [300, 420, 300],
  [910, 410, 300], [1230, 600, 270], [90, 720, 280], [650, 740, 300], [640, 250, 240],
];
/** The circles of one puff, as [dx, dy, radius] fractions of the puff radius. */
const PUFF: [number, number, number][] = [[0, 0, 1], [-0.62, 0.18, 0.72], [0.6, 0.2, 0.74], [-0.25, -0.38, 0.66], [0.32, -0.32, 0.6]];
const DRIFT: [number, number, number][] = [[640, 190, 110], [640, 470, 140], [640, 690, 100]];
const DRIFT_PUFF: [number, number, number][] = [[0, 0, 1], [-0.7, 0.15, 0.7], [0.7, 0.2, 0.72], [-0.2, -0.4, 0.62]];

/* the box round a puff, in puff radii: wide enough for the side circles, tall enough for the shadow underneath */
const BOX = { l: 1.4, t: 1.1, w: 2.8, h: 2.3 };

export type CloudPhase = "closing" | "open";

/** One cloud puff: a still drawing in an HTML box that the animation moves. */
function Puff({ x, y, r, circles, shade, fill, className, boxRef }: {
  x: number; y: number; r: number; circles: [number, number, number][]; shade?: string; fill: string; className: string;
  boxRef: (el: HTMLDivElement | null) => void;
}) {
  const w = BOX.w * r, h = BOX.h * r, ox = BOX.l * r, oy = BOX.t * r;
  return (
    <div
      ref={boxRef}
      className={className}
      /* turn and scale round the middle of the circles, like the old fill-box origin */
      style={{ left: x - ox, top: y - oy, width: w, height: h, transformOrigin: `${ox}px ${oy + 0.04 * r}px` }}
    >
      <svg viewBox={`${-ox} ${-oy} ${w} ${h}`} width={w} height={h}>
        {shade && circles.map(([kx, ky, kr], j) => <circle key={`s${j}`} cx={Math.round(kx * r)} cy={Math.round(ky * r + r * 0.12)} r={Math.round(kr * r)} fill={shade} />)}
        {circles.map(([kx, ky, kr], j) => <circle key={`b${j}`} cx={Math.round(kx * r)} cy={Math.round(ky * r)} r={Math.round(kr * r)} fill={fill} />)}
      </svg>
    </div>
  );
}

export function CloudLayer({ phase, direction }: { phase: CloudPhase; direction: 1 | -1 }) {
  const puffs = useRef<(HTMLDivElement | null)[]>([]);
  const drifts = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const anims: Animation[] = [];
    puffs.current.forEach((g, i) => {
      const p = SPOTS[i]; if (!g || !p) return;
      const [x, y] = p;
      if (phase === "closing") {
        const dx = (x - 640) * 0.8, dy = (y - 400) * 0.8;
        anims.push(g.animate(
          [{ transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0 }, { transform: "translate(0,0) scale(1.1)", opacity: 1 }],
          { duration: 480, delay: (i * 47) % 120, easing: "cubic-bezier(.2,.75,.3,1)", fill: "forwards" },
        ));
      } else {
        const dx = (x - 640) * 1.3 + (x < 640 ? -220 : 220), dy = (y - 400) * 1.1 + (y < 400 ? -80 : 80);
        anims.push(g.animate(
          [{ transform: "translate(0,0) scale(1.1)", opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${dx}px,${dy}px) scale(1.35)`, opacity: 0 }],
          { duration: 760, delay: (i * 37) % 100, easing: "cubic-bezier(.45,0,.25,1)", fill: "forwards" },
        ));
      }
    });
    if (phase === "closing") {
      drifts.current.forEach((g, i) => {
        if (!g) return;
        anims.push(g.animate(
          [
            { transform: `translateX(${direction * (760 + i * 120)}px)`, opacity: 0 },
            { opacity: 0.95, offset: 0.3 }, { opacity: 0.95, offset: 0.7 },
            { transform: `translateX(${-direction * (760 + i * 140)}px)`, opacity: 0 },
          ],
          { duration: 820 + i * 90, delay: 260 + i * 60, easing: "linear", fill: "both" },
        ));
      });
    }
    /* "open" takes over from where "closing" left the puffs; only cancel when the layer goes away */
    return () => { if (phase === "open") anims.forEach((a) => a.cancel()); };
  }, [phase, direction]);

  return (
    <div className={`li-clouds ${phase === "open" ? "open" : ""}`} aria-hidden>
      <div className="li-cloud-wash" />
      {/* a 1280 x 800 box stretched over the cloud area, the same way the old SVG viewBox was */}
      <div className="li-cloud-bank">
        {SPOTS.map(([x, y, r], i) => (
          <Puff key={i} x={x} y={y} r={r} circles={PUFF} shade="#d7efeb" fill="#ffffff" className="li-puff" boxRef={(el) => { puffs.current[i] = el; }} />
        ))}
        {DRIFT.map(([x, y, r], i) => (
          <Puff key={`d${i}`} x={x} y={y} r={r} circles={DRIFT_PUFF} fill="#d4ece8" className="li-drift" boxRef={(el) => { drifts.current[i] = el; }} />
        ))}
      </div>
    </div>
  );
}
