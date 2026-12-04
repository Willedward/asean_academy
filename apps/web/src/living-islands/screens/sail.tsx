"use client";

import { startTransition, useEffect, useLayoutEffect, useRef, useState } from "react";

import { standingHornbillMarkup, type Stage } from "../art/hornbill-art";
import { FERRY_TEAL, FINALE_ART, FINALE_SPOTS, ISLAND_ARRIVE, ISLAND_SCENES } from "../art/island-art";
/* phase 35: hooked island drawings (one landmark each; Focus draws them as a sea chart, look-world.css) */
import { ISLAND_AMBIENT_ART as ISLAND_AMBIENT, ISLAND_ART } from "../art/world-look";
import { StandingHornbill } from "../components/hornbills";
import { useCelebrations } from "./misc/celebrate-store";
import { useLite, useStill } from "../lib/viewport";
import { GAME_BACK } from "../components/game-ui";

/* ------------------------------------------------------------------------------------------------
 * Sailing on after a checkpoint (prototype v25.28 passCheckpoint), and the Singapore finale.
 * The hornbill boards the ferry behind the checkpoint, the ferry sails a smooth curve to the next island while the
 * camera follows it, and the next island is already in place when it lands, so there is no cut. After the last
 * island the ferry sails into Singapore harbour: the hornbill puts on its graduation cap and dances under fireworks.
 * ---------------------------------------------------------------------------------------------- */

const html = (s: string) => ({ __html: s });

/* ---------- the finale fireworks (perf P-04) ----------
 * Six bursts, each an HTML box holding a still drawing, so only transform and opacity animate (on the compositor).
 * Each bursts twice and they are all done after about 3 s (.li-fws in living-islands.css). */
const BURSTS: { x: number; y: number; r: number; color: string; delay: number }[] = [
  { x: 760, y: 110, r: 46, color: "#f2a93b", delay: 0 },
  { x: 980, y: 80, r: 38, color: "#ff9f7a", delay: 0.5 },
  { x: 1150, y: 140, r: 42, color: "#1b7f88", delay: 0.25 },
  { x: 880, y: 190, r: 30, color: "#ffffff", delay: 0.6 },
  { x: 1230, y: 60, r: 32, color: "#f2a93b", delay: 0.1 },
  { x: 620, y: 70, r: 32, color: "#ff9f7a", delay: 0.4 },
];
const RAYS = Array.from({ length: 12 }, (_, k) => [Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6)] as const);

function Burst({ r, color }: { r: number; color: string }) {
  const p = r + 4, a = r * 0.35;
  return (
    <svg viewBox={`${-p} ${-p} ${2 * p} ${2 * p}`} aria-hidden>
      {RAYS.map(([c, s], k) => <path key={k} d={`M${(c * a).toFixed(1)} ${(s * a).toFixed(1)} L ${(c * r).toFixed(1)} ${(s * r).toFixed(1)}`} stroke={color} strokeWidth={5} strokeLinecap="round" />)}
      <circle r={6} fill="#fff" stroke="#0a2a2c" strokeWidth={2} />
    </svg>
  );
}

/** The bursts over a scene whose visible part is `view` ([x, y, width, height] in the 1280 x 800 scene). */
function Fireworks({ view: [x0, y0, w, h] }: { view: [number, number, number, number] }) {
  /* mounted a frame after the finale itself, as a low-priority update, so the zoom's first frame isn't held up */
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => startTransition(() => setOn(true))); return () => cancelAnimationFrame(id); }, []);
  if (!on) return null;
  const pct = (v: number) => `${v.toFixed(3)}%`;
  return (
    <div className="li-fws" aria-hidden>
      {BURSTS.map((b, i) => {
        const p = b.r + 4;
        return (
          <div key={i} style={{ left: pct(((b.x - p - x0) / w) * 100), top: pct(((b.y - p - y0) / h) * 100), width: pct(((2 * p) / w) * 100), animationDelay: `${b.delay}s` }}>
            <Burst r={b.r} color={b.color} />
          </div>
        );
      })}
    </div>
  );
}

