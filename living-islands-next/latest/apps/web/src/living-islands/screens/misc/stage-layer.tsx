"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { CompactStyles, useCompact } from "../../components/compact";
import { useDevice } from "../../lib/viewport";
import { FONT_TITLE } from "../../components/game-ui";

/* ------------------------------------------------------------------------------------------------
 * A full-screen layer inside the 1280 x 800 stage, drawn with Tailwind (it used to load the prototype's pages.css).
 * `layer` is the prototype's layer id; it sets the layer's background, font and layout:
 *   pageL  the page gradient (empty, loading and error states)
 *   obL    the first visit cream (signed out)
 *   parL   the parent's view: a reviewer bar row, then the stage
 *   intL   the interest page in the reviewer frame (preview/interest-preview.tsx): the same
 *   intPage the interest page on its own, full screen (InterestPage, audit F-067): one row, no reviewer bar
 *   brandL the brand options: bar, options, note
 * Focus rings: the layers only set the ring width and offset; the colour comes from the design system (FOCUS, the
 * ink ring, or FOCUS_DARK on dark bands), so it passes contrast on cream, sea and sand (fix F-002, 2 Dec 2026).
 * Also the reviewer frame the parent's view, the interest page and the brand options share (the dark bar on top,
 * the phone or computer frame, the notes beside the phone and the toast). Keyframes: screens/parent/parent-anim.css.
 * ---------------------------------------------------------------------------------------------- */

export type LayerId = "pageL" | "obL" | "parL" | "intL" | "intPage" | "brandL";

/* 25 Dec 2026 look check: grid-cols-[minmax(0,1fr)] keeps wide content (price cards, tables) from pushing the
 * layer past a phone screen; without it the grid column grew to the content's width and the right side was cut off. */
const LAYER: Record<LayerId, string> = {
  pageL: "overflow-hidden bg-[linear-gradient(#d9f2ec,#fffaf0_62%)]",
  obL: "z-[60] bg-[#fffaf0] font-ns font-bold text-[#0f3d40]",
  parL: "z-[70] grid grid-cols-[minmax(0,1fr)] grid-rows-[56px_1fr] bg-[#e9e1cf] font-ns font-semibold text-[#0f3d40] [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2",
  intL: "z-[72] grid grid-cols-[minmax(0,1fr)] grid-rows-[56px_1fr] bg-[#e9e1cf] font-ns font-semibold text-[#0f3d40] [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2",
  /* the same as intL in the full-screen view (.li-final), so the real page looks exactly like the preview's Full screen */
  intPage: "z-[72] grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] bg-[#e9e1cf] font-ns font-semibold text-[#0f3d40] [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2",
  brandL: "z-[74] grid grid-cols-[minmax(0,1fr)] grid-rows-[56px_1fr_auto] bg-[#f4eedf] font-ns font-semibold text-[#0f3d40]",
};

/** The prototype's 1280 x 800 app screen (its .app): font, colour, clipping. */
export const APP = "absolute left-0 top-0 h-[800px] w-[1280px] overflow-hidden font-ns font-bold text-[#0f3d40] [contain:layout_paint]";
export const TITLE_F = FONT_TITLE;

/** true when the layer sits inside another page's <main> (the preview's app box). A page drawn in the layer then
 *  leaves out its own main landmark, so screen readers never hear two (fix F-082). Standalone (the landing build or
 *  William's route) there is no outer main, and the page keeps its own. */
const InMainContext = createContext(false);
export function useInsideMain(): boolean { return useContext(InMainContext); }

export function StageLayer({ layer, label, z = 60, lang, className = "", children }: {
  layer: LayerId;
  label: string;
  z?: number;
  lang?: string;
  className?: string;
  children: ReactNode;
}) {
  const device = useDevice();
  const box = useRef<HTMLElement>(null);
  const [inMain, setInMain] = useState(false);
  useEffect(() => {
    /* checked after mount and again on the next frame (a lazy layer can be attached to the page a moment later) */
    const check = () => setInMain(!!box.current?.parentElement?.closest("main"));
    check(); const f = requestAnimationFrame(check);
    return () => cancelAnimationFrame(f);
  }, [device]);
  /* phone and tablet: the layer fills the app box instead of the 1280 x 800 stage */
  if (device !== "desktop") return (
    <div className="absolute inset-0 overflow-hidden" style={{ zIndex: z }}>
      <section ref={box} className={`absolute inset-0 ${LAYER[layer]} ${className}`.trim()} aria-label={label} lang={lang} data-compact={device}><InMainContext.Provider value={inMain}>{children}</InMainContext.Provider><CompactStyles /></section>
    </div>
  );
  return (
    <div className="absolute inset-0" style={{ zIndex: z }}>
      <div className={APP}>
        <section ref={box} className={`absolute inset-0 ${LAYER[layer]} ${className}`.trim()} aria-label={label} lang={lang}><InMainContext.Provider value={inMain}>{children}</InMainContext.Provider></section>
      </div>
    </div>
  );
}

