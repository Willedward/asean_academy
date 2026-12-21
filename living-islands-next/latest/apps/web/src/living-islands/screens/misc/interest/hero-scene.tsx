"use client";

/* ------------------------------------------------------------------------------------------------
 * The interest page's signature pictures (plan section 2, "the map leaves the phone").
 *
 *   HeroScene   the phone on a calm sea, a dotted gold route that leaves the screen and ends at a
 *               "Test day" island, and the hornbill flying along it outside the phone.
 *               Laptop: a 560 x 560 stage. Phone: a full-width strip, 300px tall, phone cropped.
 *   FinalScene  the page ends back at the sea: one wave into the sand footer and, on laptop, the
 *               hornbill perched on the "Test day" island.
 *
 * Brand look only: soft fills, no outlines in the sea art. Colours: sea #e6f0ef / #cfe4e2, sand
 * #f2f0e9 / #f6e3b4, off-white #fbfaf7, white, teal #1b7f88 / #176f77, ink #0f3d40, gold #C87A1E.
 * `in-[.in-desk]:` is the laptop layout; phone is the default.
 * ---------------------------------------------------------------------------------------------- */
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

import { flyingHornbillMarkup } from "../../../art/flying-hornbill-art";
import { HornbillPortrait } from "../../../components/hornbills";
import { useStill } from "../../../lib/viewport";
import { HornbillFlag } from "./stickers";

const SEA = "#e6f0ef", SEA_DEEP = "#cfe4e2", SAND = "#f2f0e9", SAND_WARM = "#f6e3b4", OFF = "#fbfaf7";
const TEAL = "#1b7f88", INK = "#0f3d40", GOLD = "#C87A1E";

/* ---------- route geometry (one cubic per layout, in that layout's stage pixels) ---------- */
type P = readonly [number, number];
type Curve = readonly [P, P, P, P];

function at(c: Curve, t: number): [number, number] {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
}
function slope(c: Curve, t: number): number {
  const u = 1 - t;
  const dx = 3 * u * u * (c[1][0] - c[0][0]) + 6 * u * t * (c[2][0] - c[1][0]) + 3 * t * t * (c[3][0] - c[2][0]);
  const dy = 3 * u * u * (c[1][1] - c[0][1]) + 6 * u * t * (c[2][1] - c[1][1]) + 3 * t * t * (c[3][1] - c[2][1]);
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}
const pathD = (c: Curve) => `M${c[0][0]} ${c[0][1]} C${c[1][0]} ${c[1][1]} ${c[2][0]} ${c[2][1]} ${c[3][0]} ${c[3][1]}`;

/** One layout's picture: where the route runs and where the bird starts and rests. */
interface Layout {
  curve: Curve;
  /** Bird box width (the flying drawing is 210 x 130). */
  bird: number;
  /** Route positions (0 to 1) where the flight starts (inside the screen) and where the bird rests. */
  t0: number;
  t1: number;
  /** How far above the route the bird's middle sits, so the dots stay visible under it. */
  lift: number;
  /** Resting tilt in degrees (negative is nose up). */
  tilt: number;
}

/* Laptop stage 560 x 560. The phone slot is centred at x 190 from y 28 (a w=240 phone spans x 70..310). */
const DESK: Layout = { curve: [[250, 262], [340, 196], [468, 150], [480, 420]], bird: 144, t0: 0.03, t1: 0.5, lift: 38, tilt: -7 };
/* Phone strip stage 440 x 300, x measured from the centre line (the phone, scaled to 78%, spans about x -94..94). */
const MOB: Layout = { curve: [[40, 132], [88, 100], [140, 72], [126, 222]], bird: 90, t0: 0.03, t1: 0.52, lift: 24, tilt: -7 };

const BIRD_H = 130 / 210;

/** Where the bird's box goes at route position t (top-left corner translate plus rotation). */
function birdAt(l: Layout, t: number, scale: number, rest: boolean): string {
  const [x, y] = at(l.curve, t);
  const w = l.bird, h = w * BIRD_H;
  const turn = rest ? l.tilt : Math.max(-22, Math.min(18, slope(l.curve, t) * 0.45));
  return `translate(${(x - w / 2).toFixed(1)}px, ${(y - l.lift - h / 2).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${scale})`;
}

/** The flight keyframes: from inside the screen (small, fading in) to the resting spot. */
function flight(l: Layout): Keyframe[] {
  const n = 9, out: Keyframe[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, t = l.t0 + (l.t1 - l.t0) * k;
    out.push({ transform: birdAt(l, t, 0.5 + 0.5 * k, i === n), opacity: Math.min(1, k * 5) });
  }
  return out;
}

