"use client";
import { MixedPathNode, useMixedMarks } from "../components/mixed-island";

import { ClipboardList, Package, Timer, Waves } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

import { standingHornbillMarkup, type Stage } from "../art/hornbill-art";
import { ENGLISH_STOP_ART, GAT_ISLET_ART, MATHS_ISLAND_ART, OUTLINE as D, PAL as C, SINGAPORE_ART } from "../art/region-art";
import { PopupBody, placeLabel } from "../components/map-places";
import { Sheet } from "../components/sheet";
import { AfterThis, PlanQuickLink } from "../components/region-cards";
import { GOLD_BTN } from "../components/game-ui";
import { ThinBar, WeekIslands, useWeek } from "../components/calm-app/calm-ui";
import { SubjectTabs } from "../components/subject-tabs";
import { nodeSub, nodeTitle, phonePath, placeState, sideAt, type PathNode } from "../lib/phone-path";
import { useDevice, useLite } from "../lib/viewport";
import { WORLD_LOOK } from "../lib/look";
import { ENGLISH_STOP_BODY, GAT_ISLET_BODY, MATHS_ISLAND_BODY } from "../art/world-look";
import type { MapPlace, MapState, RegionHud, Subject } from "../types";

/* ------------------------------------------------------------------------------------------------
 * The map on phones and tablets (phase 19). The laptop map is a 1280 x 800 picture; a portrait screen gets a vertical
 * sea path instead (lib/phone-path.ts decides the order): the subject switch stays on top, today's plan and the
 * journey card come first, then the places one under another on a winding route, with the hornbill standing on the
 * place you are on. Up next is a sheet stuck to the bottom. A tap goes through the same tap() and act() as the
 * laptop map (subject-map.tsx), so every place and button opens the same thing. Small cards (harbour stops, islets,
 * word chest ...) open as a bottom sheet with the same contents as the laptop's pop-up.
 * Lite mode: no bobbing, pulsing or fading, and the path jumps to your place instead of scrolling there.
 * Audit fixes (2 Dec 2026, batch 3):
 *   G39    the journey card, Up next sheet, extra cards, bubble and place sheet use the calm card of the laptop map
 *          (white, 20px corners, a thin ink outline, one soft float shadow; Fraunces region title, Figtree text), and
 *          the journey card gets the compact week row, as on laptop. The map drawing keeps its comic outlines.
 *   F-054  the progress bar is the calm ThinBar (mint on #ece9e0, named "Progress to ...", value text "15%").
 *   F-053  every place button's name starts with the words it shows. F-058: the session counter reads "Today: 1 of 2
 *          lessons", so it is not mistaken for "Lesson 4 of 6". F-060: the main button is sentence case ("Continue").
 * ---------------------------------------------------------------------------------------------- */

/** G39: the laptop map's calm HUD card (components/region-cards.tsx), in the flow of the phone path. */
const CALM_CARD = "rounded-[1.25rem] border-[1.5px] border-[#0f3d40]/70 bg-white shadow-[0_12px_32px_rgba(15,61,64,.12)] [font-family:var(--font-figtree,Figtree),system-ui,sans-serif]";
const DISPLAY_T: React.CSSProperties = { fontFamily: "var(--font-display, Fraunces, Georgia, serif)", fontWeight: 560, letterSpacing: "-0.02em" };
/** F-060: the map's one gold game button keeps its lip (it is on the map), in sentence case. */
function MapButton({ children, ghost, onClick }: { children: ReactNode; ghost?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`min-h-[44px] self-start rounded-[16px] px-[18px] py-[9px] text-[15px] font-extrabold text-ns-ink focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-ns-ink transition-transform duration-100 active:not-disabled:translate-y-[2px] motion-reduce:transition-none ${ghost ? "border-[1.5px] border-b-[3px] border-[#d6d2c6] bg-white" : GOLD_BTN.md}`}>
      {children}
    </button>
  );
}
/** F-053: the spoken name starts with the visible title and line, then the full description. */
const nameOf = (p: MapPlace) => { const t = nodeTitle(p), sub = nodeSub(p), full = placeLabel(p); return `${t}${sub ? `, ${sub}` : ""}${full.includes(t) && full.length <= t.length + 2 ? "" : `. ${full}`}`; };