/** The prototype's flameSvg(lit, size): the streak flame. */
export function Flame({ lit = true, size }: { lit?: boolean; size: number }) {
  return (
    <svg viewBox="-30 -36 60 72" width={size} height={Math.round(size * 1.2 * 10) / 10} aria-hidden="true">
      <g className={lit ? "origin-[50%_100%] animate-[li-pvflicker_1.6s_ease-in-out_infinite] [transform-box:fill-box] motion-reduce:animate-none" : ""}>
        <path d="M0 -32 C 16 -14 22 -2 20 10 C 18 26 8 34 0 34 C -13 34 -22 24 -20 10 C -18 0 -10 -4 -8 -16 C -3 -8 1 -6 3 -4 C 6 -14 3 -24 0 -32Z" fill={lit ? "#f2a93b" : "#e2dccd"} stroke="#0a2a2c" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M0 2 C 7 10 9 16 8 22 C 6 30 -6 30 -8 22 C -9 16 -4 12 0 2Z" fill={lit ? "#ffd98a" : "#f3efe4"} />
      </g>
    </svg>
  );
}


/* ---------------- the reviewer frame (prototype .pvbar, .pvstage, .pvphone, .pvwin ...) ---------------- */

/** The dark reviewer bar on top. */
/** Full screen "final product" view (preview only): the reviewer bars, notes, fake address bars and window frames are
 *  hidden by CSS (.li-final .li-pv-chrome), and pages open in their computer layout on a laptop. */
export const FinalContext = createContext(false);
/** The device a reviewer frame starts on: the computer layout in the final view, else the screen's own default. */
export function useInitialDev<T extends string>(def: T): T | "desk" { return useContext(FinalContext) ? "desk" : def; }

export const PV_BAR = "li-pv-chrome flex items-center gap-[10px] bg-[#0f3d40] px-4 text-[#fffaf0]";

/** The bar's title and one-line description. */
export function PvTitle({ title, sub }: { title: string; sub: string }) {
  return <div className="mr-auto flex flex-col leading-[1.2]"><b className="text-[15px] font-black">{title}</b><span className="text-[12px] text-[#9bdccf]">{sub}</span></div>;
}

/** A segmented switch in the bar (screen, device, language ...). */
export function PvSeg<T extends string>({ cur, opts, label, disabled, onPick }: { cur: T; opts: [T, string][]; label: string; disabled?: boolean; onPick: (v: T) => void }) {
  return (
    <span className="inline-flex gap-[2px] rounded-[10px] bg-white/10 p-[3px]" role="group" aria-label={label}>
      {opts.map(([v, txt]) => (
        <button key={v} type="button" aria-pressed={cur === v} disabled={disabled} onClick={() => onPick(v)}
          className="cursor-pointer whitespace-nowrap rounded-[8px] bg-transparent px-[10px] py-[6px] text-[13px] font-extrabold text-[#d8efe9] disabled:cursor-default disabled:opacity-35 aria-pressed:bg-[#fffaf0] aria-pressed:text-[#0f3d40]">{txt}</button>
      ))}
    </span>
  );
}

export const PV_CLOSE = "cursor-pointer rounded-[10px] border-2 border-white/35 bg-transparent px-3 py-[6px] text-[13px] font-black text-[#fffaf0]";

/** The stage under the bar. `desk` adds the marker class the screens' `in-[.pv-desk]:` and `in-[.in-desk]:` variants
 *  look for (prototype .pv-desk, .in-desk). */
export function pvStage(dev: "phone" | "desk", extra = ""): string {
  return `relative min-h-0 ${dev === "phone" ? "pv-phone flex items-center justify-center gap-14" : "pv-desk"} ${extra}`.trim();
}

/** The phone frame. */
export const PV_PHONE = "relative flex h-[712px] w-[390px] flex-col overflow-hidden rounded-[44px] border-[10px] border-ns-dark bg-[#fffaf0] shadow-[0_18px_40px_rgba(10,42,44,.18)]";
/** The computer window. */
export const PV_WIN = "li-pv-win absolute inset-x-9 inset-y-[14px] flex flex-col overflow-hidden rounded-[16px] border-2 border-ns-dark bg-[#fffaf0] shadow-[0_14px_34px_rgba(10,42,44,.14)]";
/** The scrolling page inside the frame. */
export const PV_SCROLL = "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]";

/** The address bar: above the page on the phone, inside the window's title bar on the computer. */
export function PvUrl({ inChrome, left, children }: { inChrome?: boolean; left?: boolean; children: ReactNode }) {
  const cls = inChrome
    ? "li-pv-chrome ml-3 flex flex-1 items-center justify-start gap-[6px] rounded-[8px] bg-[#fffaf0] px-3 py-[5px] text-[13px] font-bold text-[#4e6667]"
    : `li-pv-chrome flex items-center ${left ? "justify-start" : "justify-center"} gap-[6px] bg-[#f1e9d6] px-3 py-2 text-[13px] font-bold text-[#4e6667]`;
  return <div className={cls}>{children}</div>;
}

