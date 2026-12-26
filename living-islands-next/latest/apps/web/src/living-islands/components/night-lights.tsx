"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";

/* ------------------------------------------------------------------------------------------------
 * Night drawings for the maps (25 Dec 2026, design/night-map-test-2026-12-25). Only seen in dark mode: every group here
 * has the class li-night, which night-map.css hides unless <html data-theme="dark">. The night colours of the art
 * itself are in night-map.css too; this file adds what the day map does not have:
 *   NightSky          moon, its path of glints on the water, stars reflected in the sea (drawn under the islands)
 *   NightGlow         a warm glow under one spot (the next lesson or the island you are on)
 *   NightIslandLights lanterns beside the sandy path, fireflies over the grass, lamps on the ferry and the checkpoint,
 *                     and the next lesson glowing brightest. Positions come from the island's own drawing.
 * Decorative only: aria-hidden, no pointer events.
 * ---------------------------------------------------------------------------------------------- */

const GLOW = "#ffd98a", INK = "#04161a";

/** A small seeded random, so the stars sit in the same place on every visit. */
function seeded(seed: number) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}g`}><stop offset="0" stopColor={GLOW} stopOpacity={0.85} /><stop offset=".35" stopColor="#f2a93b" stopOpacity={0.35} /><stop offset="1" stopColor="#f2a93b" stopOpacity={0} /></radialGradient>
      <radialGradient id={`${id}b`}><stop offset="0" stopColor="#ffe3a3" stopOpacity={0.9} /><stop offset=".3" stopColor="#ffcf70" stopOpacity={0.45} /><stop offset="1" stopColor="#f2a93b" stopOpacity={0} /></radialGradient>
      <radialGradient id={`${id}m`}><stop offset="0" stopColor="#e9f3ef" stopOpacity={0.5} /><stop offset=".25" stopColor="#bfe0e0" stopOpacity={0.16} /><stop offset="1" stopColor="#bfe0e0" stopOpacity={0} /></radialGradient>
    </defs>
  );
}

/** Moon, glints and reflected stars over a w x h stage. Put it right after the sea, so islands cover the stars. */
export const NightSky = memo(function NightSky({ w = 1280, h = 800, moon = [1150, 70], stars = 46, seed = 7, id = "nsky" }: { w?: number; h?: number; moon?: [number, number] | null; stars?: number; seed?: number; id?: string }) {
  const rnd = seeded(seed);
  const dots = Array.from({ length: stars }, () => ({ x: rnd() * w, y: rnd() * h, r: 0.8 + rnd() * 1.6, d: rnd() * 3 }));
  return (
    <g className="li-night" aria-hidden="true" pointerEvents="none">
      <Defs id={id} />
      {dots.map((s, i) => <circle key={i} className="n-tw" cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(1)} fill="#e8f4f0" style={{ animationDelay: `-${s.d.toFixed(2)}s` }} />)}
      {moon && (
        <>
          <circle cx={moon[0]} cy={moon[1]} r={260} fill={`url(#${id}m)`} />
          <g opacity={0.5}>
            {Array.from({ length: 10 }, (_, i) => {
              const y = moon[1] + 70 + i * 52, gw = 64 - i * 4.5, jx = [0, 9, -7, 5, -10, 6, -4, 8, -6, 3][i]!;
              return <path key={i} className="n-glint" d={`M${moon[0] - gw / 2 + jx} ${y} h${gw}`} stroke="#dceee9" strokeWidth={3} strokeLinecap="round" opacity={1 - i * 0.085} style={{ animationDelay: `-${(i * 0.37).toFixed(2)}s` }} />;
            })}
          </g>
          <circle cx={moon[0]} cy={moon[1]} r={30} fill="#f3f0dc" stroke={INK} strokeWidth={3} />
          <circle cx={moon[0] - 8} cy={moon[1] - 6} r={6} fill="#dcd6b8" />
          <circle cx={moon[0] + 10} cy={moon[1] + 9} r={4} fill="#dcd6b8" />
          <circle cx={moon[0] + 6} cy={moon[1] - 13} r={2.6} fill="#dcd6b8" />
        </>
      )}
    </g>
  );
});

/** A warm glow under one spot: the next lesson, or where you are on a map. Put it under the badge. */
export function NightGlow({ x, y, r = 120, id = "nglow" }: { x: number; y: number; r?: number; id?: string }) {
  return (
    <g className="li-night" aria-hidden="true" pointerEvents="none">
      <Defs id={id} />
      <circle className="n-pulse" cx={x} cy={y} r={r} fill={`url(#${id}b)`} />
      <circle cx={x} cy={y} r={r / 2} fill={`url(#${id}b)`} />
    </g>
  );
}

type Pt = { x: number; y: number };
type Lit = { lanterns: Pt[]; flies: Pt[]; stars: (Pt & { r: number; d: number })[] };