const SEA: Record<Subject, string> = { maths: "#a8e0d7", english: "#7cc4dc", patterns: "#8fd6cf" };
/* phase 35: the Focus look's sea chart uses a slightly deeper sea (same values as look-world.css) */
const SEA_FOCUS: Record<Subject, string> = { maths: "#93d0c6", english: "#6cb6cf", patterns: "#7cc9c1" };
const html = (s: string) => ({ __html: s });

/** The drawing of one place, cut out of its region picture. `i` is its index in region.places, which is also the
 *  index of its drawing (map-builder.ts builds the places in art order). */
function placeArt(p: MapPlace, i: number): { viewBox: string; body: string } | null {
  switch (p.kind) {
    case "island": {
      const a = MATHS_ISLAND_ART[i]!;
      return { viewBox: `${a.cx - 105} ${a.cy - 100} 210 165`, body: MATHS_ISLAND_BODY[i]! };
    }
    case "finale": return { viewBox: `${SINGAPORE_ART.x - 120} ${SINGAPORE_ART.y - 150} 250 196`, body: SINGAPORE_ART.body };
    case "module": {
      const a = ENGLISH_STOP_ART[i]!;
      return { viewBox: `${a.p[0] - 84} ${a.p[1] - 92} 168 121`, body: ENGLISH_STOP_BODY[i]! };
    }
    case "islet": {
      const a = GAT_ISLET_ART[i]!;
      return { viewBox: `${a.p[0] - 82} ${a.p[1] - 88} 164 118`, body: GAT_ISLET_BODY[i]! };
    }
    default: return null;
  }
}

function Badge({ state, n }: { state: ReturnType<typeof placeState>; n?: string }) {
  const top = state === "done" ? C.teal : state === "current" ? C.gold : state === "open" ? C.cream : C.lock;
  return (
    <svg viewBox="-24 -24 48 54" width={36} height={40} aria-hidden className="li-badge-svg overflow-visible">
      {state === "current" && <circle className="li-ph-pulse" cx={0} cy={0} r={22} fill="none" stroke={C.gold} strokeWidth={5} />}
      <circle className="li-lip" cx={0} cy={5} r={20} fill="#0a2a2c" opacity={0.25} />
      <circle cx={0} cy={0} r={20} fill={top} stroke={D} strokeWidth={3} />
      {state === "done"
        ? <path d="M-8 0 L -2 6 L 9 -6" stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : state === "locked" && n === undefined
          ? <g transform="translate(0 1)"><rect x={-7} y={-3} width={14} height={11} rx={2} fill={C.cream} stroke={D} strokeWidth={2} /><path d="M-4 -3 v-4 a4 4 0 0 1 8 0 v4" fill="none" stroke={D} strokeWidth={2} /></g>
          : <text x={0} y={7} fontSize={n && n.length > 2 ? 14 : 18} fontFamily="Fredoka, sans-serif" fontWeight={600} fill={state === "locked" ? "#4e6667" : C.ink} textAnchor="middle">{n}</text>}
      {/* A-15: a small padlock on a numbered locked badge, so locked is not shown by grey alone */}
      {state === "locked" && n !== undefined && <g transform="translate(15 13)"><path d="M-4 -1 v-3.5 a4 4 0 0 1 8 0 v3.5" fill="none" stroke={D} strokeWidth={2} /><rect x={-6} y={-1.5} width={12} height={10} rx={2} fill={C.cream} stroke={D} strokeWidth={2} /></g>}
    </svg>
  );
}

/** The hornbill standing on its place (bobs gently, unless Lite mode or reduced motion). */
function PathHornbill({ stage, asleep, size }: { stage: Stage; asleep: boolean; size: number }) {
  return (
    <span className="li-rest pointer-events-none" style={{ position: "absolute", width: size, height: size * 1.05 }} aria-hidden>
      <svg viewBox="0 0 200 210" width={size} height={size * 1.05} style={{ overflow: "visible" }} dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, asleep ? "sleep" : "happy"))} />
      {asleep && <b className="li-zz absolute -top-2 right-0 text-[18px] font-black text-ns-ink">z</b>}
    </span>
  );
}