/** A smooth route through waypoints (Catmull-Rom), walked at an even speed. */
function routeSampler(way: [number, number][]) {
  const pts: [number, number][] = [], n = way.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = way[Math.max(0, i - 1)]!, p1 = way[i]!, p2 = way[i + 1]!, p3 = way[Math.min(n - 1, i + 2)]!;
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      pts.push([f(0), f(1)]);
    }
  }
  pts.push(way[n - 1]!);
  const cum = [0];
  for (let q = 1; q < pts.length; q++) cum.push(cum[q - 1]! + Math.hypot(pts[q]![0] - pts[q - 1]![0], pts[q]![1] - pts[q - 1]![1]));
  const tot = cum[cum.length - 1]!;
  return (e: number): [number, number] => {
    const want = e * tot;
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m]! < want) lo = m; else hi = m; }
    const u = (want - cum[lo]!) / (cum[hi]! - cum[lo]! || 1), a = pts[lo]!, b = pts[hi]!;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
}
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);

/** The ferry with the hornbill riding in it. */
function BoatWithBird({ stage }: { stage: Stage }) {
  return (
    <>
      <g dangerouslySetInnerHTML={html(FERRY_TEAL)} />
      <g className="li-hb" transform="translate(-30 -112) scale(.27)" dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, "happy"))} />
    </>
  );
}