/* The flying drawing, wings out and legs tucked, sized to its box. Stage 3 is a young adult. */
const FLY_SVG = flyingHornbillMarkup(3)
  .replace(/<g class="hflegs"[^>]*>.*?<\/g>/, "")
  .replace("<svg ", '<svg width="100%" height="100%" style="display:block;overflow:visible" ');

function FlyingBird({ l, birdRef, className }: { l: Layout; birdRef: React.Ref<HTMLDivElement>; className: string }) {
  return (
    <div
      ref={birdRef}
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 z-[3] origin-center will-change-transform ${className}`}
      style={{ width: l.bird, height: l.bird * BIRD_H, transform: birdAt(l, l.t1, 1, true) }}
      dangerouslySetInnerHTML={{ __html: FLY_SVG }}
    />
  );
}

/* ---------- small drawing parts (no outlines) ---------- */
function Island({ x, y, rx, ry, fill = SAND, ring = 1.22 }: { x: number; y: number; rx: number; ry: number; fill?: string; ring?: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y + ry * 0.12} rx={rx * ring} ry={ry * ring * 1.08} fill="#fff" opacity=".55" />
      <ellipse cx={x} cy={y + ry * 0.06} rx={rx * (1 + (ring - 1) * 0.45)} ry={ry * (1 + (ring - 1) * 0.5)} fill={OFF} opacity=".7" />
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={fill} />
      <ellipse cx={x - rx * 0.12} cy={y - ry * 0.3} rx={rx * 0.6} ry={ry * 0.38} fill="#fff" opacity=".35" />
    </g>
  );
}
function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={TEAL} strokeLinecap="round" opacity=".55">
      <path d="M0 0 Q 3 -12 -1 -24" strokeWidth="2.6" />
      <path d="M-1 -24 Q -9 -29 -15 -24 M-1 -24 Q 7 -30 14 -25 M-1 -24 Q -6 -32 -11 -34 M-1 -24 Q 5 -33 10 -35" strokeWidth="2.4" />
    </g>
  );
}
function Bush({ x, y }: { x: number; y: number }) {
  return (
    <g fill={TEAL} opacity=".42">
      <circle cx={x - 5} cy={y - 4} r="5" />
      <circle cx={x + 3} cy={y - 6} r="6" />
      <circle cx={x + 9} cy={y - 2} r="4" />
    </g>
  );
}
function Waves({ at: pts }: { at: readonly P[] }) {
  return (
    <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".95">
      {pts.map(([x, y], i) => <path key={i} d={`M${x} ${y} q 6 -5 12 0 t 12 0`} />)}
    </g>
  );
}
/** The "Test day" island: warm sand, a gold flag, and its label under it. */
function TestDay({ x, y, rx, ry, label, labelY }: { x: number; y: number; rx: number; ry: number; label: boolean; labelY: number }) {
  const px = x + rx * 0.32, top = y - ry - 34;
  return (
    <g>
      <Island x={x} y={y} rx={rx} ry={ry} fill={SAND_WARM} />
      <path d={`M${px} ${y - ry * 0.3} L${px} ${top}`} stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity=".7" />
      <path d={`M${px + 1} ${top} L${px + 22} ${top + 7} L${px + 1} ${top + 14} Z`} fill={GOLD} />
      <circle cx={px} cy={top} r="2.2" fill={GOLD} />
      {label && (
        <text x={x} y={labelY} textAnchor="middle" fill={INK} style={{ font: "600 13.5px Figtree, sans-serif", letterSpacing: "-0.005em" }}>Test day</text>
      )}
    </g>
  );
}

function Route({ c }: { c: Curve }) {
  return <path d={pathD(c)} fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeDasharray="0.5 9" />;
}
function RouteStart({ c }: { c: Curve }) {
  /* a small gold stop on the map where the route begins, inside the screen */
  return (
    <g>
      <circle cx={c[0][0]} cy={c[0][1]} r="7.5" fill="#fff" opacity=".9" />
      <circle cx={c[0][0]} cy={c[0][1]} r="4" fill={GOLD} />
    </g>
  );
}

/* ---------- motion: once on mount, skipped for reduced motion ---------- */
function useFlight(refs: readonly [React.RefObject<HTMLDivElement | null>, Layout][]) {
  const still = useStill();
  useLayoutEffect(() => {
    const el0 = refs[0]?.[0].current;
    if (!el0 || typeof el0.animate !== "function") return;
    if (still) return;
    const anims = refs.map(([r, l]) => r.current?.animate(flight(l), { duration: 1200, easing: "cubic-bezier(.22,.75,.3,1)", fill: "backwards" }));
    return () => anims.forEach((a) => a?.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ------------------------------------------------------------------------------------------------
 * HeroScene
 * ---------------------------------------------------------------------------------------------- */
export function HeroScene({ label, children }: { label: string; children: ReactNode }) {
  const gid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const deskBird = useRef<HTMLDivElement>(null), mobBird = useRef<HTMLDivElement>(null);
  useFlight([[deskBird, DESK], [mobBird, MOB]]);

  return (
    <div
      role="img"
      aria-label={label}
      className="relative h-[300px] w-full overflow-hidden in-[.in-desk]:h-[560px] in-[.in-desk]:w-[560px] in-[.in-desk]:max-w-full"
    >
      {/* ===== sea, behind the phone ===== */}
      {/* phone strip: an 800px-wide sea centred, so it reaches both edges on any phone */}
      <svg aria-hidden="true" viewBox="-400 0 800 300" width="800" height="300" className="absolute top-0 left-1/2 -translate-x-1/2 in-[.in-desk]:hidden">
        <defs>
          <linearGradient id={`${gid}m`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SEA} />
            <stop offset="1" stopColor={SEA_DEEP} />
          </linearGradient>
        </defs>
        <rect x="-400" y="0" width="800" height="300" fill={`url(#${gid}m)`} />
        <Island x={-168} y={238} rx={58} ry={17} />
        <Palm x={-182} y={236} s={0.85} />
        <Bush x={-150} y={236} />
        <Island x={-146} y={62} rx={24} ry={8} fill={SAND_WARM} />
        <Island x={252} y={86} rx={40} ry={12} />
        <Palm x={262} y={84} s={0.8} />
        <Island x={-300} y={150} rx={34} ry={10} fill={SAND_WARM} />
        <Waves at={[[-190, 130], [-130, 178], [-178, 30], [118, 34], [176, 150], [96, 268], [-128, 280], [214, 210], [-260, 220], [280, 30]]} />
      </svg>

      {/* laptop: a soft rounded sea shape filling the stage */}
      <svg aria-hidden="true" viewBox="0 0 560 560" width="560" height="560" className="absolute top-0 left-0 hidden in-[.in-desk]:block">
        <defs>
          <linearGradient id={`${gid}d`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SEA} />
            <stop offset="1" stopColor={SEA_DEEP} />
          </linearGradient>
          <radialGradient id={`${gid}s`} cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor={INK} stopOpacity=".22" />
            <stop offset="1" stopColor={INK} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M58 96 C 112 30 404 6 494 58 C 556 96 560 380 534 470 C 506 548 150 560 74 512 C 14 474 4 164 58 96 Z" fill={SEA} opacity=".6" transform="translate(280 280) scale(1.03) translate(-280 -280)" />
        <path d="M58 96 C 112 30 404 6 494 58 C 556 96 560 380 534 470 C 506 548 150 560 74 512 C 14 474 4 164 58 96 Z" fill={`url(#${gid}d)`} />
        <Island x={44} y={420} rx={24} ry={8} />
        <Palm x={40} y={418} s={0.8} />
        <Island x={380} y={514} rx={36} ry={11} />
        <Bush x={388} y={512} />
        <Island x={466} y={86} rx={40} ry={13} fill={SAND_WARM} />
        <Palm x={478} y={84} s={0.9} />
        <Island x={44} y={210} rx={22} ry={7} fill={SAND_WARM} />
        <Waves at={[[372, 304], [508, 330], [30, 300], [446, 530], [352, 92], [36, 136], [520, 214], [418, 400], [30, 480], [520, 150]]} />
        {/* contact shadow under the phone */}
        <ellipse cx="190" cy="524" rx="128" ry="14" fill={`url(#${gid}s)`} />
      </svg>

      {/* ===== the phone ===== */}
      <div className="absolute top-[22px] left-1/2 z-[1] flex w-[240px] origin-top -translate-x-1/2 scale-[.78] justify-center in-[.in-desk]:top-[28px] in-[.in-desk]:left-[70px] in-[.in-desk]:translate-x-0 in-[.in-desk]:scale-100">
        {children}
      </div>

      {/* ===== route, Test day island and the hornbill, over the phone ===== */}
      {/* phone strip: a fixed 440 x 300 stage on the centre line */}
      <div className="pointer-events-none absolute top-0 left-1/2 z-[2] h-[300px] w-[440px] -translate-x-1/2 in-[.in-desk]:hidden">
        <svg aria-hidden="true" viewBox="-220 0 440 300" width="440" height="300" className="absolute inset-0 overflow-visible">
          <TestDay x={128} y={240} rx={28} ry={10} label labelY={276} />
          <Route c={MOB.curve} />
          <RouteStart c={MOB.curve} />
        </svg>
        {/* the bird's stage is shifted so that x 0 is the centre line */}
        <div className="absolute top-0 left-[220px]">
          <FlyingBird l={MOB} birdRef={mobBird} className="" />
        </div>
      </div>

      {/* laptop: the same, on the 560 x 560 stage */}
      <div className="pointer-events-none absolute top-0 left-0 z-[2] hidden h-[560px] w-[560px] in-[.in-desk]:block">
        <svg aria-hidden="true" viewBox="0 0 560 560" width="560" height="560" className="absolute inset-0 overflow-visible">
          <TestDay x={482} y={440} rx={46} ry={15} label labelY={486} />
          <Route c={DESK.curve} />
          <RouteStart c={DESK.curve} />
        </svg>
        <FlyingBird l={DESK} birdRef={deskBird} className="" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * ThanksScene: a small still picture for the top of the thanks screen. Calm islands (2 Dec 2026, F-038): the same
 * hornbill planting a flag as the hero sticker and the join band (HornbillFlag), with a "Test day" tag in the page's
 * language. Pass `t` from the page; without it the tag is English. No motion.
 * ---------------------------------------------------------------------------------------------- */
export function ThanksScene({ t }: { t?: (en: string, id: string) => string } = {}) {
  const tag = t ? t("Test day", "Hari tes") : "Test day";
  return (
    <div aria-hidden="true" className="ns-art relative flex w-max max-w-full -rotate-2 items-end gap-2 self-start rounded-[20px] bg-[#e6f0ef] px-4 pt-3 pb-2 [backface-visibility:hidden]">
      <HornbillFlag size={132} />
      <span className="mb-3 rounded-full bg-white px-3 py-1 font-[Figtree,sans-serif] text-[13px] font-bold whitespace-nowrap text-[#0f3d40]">{tag}</span>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * FinalScene
 * ---------------------------------------------------------------------------------------------- */
/** Bottom padding for the final section, so its content clears the wave and the perched hornbill. */
export const FINAL_SCENE_PAD = "pb-[140px] in-[.in-desk]:pb-[200px]";

/* The crest sits low on the left (where the island is) and rises gently to the right. 1440 x 140, stretched. */
const CREST = "M0 76 C 300 68 520 38 780 42 C 1040 46 1240 72 1440 48 L1440 140 L0 140 Z";
const SHORE = "M0 88 C 300 80 520 50 780 54 C 1040 58 1240 84 1440 60 L1440 140 L0 140 Z";

export function FinalScene() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[80px] in-[.in-desk]:h-[140px]">
      {/* laptop: the Test day island at the water line, behind the wave, with the hornbill perched on it */}
      <div className="absolute bottom-[46px] left-[max(24px,calc(50%-520px))] hidden h-[100px] w-[220px] in-[.in-desk]:block">
        <svg viewBox="0 0 220 100" width="220" height="100" className="absolute inset-0 overflow-visible">
          <TestDay x={100} y={70} rx={80} ry={18} label={false} labelY={0} />
          <text x={152} y={30} textAnchor="start" fill={INK} style={{ font: "600 13.5px Figtree, sans-serif" }}>Test day</text>
        </svg>
        {/* standing drawing is 200 x 210 with its feet near y 204, so 116px wide puts the feet on the sand */}
        <div className="absolute left-[30px] top-[-62px]">
          <HornbillPortrait stage={4} size={116} mood="happy" />
        </div>
      </div>

      <svg viewBox="0 0 1440 140" preserveAspectRatio="none" width="100%" height="100%" className="absolute inset-0 block">
        <path d={CREST} fill={SEA_DEEP} />
        <path d={CREST} fill={TEAL} opacity=".08" />
        <path d={SHORE} fill="#fff" opacity=".6" transform="translate(0 -3)" />
        <path d={SHORE} fill={SAND} />
      </svg>
    </div>
  );
}