/** Lanterns, fireflies, lamps, the moon and the stars for one zoomed-in island. Draw it after the island art and before the trail and stops. */
export function NightIslandLights({ route, stops, cur, ferry, cp, id = "nisl" }: { route: string; stops: [number, number][]; cur: number; ferry: [number, number]; cp: [number, number]; id?: string }) {
  const pathRef = useRef<SVGPathElement>(null);
  const [lit, setLit] = useState<Lit | null>(null);
  useLayoutEffect(() => {
    const path = pathRef.current, svg = path?.ownerSVGElement;
    if (!path || !svg) return;
    const box = (q: string) => { const n = svg.querySelector<SVGGraphicsElement>(q); if (!n) return null; try { return n.getBBox(); } catch { return null; } };
    const top = box(".li-island-art .li-top"), grass = box(".li-island-art .li-grass");
    const cx = top ? top.x + top.width / 2 : 640, cy = top ? top.y + top.height / 2 : 420;
    const L = path.getTotalLength();
    const along = (p: [number, number]) => { let best = 0, bd = Infinity; for (let l = 0; l <= L; l += 4) { const q = path.getPointAtLength(l), d = Math.hypot(q.x - p[0], q.y - p[1]); if (d < bd) { bd = d; best = l; } } return best; };
    const at = stops.map(along), lanterns: Pt[] = [];
    for (let i = 0; i < at.length - 1; i++) {
      const l = (at[i]! + at[i + 1]!) / 2, q = path.getPointAtLength(l), a = path.getPointAtLength(Math.max(0, l - 3)), b = path.getPointAtLength(Math.min(L, l + 3));
      let nx = -(b.y - a.y), ny = b.x - a.x; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n;
      if ((cx - q.x) * nx + (cy - q.y) * ny < 0) { nx = -nx; ny = -ny; } /* the inland side of the path */
      const x = q.x + nx * 34, y = q.y + ny * 34 + 6;
      if (stops.some(([sx, sy], k) => Math.hypot(sx - x, sy - y) < (k === cur ? 110 : 40))) continue; /* keep the hornbill and the badges clear */
      lanterns.push({ x, y });
    }
    const rnd = seeded(stops.length * 31 + Math.round(cx)), flies: Pt[] = [];
    if (grass) for (let i = 0; i < 14; i++) flies.push({ x: grass.x + grass.width * (0.12 + rnd() * 0.76), y: grass.y + grass.height * (0.15 + rnd() * 0.7) });
    /* stars reflected in the sea, not on the island */
    const rx = top ? top.width * 0.62 : 360, ry = top ? top.height * 0.7 : 250, sr = seeded(7), stars: Lit["stars"] = [];
    for (let i = 0; i < 46; i++) { const x = sr() * 1280, y = sr() * 800, r = 0.8 + sr() * 1.6, d = sr() * 3; if (Math.hypot((x - cx) / rx, (y - cy) / ry) > 1) stars.push({ x, y, r, d }); }
    setLit({ lanterns, flies, stars });
  }, [route, stops, cur]);
  const c = stops[cur];
  return (
    <g className="li-night" aria-hidden="true" pointerEvents="none">
      <Defs id={id} />
      <path ref={pathRef} d={route} fill="none" stroke="none" />
      {lit?.stars.map((p, i) => <circle key={`s${i}`} className="n-tw" cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={p.r.toFixed(1)} fill="#e8f4f0" style={{ animationDelay: `-${p.d.toFixed(2)}s` }} />)}
      <NightSky id={`${id}s`} stars={0} />
      {lit?.lanterns.map((p, i) => (
        <g key={i}>
          <circle className="n-flick" cx={p.x} cy={p.y - 21} r={44} fill={`url(#${id}g)`} style={{ animationDelay: `-${(i * 0.7) % 2.6}s` }} />
          <ellipse cx={p.x} cy={p.y} rx={17} ry={6} fill={GLOW} opacity={0.22} />
          <path d={`M${p.x} ${p.y} V${p.y - 17}`} stroke={INK} strokeWidth={3} strokeLinecap="round" />
          <rect x={p.x - 5.2} y={p.y - 28.5} width={10.4} height={12.4} rx={3} fill={GLOW} stroke={INK} strokeWidth={2.4} />
          <path d={`M${p.x - 6.6} ${p.y - 28.5} h13.2`} stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </g>
      ))}
      {lit?.flies.map((p, i) => <circle key={i} className="n-fly" cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={2.4} fill="#fff2b0" style={{ animationDelay: `-${((i * 1.3) % 5).toFixed(2)}s`, filter: "drop-shadow(0 0 4px #ffd98a)" }} />)}
      {/* lamps: the ferry's mast-head light and its reflection, the checkpoint lantern */}
      <circle className="n-flick" cx={ferry[0] + 4} cy={ferry[1] - 58} r={34} fill={`url(#${id}g)`} />
      <ellipse cx={ferry[0]} cy={ferry[1] + 22} rx={40} ry={7} fill={GLOW} opacity={0.18} />
      <circle className="n-flick" cx={cp[0]} cy={cp[1] - 80} r={58} fill={`url(#${id}g)`} />
      {/* the next lesson glows brightest */}
      {c && <><circle className="n-pulse" cx={c[0]} cy={c[1]} r={120} fill={`url(#${id}b)`} /><circle cx={c[0]} cy={c[1]} r={60} fill={`url(#${id}b)`} /></>}
    </g>
  );
}