export function SailScene({ from, to, stage, onToast, onDone }: {
  from: number;
  /** Next island index, or "finale". */
  to: number | "finale";
  stage: Stage;
  onToast?: (text: string) => void;
  onDone: () => void;
}) {
  const worldRef = useRef<SVGGElement>(null);
  const boatRef = useRef<SVGGElement>(null);
  const fp = ISLAND_SCENES[from]!.ferry;
  const strait = to !== "finale" && from < 10 && to >= 10;
  const still = useStill();

  useEffect(() => {
    const Eloc: [number, number] = to === "finale" ? FINALE_SPOTS.dock : [ISLAND_ARRIVE[to]![0]![0] - 50, ISLAND_ARRIVE[to]![0]![1] + 34];
    const E: [number, number] = [1280 + Eloc[0], Eloc[1]];
    const route = routeSampler([fp, [fp[0] + 200, fp[1] - 60], [E[0] - 260, E[1] + 110], E]);
    const dur = still ? 0 : strait ? 5200 : 3400;
    onToast?.(to === "finale" ? "Last checkpoint! Next stop: Singapore." : strait ? "Level 1 done! Into the strait." : "Checkpoint passed! All aboard.");
    let raf = 0, t0 = 0, told = false;
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const p = dur ? Math.min(1, (ts - t0) / dur) : 1, e = ease(p), q = route(e);
      boatRef.current?.setAttribute("transform", `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)})`);
      /* the camera follows the boat, starting where it is and ending exactly on the next scene */
      const screenX = fp[0] + (Eloc[0] - fp[0]) * e, cam = Math.max(0, Math.min(1280, q[0] - screenX));
      worldRef.current?.setAttribute("transform", `translate(${(-cam).toFixed(1)} 0)`);
      if (strait && !told && p > 0.45) { told = true; onToast?.("Welcome to Level 2: Secondary 2"); }
      if (p < 1) raf = requestAnimationFrame(step); else onDone();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="li-island absolute inset-0 z-[25] overflow-clip bg-[#a8e0d7]" aria-live="polite" aria-label="Sailing to the next island">
      <div className="li-scene" style={{ width: 1280 }}>
        <svg className="scene" viewBox="0 0 1280 800" width={1280} height={800} aria-hidden>
          <g ref={worldRef}>
            <g className="li-island-art" dangerouslySetInnerHTML={html(ISLAND_ART[from]!)} />
            <g className="li-island-art" transform="translate(1280 0)" dangerouslySetInnerHTML={html(to === "finale" ? FINALE_ART : ISLAND_ART[to]!)} />
            <g ref={boatRef} transform={`translate(${fp[0]} ${fp[1]})`}><BoatWithBird stage={stage} /></g>
          </g>
          <g dangerouslySetInnerHTML={html(ISLAND_AMBIENT)} />
        </svg>
      </div>
    </div>
  );
}

/** Singapore harbour: the end of the course. */
export function FinaleView({ stage, celebrate, onBack }: { stage: Stage; celebrate: boolean; onBack: () => void }) {
  /* G30: fireworks and the dance only while Celebrations is on (and motion isn't reduced) */
  const party = useCelebrations();
  const [say, setSay] = useState(celebrate ? "We made it to Singapore! Next stop: the real exam." : "Welcome back to Singapore harbour!");
  useEffect(() => { const t = window.setTimeout(() => setSay(""), 4200); return () => window.clearTimeout(t); }, []);
  const [x, y] = FINALE_SPOTS.plaza, size = 108;
  return (
    <div className="li-island absolute inset-0 z-[25] overflow-clip bg-[#a8e0d7]">
      <div className="li-scene" style={{ width: 1280 }}>
        <svg className="scene" viewBox="0 0 1280 800" width={1280} height={800} role="img" aria-label="Singapore harbour">
          <g dangerouslySetInnerHTML={html(FINALE_ART)} />
          <g transform={`translate(${FINALE_SPOTS.dock[0]} ${FINALE_SPOTS.dock[1]})`} dangerouslySetInnerHTML={html(FERRY_TEAL)} />
          <g dangerouslySetInnerHTML={html(ISLAND_AMBIENT)} />
        </svg>
      </div>
      {party && <Fireworks view={[0, 0, 1280, 800]} />}
      <div className={celebrate && party ? "li-finale-dance" : undefined}>
        <StandingHornbill stage={stage} mood="happy" spot={{ x: x - size / 2, y: y - 130, size, face: 1 }} label="Your hornbill in its graduation cap" />
        {/* graduation cap */}
        <svg className="pointer-events-none absolute" style={{ left: x - size / 2, top: y - 130, overflow: "visible" }} width={size} height={size * 1.05} viewBox="0 0 200 210" aria-hidden>
          <path d="M92 40 L 92 30 L 122 30 L 122 40 Q 107 46 92 40Z" fill="#0F3D40" stroke="#0a2a2c" strokeWidth={4} strokeLinejoin="round" />
          <path d="M66 28 L 107 12 L 148 28 L 107 44Z" fill="#0F3D40" stroke="#0a2a2c" strokeWidth={4} strokeLinejoin="round" />
          <path d="M107 28 L 140 34 L 142 54" stroke="#f2a93b" strokeWidth={4} fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <section aria-label="Singapore harbour" className="absolute left-6 top-[22px] z-[5] flex w-[330px] flex-col gap-1.5 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-[18px] py-3.5">
        <button type="button" onClick={onBack} className={GAME_BACK}>‹ Back to world map</button>
        <span className="text-xs font-black uppercase tracking-[0.08em] text-ns-muted">Finale · Singapore harbour</span>
        <h2 className="m-0 li-title font-ns text-[24px] font-bold leading-[1.1] text-ns-ink">You made it!</h2>
        <div className="h-3 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full w-full rounded-full bg-[#2fb5a5]" /></div>
        <span className="text-[13px] text-ns-muted">19 islands · 87 lessons done</span>
      </section>
      {say && (
        <div role="status" className="li-bubble pointer-events-none absolute z-[8] w-[270px] rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-3.5 py-2.5 text-[15px] font-extrabold text-ns-ink" style={{ left: x - 130, top: y - 260 }}>{say}</div>
      )}
    </div>
  );
}

/** Phone and tablet (phase 19): a 1280 x 800 scene (sailing on) scaled to the width and centred on the sea. */
export function StageBox({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.3);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setK(Math.min(el.clientWidth / 1280, el.clientHeight / 800));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={`li-sea-bg absolute inset-0 z-[25] overflow-hidden bg-[#a8e0d7] ${className}`}>
      <div className="absolute top-1/2 left-1/2" style={{ width: 1280, height: 800, transform: `translate(-50%, -50%) scale(${k})` }}>{children}</div>
    </div>
  );
}

