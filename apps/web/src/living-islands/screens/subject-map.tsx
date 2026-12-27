"use client";
import { MixedIslandsLayer, useMixedMarks, type MixedMark } from "../components/mixed-island";

import { planGate } from "../billing/plan-store";
import { memo, useCallback, useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from "react";

import { stageForLevel, type Stage, type StandMood } from "../art/hornbill-art";
import { CloudLayer, type CloudPhase } from "../components/clouds";
import { FlyingHornbill, StandingHornbill, spotGeometry, type FlightStage } from "../components/hornbills";
import { HornbillBubble, MapHotspots, MapPopup, MapTip, placeLabel, popupPosition } from "../components/map-places";
import { RegionArt } from "../components/region-art";
import { JourneyCard, UpNextCard, type CardFade } from "../components/region-cards";
import { SubjectTabs } from "../components/subject-tabs";
import { MATHS_ISLAND_ART } from "../art/region-art";
import { IslandView, arrivalLine } from "./island-view";
import { LessonScreen } from "./lesson-screen";
import { CheckpointScreen } from "./checkpoint-screen";
import { demoRun, needToPass, newRun, type CheckpointRun } from "./checkpoint-rules";
import { IslandMastered } from "./island-mastered";
import { FinaleView, PhoneFinale, SailScene, StageBox } from "./sail";
import { PhoneMap } from "./phone-map";
import { PhoneIslandView } from "./island-view";
import { isCompact, useDevice, useLite, useStill } from "../lib/viewport";
import { SINGAPORE_ART } from "../art/region-art";
import { PracticePaper, type PaperResult } from "./practice-paper";
import { masteryAt, spotOfIslands, type Mastery, type MasteryLog } from "./review/mastery";
import { masteryFromState } from "../lib/mastery";
import { useLiveData } from "../api/live-data";
import { recordCheckpointResult, recordPaperResult } from "./review/session-results";
import type { TryAgainLog } from "./review/retry-rules";

/** The session logs the shell keeps: Try again and the skill meters (T2-03, T2-04). */
export type SessionLogs = { tryAgain: TryAgainLog; mastery: MasteryLog };

/** What the shell can ask the map to do straight away (audit F-07: a call instead of a "change n to ask again" prop). */
export interface SubjectMapHandle {
  /** Open your current maths island (true; only on the Maths map) or zoom back out to the map (false). */
  showIsland: (open: boolean) => void;
}
import { AssetContext } from "../components/blocks";
import type { CourseSource } from "../content/types";
import { playWhoosh } from "../lib/audio";
import { playSfx } from "../lib/sfx";
import { SUBJECT_ORDER, type HornbillSpot, type MapPlace, type MapState, type Subject } from "../types";

/* ------------------------------------------------------------------------------------------------
 * The world map with its three regions (English harbour town, Maths islands, GAT Pattern Atoll).
 * Switching subject: clouds roll in, the hornbill takes off from its spot and flies into them, the map moves to
 * the other region behind the clouds, the clouds part, and the hornbill glides down, turns if it needs to, flares,
 * hovers, puts its feet down and hands over to the standing bird, which bounces, shakes its feathers and settles
 * into its normal float. The cards fade out under the clouds and fade back in once (prototype v25.28).
 * Everything is laid out in a 1280 x 800 stage that is scaled to the container.
 *
 * Tapping the map (phase 2): harbour stops, the word chest, the harbour board, rule islets and the lighthouse open a
 * small card; maths islands show their name on hover and go to the island; locked ones make the hornbill speak.
 * Maths has two levels side by side on one strip; "Level 2 ›" slides the strip across.
 * Every button reports a target string through `onAction`. If it returns a string, the hornbill says it.
 *
 * Zooming into a maths island (phase 4): tapping an open island, or Continue on the Up next card, zooms the camera
 * into it (prototype zoomAnim: the island grows out of its spot on the map while the map fades), and "‹ World map"
 * zooms back out. Both layers move together so the island stays lined up through the cross-fade.
 * ---------------------------------------------------------------------------------------------- */

const STAGE_W = 1280, STAGE_H = 800;
const FLY = 1250; /* the landing flight, ms */


/** The flying bird's CSS state (.li-fly.st-* in living-islands.css), set on the element directly so a stage change
 * during the flight doesn't re-render the map (perf P-08). */
function flyClass(stage: FlightStage, left: boolean, bird: number) {
  return ["li-fly", `st-${stage}`, left ? "l" : "", bird === 0 ? "chick" : ""].filter(Boolean).join(" ");
}

/** One region of the map: its art, its tap targets and the standing hornbill. Memoised, so the flight, the clouds
 * and the card fades don't re-render the art (perf P-08). */
const RegionStrip = memo(function RegionStrip({ s, current, places, dusk, leg, legMoving, spot, birdStage, restHidden, mood, label, mixed, onTap, onHover, restRef }: {
  s: Subject; current: boolean; places: MapPlace[]; dusk: boolean; leg: number; legMoving: boolean; spot: HornbillSpot; birdStage: Stage; mixed?: MixedMark[];
  restHidden: boolean; mood: StandMood; label?: string;
  onTap: (p: MapPlace) => void; onHover: (p: MapPlace | null) => void; restRef: (s: Subject, el: SVGGElement | null) => void;
}) {
  const i = SUBJECT_ORDER.indexOf(s);
  return (
    <div className="absolute top-0" style={{ left: i * STAGE_W, width: STAGE_W, height: STAGE_H, overflow: "clip" }} aria-hidden={!current} inert={!current}>
      {/* maths is one 2560-wide strip (Level 1 | Level 2) that slides; the others are a single screen */}
      <div
        className={`li-strip${s === "maths" && legMoving ? " is-moving" : ""}`}
        style={{ width: s === "maths" ? 2 * STAGE_W : STAGE_W, transform: s === "maths" && leg ? `translateX(${-leg * STAGE_W}px)` : undefined }}
      >
        <div className="li-scene" style={{ width: s === "maths" ? 2 * STAGE_W : STAGE_W }}>
          <RegionArt subject={s} places={places} dusk={dusk} />
        </div>
        <MemoHotspots places={places} onTap={onTap} onHover={onHover} />
        {mixed && <MixedIslandsLayer marks={mixed} />}
        <StandingHornbill ref={(el) => restRef(s, el)} stage={birdStage} spot={spot} hidden={restHidden} mood={mood} label={label} />
      </div>
    </div>
  );
});
const MemoHotspots = memo(MapHotspots);

export function SubjectMap({
  map,
  soundOn = false,
  onSubjectChange,
  onAction,
  goTo,
  onIslandChange,
  content,
  onLessonDone,
  onLearnChange,
  onCheckpointPassed,
  demoCheckpoint,
  open: openReq,
  replayArrival,
  header,
  masteryLog,
  onLogs,
  today = 0,
  testDay,
  covered = false,
  ref,
}: {
  /** Imperative calls from the shell (SubjectMapHandle). */
  ref?: Ref<SubjectMapHandle>;
  map: MapState;
  soundOn?: boolean;
  onSubjectChange?: (s: Subject) => void;
  /** Lesson notes and practice questions. Without it, lesson buttons just report their target through onAction. */
  content?: CourseSource;
  /** Called when a lesson or practice paper opens (true) or closes (false), e.g. to hide page controls over it. */
  onLearnChange?: (open: boolean) => void;
  /** Open something straight away (from the Plan, Practise or Me pages): "island:<key>", "lesson:<key>:<k>",
   *  "practise:<key>:<k>", "retry:<key>:<k>" or "checkpoint:<key>" (k is 0-based). Change `n` to ask again. */
  open?: { target: string; n: number };
  /** Demo: replay the ferry arriving on the island you are looking at. Change the number to replay. */
  replayArrival?: number;
  /** Demo: open your current island's checkpoint already answered (all right, or half wrong) and marking. Change `n` to ask again. */
  demoCheckpoint?: { pass: boolean; n: number };
  /** A checkpoint was passed and the ferry has landed on the next island (or in Singapore): update progress. */
  onCheckpointPassed?: (e: { island: string; xp: number }) => void;
  /** A lesson was finished (practice done, or skipped on an unwritten Level 2 lesson): update progress. */
  onLessonDone?: (e: { island: string; lesson: number; xp: number; result?: PaperResult }) => void;
  /** Called with the island key when an island opens, and null when you are back on the map (e.g. for the village music). */
  onIslandChange?: (key: string | null) => void;
  onAction?: (target: string) => string | void;
  /** Ask the map to fly to a subject (e.g. from the Demo menu). Change `n` to ask again. */
  goTo?: { subject: Subject; n: number };
  /** Phone and tablet: shown at the top of the map's path (the shell passes today's plan). */
  header?: ReactNode;
  /** This session's skill meter events (the shell's mastery log); the meters and stars follow it. */
  masteryLog?: MasteryLog;
  /** A finished practice paper or checkpoint: update the shell's Try again and mastery logs. */
  onLogs?: (f: (l: SessionLogs) => SessionLogs) => void;
  /** Day numbers (spaced-ladder dayNum) for today and the test day, for the Try again ladder. */
  today?: number;
  testDay?: number;
  /** A page or layer from the shell is on top of the map: its looping animations pause (perf P-10). */
  covered?: boolean;
}) {
  const liveData = useLiveData();
  const mixedMarks = useMixedMarks(map);
  const [current, setCurrent] = useState<Subject>(map.current);
  /* the tab pill moves as soon as you tap, while the map itself changes behind the clouds */
  const [selected, setSelected] = useState<Subject>(map.current);
  const [busy, setBusy] = useState(false);
  const [clouds, setClouds] = useState<{ phase: CloudPhase; dir: 1 | -1 } | null>(null);
  const [restHidden, setRestHidden] = useState<Subject | "all" | null>(null);
  const [cardFade, setCardFade] = useState<CardFade>("shown");

  const stageRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dustRef = useRef<HTMLDivElement>(null);
  const restRefs = useRef<Partial<Record<Subject, SVGGElement | null>>>({});
  const [scale, setScale] = useState(1);

  /* phase 2: maths level (0 = Level 1, 1 = Level 2), the open card, the hover tip and the hornbill's speech bubble */
  const mathsLeg = map.regions.maths.leg ?? 0;
  const [leg, setLeg] = useState<0 | 1>(map.current === "maths" ? mathsLeg : 0);
  const [legMoving, setLegMoving] = useState(false);
  const [popup, setPopup] = useState<{ place: MapPlace; at: { x: number; y: number } } | null>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const [bubble, setBubble] = useState<string | null>(null);
  const bubbleTimer = useRef<number | undefined>(undefined);

  const birdStage = stageForLevel(map.player.level);
  /* phase 19: phone and tablet get the vertical path (screens/phone-map.tsx); Lite mode and phones jump straight
     instead of flying, zooming and sliding (the same as reduced motion) */
  const device = useDevice(), compact = isCompact(device), stillNow = useStill(), lite = useLite();
  const fastRef = useRef(false);
  fastRef.current = compact || stillNow;
  const still = () => fastRef.current;

  /* perf P-09: every wait and timer of the zoom and switch sequences is tracked, and all of them are dropped when the
     map goes away, so a half-finished sequence never sets state or reports progress afterwards */
  const timers = useRef(new Set<number>());
  const frames = useRef(new Set<number>());
  const later = useCallback((ms: number, f: () => void) => {
    const id = window.setTimeout(() => { timers.current.delete(id); f(); }, ms);
    timers.current.add(id);
  }, []);
  const wait = useCallback((ms: number) => new Promise<void>((r) => later(ms, r)), [later]);
  const frame = useCallback(() => new Promise<void>((r) => {
    const a = requestAnimationFrame(() => { frames.current.delete(a); const b = requestAnimationFrame(() => { frames.current.delete(b); r(); }); frames.current.add(b); });
    frames.current.add(a);
  }), []);
  useEffect(() => () => {
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current.clear();
    frames.current.forEach((f) => cancelAnimationFrame(f)); frames.current.clear();
  }, []);
  /* phase 18: the maths islands, for mixed practice and the mastery meters (sample levels, // NEW until the API has them) */
  const mathsIslands = map.regions.maths.places.flatMap((p) => (p.kind === "island" ? [p.island] : []));

  /* fit the 1280 x 800 stage to the container */
  useLayoutEffect(() => {
    const el = boxRef.current; if (!el) return;
    const fit = () => setScale(el.clientWidth / STAGE_W);
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* perf P-10: the loops also pause while the map is scrolled off screen (a class on the stage, no re-render) */
  useEffect(() => {
    const el = boxRef.current, stage = stageRef.current;
    if (!el || !stage || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => stage.classList.toggle("li-offscreen", !e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [compact]);

  const say = useCallback((text: string, ms = 2600) => {
    setBubble(text);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), ms);
  }, []);
  useEffect(() => () => window.clearTimeout(bubbleTimer.current), []);

  /** Drop any running switch or zoom: its timers, its flight and its clouds (perf P-09). */
  const leaveSequences = () => {
    if (!timers.current.size && !frames.current.size) return;
    timers.current.forEach((t) => window.clearTimeout(t)); timers.current.clear();
    frames.current.forEach((f) => cancelAnimationFrame(f)); frames.current.clear();
    for (const el of [flyRef.current, turnRef.current, shadowRef.current, islandRef.current, mapLayerRef.current]) el?.getAnimations().forEach((a) => a.cancel());
    for (const el of [flyRef.current, shadowRef.current, dustRef.current]) if (el) el.hidden = true;
    setClouds(null); setRestHidden(null); setCardFade("shown"); setBusy(false); setLegMoving(false);
  };

  /* ---------- home screen states: back after a break, the hornbill is asleep until you tap the map ---------- */
  const [awake, setAwake] = useState(false);
  useEffect(() => setAwake(false), [map.home]);
  const asleep = map.home === "back" && !awake;

  /* ---------- zooming into a maths island ---------- */
  const [zoom, setZoom] = useState<{ index: number; phase: "in" | "zooming" } | null>(null);
  const [islandSay, setIslandSay] = useState<{ text: string; n: number } | undefined>();
  const islandRef = useRef<HTMLDivElement>(null);
  const mapLayerRef = useRef<HTMLDivElement>(null);
  const islandSays = useCallback((text: string) => setIslandSay((v) => ({ text, n: (v?.n ?? 0) + 1 })), []);

  const zoomPoses = useCallback((index: number) => {
    const fin = index >= MATHS_ISLAND_ART.length, a = MATHS_ISLAND_ART[Math.min(index, MATHS_ISLAND_ART.length - 1)]!;
    const sx = (fin ? SINGAPORE_ART.x - 10 : a.cx) - leg * STAGE_W, sy = fin ? SINGAPORE_ART.y - 30 : a.cy;
    const tx = fin ? 760 : 646, ty = 470, k0 = (fin ? 150 : a.W) / 700;
    const pose = (e: number) => {
      const kk = k0 + (1 - k0) * e, cx = sx + (tx - sx) * e, cy = sy + (ty - sy) * e;
      return {
        island: `translate(${(cx - tx).toFixed(1)}px,${(cy - ty).toFixed(1)}px) scale(${kk.toFixed(4)})`,
        map: `translate(${(cx - sx).toFixed(1)}px,${(cy - sy).toFixed(1)}px) scale(${(kk / k0).toFixed(4)})`,
      };
    };
    return { origin: { island: `${tx}px ${ty}px`, map: `${sx}px ${sy}px` }, p0: pose(0), p1: pose(1) };
  }, [leg]);

  const zoomIn = useCallback(async (index: number) => {
    if (busy || zoom) return;
    setPopup(null); setTip(null); setBubble(null);
    const isl = map.regions.maths.places[index];
    if (!isl || (isl.kind !== "island" && !(isl.kind === "finale" && !isl.locked))) return;
    onIslandChange?.(isl.kind === "island" ? isl.island.key : "finale");
    setFinaleCheer(false);
    if (still()) { setZoom({ index, phase: "in" }); if (isl.kind === "island") islandSays(arrivalLine(isl.island)); return; }
    setBusy(true);
    setZoom({ index, phase: "zooming" });
    await frame();
    const z = zoomPoses(index), il = islandRef.current, ml = mapLayerRef.current;
    if (soundOn) playWhoosh(true);
    const opt = { duration: 950, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" as const };
    if (il) { il.style.transformOrigin = z.origin.island; il.animate([{ transform: z.p0.island }, { transform: z.p1.island }], opt); }
    if (ml) {
      ml.style.transformOrigin = z.origin.map;
      ml.animate([{ transform: z.p0.map }, { transform: z.p1.map }], opt);
      ml.animate([{ opacity: 1 }, { opacity: 1, offset: 0.32 }, { opacity: 0, offset: 0.76 }, { opacity: 0 }], { duration: 950, fill: "forwards" });
    }
    await wait(980);
    setZoom({ index, phase: "in" });
    il?.getAnimations().forEach((a) => a.cancel());
    ml?.getAnimations().forEach((a) => a.cancel());
    setBusy(false);
    if (isl.kind === "island") islandSays(arrivalLine(isl.island));
  }, [busy, frame, islandSays, map.regions.maths.places, onIslandChange, soundOn, wait, zoom, zoomPoses]);

  /* A-19: after leaving an island, focus goes to the map's heading (the Back button that had it is gone) */
  const backToMap = useRef(false);
  useEffect(() => {
    if (zoom || !backToMap.current) return;
    backToMap.current = false;
    document.querySelector<HTMLElement>("[data-map-h1]")?.focus({ preventScroll: true });
  }, [zoom]);
  const zoomOut = useCallback(async () => {
    if (!zoom || busy) return;
    backToMap.current = true;
    const index = zoom.index;
    onIslandChange?.(null);
    if (still()) { setZoom(null); return; }
    setBusy(true);
    setZoom({ index, phase: "zooming" });
    await frame();
    const z = zoomPoses(index), il = islandRef.current, ml = mapLayerRef.current;
    if (soundOn) playWhoosh(false);
    const opt = { duration: 950, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" as const };
    if (il) { il.style.transformOrigin = z.origin.island; il.animate([{ transform: z.p1.island }, { transform: z.p0.island }], opt); }
    if (ml) {
      ml.style.transformOrigin = z.origin.map;
      ml.animate([{ transform: z.p1.map }, { transform: z.p0.map }], opt);
      ml.animate([{ opacity: 0 }, { opacity: 0, offset: 0.23 }, { opacity: 1, offset: 0.67 }, { opacity: 1 }], { duration: 950, fill: "forwards" });
    }
    await wait(980);
    ml?.getAnimations().forEach((a) => a.cancel());
    setZoom(null);
    setBusy(false);
  }, [busy, frame, onIslandChange, soundOn, wait, zoom, zoomPoses]);

  /* ---------- checkpoints, the celebration, sailing on and the finale ---------- */
  const [cp, setCp] = useState<number | null>(null);
  const [cpRuns, setCpRuns] = useState<Record<number, CheckpointRun>>({});
  const [mastered, setMastered] = useState<{ index: number; score: { got: number; total: number } } | null>(null);
  const [sail, setSail] = useState<{ from: number; to: number | "finale" } | null>(null);
  const [finaleCheer, setFinaleCheer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 2200); return () => window.clearTimeout(t); }, [toast]);

  const openCheckpoint = useCallback((index: number, answers = false) => {
    const qs = content?.checkpoint?.(index, cpRuns[index]?.attempt ?? 0)?.questions;
    setCpRuns((r) => {
      const cur = r[index];
      if (cur && (!cur.result || answers || !cur.result.pass)) return answers && cur.result ? { ...r, [index]: { ...cur, stage: "answers" } } : r;
      return { ...r, [index]: newRun(qs ?? [], cur?.attempt ?? 0) };
    });
    setCp(index);
  }, [content, cpRuns]);

  const cpNote = (index: number) => {
    const run = cpRuns[index], n = content?.checkpoint?.(index, run?.attempt ?? 0)?.questions.length ?? 8, need = needToPass(n);
    if (run && !run.result && run.stage !== "intro") return { text: `You stopped at question ${run.n + 1} of ${n}. Your answers are saved.`, button: "Resume checkpoint" };
    if (run?.result && !run.result.pass) return { text: `Last try: ${run.result.got} of ${n}. Try again with new questions. You need ${need} of ${n}.`, button: "Try again" };
    return { text: `${n} questions from the whole island. One try each, no hints. Pass with ${need} of ${n} to pass the island and sail on.`, button: "Start checkpoint" };
  };

  /* Demo: the checkpoint answered (all right, or half wrong), marked with the same rules as a real attempt (F-08).
     It stays an effect on the prop: the shell changes progress in the same click, and this must see the new map. */
  const showDemoCheckpoint = useEffectEvent((pass: boolean) => {
    if (!content?.checkpoint || current !== "maths") return;
    const index = map.regions.maths.places.findIndex((p) => p.kind === "island" && p.island.state === "current");
    if (index < 0) return;
    const attempt = cpRuns[index]?.attempt ?? 0, qs = content.checkpoint(index, attempt)?.questions ?? [];
    const run = demoRun(qs, attempt, pass);
    setLearn(null); setMastered(null);
    setCpRuns((r) => ({ ...r, [index]: run }));
    if (!zoom) { setZoom({ index, phase: "in" }); const p = map.regions.maths.places[index]; if (p?.kind === "island") onIslandChange?.(p.island.key); }
    setCp(index);
  });
  useEffect(() => { if (demoCheckpoint) showDemoCheckpoint(demoCheckpoint.pass); }, [demoCheckpoint]);

  const openTarget = useEffectEvent((target: string) => {
    const m = /^(island|lesson|practise|retry|checkpoint):([^:]+)(?::(\d+))?/.exec(target);
    if (!m) return;
    if (planGate(target)) return; /* phase 21 */
    const index = map.regions.maths.places.findIndex((p) => p.kind === "island" && p.island.key === m[2]);
    const p = map.regions.maths.places[index];
    if (index < 0 || !p || p.kind !== "island") return;
    if (p.island.state === "locked") { say(`Island ${p.island.n} is still in the mist.`, 2400); return; }
    /* jump there without the cloud flight: the page you came from was covering the map. A switch or zoom still
       running underneath is dropped first (perf P-09). */
    leaveSequences();
    setCurrent("maths"); setSelected("maths"); onSubjectChange?.("maths");
    setLeg(index >= 10 ? 1 : 0);
    setPopup(null); setTip(null); setBubble(null); setLearn(null); setCp(null); setMastered(null);
    setZoom({ index, phase: "in" });
    onIslandChange?.(p.island.key);
    const k = m[3] !== undefined ? +m[3] : 0;
    if (m[1] === "lesson") setLearn({ index, k, view: "lesson", again: false });
    else if (m[1] === "practise" || m[1] === "retry") setLearn({ index, k, view: "practice", again: m[1] === "practise", round: m[1] === "practise" ? nextRound(index, k) : 0 });
    else if (m[1] === "checkpoint" && content?.checkpoint) openCheckpoint(index);
    else islandSays(arrivalLine(p.island));
  });
  useEffect(() => { if (openReq) openTarget(openReq.target); }, [openReq]);

  const land = useCallback((sail: { from: number; to: number | "finale" }) => {
    const from = map.regions.maths.places[sail.from];
    const to = sail.to === "finale" ? MATHS_ISLAND_ART.length : sail.to;
    setSail(null);
    setZoom({ index: to, phase: "in" });
    if (sail.to === "finale") { setFinaleCheer(true); onIslandChange?.("finale"); }
    if (from && from.kind === "island") onCheckpointPassed?.({ island: from.island.key, xp: 100 });
    const next = map.regions.maths.places[to];
    if (next && next.kind === "island") later(200, () => islandSays(`${to === 10 ? "Level 2! " : ""}Welcome to Island ${next.island.n}: ${next.island.title}!`));
  }, [islandSays, later, map.regions.maths.places, onCheckpointPassed, onIslandChange]);
  const landed = useCallback(() => { if (sail) land(sail); }, [land, sail]);

  const sailOn = useCallback((index: number) => {
    setMastered(null); setCp(null);
    playSfx("sail"); /* checkpoint passed: the boat sails on (prototype passCheckpoint hook) */
    const s = { from: index, to: index + 1 >= MATHS_ISLAND_ART.length ? ("finale" as const) : index + 1 };
    /* Lite mode: no sailing, straight onto the next island */
    if (lite) { setToast(s.to === "finale" ? "Last checkpoint! Welcome to Singapore." : "Checkpoint passed! On to the next island."); land(s); return; }
    setSail(s);
  }, [land, lite]);

  /* ---------- lessons and practice, on top of the island ---------- */
  const [learn, setLearn] = useState<{ index: number; k: number; view: "lesson" | "practice"; again: boolean; round?: number } | null>(null);
  /* how many "Practise again" papers each lesson has had, so each new one gets fresh questions from the full bank */
  const againRef = useRef<Record<string, number>>({});
  const nextRound = (index: number, k: number) => (againRef.current[`${index}-${k}`] = (againRef.current[`${index}-${k}`] ?? 0) + 1);
  const [xp, setXp] = useState(map.player.xpTotal);
  const fullScreen = !!learn || cp !== null || !!mastered;
  const reportLearn = useEffectEvent((open: boolean) => onLearnChange?.(open));
  useEffect(() => { reportLearn(fullScreen); }, [fullScreen]);
  useEffect(() => setXp(map.player.xpTotal), [map.player.xpTotal]);

  const finishLesson = useCallback((index: number, k: number, earned: number, result?: PaperResult) => {
    const p = map.regions.maths.places[index];
    setLearn(null);
    if (!p || p.kind !== "island") return;
    const isl = p.island;
    playSfx("lesson"); /* prototype finishLesson hook */
    /* only the lesson you are on moves you forward; the hornbill hops once you are back on the island */
    if (isl.state === "current" && k === (isl.lessonsDone ?? 0)) {
      later(still() ? 0 : 250, () => onLessonDone?.({ island: isl.key, lesson: k, xp: earned, result }));
    } else {
      if (earned) onLessonDone?.({ island: isl.key, lesson: -1, xp: earned, result });
      later(250, () => islandSays(isl.state === "current" && k > (isl.lessonsDone ?? 0) ? "Good practice! Finish the lesson before it to move on." : "Good practice! That lesson was already done."));
    }
  }, [islandSays, later, map.regions.maths.places, onLessonDone]);

  const act = useCallback((target: string) => {
    if (target === "warm-up") {
      const i = map.regions.maths.places.findIndex((p) => p.kind === "island" && p.island.state === "current");
      const p = map.regions.maths.places[i];
      if (i >= 0 && p?.kind === "island") { setAwake(true); void zoomIn(i).then(() => islandSays(`Warm-up: 3 quick questions from ${p.island.title}. No pressure!`)); }
      return;
    }
    /* phase 21: a lesson after Lesson 1, its practice or a checkpoint on the free plan opens the "full plan" sheet */
    if (planGate(target)) return;
    /* lesson buttons on an island open the lesson or the practice paper */
    const lm = /^(lesson|notes|practise):[^:]+:(\d+)$/.exec(target);
    const cm = /^(checkpoint|checkpoint-answers):/.exec(target);
    if (cm && zoom && content?.checkpoint) {
      const here = map.regions.maths.places[zoom.index];
      if (here?.kind === "island" && here.island.state === "done" && !cpRuns[zoom.index]?.result) { islandSays("This checkpoint is passed. Every lesson here is at least Learned."); return; }
      openCheckpoint(zoom.index, cm[1] === "checkpoint-answers"); return;
    }
    if (lm && zoom && content) {
      setLearn({ index: zoom.index, k: +lm[2]!, view: lm[1] === "practise" ? "practice" : "lesson", again: lm[1] === "practise", round: lm[1] === "practise" ? nextRound(zoom.index, +lm[2]!) : 0 });
      return;
    }
    /* Continue on the maths Up next card (or the checkpoint button) flies you into your island first */
    if (!zoom && current === "maths" && (target === "lesson" || target.startsWith("checkpoint:"))) {
      const i = map.regions.maths.places.findIndex((p) => p.kind === "island" && p.island.state === "current");
      if (i >= 0) return void zoomIn(i);
    }
    const reply = onAction?.(target);
    if (typeof reply === "string") { if (zoom) islandSays(reply); else say(reply, 3200); }
  }, [content, cpRuns, current, islandSays, map.regions.maths.places, onAction, openCheckpoint, say, zoom, zoomIn]);

  const tap = useCallback((p: MapPlace) => {
    setTip(null);
    if (busy || legMoving) return;
    if (p.kind === "island") {
      const isl = p.island;
      if (isl.state === "locked") {
        const cur = map.regions.maths.places.find((q) => q.kind === "island" && q.island.state === "current");
        /* name the island it really waits for (island 12 needs 11, not "island 1", glitch maths #15), and where you are
           when that is further back */
        const curN = cur && cur.kind === "island" ? cur.island.n : null, before = Math.max(1, isl.n - 1);
        return say(curN === null || curN >= before
          ? `Island ${isl.n} is still in the mist. Finish island ${before} first!`
          : `Island ${isl.n} is still in the mist. It opens after island ${before}. You're on island ${curN}.`, 2400);
      }
      return void zoomIn(map.regions.maths.places.indexOf(p));
    }
    if (p.kind === "finale") return p.locked ? say("Singapore is the finish line. Keep sailing!", 2400) : void zoomIn(map.regions.maths.places.indexOf(p));
    if (p.kind === "tidepools") return act("gat-daily");
    setBubble(null);
    setPopup({ place: p, at: popupPosition(p, p.hit) });
  }, [act, busy, legMoving, map.regions.maths.places, say, zoomIn]);

  const hover = useCallback((p: MapPlace | null) => {
    if (!p || p.kind !== "island" || busy) return setTip(null);
    setTip({ text: placeLabel(p), x: p.hit.x + p.hit.w / 2 - leg * STAGE_W, y: p.hit.y + 14 });
  }, [busy, leg]);

  const goLeg = useCallback((to: 0 | 1) => {
    if (busy || legMoving || to === leg) return;
    setPopup(null); setTip(null); setBubble(null);
    if (still()) { setLeg(to); return; }
    setLegMoving(true);
    setLeg(to);
    later(830, () => setLegMoving(false));
  }, [busy, later, leg, legMoving]);

  /* the flying bird, its ground shadow and the dust are set on the elements directly (perf P-08) */
  const birdRef = useRef(birdStage);
  birdRef.current = birdStage;
  const fly = useCallback((stage: FlightStage, left: boolean) => {
    const el = flyRef.current; if (!el) return;
    el.className = flyClass(stage, left, birdRef.current);
    el.hidden = false;
  }, []);
  const endFlight = useCallback(() => {
    for (const el of [flyRef.current, turnRef.current, shadowRef.current]) el?.getAnimations().forEach((a) => a.cancel());
    if (flyRef.current) flyRef.current.hidden = true;
    if (shadowRef.current) shadowRef.current.hidden = true;
    if (dustRef.current) dustRef.current.hidden = true;
  }, []);

  const switchTo = useCallback(async (to: Subject) => {
    if (to === current || busy || legMoving) return;
    const from = current;
    setPopup(null); setTip(null); setBubble(null);
    onSubjectChange?.(to);
    setSelected(to);
    if (still()) { setCurrent(to); setLeg(to === "maths" ? mathsLeg : 0); return; }
    setBusy(true);
    const dir: 1 | -1 = SUBJECT_ORDER.indexOf(to) > SUBJECT_ORDER.indexOf(from) ? 1 : -1;
    const startSpot = map.regions[from].hornbill, endSpot = map.regions[to].hornbill;
    const st0 = spotGeometry(startSpot), en0 = spotGeometry(endSpot);
    /* maths lands on the level the hornbill is on (Level 2 = the second half of the strip) */
    const en = to === "maths" ? { ...en0, cx: en0.cx - mathsLeg * STAGE_W } : en0;
    /* on maths Level 2 the island-3 spot is off to the left; the bird takes off from there and flies in */
    const st = from === "maths" ? { ...st0, cx: st0.cx - leg * STAGE_W } : st0;
    const mid = [640 + dir * 20, 330] as const;
    if (soundOn) playWhoosh(true);

    /* 1. clouds roll in; cards fade; the bird takes off and climbs into the middle */
    setClouds({ phase: "closing", dir });
    setCardFade("hidden");
    setRestHidden("all");
    const left = dir < 0;
    fly("takeoff", left);
    await frame();
    const bird = flyRef.current;
    const startScale = st.flyScale / 1.2;
    bird?.animate(
      [
        { transform: `translate(${st.cx - 60}px,${st.feetY - 90}px) scale(${startScale})`, opacity: 0 },
        { transform: `translate(${st.cx - 60}px,${st.feetY - 94}px) scale(${startScale})`, opacity: 1, offset: 0.12 },
        { transform: `translate(${st.cx - 60 + dir * 40}px,${st.feetY - 160}px) scale(.85)`, offset: 0.4 },
        { transform: `translate(${mid[0] - 60}px,${mid[1] - 60}px) scale(1.05)` },
      ],
      { duration: 560, easing: "cubic-bezier(.45,0,.4,1)", fill: "forwards" },
    );
    later(300, () => fly("cruise", left));

    /* 2. behind the clouds: move to the other region */
    await wait(540);
    setCurrent(to);
    setLeg(to === "maths" ? mathsLeg : 0);
    await frame();

    /* 3. clouds part; glide, turn, flare, hover, feet down */
    if (soundOn) playWhoosh(false);
    setClouds({ phase: "open", dir });
    fly("glide", left);
    const face = endSpot.face, turn = (dir < 0 ? -1 : 1) !== face;
    if (turn) turnRef.current?.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(.12)", offset: 0.5 }, { transform: "scaleX(-1)" }], { duration: 320, delay: FLY * 0.26, easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
    const s = en.flyScale, fx = face < 0 ? 73 : 47;
    const e0 = en.cx - 60 - (fx - 60) * s, e1 = en.feetY - 60 - 31 * s, ax = e0 - face * 34, ay = e1 - 58;
    const tr = (x: number, y: number, sx: number, sy = sx) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    bird?.animate(
      [
        { transform: tr(mid[0] - 60, mid[1] - 60, 1.05), easing: "cubic-bezier(.3,0,.5,1)" },
        { transform: tr((mid[0] - 60 + ax) / 2, Math.min(mid[1] - 60, ay) - 16, 0.92), offset: 0.26, easing: "cubic-bezier(.3,0,.4,1)" },
        { transform: tr(ax, ay, s * 0.95), offset: 0.5, easing: "cubic-bezier(.2,.6,.3,1)" },
        { transform: tr(e0 - face * 6, e1 - 16, s * 1.02), offset: 0.72, easing: "cubic-bezier(.4,0,.6,1)" },
        { transform: tr(e0 - face * 2, e1 - 9, s), offset: 0.88, easing: "cubic-bezier(.5,0,1,1)" },
        { transform: tr(e0, e1 + 3, s * 1.12, s * 0.84) },
      ],
      { duration: FLY, fill: "forwards" },
    );
    /* the ground shadow grows as the bird comes in */
    const sw = endSpot.size * 0.62, shadow = shadowRef.current;
    if (shadow) {
      Object.assign(shadow.style, { left: `${en.cx - sw / 2}px`, top: `${en.feetY - sw / 10}px`, width: `${sw}px`, height: `${sw / 5}px` });
      shadow.hidden = false;
      shadow.animate([{ opacity: 0, transform: "scale(.3)" }, { opacity: 0.22, transform: "scale(1)", offset: 0.9 }, { opacity: 0, transform: "scale(1)" }], { duration: FLY + 200, easing: "ease-in-out", fill: "forwards" });
    }
    later(FLY * 0.5, () => fly("land", left));
    later(FLY * 0.72, () => fly("hover", left));
    later(FLY * 0.88, () => fly("touch", left));
    /* cards: one soft fade-in once the clouds have cleared the top of the screen */
    later(980, () => setCardFade("fading-in"));

    /* 4. touch-down: the standing bird takes over and finishes the landing itself */
    await wait(FLY);
    const dust = dustRef.current;
    if (dust) { Object.assign(dust.style, { left: `${en.cx}px`, top: `${en.feetY - 4}px` }); dust.hidden = false; }
    setRestHidden(null);
    bird?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: "linear", fill: "forwards" });
    const f = face;
    restRefs.current[to]?.animate(
      [
        { transform: "translateY(3px) scale(1.12, .84)", easing: "cubic-bezier(.2,.7,.3,1)" },
        { transform: "translateY(-7px) scale(.94, 1.08)", offset: 0.16, easing: "cubic-bezier(.5,0,.7,.4)" },
        { transform: "translateY(1px) scale(1.06, .93)", offset: 0.3, easing: "cubic-bezier(.2,.6,.4,1)" },
        { transform: "translateY(0) scale(1)", offset: 0.4, easing: "ease-in-out" },
        { transform: `rotate(${-4 * f}deg)`, offset: 0.5, easing: "ease-in-out" },
        { transform: `rotate(${3.5 * f}deg)`, offset: 0.58, easing: "ease-in-out" },
        { transform: `rotate(${-2 * f}deg)`, offset: 0.65, easing: "ease-in-out" },
        { transform: "rotate(0deg) scale(1)", offset: 0.72, easing: "ease-in-out" },
        { transform: "translateY(-1px) scale(.99, 1.015)", offset: 0.86, easing: "ease-in-out" },
        { transform: "none" },
      ],
      { duration: 1300 },
    );

    await wait(400);
    setClouds(null);
    endFlight();
    await wait(500);
    setCardFade("shown");
    setBusy(false);
  }, [busy, current, endFlight, fly, frame, later, leg, legMoving, map.regions, mathsLeg, onSubjectChange, soundOn, wait]);

  /* outside requests to change subject (an effect on the prop: the shell can change progress in the same click) */
  const goToSubject = useEffectEvent((s: Subject) => {
    if (zoom) { setZoom(null); onIslandChange?.(null); }
    void switchTo(s);
  });
  useEffect(() => { if (goTo) goToSubject(goTo.subject); }, [goTo]);

  useImperativeHandle(ref, () => ({
    showIsland(open: boolean) {
      if (!open) { void zoomOut(); return; }
      if (current !== "maths") return;
      const i = map.regions.maths.places.findIndex((p) => p.kind === "island" && p.island.state === "current");
      if (i >= 0) void zoomIn(i);
    },
  }), [current, map.regions.maths.places, zoomIn, zoomOut]);

  /* progress moved the hornbill to the other maths level: slide there */
  const slideToLeg = useEffectEvent((to: 0 | 1) => { if (current === "maths") goLeg(to); });
  useEffect(() => { slideToLeg(mathsLeg); }, [mathsLeg]);


  /* stable handlers and props for the memoised regions */
  const tapRef = useRef(tap), hoverRef = useRef(hover);
  tapRef.current = tap; hoverRef.current = hover;
  const onTapStable = useCallback((p: MapPlace) => tapRef.current(p), []);
  const onHoverStable = useCallback((p: MapPlace | null) => hoverRef.current(p), []);
  const setRestRef = useCallback((s: Subject, el: SVGGElement | null) => { restRefs.current[s] = el; }, []);
  const mood: StandMood = asleep ? "sleep" : map.home === "first" || map.home === "done" ? "happy" : "calm";
  const birdLabel = `Your hornbill, ${map.player.displayName.split(" ")[0]}'s guide`;

  const region = map.regions[current];
  const hud = current === "maths" && region.levels ? (region.levels[leg] ?? region.hud) : region.hud;
  const spot = region.hornbill;
  const bubbleAt = {
    x: Math.min(STAGE_W - 290, Math.max(10, spot.x + spot.size / 2 - (current === "maths" ? leg * STAGE_W : 0) - 130)),
    y: Math.max(165, spot.y + spot.size * 0.5 - 170),
  };
  const progress = { english: map.regions.english.progress, maths: map.regions.maths.progress, patterns: map.regions.patterns.progress };

  /* lessons, practice papers, checkpoints and the island-mastered screen cover the map (laptop: inside the stage;
     phone and tablet: the whole map area) */
  const masteredEl = mastered && (() => {
          const p = map.regions.maths.places[mastered.index];
          return p && p.kind === "island"
            ? <IslandMastered code={p.island.code} title={p.island.title} lessons={p.island.lessons.length} score={mastered.score} xp={100} onSail={() => sailOn(mastered.index)} />
            : null;
        })();
  const cpEl = cp !== null && content && cpRuns[cp] && (() => {
          const p = map.regions.maths.places[cp];
          if (!p || p.kind !== "island") return null;
          const src = content.checkpoint?.(cp, cpRuns[cp]!.attempt) ?? null;
          return (
            <AssetContext.Provider value={content.asset}>
              <CheckpointScreen
                key={`${cp}-${cpRuns[cp]!.attempt}`}
                island={p.island}
                questions={src && src.questions.length ? src.questions : null}
                lessonFor={src?.lessonFor ?? (() => -1)}
                run={cpRuns[cp]!}
                setRun={(r) => setCpRuns((all) => ({ ...all, [cp]: r }))}
                stage={birdStage}
                onClose={() => setCp(null)}
                onResult={(r) => { const i = cp; onLogs?.((l) => recordCheckpointResult(l, i, r, today, testDay)); }}
                onPassed={(score) => { setCp(null); setXp((x) => x + 100); setMastered({ index: cp, score }); }}
                onRetry={() => {
                  const attempt = (cpRuns[cp]?.attempt ?? 0) + 1, qs = content.checkpoint?.(cp, attempt)?.questions ?? [];
                  setCpRuns((all) => ({ ...all, [cp]: newRun(qs, attempt) }));
                }}
                onReviewLesson={(k) => { setCp(null); setLearn({ index: cp, k, view: "lesson", again: false }); }}
              />
            </AssetContext.Provider>
          );
        })();
  const learnEl = learn && content && (() => {
          const p = map.regions.maths.places[learn.index];
          if (!p || p.kind !== "island") return null;
          const isl = p.island, lesson = content.lesson(learn.index, learn.k);
          const label = `Island ${isl.n} · ${MATHS_ISLAND_ART[learn.index]!.label}`;
          if (learn.view === "practice" && lesson) {
            /* phase 18: a later paper on a finished lesson mixes in earlier lessons (the first paper stays single-topic) */
            const mix = learn.again && (learn.round ?? 0) >= 1 && content.mixed ? content.mixed(learn.index, learn.k, learn.round ?? 1, spotOfIslands(mathsIslands)) : [];
            const qs = mix.length ? mix.map((x) => x.q) : content.practice(lesson, learn.round ?? 0);
            const from = mix.length ? mix.map((x) => (x.current ? null : `${mathsIslands[x.i]?.code ?? ""} · ${mathsIslands[x.i]?.lessons[x.k] ?? `Lesson ${x.k + 1}`}`)) : undefined;
            return (
              <AssetContext.Provider value={content.asset}>
                <PracticePaper
                  key={`${learn.index}-${learn.k}-p${learn.round ?? 0}`}
                  questions={qs}
                  from={from}
                  mode={learn.again ? "again" : "lesson"}
                  pill={`${isl.code} · ${lesson.title}`}
                  stage={birdStage}
                  xp={xp}
                  onClose={() => setLearn(learn.again ? null : { ...learn, view: "lesson" })}
                  onFinish={(r) => {
                    /* misses into Try again, the lesson's own score into its meter (r.items is in paper order, like qs and mix) */
                    const at = (j: number) => (mix.length ? { i: mix[j]!.i, k: mix[j]!.k, own: mix[j]!.current } : { i: learn.index, k: learn.k, own: true });
                    onLogs?.((l) => recordPaperResult(l, r, qs, at, today, testDay));
                    const earned = r.got * 10; setXp((x) => x + earned); finishLesson(learn.index, learn.k, earned, r); }}
                  onReport={(key) => act(`report:${key}`)}
                />
              </AssetContext.Provider>
            );
          }
          return (
            <AssetContext.Provider value={content.asset}>
              <LessonScreen
                key={`${learn.index}-${learn.k}`}
                lesson={lesson}
                position={learn.k + 1}
                count={isl.lessons.length}
                plannedTitle={isl.lessons[learn.k] ?? ""}
                islandLabel={label}
                stage={birdStage}
                onBack={() => setLearn(null)}
                onPractice={() => setLearn({ ...learn, view: "practice" })}
                onSkip={() => finishLesson(learn.index, learn.k, 0)}
              />
            </AssetContext.Provider>
          );
        })();
  const wake = () => { if (asleep) { setAwake(true); say("Yawn! Oh, you're back! Let's warm up.", 2600); } };
  /* tapping the hornbill on the map chirps (prototype #hbhit). Checked against the bird's box on pointer down, so
     whatever sits under it (an island, a stop) still gets the tap as before. */
  const chirpIfBird = (e: ReactPointerEvent) => {
    if (zoom || fullScreen || busy) return;
    const r = restRefs.current[current]?.getBoundingClientRect();
    if (r && r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) playSfx("chirp");
  };

  /* a real learner's meter comes from the lesson's state on the server; the preview works out a sample one */
  const meterAt = (i: number, k: number): Mastery =>
    liveData ? masteryFromState(liveData.maths.lessons.find((l) => l.island === i && l.k === k)?.state ?? "not_started") : masteryAt(spotOfIslands(mathsIslands), i, k, masteryLog);

  if (compact) {
    const zp = zoom ? map.regions.maths.places[zoom.index] : undefined;
    return (
      <div className="relative h-full w-full overflow-hidden" onPointerDownCapture={wake}>
        <div className="absolute inset-0" inert={!!zoom || fullScreen || undefined} aria-hidden={zoom || fullScreen ? true : undefined}>
          <PhoneMap map={map} current={current} selected={selected} tabProgress={progress} hud={hud} stage={birdStage} asleep={asleep} header={header}
            onPick={(s) => void switchTo(s)} onTap={tap} onAction={act} popup={popup?.place ?? null} onClosePopup={() => setPopup(null)} bubble={bubble} busy={busy} />
        </div>
        {zp && zp.kind === "island" && (
          <PhoneIslandView key={zoom!.index} island={zp.island} index={zoom!.index} stage={birdStage} mastery={zp.island.lessons.map((_, k) => meterAt(zoom!.index, k))} onBack={() => void zoomOut()} onAction={act} say={islandSay} checkpointNote={cpNote(zoom!.index)} arrival={replayArrival} />
        )}
        {zp && zp.kind === "finale" && <PhoneFinale key={String(finaleCheer)} stage={birdStage} celebrate={finaleCheer} onBack={() => void zoomOut()} />}
        {sail && <StageBox><SailScene from={sail.from} to={sail.to} stage={birdStage} onToast={setToast} onDone={landed} /></StageBox>}
        {toast && <div className="li-toast max-w-[92%] text-center whitespace-normal!" role="status">{toast}</div>}
        {(masteredEl || cpEl || learnEl) && (
          /* phase 22 fix: lessons and papers lift themselves out (CompactLayer, z 25), so this box can be empty over them;
             it lets taps through and only its own children take them */
          <div className="pointer-events-none absolute inset-0 z-[40] overflow-hidden *:pointer-events-auto">
            {masteredEl}
            {cpEl}
            {learnEl}
          </div>
        )}
      </div>
    );
  }

  const mapHeight = STAGE_H;
  return (
    <div ref={boxRef} className="li-sea-bg relative w-full overflow-clip rounded-[20px] bg-[#a8e0d7]" style={{ aspectRatio: `${STAGE_W} / ${mapHeight}` }}>
      <div ref={stageRef} className="li-stage" style={{ transform: `scale(${scale})`, height: mapHeight }}
        onPointerDownCapture={(e) => { wake(); chirpIfBird(e); }}>
        {/* the zoomed-in island sits under the map; the map fades away on top of it while both move.
            Inert while a lesson, practice paper or checkpoint covers it, so Tab can't reach its buttons (QA T1-05). */}
        <div className={`contents${fullScreen || covered ? " li-covered" : ""}`} inert={fullScreen || undefined}>
        {zoom && (() => {
          const p = map.regions.maths.places[zoom.index];
          return p && p.kind === "island"
            ? <IslandView ref={islandRef} island={p.island} index={zoom.index} stage={birdStage} mastery={p.island.lessons.map((_, k) => meterAt(zoom.index, k))} onBack={() => void zoomOut()} onAction={act} say={islandSay} checkpointNote={cpNote(zoom.index)} arrival={replayArrival} />
            : p && p.kind === "finale"
              ? <div ref={islandRef} className="absolute inset-0"><FinaleView key={String(finaleCheer)} stage={birdStage} celebrate={finaleCheer} onBack={() => void zoomOut()} /></div>
              : null;
        })()}
        </div>
        {sail && <SailScene from={sail.from} to={sail.to} stage={birdStage} onToast={setToast} onDone={landed} />}
        {toast && <div className="li-toast" role="status">{toast}</div>}
        {masteredEl}
        {cpEl}
        {learnEl}
        <div
          ref={mapLayerRef}
          className={`absolute inset-0${zoom?.phase === "in" || covered ? " li-covered" : ""}`}
          style={zoom?.phase === "in" ? { visibility: "hidden" } : undefined}
          inert={!!zoom || undefined}
          aria-hidden={zoom ? true : undefined}
        >
        {/* the three regions side by side; the camera jumps while the clouds are closed */}
        <div className="absolute inset-0" style={{ transform: `translateX(${-SUBJECT_ORDER.indexOf(current) * STAGE_W}px)`, width: STAGE_W * 3 }}>
          {SUBJECT_ORDER.map((s) => (
            <RegionStrip
              key={s}
              s={s}
              current={s === current}
              places={map.regions[s].places}
              dusk={s === "maths" && map.home === "done"}
              leg={s === "maths" ? leg : 0}
              legMoving={s === "maths" && legMoving}
              spot={map.regions[s].hornbill}
              birdStage={birdStage}
              restHidden={restHidden === "all" || restHidden === s}
              mood={mood}
              label={s === current ? birdLabel : undefined}
              mixed={s === "maths" ? mixedMarks : undefined}
              onTap={onTapStable}
              onHover={onHoverStable}
              restRef={setRestRef}
            />
          ))}
        </div>

        <div ref={shadowRef} className="li-shadow" hidden />
        <div ref={dustRef} className="li-dust" hidden><i /><i /><i /></div>

        <JourneyCard hud={hud} fade={cardFade} onAction={act} />
        <UpNextCard next={region.upNext} fade={cardFade} stage={birdStage} onAction={act} />

        {current === "maths" && !busy && (
          leg === 0
            ? <button type="button" className="li-legbtn right-3" onClick={() => goLeg(1)}>Level 2 ›</button>
            : <button type="button" className="li-legbtn left-3" onClick={() => goLeg(0)}>‹ Level 1</button>
        )}
        {tip && <MapTip text={tip.text} x={tip.x} y={tip.y} />}
        {popup && <MapPopup place={popup.place} at={popup.at} onClose={() => setPopup(null)} onAction={act} />}
        {bubble && <HornbillBubble text={bubble} x={bubbleAt.x} y={bubbleAt.y} />}

        {clouds && <CloudLayer phase={clouds.phase} direction={clouds.dir} />}
        {/* its stage, direction and visibility are set on the element during a switch (fly / endFlight) */}
        <FlyingHornbill ref={flyRef} turnRef={turnRef} stage={birdStage} flight="cruise" left={false} hidden />

        <SubjectTabs current={selected} progress={progress} onPick={(s) => void switchTo(s)} disabled={busy} />
        </div>
      </div>
    </div>
  );
}
