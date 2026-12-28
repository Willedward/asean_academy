"use client";

import { useEffect, useRef } from "react";

import type { MapPlace, Rect } from "../types";
import { KbButton } from "./region-cards";
import { MODULE_NICKNAME } from "../lib/english-index";
import { GatReviewNote } from "./gat-review-note";
import { useLiveData } from "../api/live-data";

/* ------------------------------------------------------------------------------------------------
 * The map's tap targets and what they open (prototype v25.28: rgPopInner, mhit, mtip, mbubble).
 * Hotspots are invisible buttons laid over the region art. Most open a small card (MapPopup);
 * maths islands show a name tip on hover and go straight to the island (zoom comes in a later phase).
 * ---------------------------------------------------------------------------------------------- */

/** What a screen reader hears, and what the hover tip on a maths island says. */
export function placeLabel(p: MapPlace): string {
  switch (p.kind) {
    case "island": {
      const i = p.island;
      if (i.state === "done") return `Island ${i.n} · ${i.title} · Learned`;
      if (i.state === "current") return `Island ${i.n} · ${i.title} · lesson ${(i.lessonsDone ?? 0) + 1} of ${i.lessons.length} next`;
      return `Island ${i.n} · ${i.title} · ${i.lessons.length} lesson${i.lessons.length === 1 ? "" : "s"}, locked`;
    }
    case "finale": return p.locked ? "Singapore harbour, locked" : "Singapore harbour";
    case "module": return `Module ${p.module.code}: ${p.module.title}${p.module.soon ? ", coming soon" : ""}`;
    case "chest": return "Word chest";
    case "board": return "Harbour board";
    case "islet": return `Islet ${p.n}: ${p.rule.name}`;
    case "lighthouse": return "Lighthouse: mock tests";
    case "tidepools": return "Tide pools: Today's 5";
  }
}

/** Invisible buttons over the art. `offsetX` shifts strip units into stage units (maths Level 2). */
export function MapHotspots({
  places,
  onTap,
  onHover,
}: {
  places: MapPlace[];
  onTap: (p: MapPlace, el: HTMLElement) => void;
  onHover?: (p: MapPlace | null) => void;
}) {
  return (
    <>
      {places.map((p, i) => {
        const locked = (p.kind === "island" && p.island.state === "locked") || (p.kind === "finale" && p.locked);
        return (
          <button
            key={i}
            type="button"
            data-place={p.kind}
            className={`li-hit${locked ? " is-locked" : ""}`}
            style={{ left: p.hit.x, top: p.hit.y, width: p.hit.w, height: p.hit.h }}
            aria-label={placeLabel(p)}
            onClick={(e) => onTap(p, e.currentTarget)}
            onPointerEnter={() => onHover?.(p)}
            onPointerLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(p)}
            onBlur={() => onHover?.(null)}
          />
        );
      })}
    </>
  );
}

/** Where a popup sits for a tap area (stage units): under it, kept on screen, same rule as the prototype. */
export function popupPosition(p: MapPlace, hit: Rect): { x: number; y: number } {
  const x = Math.min(1280 - 300, Math.max(20, hit.x + hit.w / 2 - 140));
  const y = Math.min(800 - 230, Math.max(90, hit.y + hit.h - 10));
  if (p.kind === "chest" || p.kind === "board") return { x: Math.min(x, 900), y: 430 };
  return { x, y };
}

const eye = "text-[12px] font-black uppercase tracking-[0.08em] text-ns-muted";
const h3 = "m-0 pr-5 li-title font-ns text-[22px] font-bold leading-[1.15] text-ns-ink";
const small = "m-0 text-[13px] leading-[1.4] text-ns-muted";