/* one place on the path, px: the island, its badge and its label, plus a clear gap before the next island, so each
 * label reads as belonging to the island right above it (critique 8 Nov 2026) */
const rowFor = (wide: boolean) => (wide ? 248 : 214);

function PathNodeButton({ node, stage, asleep, wide, onTap, nodeRef }: { node: PathNode; stage: Stage; asleep: boolean; wide: boolean; onTap: (p: MapPlace) => void; nodeRef?: (el: HTMLButtonElement | null) => void }) {
  const p = node.place, art = placeArt(p, node.index), st = placeState(p), w = wide ? 190 : 150;
  const n = p.kind === "island" ? String(p.island.n) : p.kind === "islet" ? String(p.n) : p.kind === "module" ? p.module.code : undefined;
  return (
    <button ref={nodeRef} type="button" onClick={() => onTap(p)} aria-label={nameOf(p)} data-place={p.kind} data-here={node.here || undefined}
      className="absolute top-0 flex -translate-x-1/2 flex-col items-center rounded-[24px] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"
      style={{ left: `${50 + node.side * 25}%`, width: w }}>
      <span className="relative block" style={{ width: w, height: w * 0.72 }}>
        {art && <svg viewBox={art.viewBox} width={w} height={w * 0.72} aria-hidden className={`li-place block${st === "locked" ? " is-lock" : ""}`} dangerouslySetInnerHTML={html(art.body)} />}
        {st === "locked" && (
          <svg viewBox="0 0 100 72" width={w} height={w * 0.72} aria-hidden className="li-mist absolute inset-0">
            <ellipse cx={34} cy={42} rx={30} ry={17} fill="#fff" opacity={0.85} /><ellipse cx={64} cy={38} rx={32} ry={19} fill="#fff" opacity={0.85} /><ellipse cx={50} cy={52} rx={44} ry={12} fill="#eef7f5" opacity={0.9} />
          </svg>
        )}
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2"><Badge state={st} n={n} /></span>
        {node.here && (
          <span className="absolute" style={{ left: w * (node.side > 0 ? 0.08 : 0.6), top: w * 0.72 * 0.5 - (wide ? 70 : 58) }}>
            <PathHornbill stage={stage} asleep={asleep} size={wide ? 70 : 58} />
          </span>
        )}
      </span>
      <span className={`mt-4 flex max-w-full flex-col items-center rounded-[12px] border-[3px] border-ns-dark px-2.5 py-1 text-center ${node.here ? "bg-[#f2a93b]" : st === "locked" ? "bg-[#f3efe4]" : "bg-[#fffaf0]"}`}>
        <b className={`line-clamp-2 text-[14px] leading-tight font-black ${st === "locked" ? "text-[#5d6b68]" : "text-ns-ink"}`}>{nodeTitle(p)}</b>
        <span className={`text-[13px] leading-tight font-bold ${node.here ? "text-ns-ink" : "text-[#4e6667]"}`}>{nodeSub(p)}</span>
      </span>
    </button>
  );
}

/** The winding route behind one section: gold up to the hornbill, white dashes after. */
function Route({ nodes, hereAt, row: ROW }: { nodes: PathNode[]; hereAt: number; row: number }) {
  const h = nodes.length * ROW, cy = (i: number) => i * ROW + 52, cx = (i: number) => 50 + nodes[i]!.side * 25;
  const seg = (i: number) => `M${cx(i)} ${cy(i)} C ${cx(i)} ${cy(i) + ROW / 2} ${cx(i + 1)} ${cy(i + 1) - ROW / 2} ${cx(i + 1)} ${cy(i + 1)}`;
  return (
    <svg className="pointer-events-none absolute inset-0" width="100%" height={h} viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" aria-hidden>
      {nodes.slice(0, -1).map((_, i) => {
        const done = i < hereAt;
        return <path key={i} className={done ? "li-route-done" : "li-route-ahead"} d={seg(i)} fill="none" vectorEffect="non-scaling-stroke" stroke={done ? C.gold : "#ffffff"} strokeWidth={done ? 7 : 5} strokeDasharray={done ? undefined : "2 12"} strokeLinecap="round" opacity={done ? 1 : 0.9} />;
      })}
    </svg>
  );
}