/** The window's title bar: three dots and the address. */
export function PvChrome({ children }: { children: ReactNode }) {
  const dot = "h-[11px] w-[11px] rounded-full bg-[#d8ccb2]";
  return <div className="li-pv-chrome flex items-center gap-[7px] border-b border-[#e2d5b8] bg-[#f1e9d6] px-3 py-2"><i className={dot} /><i className={dot} /><i className={dot} />{children}</div>;
}

/** The notes for reviewers beside the phone. */
export function PvNotes({ title, items }: { title: string; items: string[] }) {
  return (
    <aside className="li-pv-chrome flex w-[380px] flex-col gap-2">
      <span>For reviewers</span>
      {/* F-102 (2 Dec 2026): reviewer chrome is Figtree 700, not the game title font */}
      <h2 className="m-0 font-ns text-[24px] font-bold leading-[1.2] tracking-[-0.01em] text-balance">{title}</h2>
      <ul className="mt-[6px] mb-0 flex flex-col gap-2 pl-[18px] text-[15px] leading-[1.45] text-[#23484a]">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </aside>
  );
}

/** The toast at the bottom of the stage. The pill keeps its last words while it fades out, so it never shrinks to an
 *  empty pill (fix F-040): in over 200 ms with a strong ease-out, out faster (150 ms), opacity plus a 12 px slide.
 *  Screen readers hear the live text only (the sr-only span); the pill itself is hidden from them. */
export function PvToast({ text }: { text: string }) {
  const [last, setLast] = useState(text);
  if (text && text !== last) setLast(text);
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">{text}</div>
      <div aria-hidden="true"
        className={`pointer-events-none absolute bottom-[26px] left-1/2 max-w-[520px] rounded-[12px] bg-[#0f3d40] px-4 py-[10px] text-center text-[14px] font-extrabold text-[#fffaf0] motion-reduce:transition-none ${text
          ? "visible opacity-100 [transform:translate(-50%,0)] starting:opacity-0 starting:[transform:translate(-50%,12px)] [transition:opacity_200ms_cubic-bezier(.23,1,.32,1),transform_200ms_cubic-bezier(.23,1,.32,1)]"
          : `opacity-0 [transform:translate(-50%,12px)] [transition:opacity_150ms_ease-in,transform_150ms_ease-in,visibility_0s_linear_150ms] ${last ? "invisible" : "hidden"}`}`}>{last}</div>
    </>
  );
}

/* ---------------- phone and tablet (phase 19) ----------------
 * On a real phone or tablet the reviewer frame goes: no fake phone or computer frame and no notes column. The page
 * shows full size with the phone layout (the pv-phone marker), under a slim bar with the title and Close. The
 * reviewer switches and notes fold into one small "For reviewers" disclosure. */

/** true on phone and tablet (the reviewer frame is dropped). */
export const usePvCompact = useCompact;

export function PvCompact({ title, close, controls, notes, url, sheet, toast, scroller, children }: {
  title: string;
  close: ReactNode;
  /** the reviewer switches (PvSeg ...) */
  controls?: ReactNode;
  notes?: { title: string; items: string[] };
  /** the address bar above the page */
  url?: ReactNode;
  sheet?: ReactNode;
  toast?: ReactNode;
  scroller?: React.Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <>
      <div className="li-pv-chrome flex items-center gap-2 bg-[#0f3d40] px-3 text-[#fffaf0] [&_button]:min-h-11">
        <b className="mr-auto truncate text-[15px] font-black">{title}</b>
        {close}
      </div>
      <div className="flex min-h-0 flex-col">
        {(controls || notes) && (
          <details className="li-pv-chrome flex-none border-b border-[#d9caa8] bg-[#f1e9d6] px-3 text-[14px] text-[#23484a]">
            <summary className="flex min-h-11 cursor-pointer items-center font-extrabold text-[#0f3d40]">For reviewers</summary>
            <div className="flex flex-col gap-2 pb-3">
              {controls && <div className="flex flex-wrap gap-2 rounded-[12px] bg-[#0f3d40] p-2 [&>span]:flex-wrap [&_button]:min-h-10">{controls}</div>}
              {notes && <><b className="text-[15px] text-[#0f3d40]">{notes.title}</b><ul className="m-0 flex flex-col gap-1 pl-[18px] leading-[1.45]">{notes.items.map((x) => <li key={x}>{x}</li>)}</ul></>}
            </div>
          </details>
        )}
        <div className="pv-phone relative flex min-h-0 flex-1 flex-col bg-[#fffaf0]">
          {url}
          <div className={PV_SCROLL} ref={scroller}>{children}</div>
          {sheet}
          {toast}
        </div>
      </div>
    </>
  );
}