/** What a place's card says (also the phone map's bottom sheet, screens/phone-map.tsx). */
export function PopupBody({ p, act }: { p: MapPlace; act: (target: string) => void }) {
  /* in the app the Lighthouse opens the GAT tests the server has (shorter than the real paper for now), so it must
     not promise a 60-minute, 100-question mock */
  const live = useLiveData();
  switch (p.kind) {
    case "islet":
      return (
        <>
          <span className={eye}>Islet {p.n}{p.rule.tag ? ` · ${p.rule.tag}` : ""}</span>
          <h3 className={h3}>{p.rule.name}</h3>
          <p className={small}>{p.rule.short}</p>
          <GatReviewNote tag className="self-start" />
          <div className="flex flex-wrap gap-2">
            <KbButton small onClick={() => act(`gat-lesson:${p.rule.id}`)}>Learn</KbButton>
            <KbButton small ghost onClick={() => act(`gat-drill:${p.rule.id}`)}>Drill 8</KbButton>
          </div>
        </>
      );
    case "lighthouse":
      return (
        <>
          <span className={eye}>Lighthouse</span>
          <h3 className={h3}>Mock tests</h3>
          <p className={small}>{live
            ? "Timed tests with no hints, and results at the end. Recent candidates say the real paper is 100 questions in 60 minutes."
            : "Like the real paper: 100 questions in 60 minutes, 5 parts."}</p>
          <GatReviewNote tag className="self-start" />
          <div className="flex flex-wrap gap-2">
            <KbButton small onClick={() => act("gat-mock:2024")}>{live ? "Open the timed tests" : "Start a mock · 60 min"}</KbButton>
          </div>
        </>
      );
    case "module": {
      const m = p.module;
      const status = m.soon ? " · coming soon: still being reviewed" : m.state === "done" ? " · Learned" : m.state === "current" ? ` · you are on lesson ${m.onLesson ?? 1}` : " · you can open any lesson";
      return (
        <>
          <span className={eye}>{m.code} · Stage {m.stage}</span>
          <h3 className={h3}>{m.title}</h3>
          {MODULE_NICKNAME[m.code] && <span className="text-[13px] font-extrabold italic text-[#8f3b23]">“{MODULE_NICKNAME[m.code]}”</span>}
          <p className={small}>{m.lessons} lesson{m.lessons === 1 ? "" : "s"}{status}</p>
          {!m.soon && (
            <div className="flex flex-wrap gap-2">
              <KbButton small onClick={() => act(`english-lesson:${m.code}`)}>{m.state === "current" ? "Continue" : m.state === "done" ? "Review" : "Open"}</KbButton>
            </div>
          )}
        </>
      );
    }
    case "chest":
      return (
        <>
          <span className={eye}>Word chest</span>
          <h3 className={h3}>Your words</h3>
          <p className={small}>{p.wordsMet} words met · <b>{p.wordsDue} ready to review</b>. A quick review brings them back in new sentences.</p>
          <div className="flex flex-wrap gap-2">
            <KbButton small onClick={() => act("words-review")}>Review {p.wordsDue} words · 6 min</KbButton>
            <KbButton small ghost onClick={() => act("words")}>Open the chest</KbButton>
          </div>
        </>
      );
    case "board": {
      const done = p.tasks.filter((t) => t.done).length;
      return (
        <>
          <span className={eye}>Harbour board · this week</span>
          <h3 className={h3}>{done} of {p.tasks.length} done</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px] text-ns-ink">
            {p.tasks.map((t) => (
              <li key={t.label} className="flex items-center gap-2">
                <i aria-hidden className={`inline-block size-3 shrink-0 rounded-[4px] border-2 border-ns-dark ${t.done ? "bg-[#2fb5a5]" : "bg-white"}`} />
                <span>{t.label}</span>
                <span className="sr-only">{t.done ? "(done)" : "(to do)"}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2"><KbButton small onClick={() => act("board")}>Open the board</KbButton></div>
        </>
      );
    }
    default:
      return null;
  }
}

/** The small card a tap opens. Closes with ×, Escape, or a tap anywhere else on the map. */
export function MapPopup({
  place,
  at,
  onClose,
  onAction,
}: {
  place: MapPlace;
  at: { x: number; y: number };
  onClose: () => void;
  onAction: (target: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    /* a tap anywhere outside the card closes it (a tap on another place then opens that one) */
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", down, true);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("pointerdown", down, true); };
  }, [place, onClose]);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={placeLabel(place)}
      tabIndex={-1}
      className="li-pop absolute z-[8] flex w-[280px] flex-col gap-1.5 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3 outline-none"
      style={{ left: at.x, top: at.y }}
    >
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-2 top-1.5 border-0 bg-transparent text-xl leading-none text-ns-ink">×</button>
      <PopupBody p={place} act={(t) => { onClose(); onAction(t); }} />
    </div>
  );
}

/** Dark name tip over a maths island (hover or keyboard focus). */
export function MapTip({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <div role="presentation" className="li-tip pointer-events-none absolute z-[7] max-w-[380px] rounded-[10px] bg-ns-ink px-2.5 py-1.5 text-center text-sm font-extrabold leading-[1.3] text-[#fffaf0]" style={{ left: x, top: y }}>
      {text}
    </div>
  );
}

/** The hornbill's speech bubble ("Island 4 is still in the mist…"). */
export function HornbillBubble({ text, x, y }: { text: string; x: number; y: number }) {
  return (
    <div role="status" className="li-bubble pointer-events-none absolute z-[8] w-[270px] rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-3.5 py-2.5 text-[15px] font-extrabold text-ns-ink" style={{ left: x, top: y }}>
      {text}
    </div>
  );
}
