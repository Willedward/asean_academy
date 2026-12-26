"use client";

/* ------------------------------------------------------------------------------------------------
 * Pictures of the app for the interest page (plan: design/interest-page-polish-plan-2026-11.md, section 6).
 * An Android phone frame plus five real Living Islands screens. Each screen is drawn at a real 360 x 780 size
 * (15 to 17px body text) and the frame scales it down to fit, so nothing is a shrunken drawing. One focal point per
 * screen. The map uses the real island art (MATHS_SCENE, pre-cut in ./map-crop.ts) and the map's game look, like the app's Explorer map. The
 * paper, Review and mock screens use the app's Calm islands look (2 Dec 2026, F-028). The parent report uses the calm
 * brand look and the app's readiness picture (band plus marks, decision 2). All numbers are sample data.
 * They are pictures, not working screens: each frame is one role="img" with a plain description, and everything
 * inside is hidden from screen readers. The WhatsApp summary sits OUTSIDE the phone (WhatsAppCard).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { HornbillPortrait } from "../../../components/hornbills";
import { MAP_CROP } from "./map-crop";
import { NsLogo } from "../../../components/ns-logo";

/* ---------- map look (the Explorer map's game layer) ---------- */
const APP = "font-ns font-bold text-[#0f3d40]";
const TITLE = "li-title font-ns font-bold";
const OUTLINE = "border-[3px] border-b-[6px] border-ns-dark";
const CANVAS_W = 360;
const CANVAS_H = 780;

/* ---------- phone frame ---------- */

/** Status bar icons: signal, wifi, battery. */
function StatusIcons() {
  return (
    <span className="flex items-center gap-[6px]">
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M15 2v12H1.5z" fill="currentColor" /></svg>
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 13.6 1.2 6.4a9.6 9.6 0 0 1 13.6 0z" fill="currentColor" /></svg>
      <svg viewBox="0 0 26 14" width="24" height="13"><rect x="1" y="1" width="21" height="12" rx="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" opacity=".55" /><rect x="3" y="3" width="14" height="8" rx="1.6" fill="currentColor" /><rect x="23.2" y="4.6" width="1.8" height="4.8" rx=".9" fill="currentColor" opacity=".55" /></svg>
    </span>
  );
}

/** An Android phone. `w` is the outer width in px; the screen keeps a 9 by 19.5 shape. Children are drawn on a
 *  360 x 780 canvas and scaled down. `crop` shows only the top `crop` px, so a panel edge can cut the phone off. */