function ExtraCard({ place, onTap }: { place: MapPlace; onTap: (p: MapPlace) => void }) {
  const Icon = place.kind === "chest" ? Package : place.kind === "board" ? ClipboardList : place.kind === "lighthouse" ? Timer : Waves;
  return (
    <button type="button" onClick={() => onTap(place)} aria-label={nameOf(place)}
      className="flex min-h-[64px] items-center gap-2.5 rounded-[1.25rem] border-[1.5px] border-[#0f3d40]/70 bg-white px-3 py-2 text-left shadow-[0_6px_18px_rgba(15,61,64,.10)] [font-family:var(--font-figtree,Figtree),system-ui,sans-serif] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0">
      <span className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-[#e6f0ef] text-ns-ink"><Icon size={22} aria-hidden /></span>
      <span className="flex min-w-0 flex-col">
        <b className="text-[15px] leading-tight font-extrabold text-ns-ink">{nodeTitle(place)}</b>
        <span className="text-[13px] leading-tight font-semibold text-[#4e6667]">{nodeSub(place)}</span>
      </span>
    </button>
  );
}

function JourneyCardPhone({ hud, onAction }: { hud: RegionHud; onAction: (t: string) => void }) {
  /* G39: the laptop journey card's week row (today not done yet while on the map) */
  const week = useWeek(false);
  const pct = Math.round(hud.progress * 100);
  return (
    <section aria-label={hud.title} className={`${CALM_CARD} flex flex-col gap-1.5 px-4 py-3`}>
      <h2 className="m-0 text-[24px] leading-[1.1] text-ns-ink" style={DISPLAY_T}>{hud.title}</h2>
      <span className="text-[13px] font-bold text-[#4e6667]">{hud.eyebrow}</span>
      {/* F-054: a named bar, calm mint on the calm track */}
      <ThinBar value={hud.progress} label={`Progress to ${hud.title}: ${pct}%`} className="mt-1" />
      <span className="text-[13px] font-semibold text-[#4e6667]">{hud.line}</span>
      <WeekIslands days={week} compact className="mt-1 max-w-none! border-t border-[#e4e1d8] pt-2" />
      <div className="flex flex-wrap gap-x-4 [&>button]:min-h-[44px]">
        {hud.actions.map((a) => <PlanQuickLink key={a.label} label={a.label} target={a.target} onAction={onAction} />)}
      </div>
    </section>
  );
}

export function PhoneMap({ map, current, selected, tabProgress, hud, stage, asleep, header, onPick, onTap, onAction, popup, onClosePopup, bubble, busy }: {
  map: MapState;
  current: Subject;
  selected: Subject;
  tabProgress: Record<Subject, number>;
  hud: RegionHud;
  stage: Stage;
  asleep: boolean;
  /** Today's plan (from the app shell), shown at the top of the path. */
  header?: ReactNode;
  onPick: (s: Subject) => void;
  onTap: (p: MapPlace) => void;
  onAction: (target: string) => void;
  popup: MapPlace | null;
  onClosePopup: () => void;
  bubble: string | null;
  busy?: boolean;
}) {
  const device = useDevice(), lite = useLite(), wide = device === "tablet";
  const SEA_NOW = WORLD_LOOK === "focus" ? SEA_FOCUS : SEA; /* standardized: maps are Explorer */
  const region = map.regions[current], path = phonePath(region), next = region.upNext;
  const mixedMarks = useMixedMarks(map);
  const scroller = useRef<HTMLDivElement>(null);
  const hereRef = useRef<HTMLButtonElement | null>(null);
  const dusk = current === "maths" && map.home === "done";

  /* open on your place: the hornbill's island sits in the middle of the screen */
  useLayoutEffect(() => {
    const sc = scroller.current, el = hereRef.current;
    if (!sc) return;
    if (!el) { sc.scrollTo({ top: 0 }); return; }
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    /* QA T4-26: when the hornbill is already in view from the top (tablet), stay at the top, so the cards under the
     * subject tabs are not left half hidden behind them */
    const fits = top + el.offsetHeight <= sc.clientHeight - 16;
    let to = fits ? 0 : Math.max(0, top - sc.clientHeight * 0.4);
    /* and never stop with the top cards cut in half: go on to the first path heading, just under the tabs */
    const tabs = sc.firstElementChild as HTMLElement | null, first = sc.querySelector("section");
    if (to > 0 && tabs && first) {
      const head = first.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - tabs.offsetHeight;
      if (to < head) to = Math.min(head, Math.max(0, top - 24 - tabs.offsetHeight));
    }
    sc.scrollTo({ top: to, behavior: "auto" });
  }, [current, path.here]);

  /* the bottom sheet closes with Escape too */
  useEffect(() => {
    if (!popup) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClosePopup(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [popup, onClosePopup]);

  const max = "mx-auto w-full max-w-[720px]", ROW = rowFor(wide);
  return (
    <div className="li-phmap relative h-full w-full overflow-hidden rounded-[0px]" style={{ background: SEA_NOW[current] }} data-device={device}>
      <div ref={scroller} className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain" style={{ background: dusk ? "linear-gradient(#3b3f7a55, transparent 320px)" : undefined }}>
        {/* the subject switch stays on top while the path scrolls */}
        <div className="sticky top-0 z-[6] flex justify-center px-3 pt-2 pb-2" style={{ background: `linear-gradient(${SEA_NOW[current]} 70%, transparent)` }}>
          <SubjectTabs inline current={selected} progress={tabProgress} onPick={onPick} disabled={busy} />
        </div>
        <div key={current} className={`${max} flex flex-col gap-3 px-3 pb-[220px] ${lite ? "" : "animate-[li-fadein_.3s_ease-out]"}`}>
          {header}
          <JourneyCardPhone hud={hud} onAction={onAction} />
          {path.extras.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {path.extras.map((i) => <ExtraCard key={i} place={region.places[i]!} onTap={onTap} />)}
            </div>
          )}
          {path.here < 0 && (
            <div className="flex items-center gap-2 self-center rounded-[16px] bg-[#fffaf0]/80 px-3 py-1.5 text-[13px] font-extrabold text-ns-ink">
              <span className="relative block size-[44px]"><PathHornbill stage={stage} asleep={asleep} size={44} /></span>
              {current === "patterns" ? "Every lesson learned. Mocks are in the lighthouse." : "Your hornbill is here."}
            </div>
          )}
          {path.sections.map((s) => {
            const hereAt = s.nodes.findIndex((n) => n.here);
            const allDone = s.nodes.every((n) => placeState(n.place) === "done");
            /* the level's Mixed problems island, one more place at the end of its path */
            const mixed = current === "maths" ? mixedMarks.find((m) => m.year === (s.key === "l1" ? 1 : 2)) : undefined;
            return (
              <section key={s.key} aria-label={s.title} className="flex flex-col gap-2">
                {(path.sections.length > 1 || current !== "maths") && (
                  <h3 className="m-0 self-center rounded-full border-2 border-ns-dark bg-ns-dark px-3.5 py-1 text-[13px] font-black uppercase tracking-[0.06em] text-[#fffaf0]">{s.title}</h3>
                )}
                <div className="relative" style={{ height: (s.nodes.length + (mixed ? 1 : 0)) * ROW }}>
                  <Route row={ROW} nodes={s.nodes} hereAt={allDone ? s.nodes.length : hereAt < 0 ? (placeState(s.nodes[0]!.place) === "done" ? s.nodes.length : 0) : hereAt} />
                  {s.nodes.map((n, i) => (
                    <div key={n.index} className="absolute inset-x-0" style={{ top: i * ROW }}>
                      <PathNodeButton node={n} stage={stage} asleep={asleep} wide={wide} onTap={onTap} nodeRef={n.here ? (el) => { hereRef.current = el; } : undefined} />
                    </div>
                  ))}
                  {mixed && (
                    <div className="absolute inset-x-0" style={{ top: s.nodes.length * ROW }}>
                      <MixedPathNode mark={mixed} side={sideAt(s.nodes.length)} wide={wide} badge={Badge} />
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* the hornbill's speech bubble, above Up next */}
      {bubble && (
        <div role="status" className={`li-bubble absolute right-3 bottom-[196px] left-3 z-[8] mx-auto max-w-[720px] flex items-center gap-2 px-3 py-2 text-[15px] font-bold text-ns-ink ${CALM_CARD}`}>
          <svg viewBox="40 20 140 150" width={38} height={40} aria-hidden className="flex-none" dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, "happy"))} />
          <span>{bubble}</span>
        </div>
      )}

      {/* Up next: a sheet stuck to the bottom */}
      <section aria-label="Up next" data-tour="up-next" className="absolute inset-x-0 bottom-0 z-[7] px-2 pb-2">
        <div className={`${max} flex flex-col gap-0.5 px-3.5 pt-2 pb-2.5 ${CALM_CARD} shadow-[0_-6px_24px_rgba(15,61,64,.14)]`}>
          <h3 className="m-0 line-clamp-1 text-[18px] leading-[1.2] font-extrabold tracking-[-0.01em] text-ns-ink">{next.title}</h3>
          {/* F-058: "Today: 1 of 2 lessons" keeps its "Today:", so it is not read as the lesson counter in the line below */}
          <span className="flex items-baseline justify-between gap-2 text-[13px] font-bold text-[#4e6667]"><span className="truncate">{next.eyebrow}</span>{next.today && <span className="flex-none text-ns-ink">{next.today.label}</span>}</span>
          <span className="line-clamp-1 text-[13px] font-semibold text-[#4e6667]">{next.detail}</span>
          <div className="mt-1 flex flex-wrap items-center gap-2 [&>button]:min-h-[44px]">
            <svg viewBox="0 0 200 210" width={40} height={42} aria-hidden className="flex-none" style={{ overflow: "visible" }} dangerouslySetInnerHTML={html(standingHornbillMarkup(stage, asleep ? "sleep" : "happy"))} />
            <MapButton onClick={() => onAction(next.primary.target)}>{next.primary.label} ›</MapButton>
            {next.secondary && <MapButton ghost onClick={() => onAction(next.secondary!.target)}>{next.secondary.label}</MapButton>}
          </div>
          <div className="[&_button]:min-h-[44px]"><AfterThis items={next.after} onAction={onAction} /></div>
        </div>
      </section>

      {/* a place's card, as a bottom sheet */}
      {popup && (
        <Sheet key={placeLabel(popup)} label={placeLabel(popup)} onClose={onClosePopup} backdropClassName="absolute inset-0 z-[20] flex items-end bg-ns-dark/35"
          className={`${max} relative flex flex-col gap-2 rounded-t-[24px] border-[1.5px] border-b-0 border-[#0f3d40]/70 bg-white px-4 pt-4 pb-6 shadow-[0_-12px_32px_rgba(15,61,64,.12)] [font-family:var(--font-figtree,Figtree),system-ui,sans-serif] ${lite ? "" : "animate-[li-pin_.2s_ease-out]"} [&_button]:min-h-[44px] [&_li]:text-[14px] [&_p]:text-[14px] [&>span:first-of-type]:text-[13px]`}>
            <button type="button" aria-label="Close" onClick={onClosePopup} className="absolute top-1.5 right-1.5 size-11 border-0 bg-transparent text-[26px] leading-none text-ns-ink">×</button>
            <PopupBody p={popup} act={(t) => { onClosePopup(); onAction(t); }} />
        </Sheet>
      )}
    </div>
  );
}