/** Phone and tablet (phase 19): Singapore harbour as a page: the harbour picture with the hornbill in its cap, and the card. */
export function PhoneFinale({ stage, celebrate, onBack }: { stage: Stage; celebrate: boolean; onBack: () => void }) {
  const party = useCelebrations();
  const lite = useLite();
  const [x, y] = FINALE_SPOTS.plaza, size = 108;
  const say = celebrate ? "We made it to Singapore! Next stop: the real exam." : "Welcome back to Singapore harbour!";
  return (
    <div className="li-sea-bg absolute inset-0 z-[25] overflow-y-auto bg-[#a8e0d7]">
      <div className="li-sea-bg sticky top-0 z-[3] flex items-center gap-2 bg-[#a8e0d7] px-3 py-2">
        <button type="button" onClick={onBack} className={GAME_BACK}>‹ Back to world map</button>
        <span className="text-[13px] font-black uppercase tracking-[0.06em] text-ns-ink">Finale · Singapore harbour</span>
      </div>
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3 px-3 pb-8">
        <div className="li-scene overflow-hidden rounded-[20px] border-[3px] border-ns-dark" style={{ position: "relative", height: "auto", width: "100%", aspectRatio: "640 / 440" }}>
          <svg viewBox="300 160 640 440" preserveAspectRatio="xMidYMid slice" style={{ display: "block", width: "100%", height: "100%" }} role="img" aria-label="Singapore harbour, your hornbill in its graduation cap">
            <g dangerouslySetInnerHTML={html(FINALE_ART)} />
            <g transform={`translate(${FINALE_SPOTS.dock[0]} ${FINALE_SPOTS.dock[1]})`} dangerouslySetInnerHTML={html(FERRY_TEAL)} />
            <g transform={`translate(${x - size / 2} ${y - 130}) scale(${size / 200})`}>
              <g className={celebrate && party && !lite ? "li-finale-dance" : undefined} dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, "happy"))} />
              <path d="M92 40 L 92 30 L 122 30 L 122 40 Q 107 46 92 40Z" fill="#0F3D40" stroke="#0a2a2c" strokeWidth={4} strokeLinejoin="round" />
              <path d="M66 28 L 107 12 L 148 28 L 107 44Z" fill="#0F3D40" stroke="#0a2a2c" strokeWidth={4} strokeLinejoin="round" />
              <path d="M107 28 L 140 34 L 142 54" stroke="#f2a93b" strokeWidth={4} fill="none" strokeLinecap="round" />
            </g>
          </svg>
          {party && !lite && <Fireworks view={[300, 160, 640, 440]} />}
        </div>
        <div role="status" className="flex items-center gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-3 py-2 text-[15px] font-extrabold text-ns-ink">{say}</div>
        <section aria-label="Singapore harbour" className="flex flex-col gap-1.5 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3">
          <span className="text-[13px] font-black uppercase tracking-[0.06em] text-ns-muted">Finale · Singapore harbour</span>
          <h2 className="m-0 li-title font-ns text-[24px] leading-[1.1] font-bold text-ns-ink">You made it!</h2>
          <div className="h-3 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full w-full rounded-full bg-[#2fb5a5]" /></div>
          <span className="text-[13px] font-bold text-[#4e6667]">19 islands · 87 lessons done</span>
        </section>
      </div>
    </div>
  );
}