export function PhoneFrame({ w = 260, label, className = "", children, crop, light }: { w?: number; label: string; className?: string; children: ReactNode; crop?: number; light?: boolean }) {
  const [k, setK] = useState((w - 12) / CANVAS_W);
  const screen = useRef<HTMLDivElement>(null);
  // If max-width squeezes the frame below `w`, keep the canvas fitted to the real screen width.
  useEffect(() => {
    const el = screen.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { const cw = e?.contentRect.width; if (cw) setK(cw / CANVAS_W); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div role="img" aria-label={label} className={`relative shrink-0 ${className}`}
      style={{ width: w, maxWidth: "100%", ...(crop ? { height: crop, overflowY: "clip" } : null) }}>
      <div aria-hidden="true" className={`relative rounded-[44px] p-[6px] ${light ? "bg-white shadow-[0_12px_32px_rgba(15,61,64,.10)] ring-1 ring-[#0f3d40]/8 ring-inset" : "bg-[#0b2b2d] shadow-[0_2px_4px_rgba(10,42,44,.1),0_32px_64px_-16px_rgba(10,42,44,.4)] ring-1 ring-white/10 ring-inset"}`}>
        {/* side buttons: volume and power */}
        <span className={`absolute top-[19%] -right-[2px] h-[11%] w-[3px] rounded-r-[4px] ${light ? "bg-[#d9e3e2]" : "bg-[#0b2b2d]"}`} />
        <span className={`absolute top-[33%] -right-[2px] h-[6%] w-[3px] rounded-r-[4px] ${light ? "bg-[#d9e3e2]" : "bg-[#0b2b2d]"}`} />
        <div ref={screen} className="relative overflow-hidden rounded-[40px] bg-[#fffaf0]" style={{ aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}>
          <div className="absolute top-0 left-0 origin-top-left" style={{ width: CANVAS_W, height: CANVAS_H, transform: `scale(${k})` }}>
            {children}
            {/* status bar with the punch-hole camera */}
            <div className="absolute inset-x-0 top-0 z-[5] flex h-[38px] items-center justify-between px-[28px] font-[Figtree,sans-serif] text-[15px] font-semibold text-ns-dark tabular-nums">
              <span>9:41</span>
              <StatusIcons />
            </div>
            <span className="absolute top-[12px] left-1/2 z-[6] h-[15px] w-[15px] -translate-x-1/2 rounded-full bg-[#081415] ring-[2.5px] ring-[#1c3436]" />
            {/* gesture bar */}
            <span className="absolute bottom-[9px] left-1/2 z-[5] h-[5px] w-[124px] -translate-x-1/2 rounded-full bg-ns-dark/45" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- shared app pieces ---------- */

function Arrow() {
  return <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M5.5 3 10.5 8l-5 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Check({ size = 18, className = "" }: { size?: number; className?: string }) {
  return <svg viewBox="0 0 16 16" width={size} height={size} className={className}><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** The app's gold button: dark outline, darker gold lip, uppercase label. */
function GoldBtn({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`flex h-[58px] items-center justify-center gap-2 rounded-[20px] border-[3px] border-ns-dark bg-[#f2a93b] pb-[5px] shadow-[inset_0_-6px_0_#b9750f] font-ns text-[18px] font-extrabold tracking-[.05em] text-[#0f3d40] uppercase ${className}`}>
      {children}
    </span>
  );
}

/** Small round chip in the app bar. */
function Chip({ children, bg = "#fffaf0" }: { children: ReactNode; bg?: string }) {
  return <span className={`flex h-[42px] items-center gap-[6px] rounded-full ${OUTLINE} border-b-[4px] px-[12px] text-[17px] font-extrabold tabular-nums`} style={{ background: bg }}>{children}</span>;
}

/* ---------- map ---------- */

/* The visible part of the 2560 x 800 maths scene. Same 360:780 shape as the canvas, so art units map linearly.
 * MAP_CROP (./map-crop.ts) is that part only, pre-cut from MATHS_SCENE, so the landing does not ship the whole world map
 * (F-049). If VB changes, regenerate map-crop.ts. */
const VB = { x: 124, y: 110, w: 372, h: 806 };
const toCanvas = (x: number, y: number) => ({ left: ((x - VB.x) * CANVAS_W) / VB.w, top: ((y - VB.y) * CANVAS_H) / VB.h });
const CURRENT = { x: 416, y: 354 }; // "Percentage", the third stop

/** The island map: the real maths scene with three islands, the hornbill on the current one, and "Up next". */
export function MapScreen() {
  const svg = MAP_CROP;
  const c = toCanvas(CURRENT.x, CURRENT.y);
  const s = CANVAS_W / VB.w; // art units to canvas px
  return (
    <div className={`absolute inset-0 bg-[#9ddad0] ${APP}`}>
      <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: svg }} />
      {/* soft glow ring on the current island */}
      <span className="absolute rounded-full border-[4px] border-white/90 bg-white/25 shadow-[0_0_0_10px_rgba(255,255,255,.35),0_0_44px_14px_rgba(255,255,255,.55)]"
        style={{ left: c.left - 76 * s, top: c.top - 50 * s, width: 152 * s, height: 112 * s }} />
      <div className="absolute" style={{ left: c.left - 46, top: c.top - 84 }}>
        <HornbillPortrait stage={2} size={92} mood="happy" />
      </div>
      {/* app bar */}
      <div className="absolute inset-x-0 top-[46px] flex items-center justify-between px-[16px]">
        <Chip><span className={`${TITLE} text-[18px]`}>Maths</span></Chip>
        <span className="flex gap-[8px]">
          <Chip bg="#ffe1d6">
            <svg viewBox="0 0 16 16" width="20" height="20"><path d="M8 1.5c.4 2.6 4.5 4.3 4.5 8.2A4.5 4.5 0 0 1 3.5 9.7c0-2 1.2-3 2-3.8.2 1.4.9 2.1 1.6 2.4C6.9 6 7.3 3.6 8 1.5z" fill="#e86a50" stroke="#0a2a2c" strokeWidth="1.3" strokeLinejoin="round" /></svg>
            5
          </Chip>
          <Chip bg="#fdebc8">
            <svg viewBox="0 0 16 16" width="20" height="20"><path d="m8 1.6 1.9 4 4.4.5-3.3 3 .9 4.4L8 11.3l-3.9 2.2.9-4.4-3.3-3 4.4-.5z" fill="#f2a93b" stroke="#0a2a2c" strokeWidth="1.3" strokeLinejoin="round" /></svg>
            120 XP
          </Chip>
        </span>
      </div>
      {/* up next */}
      <div className={`absolute inset-x-[16px] bottom-[30px] flex flex-col gap-[14px] rounded-[24px] ${OUTLINE} bg-[#fffaf0] p-[18px]`}>
        <div className="flex flex-col gap-[2px]">
          <span className="text-[14px] font-extrabold tracking-[.06em] text-[#4e6667] uppercase">Up next</span>
          <b className={`${TITLE} text-[24px] leading-[1.15]`}>Percentages, paper 2</b>
        </div>
        <GoldBtn>Sail on <Arrow /></GoldBtn>
      </div>
    </div>
  );
}

/* ---------- calm app pieces (the student app's Calm islands look, 2 Dec 2026, F-028) ----------
 * Drawn to match the app's own pieces in components/calm-app/calm-ui.tsx (optRow, QuizProgress, ResultTiles): hairline
 * white cards on off-white, Figtree, a segmented thin progress bar, a small gold main button with an ink edge. They are
 * copied as plain classes rather than imported, so the landing bundle does not pull in the student store. */
const CALM = "font-[Figtree,sans-serif] text-[#0f3d40] antialiased";
const CARD = "rounded-[16px] border border-[#e4e1d8] bg-white";
const CHIP = "rounded-full bg-[#f2ead6] px-[12px] py-[5px] text-[14px] font-bold text-[#4e6667]";
const PILL = "flex h-[42px] items-center rounded-full border border-[#d6d2c6] bg-white px-[16px] text-[15px] font-bold";

/** The app's small gold main button: gold fill, thin ink edge. */
function CalmGold({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`flex h-[48px] items-center justify-center gap-[6px] rounded-[12px] border border-[#0f3d40] bg-[#f2a93b] px-[22px] text-[16px] font-extrabold text-[#0f3d40] ${className}`}>{children}</span>;
}

/** The top of a question flow: close, title, XP, then the thin segmented bar with "3 of 9". */
function CalmTop({ title, at, total, segs }: { title: string; at: number; total: number; segs?: ("done" | "wrong" | "now" | "")[] }) {
  return (
    <div className="flex flex-col gap-[12px]">
      <div className="flex items-center gap-[12px]">
        <svg viewBox="0 0 16 16" width="22" height="22" className="shrink-0"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <b className="min-w-0 flex-1 truncate text-[15px] font-bold">{title}</b>
        <span className="rounded-full bg-[#fbe9c4] px-[10px] py-[4px] text-[14px] font-bold text-[#8a5413] tabular-nums">1,240 XP</span>
      </div>
      <div className="flex items-center gap-[12px]">
        {segs ? (
          <div className="grid h-[6px] flex-1 gap-[3px]" style={{ gridTemplateColumns: `repeat(${segs.length},1fr)` }}>
            {segs.map((x, i) => <i key={i} className={`block rounded-full ${x === "done" ? "bg-[#17796f]" : x === "wrong" ? "bg-[#b5462d]" : x === "now" ? "bg-[#0f3d40]" : "bg-[#e4e1d8]"}`} />)}
          </div>
        ) : (
          <div className="h-[6px] flex-1 overflow-hidden rounded-full bg-[#e4e1d8]"><i className="block h-full rounded-full bg-[#17796f]" style={{ width: `${Math.round(((at - 1) / total) * 100)}%` }} /></div>
        )}
        <span className="text-[14px] font-bold text-[#4e6667] tabular-nums">{at} of {total}</span>
      </div>
    </div>
  );
}

/** One answer option row, like the app's optRow. */
function Opt({ k, children, look = "" }: { k: string; children: ReactNode; look?: "" | "right" | "sel" }) {
  const row = look === "right" ? "border-[#17796f] bg-[#e5f2ee] [box-shadow:inset_0_0_0_1px_#17796f]" : look === "sel" ? "border-[#1b7f88] bg-[#e6f0ef] [box-shadow:inset_0_0_0_1px_#1b7f88]" : "border-[#e4e1d8] bg-white";
  const key = look === "right" ? "border-[#17796f] bg-[#17796f] text-white" : look === "sel" ? "border-[#1b7f88] bg-[#1b7f88] text-white" : "border-[#d6d2c6] bg-white text-[#4e6667]";
  return (
    <span className={`flex min-h-[52px] items-center gap-[12px] rounded-[12px] border px-[14px] text-[17px] font-semibold ${row}`}>
      <span className={`flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full border text-[13px] font-extrabold ${key}`}>{k}</span>
      <span className="flex-1">{children}</span>
      {look === "right" && <Check size={18} className="text-[#17796f]" />}
    </span>
  );
}

/* ---------- practice paper ---------- */

/** A practice paper with the marking as the focal point: working, the answer, then method and answer marks. */
export function PaperScreen() {
  return (
    <div className={`absolute inset-0 flex flex-col gap-[14px] bg-[#fbfaf7] px-[18px] pt-[54px] pb-[30px] ${CALM}`}>
      <CalmTop title="Practice · Q3 of 9" at={3} total={9} segs={["done", "done", "now", "", "", "", "", "", ""]} />
      <div className={`${CARD} flex flex-col gap-[14px] p-[18px]`}>
        <span className="flex flex-wrap gap-[6px]"><span className={CHIP}>N2 · Ratio and rate</span><span className={CHIP}>2 marks</span></span>
        <p className="m-0 text-[21px] leading-[1.3] font-bold">3 pens cost Rp 12 000. How much do 7 pens cost?</p>
        <div className="flex flex-col gap-[6px] rounded-[12px] bg-[#fbfaf7] px-[14px] py-[12px] text-[17px] font-medium tabular-nums">
          <span className="flex items-center justify-between gap-2 whitespace-nowrap">1 pen = 12 000 ÷ 3 = 4 000<b className="rounded-full bg-[#e5f2ee] px-[8px] py-[2px] text-[13px] font-extrabold text-[#146b62]">M1</b></span>
          <span>7 pens = 7 × 4 000</span>
        </div>
        <span className="flex h-[54px] items-center justify-between rounded-[12px] border border-[#17796f] bg-[#e5f2ee] px-[16px] text-[19px] font-bold tabular-nums [box-shadow:inset_0_0_0_1px_#17796f]">
          Rp 28 000<b className="rounded-full bg-[#17796f] px-[8px] py-[2px] text-[13px] font-extrabold text-white">A1</b>
        </span>
        <p className="m-0 border-l-[3px] border-[#17796f] pl-[12px] text-[16px] leading-[1.45] font-bold text-[#146b62]">Right first try. Method mark and answer mark.</p>
      </div>
      {/* the marks, the focal point */}
      <div className={`${CARD} flex items-center justify-between gap-[12px] p-[18px]`}>
        <span className="flex flex-col gap-[2px]">
          <span className="text-[14px] font-bold text-[#4e6667]">Marked like the exam</span>
          <span className="text-[16px] font-semibold">M1 method · A1 answer</span>
        </span>
        <span className="flex items-baseline gap-[4px] [font-family:var(--font-display,Fraunces,Georgia,serif)] tabular-nums"><b className="text-[44px] leading-none font-medium">2</b><span className="text-[17px] font-bold text-[#4e6667]">of 2</span></span>
      </div>
      <div className="mt-auto flex items-center justify-between">
        <span className="text-[15px] font-semibold text-[#4e6667]">Exam pace about 2 min</span>
        <CalmGold>Next <Arrow /></CalmGold>
      </div>
    </div>
  );
}

/* ---------- review (the spaced queue; decision 1: "Review" everywhere) ---------- */

const LADDER = [
  { d: "1", state: "done" },
  { d: "3", state: "done" },
  { d: "7", state: "now" },
  { d: "16", state: "ahead" },
  { d: "35", state: "ahead" },
] as const;

/** Review: one missed question back today, and when it comes back after 1, 3, 7, 16 and 35 days. */
export function RetryScreen() {
  return (
    <div className={`absolute inset-0 flex flex-col gap-[14px] bg-[#fbfaf7] px-[18px] pt-[54px] pb-[30px] ${CALM}`}>
      <div className="flex flex-col gap-[4px]">
        <b className="[font-family:var(--font-display,Fraunces,Georgia,serif)] text-[32px] leading-[1.1] font-medium tracking-[-0.02em]">Review</b>
        <span className="text-[16px] leading-[1.4] font-semibold text-[#4e6667]">5 to review today</span>
      </div>
      <div className={`${CARD} flex flex-col gap-[14px] p-[18px]`}>
        <span className="text-[15px] font-bold text-[#4e6667]">When it comes back</span>
        <div className="relative grid grid-cols-5">
          <span className="absolute top-[15px] right-[10%] left-[10%] h-[2px] bg-[#e4e1d8]" />
          <span className="absolute top-[15px] left-[10%] h-[2px] w-[40%] bg-[#17796f]" />
          {LADDER.map((p) => (
            <span key={p.d} className="relative flex flex-col items-center gap-[6px]">
              <span className={`flex h-[32px] w-[32px] items-center justify-center rounded-full ${p.state === "done" ? "bg-[#17796f] text-white" : p.state === "now" ? "bg-[#0f3d40] text-white ring-4 ring-[#e6f0ef]" : "border border-[#d6d2c6] bg-white"}`}>
                {p.state === "done" && <Check size={16} />}
                {p.state === "now" && <span className="h-[8px] w-[8px] rounded-full bg-white" />}
              </span>
              <span className={`text-[14px] tabular-nums ${p.state === "now" ? "font-extrabold" : "font-semibold text-[#4e6667]"}`}>{p.d} {p.d === "1" ? "day" : "days"}</span>
            </span>
          ))}
        </div>
        <span className="text-[15px] leading-[1.4] text-[#4e6667]">Each right answer sends it further out.</span>
      </div>
      <div className={`${CARD} flex flex-col gap-[12px] p-[18px]`}>
        <span className="self-start rounded-full bg-[#f9ddd2] px-[12px] py-[4px] text-[14px] font-bold text-[#8f3420]">Back today · missed on Monday</span>
        <p className="m-0 text-[20px] leading-[1.3] font-bold">A car travels 150 km in 2 hours. What is its average speed?</p>
        <Opt k="A">60 km/h</Opt>
        <Opt k="B" look="right">75 km/h</Opt>
        <Opt k="C">300 km/h</Opt>
      </div>
      <CalmGold className="mt-auto self-end">Check <Arrow /></CalmGold>
    </div>
  );
}

/* ---------- full mock ---------- */

/** A full timed mock: the timer in the top bar, one open question, and the row of question boxes. */
export function MockScreen() {
  const boxes = Array.from({ length: 10 }, (_, i) => i + 11);
  return (
    <div className={`absolute inset-0 flex flex-col gap-[14px] bg-[#fbfaf7] px-[16px] pt-[50px] pb-[30px] ${CALM}`}>
      <div className="flex items-center gap-[8px]">
        <span className={PILL}>Leave</span>
        <b className="min-w-0 flex-1 truncate text-[15px] font-bold">Full maths mock</b>
        <span className={`${PILL} tabular-nums`}>1:12:40</span>
      </div>
      <div className="flex items-center gap-[12px]">
        <div className="h-[6px] flex-1 overflow-hidden rounded-full bg-[#e4e1d8]"><i className="block h-full w-[33%] rounded-full bg-[#17796f]" /></div>
        <span className="text-[14px] font-bold text-[#4e6667] tabular-nums">14 of 40</span>
      </div>
      <div className="-mx-[16px] flex gap-[6px] overflow-hidden px-[16px]"
        style={{ maskImage: "linear-gradient(to right, #000 62%, transparent 96%)", WebkitMaskImage: "linear-gradient(to right, #000 62%, transparent 96%)" }}>
        {boxes.map((n) => (
          <span key={n} className={`flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[10px] text-[15px] font-bold tabular-nums ${
            n < 14 ? "bg-[#e6f0ef] text-[#0f3d40]" : n === 14 ? "border-2 border-[#0f3d40] bg-white" : "border border-[#e4e1d8] bg-white text-[#4e6667]"}`}>{n}</span>
        ))}
      </div>
      <div className={`${CARD} flex flex-col gap-[14px] p-[18px]`}>
        <div className="flex items-center justify-between text-[15px] font-bold text-[#4e6667]">
          <span>Question 14</span>
          <span className="tabular-nums">[4]</span>
        </div>
        <p className="m-0 text-[20px] leading-[1.32] font-bold">A tank is 3/5 full. After 24 litres are used, it is 1/3 full. Find the capacity of the tank.</p>
        <div className="flex min-h-[86px] flex-col gap-[4px] rounded-[12px] bg-[#fbfaf7] px-[14px] py-[10px] text-[16px] font-medium text-[#4e6667] tabular-nums">
          <span>3/5 − 1/3 = 4/15</span>
          <span>4/15 of the tank = 24 litres</span>
        </div>
        <div className="flex h-[52px] items-center justify-between rounded-[12px] border border-[#d6d2c6] bg-white px-[16px] text-[17px]">
          <span className="font-semibold text-[#4e6667]">Your answer</span>
          <span className="font-semibold">litres</span>
        </div>
      </div>
      <div className="mt-auto flex items-center gap-[8px]">
        <span className={PILL}>Back</span>
        <span className={PILL}>Flag</span>
        <CalmGold className="ml-auto">Next <Arrow /></CalmGold>
      </div>
    </div>
  );
}

/* ---------- parent report (brand look) ---------- */

/** The sample readiness, the same picture the app computes (decision 2): a band plus marks. 66 of 112 marks is 58.9%,
 *  which is On track on William's lines (under 50 Getting started, under 80 On track, else Ahead). Keep in step with
 *  SAMPLE_READINESS in screens/pages/me/data.ts. Always shown as a sample. */
export const SAMPLE_BAND = { got: 66, max: 112, pct: 58.9 } as const;

/** The band scale from the parent view: three zones (50 / 30 / 20) and a dot where the score sits. */
export function BandScale({ lang, big }: { lang: "en" | "id"; big?: boolean }) {
  const t = (en: string, id: string) => (lang === "id" ? id : en);
  const zones = [t("Getting started", "Baru memulai"), t("On track", "Sesuai jalur"), t("Ahead", "Lebih maju")];
  return (
    <div className="flex flex-col gap-[6px]">
      <div className={`grid grid-cols-[50fr_30fr_20fr] items-end leading-[1.2] font-medium text-[#4e6667] ${big ? "text-[14px]" : "text-[12px]"}`}>
        {zones.map((z, i) => <span key={z} className={`${i ? "border-l border-dashed border-[#a9bcbc] pl-[6px]" : "px-[2px]"} ${i === 1 ? "font-bold text-[#0f3d40]" : ""}`}>{z}</span>)}
      </div>
      <div className={`relative grid grid-cols-[50fr_30fr_20fr] gap-[3px] ${big ? "h-[16px]" : "h-[12px]"}`}>
        <i className="rounded-full bg-[#f2f0e9]" /><i className="rounded-full bg-[#e6f0ef]" /><i className="rounded-full bg-[#c9e1e0]" />
        <b className={`absolute top-1/2 rounded-full border-[3px] border-white bg-[#0f3d40] shadow-[0_0_0_2px_#0f3d40] ${big ? "-mt-[11px] -ml-[11px] h-[22px] w-[22px]" : "-mt-[9px] -ml-[9px] h-[18px] w-[18px]"}`} style={{ left: `${SAMPLE_BAND.pct}%` }} />
      </div>
    </div>
  );
}

/** The parent's monthly report: calm, Figtree, the readiness band as the focal point. A sample. */
export function ReportScreen({ lang }: { lang: "en" | "id" }) {
  const t = (en: string, id: string) => (lang === "id" ? id : en);
  const topics: [string, number][] = [[t("Numbers", "Bilangan"), 82], [t("Fractions", "Pecahan"), 64], [t("Ratio", "Rasio"), 48]];
  const card = "rounded-[20px] border border-[#e4e1d8] bg-white";
  return (
    <div className="absolute inset-0 flex flex-col gap-[16px] bg-[#fbfaf7] px-[18px] pt-[56px] pb-[30px] font-[Figtree,sans-serif] text-[#0f3d40] antialiased">
      <div className="flex items-center justify-between text-[15px]">
        <NsLogo tone="light" />
        <span className="rounded-full bg-[#f9ddd2] px-[10px] py-[3px] text-[13px] font-bold text-[#8f3420]">{t("Sample", "Contoh")}</span>
      </div>
      <div className="flex flex-col gap-[2px]">
        <span className="text-[15px] font-medium text-[#4e6667]">{t("October report", "Laporan Oktober")}</span>
        <div className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.015em]">{t("Adi's month", "Ringkasan bulan Adi")}</div>
      </div>
      {/* readiness: band plus marks */}
      <div className={`${card} flex flex-col gap-[14px] p-[20px]`}>
        <span className="text-[15px] font-semibold text-[#4e6667]">{t("Maths readiness", "Kesiapan matematika")}</span>
        <span className="flex items-baseline justify-between gap-[8px]">
          <b className="[font-family:var(--font-display,Fraunces,Georgia,serif)] text-[34px] leading-[1.05] font-medium tracking-[-0.02em]">{t("On track", "Sesuai jalur")}</b>
          <span className="text-[16px] font-bold text-[#4e6667] tabular-nums">{t(`${SAMPLE_BAND.got} of ${SAMPLE_BAND.max} marks`, `${SAMPLE_BAND.got} dari ${SAMPLE_BAND.max} poin`)}</span>
        </span>
        <BandScale lang={lang} big />
      </div>
      <div className="grid grid-cols-2 gap-[10px]">
        <div className={`${card} flex flex-col gap-[4px] p-[18px]`}>
          <span className="text-[14px] font-medium text-[#4e6667]">{t("Study time", "Waktu belajar")}</span>
          <b className="text-[24px] font-extrabold tabular-nums">{t("6 h 40 m", "6 jam 40 mnt")}</b>
        </div>
        <div className={`${card} flex flex-col gap-[4px] p-[18px]`}>
          <span className="text-[14px] font-medium text-[#4e6667]">{t("Days active", "Hari aktif")}</span>
          <b className="text-[24px] font-extrabold tabular-nums">{t("19 of 31", "19 dari 31")}</b>
        </div>
      </div>
      {/* topics */}
      <div className={`${card} flex flex-col gap-[18px] p-[20px]`}>
        <span className="text-[15px] font-semibold text-[#4e6667]">{t("By topic", "Per topik")}</span>
        {topics.map(([name, v]) => (
          <div key={name} className="grid grid-cols-[92px_1fr_44px] items-center gap-[10px] text-[16px]">
            <span className="font-medium">{name}</span>
            <span className="h-[8px] rounded-full bg-[#e6f0ef]"><span className="block h-full rounded-full bg-[#1b7f88]" style={{ width: `${v}%` }} /></span>
            <b className="text-right font-bold tabular-nums">{v}%</b>
          </div>
        ))}
      </div>
      <span className="mt-auto text-center text-[14px] font-medium text-[#4e6667]">{t("Next report on 1 December", "Laporan berikutnya 1 Desember")}</span>
    </div>
  );
}

/* ---------- WhatsApp summary (outside the phone) ---------- */

/** The weekly WhatsApp summary as a chat card that sits outside the phone frame. The frame label covers it. */
export function WhatsAppCard({ lang }: { lang: "en" | "id" }) {
  const msg = lang === "id"
    ? "Adi berlatih 19 hari bulan ini. Paling kuat: Bilangan. Fokus berikutnya: Rasio. Laporan lengkap di aplikasi."
    : "Adi practised on 19 days this month. Strongest: Numbers. Next focus: Ratio. Full report in the app.";
  return (
    <div aria-hidden="true" className="flex w-[260px] max-w-full flex-col gap-[10px] rounded-[20px] bg-white p-[14px] font-[Figtree,sans-serif] text-[#0f3d40] shadow-[0_1px_2px_rgba(15,61,64,.08),0_16px_36px_-12px_rgba(15,61,64,.28)]">
      <div className="flex items-center gap-[8px]">
        <svg viewBox="0 0 24 24" width="22" height="22" className="shrink-0">
          <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.8L2.3 21.7l4.8-1.3A9.8 9.8 0 1 0 12 2.2z" fill="#25d366" />
          <path d="M9 7.4c-.3-.6-.5-.6-.8-.6h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5 2.9 1.1 3.4.9 4.1.8.6-.1 2-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.6-.4l-2.1-1c-.3-.1-.5-.2-.7.1l-1 1.2c-.2.2-.4.3-.7.1-.3-.2-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6z" fill="#fff" />
        </svg>
        <b className="text-[15px] font-bold">NextScholar</b>
      </div>
      <div className="relative rounded-[16px] rounded-tl-[4px] bg-[#e7f8dc] px-[12px] pt-[9px] pb-[7px]">
        <p className="m-0 text-[15px] leading-[1.45]">{msg}</p>
        <span className="mt-[2px] flex items-center justify-end gap-[3px] text-[12px] font-medium text-[#4e6667] tabular-nums">
          08:00
          <svg viewBox="0 0 18 12" width="16" height="11"><path d="M1.5 6.5 4.5 9.5 11 2.5M7.5 9.5 14 2.5M6 8l1.5 1.5" fill="none" stroke="#34b7f1" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
    </div>
  );
}
