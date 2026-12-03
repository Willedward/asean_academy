"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { isCompact, useDevice } from "../lib/viewport";

/* ------------------------------------------------------------------------------------------------
 * Frame for the pages (Plan, Practise, Me ...): the prototype's 1280 x 800 app screen, scaled to the container,
 * with the page background (a teal-to-cream gradient) and the slide-in when a page opens. Styled with Tailwind;
 * the pages inside are Tailwind too. `layer` is kept from the prototype ("pageL" for Me, "pracL" for Practise):
 * both have the same background today.
 * Phone and tablet (useDevice, lib/viewport.ts): no scaling, the page fills the app box and scrolls.
 * ---------------------------------------------------------------------------------------------- */

/** The app (not the preview) on laptop: a page fills its whole panel. The 1280 x 800 layout is scaled to fit inside, so
 *  nothing is cut off on short or wide screens, and the page background covers what is left. */
export const FillPageContext = createContext(false);

/** A-12, A-19: every page has an h1 (a hidden one named after the page when the page draws none), and when the page
 *  was opened from the rail or the bottom tabs, focus moves from that tab to the page's h1. */
function usePageHeading(box: RefObject<HTMLDivElement | null>): boolean {
  const [needH1, setNeedH1] = useState(false);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const has = !!el.querySelector("h1:not([data-page-h1])");
    if (has === needH1) setNeedH1(!has);
  });
  useEffect(() => {
    const t = window.setTimeout(() => {
      const a = document.activeElement, el = box.current;
      if (!el || !a || !a.closest("nav[aria-label='Main']")) return;
      const h = el.querySelector<HTMLElement>("h1");
      if (!h) return;
      if (!h.hasAttribute("tabindex")) h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(t);
  }, [box]);
  return needH1;
}

/** Phase 35: `ui` says which layer the page belongs to (look.css): "study" for Plan, Practise, Me, Try again and the
 *  other pages where students read and track progress; "world" for the Group page's bridge art. */
export function PageFrame({ layer = "pageL", label, children, ui = "study" }: { layer?: "pageL" | "pracL"; label: string; children: ReactNode; ui?: "study" | "world" }) {
  const device = useDevice();
  const fill = useContext(FillPageContext);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const needH1 = usePageHeading(box);
  const h1 = needH1 ? <h1 data-page-h1 className="sr-only">{label}</h1> : null;
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setScale(stageScale(el.clientWidth, el.clientHeight, fill ? "contain" : "width"));
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [fill]);
  /* phone and tablet: no scaling; the page fills the app and scrolls (each page lays itself out with useDevice) */
  if (isCompact(device)) return (
    <div ref={box} className="relative h-full w-full overflow-y-auto overflow-x-hidden rounded-[20px] bg-[linear-gradient(#d9f2ec,#fffaf0_62%)] font-ns font-bold text-[#0f3d40]">
      <section data-layer={layer} data-ui={ui} data-device={device} className="relative min-h-full animate-[li-pin_.28s_ease-out] motion-reduce:animate-none" aria-label={label}>{h1}{children}</section>
    </div>
  );
  if (fill) return (
    <div ref={box} className="relative h-full w-full overflow-clip rounded-[20px] font-ns font-bold text-[#0f3d40]">
      <section data-layer={layer} data-ui={ui} className="absolute inset-0 overflow-hidden bg-[linear-gradient(#d9f2ec,#fffaf0_62%)] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none" aria-label={label}>
        <div className="absolute top-0 left-1/2" style={{ width: 1280, height: 800, marginLeft: -640 * scale, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{h1}{children}</div>
      </section>
    </div>
  );
  return (
    <div ref={box} className="relative w-full overflow-clip rounded-[20px]" style={{ aspectRatio: "1280 / 800" }}>
      <div className="absolute top-0 left-0" style={{ width: 1280, height: 800, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <div className="absolute top-0 left-0 h-[800px] w-[1280px] overflow-hidden bg-[#a8e0d7] font-ns font-bold text-[#0f3d40] [contain:layout_paint]">
          <section data-layer={layer} data-ui={ui} className="absolute inset-0 overflow-hidden bg-[linear-gradient(#d9f2ec,#fffaf0_62%)] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none" aria-label={label}>{h1}{children}</section>
        </div>
      </div>
    </div>
  );
}

/** How a 1280 x 800 stage fits a w x h box: "width" scales to the width (the box takes the stage's shape);
 *  "contain" scales so the whole stage fits inside the box, centred. */
export function stageScale(w: number, h: number, fit: "width" | "contain"): number {
  if (w <= 0) return 1;
  return fit === "contain" && h > 0 ? Math.min(w / 1280, h / 800) : w / 1280;
}

/** A plain 1280 x 800 box scaled to the container, for full-screen layers (GAT, parent view, states ...) that bring
 *  their own frame. `fit="contain"` (the app shell's layers, QA fix 4 Nov): the box fills its container at any size
 *  and the stage sits centred inside it, so a layer always covers the whole main area, even in a narrow panel. */
export function ScaledStage({ children, className, fit = "width", align = "center" }: { children: ReactNode; className?: string; fit?: "width" | "contain"; /** contain: where the stage sits when the box is taller than it */ align?: "center" | "top" }) {
  const device = useDevice();
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fitNow = () => setScale(stageScale(el.clientWidth, el.clientHeight, fit));
    fitNow();
    const ro = new ResizeObserver(fitNow); ro.observe(el);
    return () => ro.disconnect();
  }, [fit, device]);
  if (!isCompact(device) && fit === "contain") return (
    <div ref={box} className={`relative flex h-full w-full ${align === "top" ? "items-start" : "items-center"} justify-center overflow-hidden ${className ?? ""}`}>
      <div className="relative flex-none overflow-clip rounded-[20px]" style={{ width: 1280 * scale, height: 800 * scale }}>
        <div className="absolute left-0 top-0" style={{ width: 1280, height: 800, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div>
      </div>
    </div>
  );
  /* phone and tablet: a full-size box with no scaling; the layer inside lays itself out with useDevice */
  if (isCompact(device)) return (
    <div ref={box} data-device={device} className={`relative h-full w-full overflow-hidden rounded-[20px] ${className ?? ""}`}>{children}</div>
  );
  return (
    <div ref={box} className={`relative w-full overflow-clip rounded-[20px] ${className ?? ""}`} style={{ aspectRatio: "1280 / 800" }}>
      <div className="absolute left-0 top-0" style={{ width: 1280, height: 800, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
}
