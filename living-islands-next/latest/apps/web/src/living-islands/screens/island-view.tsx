"use client";

import { forwardRef, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { type Stage } from "../art/hornbill-art";
import { FERRY_GOLD, FERRY_TEAL, ISLAND_ARRIVE, ISLAND_SCENES } from "../art/island-art";
/* phase 35: the island drawings with hook classes and one landmark each (art/world-look.ts, look-world.css) */
import { ISLAND_AMBIENT_ART, ISLAND_ART } from "../art/world-look";
import { standingHornbillMarkup } from "../art/hornbill-art";
import { OUTLINE as D, PAL as C } from "../art/region-art";
import { StandingHornbill } from "../components/hornbills";
import { KbButton } from "../components/region-cards";
import type { MathsIsland } from "../types";
import { MasteryLegend, MasteryMeter, MasteryMeterSvg } from "../components/mastery-meter";
import { levelWord, nextHint, slipLine, type Mastery } from "./review/mastery";
import { checkpointSize, needToPass } from "../content/course-summary";
import { bannerViewBox } from "../lib/phone-path";
import { useDevice, useStill } from "../lib/viewport";
import { lessonOpen } from "../billing/plan-rules";
import { usePlanKind } from "../billing/plan-store";
import { LockBadge, LockIcon, LockLine, LockedCard } from "../components/plan-lock";
import { mathsIslandTitle, mathsLessonTitle } from "../lib/child-titles";
/* night map (25 Dec 2026): moon, lanterns and the glow on the next lesson, dark mode only */
import { NightIslandLights } from "../components/night-lights";

/* ------------------------------------------------------------------------------------------------
 * One maths island, zoomed in (prototype v25.28: renderIsland, hornbillAndStops, stopG, checkpoint, openPop).
 * The island's own drawing comes from art/island-art.ts; everything that depends on progress is drawn here:
 * the golden trail up to where you are, the lesson stops (ticked when done, current with a pulse, the rest in mist),
 * the checkpoint flag (locked, open or passed), the ferry, and the hornbill standing on your stop.
 * Finishing a lesson while the island is open walks the hornbill to the next stop and clears the mist.
 * ---------------------------------------------------------------------------------------------- */

type StopState = "done" | "cur" | "lock";
type CpState = "lock" | "open" | "done";

const html = (s: string) => ({ __html: s });

/** What the island shows for a given island from the map. */
export function islandProgress(isl: MathsIsland) {
  const n = isl.lessons.length;
  if (isl.state === "current") {
    const done = Math.min(n, isl.lessonsDone ?? 0);
    return { done, allDone: done >= n, cp: (done >= n ? "open" : "lock") as CpState };
  }
  return { done: n, allDone: true, cp: "done" as CpState };
}

/** Phase 21: the padlock on a stop the free plan doesn't include (Lesson 2 onwards). */
function PlanPadlock({ x, y }: { x: number; y: number }) {
  return (
    <g className="li-keep" transform={`translate(${x + 22} ${y - 24})`} aria-hidden="true">
      <circle r={13} fill="#fdebc8" stroke={D} strokeWidth={2.5} />
      <rect x={-6} y={-2} width={12} height={9} rx={2} fill={D} />
      <path d="M-3.5 -2 v-3 a3.5 3.5 0 0 1 7 0 v3" fill="none" stroke={D} strokeWidth={2} />
    </g>
  );
}

function StopMarker({ x, y, n, state }: { x: number; y: number; n: number; state: StopState }) {
  const top = state === "done" ? C.teal : state === "cur" ? C.gold : C.lock, bot = state === "done" ? C.tealD : state === "cur" ? C.goldD : C.lockD;
  const txt = state === "done" ? C.white : state === "cur" ? C.ink : "#8a8f86";
  return (
    <g className={`li-stop is-${state}`} transform={`translate(${x} ${y})`}>
      <g key={state} className={state === "done" ? "popin" : undefined}>
        <ellipse className="li-shadow" cx={0} cy={14} rx={30} ry={9.6} fill="#0a2a2c" opacity={0.14} />
        {state === "cur" && <circle className="pulse" cx={0} cy={0} r={30} fill="none" stroke={C.gold} strokeWidth={6} />}
        <circle className="li-lip" cx={0} cy={7} r={28} fill={bot} stroke={D} strokeWidth={3.5} />
        <circle className="li-badge" cx={0} cy={0} r={28} fill={top} stroke={D} strokeWidth={3.5} />
        {state === "done"
          ? <path d="M-11 0 L -3 8 L 12 -8" stroke="#fff" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          : <text x={0} y={8} fontSize={24} fill={txt} textAnchor="middle">{n}</text>}
      </g>
      {/* phase 35: Focus shows a locked stop faded with a small padlock instead of mist (hidden in Explorer, look-world.css) */}
      {state === "lock" && (
        <g className="li-chart-lock" transform="translate(20 -20)" aria-hidden="true">
          <circle r={11} fill="#ffffff" stroke={D} strokeWidth={1.5} />
          <path d="M-3.5 -1 v-3 a3.5 3.5 0 0 1 7 0 v3" fill="none" stroke={D} strokeWidth={1.5} />
          <rect x={-5} y={-1.5} width={10} height={8} rx={1.5} fill={D} />
        </g>
      )}
      {state === "cur" && (
        <>
          <g transform="translate(30 -30)"><path className="spark" d="M0 -9 L 2.5 -2.5 L 9 0 L 2.5 2.5 L 0 9 L -2.5 2.5 L -9 0 L -2.5 -2.5Z" fill="#fff" stroke={D} strokeWidth={2} /></g>
          <g transform="translate(-32 -18)"><path className="spark b" d="M0 -6 L 1.8 -1.8 L 6 0 L 1.8 1.8 L 0 6 L -1.8 1.8 L -6 0 L -1.8 -1.8Z" fill={C.gold} stroke={D} strokeWidth={1.8} /></g>
        </>
      )}
    </g>
  );
}

/** T3-10: the checkpoint line built from the island's real checkpoint size (G1 has 7, pass with 5). */
export function checkpointLine(index: number): string {
  const n = checkpointSize(index);
  if (!n) return "Level 2 checkpoint questions are still being written. One try each, no hints.";
  return `${n} questions from the whole island. One try each, no hints. Pass with ${needToPass(n)} of ${n} to pass the island and sail on.`;
}
/** T3-03: a passed checkpoint means passed, not "mastered" (that is the meter's top level). */
const CP_DONE = "Island passed. Every lesson here is at least Learned.";

function Fog({ x, y, gone }: { x: number; y: number; gone: boolean }) {
  return (
    <g className={`fog${gone ? " gone" : ""}`} transform={`translate(${x} ${y})`}>
      <g className="fogin">
        <ellipse cx={-24} cy={20} rx={26} ry={13} fill="#ffffff" opacity={0.85} />
        <ellipse cx={20} cy={16} rx={30} ry={15} fill="#ffffff" opacity={0.85} />
        <ellipse cx={0} cy={28} rx={42} ry={11} fill="#eef7f5" opacity={0.9} />
        <ellipse cx={-4} cy={-4} rx={34} ry={30} fill="#ffffff" opacity={0.35} />
      </g>
    </g>
  );
}

function Checkpoint({ x, y, state }: { x: number; y: number; state: CpState }) {
  const flag = state === "done" ? C.teal : state === "open" ? C.gold : "#d9cfb6";
  return (
    <g className="li-checkpoint" transform={`translate(${x} ${y})`}>
      <ellipse className="li-shadow" cx={0} cy={10} rx={40} ry={11} fill="#ffffff" opacity={0.6} />
      <rect x={-26} y={-12} width={52} height={22} rx={6} fill={C.wood} stroke={D} strokeWidth={3} />
      <path d="M-2 -12 L -2 -96" stroke={D} strokeWidth={5} strokeLinecap="round" />
      <path className="flag" d="M0 -94 L 50 -82 L 0 -66Z" fill={flag} stroke={D} strokeWidth={3} strokeLinejoin="round" />
      {state === "done" && <path d="M10 -82 L 16 -76 L 28 -88" stroke="#fff" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      {state === "lock" && (
        <g transform="translate(16 -82)">
          <rect x={-7} y={-2} width={14} height={11} rx={2} fill={C.cream} stroke={D} strokeWidth={2} />
          <path d="M-4 -2 v-4 a4 4 0 0 1 8 0 v4" fill="none" stroke={D} strokeWidth={2} />
        </g>
      )}
      <g className="li-label">
        <rect x={-60} y={18} width={120} height={26} rx={13} fill={C.cream} stroke={D} strokeWidth={3} />
        <text x={0} y={37} fontSize={15} fill={C.ink} textAnchor="middle">Checkpoint</text>
      </g>
    </g>
  );
}

type Pop = { kind: "lesson"; i: number; x: number; y: number } | { kind: "cp"; x: number; y: number };

/** Where a popup goes for a stop at (x, y): above it, or below when that would leave the top (prototype openPop). */
function popAt(x: number, y: number) {
  let top = y - 260;
  if (top < 150) top = y + 50;
  if (top + 220 > 790) top = 790 - 220;
  return { x: Math.min(1280 - 320, Math.max(20, x - 150)), y: top };
}

export interface IslandViewProps {
  island: MathsIsland;
  index: number;
  stage: Stage;
  onBack: () => void;
  onAction: (target: string) => void;
  /** Text for the hornbill's speech bubble; change it to show again. */
  say?: { text: string; n: number };
  /** Checkpoint card text when it is open (e.g. "Resume checkpoint", "Last try: 5 of 8"). */
  checkpointNote?: { text: string; button: string };
  /** Replay the arrival (prototype replayArrival): change the number to sail in again and hop to stop 1. */
  arrival?: number;
  /** Phase 18: each lesson's skill level (New ... Mastered), shown as a small meter on its stop. */
  mastery?: Mastery[];
}

/** The island scene. The outer element is what the zoom animation moves (see subject-map.tsx). */
export const IslandView = forwardRef<HTMLDivElement, IslandViewProps>(function IslandView({ island, index, stage, onBack, onAction, say, checkpointNote, arrival, mastery }, ref) {
  const scene = ISLAND_SCENES[index]!, n = island.lessons.length;
  const { done, allDone, cp } = islandProgress(island);
  /* 8 Nov 2026: students see short lesson titles (lib/child-titles.ts); the syllabus line stays in the lesson */
  const lessonName = (i: number) => mathsLessonTitle(island.key, i, island.lessons[i] ?? "");
  const islandName = mathsIslandTitle(island.key, island.title);
  /* Lite mode or reduced motion: the hornbill and ferry jump straight to their place (one switch, lib/viewport useStill) */
  const still = useStill();
  /* phase 21: on the free plan only Lesson 1 opens, and the checkpoint is locked (the full plan changes nothing) */
  const plan = usePlanKind(), free = plan === "free";
  const [pop, setPop] = useState<Pop | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const hbRef = useRef<SVGGElement>(null);
  const hbWrap = useRef<HTMLDivElement>(null);

  /* where the hornbill stands: on the current stop, or beside the checkpoint once every lesson is done */
  const rest: [number, number] = allDone ? [scene.cp[0] - 74, scene.cp[1] + 60] : scene.stops[Math.min(done, scene.stops.length - 1)]!;
  const trailTo = allDone ? scene.trailTotal : scene.trail[Math.min(done, scene.stops.length - 1)]!;

  /* finishing a lesson: hop from the old stop to the new one (the trail and mist animate in CSS) */
  const [restX, restY] = rest;
  const prevRest = useRef(rest);
  useLayoutEffect(() => {
    const [ox, oy] = prevRest.current, nx = restX, ny = restY;
    prevRest.current = [nx, ny];
    if ((ox === nx && oy === ny) || !hbWrap.current || still) return;
    const dx = ox - nx, dy = oy - ny;
    hbWrap.current.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 46}px)`, offset: 0.5 },
        { transform: "translate(0, 0)" },
      ],
      { duration: 700, easing: "cubic-bezier(.4,0,.3,1)" },
    );
  }, [restX, restY, still]);

  /* replay the arrival: the ferry sails in from the left, the hornbill hops ashore and on to its stop */
  const [arriving, setArriving] = useState(false);
  const boatRef = useRef<SVGGElement>(null);
  const arrivalAtMount = useRef(arrival);
  /** Starts the arrival; returns its cleanup. */
  const sailIn = useEffectEvent(() => {
    const arr = ISLAND_ARRIVE[index]!, E: [number, number] = [arr[0]![0] - 50, arr[0]![1] + 34], A: [number, number] = [-160, E[1] + 60];
    setArriving(true); setBubble(null);
    const dur = still ? 0 : 1800;
    let raf = 0, t0 = 0;
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const p = dur ? Math.min(1, (ts - t0) / dur) : 1, e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      boatRef.current?.setAttribute("transform", `translate(${(A[0] + (E[0] - A[0]) * e).toFixed(1)} ${(A[1] + (E[1] - A[1]) * e - Math.sin(Math.PI * p) * 30).toFixed(1)})`);
      if (p < 1) { raf = requestAnimationFrame(step); return; }
      setArriving(false);
      /* the hornbill steps ashore where the ferry lands, then hops to its stop */
      const dx = arr[1]![0] - rest[0], dy = arr[1]![1] - rest[1];
      requestAnimationFrame(() => hbWrap.current?.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 46}px)`, offset: 0.5 }, { transform: "translate(0, 0)" }],
        { duration: dur ? 800 : 0, easing: "cubic-bezier(.4,0,.3,1)" },
      ));
      window.setTimeout(() => setBubble(`Land ho! First stop: ${lessonName(0)}.`), 700);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  });
  useEffect(() => {
    if (!arrival || arrival === arrivalAtMount.current) return;
    return sailIn();
  }, [arrival]);

  /* the speech bubble (each ask is a new object, so the effect runs once per ask) */
  useEffect(() => {
    if (!say) return;
    setBubble(say.text);
    const t = window.setTimeout(() => setBubble(null), 2800);
    return () => window.clearTimeout(t);
  }, [say]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setPop(null); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const act = (t: string) => { setPop(null); onAction(t); };
  const stopState = (i: number): StopState => (allDone || i < done ? "done" : i === done ? "cur" : "lock");
  const size = 108;

  return (
    <div ref={ref} className="li-island absolute inset-0 overflow-clip bg-[#a8e0d7]" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest(".li-ipop, .li-ihit")) setPop(null); }}>
      <div className="li-scene" style={{ width: 1280 }}>
        <svg className="scene" viewBox="0 0 1280 800" width={1280} height={800} role="img" aria-label={`Island ${island.n}: ${islandName}`}>
          <g className="li-island-art" dangerouslySetInnerHTML={html(ISLAND_ART[index]!)} />
          <NightIslandLights route={scene.route} stops={scene.stops} cur={allDone ? -1 : done} ferry={scene.ferry} cp={scene.cp} />
          <path d={scene.route} fill="none" stroke="#ffd98a" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${trailTo} 99999`} opacity={0.95} className="li-trail li-trail-glow" />
          <path d={scene.route} fill="none" stroke={C.gold} strokeWidth={5} strokeDasharray={`${trailTo} 99999`} strokeLinecap="round" className="li-trail" />
          {scene.stops.map(([x, y], i) => <StopMarker key={i} x={x} y={y} n={i + 1} state={stopState(i)} />)}
          {scene.stops.map(([x, y], i) => <Fog key={i} x={x} y={y - 4} gone={allDone || i <= done} />)}
          {free && scene.stops.map(([x, y], i) => (lessonOpen(plan, i) ? null : <PlanPadlock key={i} x={x} y={y} />))}
          {free && cp !== "done" && <PlanPadlock x={scene.cp[0] + 4} y={scene.cp[1] - 70} />}
          {mastery && scene.stops.map(([x, y], i) => (stopState(i) !== "lock" && mastery[i] ? <MasteryMeterSvg key={i} x={x} y={y + 40} m={mastery[i]!} /> : null))}
          <g className="li-ferry" transform={`translate(${scene.ferry[0]} ${scene.ferry[1]})`} dangerouslySetInnerHTML={html(cp === "done" ? FERRY_TEAL : FERRY_GOLD)} />
          <Checkpoint x={scene.cp[0]} y={scene.cp[1]} state={cp} />
          {arriving && (
            <g ref={boatRef} transform="translate(-160 0)">
              <g dangerouslySetInnerHTML={html(FERRY_TEAL)} />
              <g className="li-hb" transform="translate(-30 -112) scale(.27)" dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, "happy"))} />
            </g>
          )}
          <g dangerouslySetInnerHTML={html(ISLAND_AMBIENT_ART)} />
        </svg>
      </div>

      {/* the hornbill, standing on your stop (same size and feet point as the prototype's island hornbill) */}
      <div ref={hbWrap} className="absolute left-0 top-0" style={{ width: 0, height: 0, visibility: arriving ? "hidden" : undefined }}>
        <StandingHornbill ref={hbRef} stage={stage} mood={done > 0 || allDone ? "happy" : "calm"} spot={{ x: rest[0] - size / 2, y: rest[1] - 130, size, face: 1 }} label="Your hornbill" />
      </div>

      {/* tap targets */}
      {scene.stops.map(([x, y], i) => (
        <button key={i} type="button" className="li-ihit" style={{ left: x - 32, top: y - 32 }} aria-label={`Lesson ${i + 1}: ${lessonName(i)}`} onClick={() => setPop({ kind: "lesson", i, ...popAt(x, y) })} />
      ))}
      <button type="button" className="li-ihit" style={{ left: scene.cp[0] - 32, top: scene.cp[1] - 62 }} aria-label="Checkpoint" onClick={() => setPop({ kind: "cp", ...popAt(scene.cp[0], scene.cp[1] - 30) })} />

      {/* the island card, top left; its title is the screen h1 (A-12) */}
      <section aria-label={islandName} className="absolute left-6 top-[22px] z-[5] flex w-[330px] flex-col gap-1.5 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-[18px] py-3.5">
        <button type="button" onClick={onBack} className="self-start rounded-[10px] border-2 border-[#e2d5b8] bg-white px-2.5 py-1 text-[13px] font-black text-ns-ink focus-visible:outline-[3px] focus-visible:outline-ns-ink">‹ World map</button>
        <h1 className="m-0 li-display text-[24px] leading-[1.1] text-ns-ink">{islandName}</h1>
        <span className="text-[13px] font-bold text-ns-muted">Level {island.level} · Island {island.n} of 19 · {island.code}</span>
        <div className="h-3 overflow-hidden rounded-full bg-[#f1e4c6]" role="progressbar" aria-valuenow={Math.round(((allDone ? n : done) / n) * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i className="block h-full rounded-full bg-[#2fb5a5] transition-[width] duration-500" style={{ width: `${Math.round(((allDone ? n : done) / n) * 100)}%` }} />
        </div>
        <span className="text-[13px] text-ns-muted">{allDone ? n : done} of {n} lessons done{allDone && cp === "open" ? " · checkpoint open" : ""}</span>
        {mastery && <><span className="mt-1 text-[11px] font-black uppercase tracking-[0.08em] text-ns-muted">Skill meter on each stop</span><MasteryLegend /></>}
      </section>

      {pop && (
        <div role="dialog" aria-label={pop.kind === "cp" ? "Checkpoint" : `Lesson ${pop.i + 1}`} className="li-ipop li-pop absolute z-[7] flex w-[300px] flex-col gap-2 rounded-[20px] border-[3px] border-b-[7px] border-ns-dark bg-[#fffaf0] px-[18px] py-4" style={{ left: pop.x, top: pop.y }}>
          <button type="button" aria-label="Close" onClick={() => setPop(null)} className="absolute right-2.5 top-2 flex size-8 items-center justify-center border-0 bg-transparent text-xl leading-none text-ns-ink" autoFocus>×</button>
          {pop.kind === "cp" ? (
            cp === "done" ? (
              <><h3 className="m-0 pr-7 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink">Checkpoint passed</h3><p className="m-0 text-sm text-ns-muted">{CP_DONE}</p><KbButton onClick={() => act(`checkpoint-answers:${island.key}`)}>See my answers</KbButton></>
            ) : free ? (
              <><h3 className="m-0 pr-7 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink">{island.code} checkpoint</h3><LockedCard reason="checkpoint" small /></>
            ) : cp === "lock" ? (
              <><h3 className="m-0 pr-7 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink">{island.code} checkpoint</h3><p className="m-0 text-sm text-ns-muted">Finish all {n} lessons on this island to open it.</p><KbButton disabled>Start checkpoint</KbButton></>
            ) : (
              <><h3 className="m-0 pr-7 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink">{island.code} checkpoint</h3><p className="m-0 text-sm text-ns-muted">{checkpointNote?.text ?? checkpointLine(index)}</p><KbButton onClick={() => act(`checkpoint:${island.key}`)}>{checkpointNote?.button ?? "Start checkpoint"}</KbButton></>
            )
          ) : (
            <>
              <h3 className="m-0 pr-7 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink">{lessonName(pop.i)}</h3>
              <span className="text-[13px] font-bold text-ns-muted">Lesson {pop.i + 1} of {n}</span>
              {mastery?.[pop.i] && stopState(pop.i) !== "lock" && (() => {
                const m = mastery[pop.i]!, slip = slipLine(m);
                return (
                  <div className="flex flex-col gap-1 rounded-[12px] border-2 border-[#efe4cc] bg-white px-2.5 py-2">
                    <span className="flex items-center gap-2 text-[13px] font-black text-ns-ink">Skill: {levelWord(m.level)}<MasteryMeter m={m} /></span>
                    <span className={`text-[12px] ${slip ? "font-extrabold text-[#8a3418]" : "text-ns-muted"}`}>{slip ?? nextHint(m)}</span>
                  </div>
                );
              })()}
              {!lessonOpen(plan, pop.i) ? (
                <LockedCard reason="lesson" small />
              ) : stopState(pop.i) === "done" ? (
                <>
                  <div className="flex flex-wrap gap-2"><KbButton small onClick={() => act(`practise:${island.key}:${pop.i}`)}>Practise again</KbButton><KbButton small ghost onClick={() => act(`notes:${island.key}:${pop.i}`)}>Read the notes</KbButton></div>
                </>
              ) : stopState(pop.i) === "cur" ? (
                <><p className="m-0 text-sm text-ns-muted">Up next. About 10 minutes.</p><KbButton onClick={() => act(`lesson:${island.key}:${pop.i}`)}>Start lesson</KbButton></>
              ) : (
                <><p className="m-0 text-sm text-ns-muted">Finish lesson {pop.i} first to open this one.</p><KbButton disabled>Locked</KbButton></>
              )}
            </>
          )}
        </div>
      )}

      {bubble && (
        <div role="status" className="li-bubble pointer-events-none absolute z-[8] w-[270px] rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-3.5 py-2.5 text-[15px] font-extrabold text-ns-ink" style={{ left: Math.min(1280 - 290, Math.max(10, rest[0] - 130)), top: Math.max(10, rest[1] - 240) }}>
          {bubble}
        </div>
      )}
    </div>
  );
});

/** Look check 25 Dec (MAP-3): the phone lesson list's Focus buttons. One plain gold pill for the main action, white
 *  outline pills for the rest; 1px lines and no lip. */
function PhoneBtn({ children, ghost, small, onClick }: { children: ReactNode; ghost?: boolean; small?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`min-h-[44px] self-start rounded-full border ${small ? "px-3.5 text-[14px]" : "px-[18px] text-[15px]"} font-bold text-ns-ink focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-ns-ink transition-[transform,background-color] duration-100 active:scale-[0.98] motion-reduce:transition-none ${ghost ? "border-[#e4e1d8] bg-white hover:bg-[#f6f4ee]" : "border-transparent bg-[#f2a93b] hover:brightness-95"}`}>
      {children}
    </button>
  );
}

/** What the hornbill says when you land on an island (prototype zoomIn). */
export function arrivalLine(isl: MathsIsland): string {
  const { done, allDone } = islandProgress(isl);
  if (isl.state !== "current") return `Island ${isl.n} is done. Practise any lesson you like.`;
  return allDone ? "Checkpoint's open. Let's go!" : `Lesson ${done + 1}: ${mathsLessonTitle(isl.key, done, isl.lessons[done] ?? "")}.`;
}

/* ------------------------------------------------------------------------------------------------
 * Phone and tablet (phase 19): the island as a full-screen page. A banner of the island picture (golden trail, stops,
 * checkpoint flag, ferry and the hornbill on your stop) on top, then the lesson stops as a list you can tap straight
 * into, with the same skill meters and buttons as the laptop pop-ups, and the checkpoint last.
 * ---------------------------------------------------------------------------------------------- */
export function PhoneIslandView({ island, index, stage, onBack, onAction, checkpointNote, mastery }: IslandViewProps) {
  const device = useDevice();
  const plan = usePlanKind(), free = plan === "free";
  const scene = ISLAND_SCENES[index]!, n = island.lessons.length;
  const { done, allDone, cp } = islandProgress(island);
  const islandName = mathsIslandTitle(island.key, island.title);
  const rest: [number, number] = allDone ? [scene.cp[0] - 74, scene.cp[1] + 60] : scene.stops[Math.min(done, scene.stops.length - 1)]!;
  const trailTo = allDone ? scene.trailTotal : scene.trail[Math.min(done, scene.stops.length - 1)]!;
  const box = bannerViewBox([...scene.stops, scene.cp]);
  const stopState = (i: number): StopState => (allDone || i < done ? "done" : i === done ? "cur" : "lock");
  const pct = Math.round(((allDone ? n : done) / n) * 100), size = 108;
  const curRef = useRef<HTMLLIElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const topBar = useRef<HTMLDivElement>(null);

  /* the page opens scrolled to the lesson you are on: its card sits just under the top bar, button in view.
   * (8 Nov 2026: no hornbill banner on the phone page; it only repeated the lesson title and covered the card's button.
   * The hornbill already stands on the current card.) */
  useLayoutEffect(() => {
    const sc = scroller.current, li = curRef.current;
    if (!sc || !li) return;
    const top = li.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    const want = top - (topBar.current?.offsetHeight ?? 0) - 12;
    if (want > 0) sc.scrollTo({ top: want });
  }, [index]);

  const kb = "[&_button]:min-h-[44px]";
  const meta = "text-[13px] font-bold text-[#4e6667]";
  return (
    <div className="li-sea-bg absolute inset-0 z-[20] flex flex-col bg-[#a8e0d7]" aria-label={`Island ${island.n}: ${islandName}`} role="region">
      <div ref={scroller} className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        <div ref={topBar} className="li-sea-bg sticky top-0 z-[3] flex items-center gap-2 bg-[#a8e0d7] px-3 py-2 shadow-[0_4px_10px_rgb(10_42_44/0.08)]">
          <button type="button" onClick={onBack} className="min-h-[44px] flex-none rounded-full border border-[#e4e1d8] bg-white px-3.5 text-[14px] font-bold text-ns-ink hover:bg-[#f6f4ee] focus-visible:outline-[3px] focus-visible:outline-ns-ink">‹ World map</button>
          <span className="truncate text-[14px] font-bold text-ns-ink">Island {island.n} of 19 · {island.code}</span>
        </div>
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-3 px-3 pb-24">
          {/* the island picture, cut to the stops */}
          <div className="li-scene overflow-hidden rounded-[20px] border-[3px] border-ns-dark" style={{ position: "relative", height: "auto", width: "100%", aspectRatio: `${box.w} / ${box.h}` }}>
            <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} preserveAspectRatio="xMidYMid slice" style={{ display: "block", width: "100%", height: "100%" }} role="img" aria-label={`Island ${island.n}: ${islandName}, ${allDone ? n : done} of ${n} lessons done`}>
              <g className="li-island-art" dangerouslySetInnerHTML={html(ISLAND_ART[index]!)} />
              <NightIslandLights id="nisp" route={scene.route} stops={scene.stops} cur={allDone ? -1 : done} ferry={scene.ferry} cp={scene.cp} />
              <path className="li-trail-glow" d={scene.route} fill="none" stroke="#ffd98a" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${trailTo} 99999`} opacity={0.95} />
              <path d={scene.route} fill="none" stroke={C.gold} strokeWidth={5} strokeDasharray={`${trailTo} 99999`} strokeLinecap="round" />
              {scene.stops.map(([x, y], i) => <StopMarker key={i} x={x} y={y} n={i + 1} state={stopState(i)} />)}
              {scene.stops.map(([x, y], i) => <Fog key={i} x={x} y={y - 4} gone={allDone || i <= done} />)}
              {free && scene.stops.map(([x, y], i) => (lessonOpen(plan, i) ? null : <PlanPadlock key={i} x={x} y={y} />))}
              <g className="li-ferry" transform={`translate(${scene.ferry[0]} ${scene.ferry[1]})`} dangerouslySetInnerHTML={html(cp === "done" ? FERRY_TEAL : FERRY_GOLD)} />
              <Checkpoint x={scene.cp[0]} y={scene.cp[1]} state={cp} />
              <g className="li-rest-inner" transform={`translate(${rest[0] - size / 2} ${rest[1] - 130}) scale(${size / 200})`} dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, done > 0 || allDone ? "happy" : "calm"))} />
            </svg>
          </div>

          <section aria-label={islandName} className="flex flex-col gap-1.5 rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3">
            <h1 className="m-0 li-display text-[24px] leading-[1.1] text-ns-ink">{islandName}</h1>
            <span className={meta}>Level {island.level} · Island {island.n} of 19 · {island.code}</span>
            <div className="h-3 overflow-hidden rounded-full bg-[#f1e4c6]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[13px] font-bold text-[#4e6667]">{allDone ? n : done} of {n} lessons done{allDone && cp === "open" ? " · checkpoint open" : ""}</span>
            {mastery && <MasteryLegend className="text-[13px]!" />}
          </section>

          <ol className={`m-0 grid list-none gap-2.5 p-0 ${device === "tablet" ? "grid-cols-2" : ""}`} aria-label="Lessons">
            {island.lessons.map((full, i) => {
              const st = stopState(i), m = mastery?.[i], slip = m ? slipLine(m) : null, title = mathsLessonTitle(island.key, i, full);
              return (
                <li key={i} ref={st === "cur" ? curRef : undefined}
                  className={`relative flex flex-col gap-1.5 rounded-[16px] border px-3 py-2.5 ${st === "cur" ? "border-[#e0b65c] bg-[#fdf0d5]" : st === "done" ? "border-[#e4e1d8] bg-white" : "border-[#c9d6d1] bg-[#f3f6f2]"}`}>
                  <div className="flex items-start gap-2.5">
                    <span aria-hidden className={`flex size-10 flex-none items-center justify-center rounded-full text-[17px] font-bold ${st === "done" ? "bg-ns-mint-strong text-white" : st === "cur" ? "bg-[#f2a93b] text-ns-ink" : "bg-[#d9dcd3] text-[#5d6b68]"}`}>{st === "done" ? "✓" : i + 1}</span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <b className={`text-[16px] leading-snug font-bold ${st === "lock" ? "text-[#5d6b68]" : "text-ns-ink"}`}>{title}</b>
                      <span className={meta}>Lesson {i + 1} of {n}{st === "cur" ? " · up next" : st === "lock" ? " · locked" : ""}</span>
                      {!lessonOpen(plan, i) && <LockBadge className="mt-0.5 self-start" />}
                    </div>
                    {st === "cur" && <span className="li-rest relative! -mt-3 -mr-1 block flex-none" aria-hidden><svg viewBox="0 0 200 210" width={52} height={55} style={{ overflow: "visible" }} dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, "happy"))} /></span>}
                  </div>
                  {m && st !== "lock" && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-black text-ns-ink">Skill: {levelWord(m.level)} <MasteryMeter m={m} />
                      <span className={`w-full text-[13px] ${slip ? "font-extrabold text-[#8a3418]" : "font-bold text-[#4e6667]"}`}>{slip ?? nextHint(m)}</span>
                    </span>
                  )}
                  {!lessonOpen(plan, i) && st !== "lock" ? <LockLine reason="lesson" /> : <div className={`flex flex-wrap gap-2 ${kb}`}>
                    {st === "done" && <><PhoneBtn small ghost onClick={() => onAction(`practise:${island.key}:${i}`)}>Practise again</PhoneBtn><PhoneBtn small ghost onClick={() => onAction(`notes:${island.key}:${i}`)}>Read the notes</PhoneBtn></>}
                    {st === "cur" && <PhoneBtn onClick={() => onAction(`lesson:${island.key}:${i}`)}>Start lesson · about 10 min</PhoneBtn>}
                    {st === "lock" && <span className="text-[13px] font-bold text-[#5d6b68]">Finish lesson {i} first to open this one.</span>}
                  </div>}
                </li>
              );
            })}
          </ol>

          <section aria-label="Checkpoint" className={`flex flex-col gap-1.5 rounded-[16px] border px-4 py-3 ${cp === "lock" ? "border-[#c9d6d1] bg-[#f3f6f2]" : "border-[#e4e1d8] bg-white"}`}>
            {cp === "done" ? (
              <><b className="li-title font-ns text-[20px] font-bold text-ns-ink">Checkpoint passed</b><p className="m-0 text-[14px] text-[#4e6667]">{CP_DONE}</p><div className={kb}><PhoneBtn onClick={() => onAction(`checkpoint-answers:${island.key}`)}>See my answers</PhoneBtn></div></>
            ) : free ? (
              <><b className="flex items-center gap-1.5 li-title font-ns text-[20px] font-bold text-ns-ink"><LockIcon size={16} />{island.code} checkpoint</b><LockedCard reason="checkpoint" /></>
            ) : cp === "lock" ? (
              <><b className="li-title font-ns text-[20px] font-bold text-[#5d6b68]">{island.code} checkpoint</b><p className="m-0 text-[14px] text-[#4e6667]">Finish all {n} lessons on this island to open it.</p></>
            ) : (
              <><b className="li-title font-ns text-[20px] font-bold text-ns-ink">{island.code} checkpoint</b><p className="m-0 text-[14px] text-[#4e6667]">{checkpointNote?.text ?? checkpointLine(index)}</p><div className={kb}><PhoneBtn onClick={() => onAction(`checkpoint:${island.key}`)}>{checkpointNote?.button ?? "Start checkpoint"}</PhoneBtn></div></>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
