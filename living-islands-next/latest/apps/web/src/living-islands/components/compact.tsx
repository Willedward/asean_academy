"use client";

import type { ReactNode } from "react";

import { isCompact, useDevice } from "../lib/viewport";
import { GAME_BACK, GOLD_BTN, TEAL_BTN } from "./game-ui";
import { Sheet } from "./sheet";

/* ------------------------------------------------------------------------------------------------
 * Shared pieces for the phone and tablet layouts (phase 19, approved by Alvaro on 3 Nov 2026).
 * Desktop never uses these: each screen checks useCompact() and keeps its 1280 x 800 layout otherwise.
 *
 *   CompactPage   one column: a header (back button, eyebrow, title, intro), a scrolling body and a sticky footer
 *                 for the main action. Fills its box (absolute inset-0), so it works inside PageFrame (pages) and
 *                 ScaledStage (full-screen layers) alike. The body is a container: use @min-[560px]: classes for
 *                 a two-column tablet layout. Content is at most 720 px wide, centred.
 *   CCard         a card in the column (the desktop card look, without the fixed position and size).
 *   cBtn          a 48 px tall button (tap targets at least 44 px).
 *   ForReviewers  a small "For reviewers" disclosure for notes that sit in a side column on desktop.
 *   ScrollX       a box that scrolls sideways on its own (charts and wide tables), so the page never does.
 * Body text in compact layouts is 15 to 17 px.
 * ---------------------------------------------------------------------------------------------- */

/** Phone and tablet text and tap-target floor, for markup shared with desktop: inside any [data-compact] box the
 *  small fixed sizes (9 to 14 px) step up to readable ones, and the chunky game buttons, tabs and toggles are at
 *  least 44 px tall. Desktop never has [data-compact], so it is untouched. Rendered by CompactPage and CompactBox. */
const STEPS = [[9, 11], [10, 12], [10.5, 12.5], [11, 13], [11.5, 13.5], [12, 14], [12.5, 14.5], [13, 15], [13.5, 15], [14, 15.5]];
/* T1-10: the same floor for sizes set on a child from the parent ("[&_small]:text-[12px]", "[&>span]:...") or with
 * "!" or "in-[.pv-phone]:". Matched by whole class token ([class~=...]), so no escaping is needed. Only 9 to 12.5 px
 * (the sizes under the 13 px floor). */
const TAGS = ["small", "span", "em", "b", "i", "p", "li", "ul", "dd", "dt", "a", "button", "summary", "strong", "label", "div"];
/** The child part of "[&_small]:" or "[&>div>span]:" ("_" is a space in Tailwind's arbitrary variants). */
const KIDS = [...TAGS.flatMap((k) => [`_${k}`, `>${k}`]), ">div>span"];
const KID_CSS = STEPS.filter(([a]) => a! < 13).map(([a, b]) => {
  const sz = `text-[${a}px]`;
  const sel = KIDS.map((k) => `[data-compact] [class~="[&${k}]:${sz}"]${k.replace(/_/g, " ")}`);
  return `${sel.join(",")}{font-size:${b}px}`
    /* "!" sizes: Tailwind's important rules sit in @layer utilities, and a layered !important beats an unlayered one,
       so this one goes in the same layer (where the extra [data-compact] makes it win) */
    + `@layer utilities{[data-compact] [class~="${sz}!"],[data-compact] [class~="!${sz}"]{font-size:${b}px!important}}`
    + `[data-compact] [class~="in-[.pv-phone]:${sz}"]{font-size:${b}px}`;
}).join("");
const COMPACT_CSS = STEPS.map(([a, b]) => `[data-compact] .text-\\[${String(a).replace(".", "\\.")}px\\]{font-size:${b}px}`).join("")
  + KID_CSS
  + "[data-compact] button.uppercase,[data-compact] [role=tab],[data-compact] button[aria-pressed]{min-height:44px}"
  + "[data-compact] input:not([type=checkbox]):not([type=radio]),[data-compact] select,[data-compact] textarea{font-size:16px;min-height:44px}";

export function CompactStyles() {
  return <style>{COMPACT_CSS}</style>;
}

/** A plain box with the compact text floor (for screens that lay themselves out without CompactPage). */
export function CompactBox({ children, className = "" }: { children: ReactNode; className?: string }) {
  const device = useDevice();
  return <div data-compact={device} className={className}><CompactStyles />{children}</div>;
}

/** T4-10: for a row of tabs or chips that scrolls sideways: the right edge fades out, so a cut-off row shows there is
 *  more, and a little room after the last item lets it scroll clear of the fade. Add to the scrolling row itself. */
export const SCROLL_HINT = "[mask-image:linear-gradient(to_right,#000_calc(100%-36px),transparent)] after:block after:w-6 after:flex-none after:content-['']";

/** true on phone and tablet. */
export const useCompact = () => isCompact(useDevice());

export const C_TITLE = "li-title font-ns";
export const C_MUTED = "text-[#4e6667]";
export const C_FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
/** Body text and small text in compact layouts. */
export const C_TEXT = "m-0 text-[16px] leading-[1.45] text-ns-ink";
export const C_SMALL = `m-0 text-[15px] leading-[1.4] ${C_MUTED}`;
export const C_H2 = `m-0 text-[22px] font-semibold leading-[1.2] text-ns-ink ${C_TITLE}`;
export const C_EYE = `text-[13px] font-black uppercase tracking-[0.08em] ${C_MUTED}`;
/** The card look, for a card in the column. */
export const C_CARD = "box-border flex min-w-0 flex-col gap-3 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] p-4";

/** A 48 px button: "" amber (main), "s" teal, "g" plain, "d" dark. `full` stretches it. Uppercase like the laptop
 *  game buttons (kb), so phone and laptop share one casing rule (critique 8 Nov 2026). */
export function cBtn(style: "" | "s" | "g" | "d" = "", full = false, extra = "") {
  const tone = style === "g" ? "border-2 border-[#e2d5b8] bg-white text-ns-ink"
    : style === "s" ? TEAL_BTN.outline.md
    : style === "d" ? "border-b-black bg-ns-dark text-white"
    : GOLD_BTN.outline.md;
  return `inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[16px] border-b-[5px] px-5 py-2 text-[16px] font-black uppercase leading-tight tracking-[0.04em] active:enabled:translate-y-[2px] active:enabled:border-b-2 disabled:cursor-not-allowed disabled:opacity-50 ${C_FOCUS} ${tone} ${full ? "w-full" : ""} ${extra}`;
}

export function CCard({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return <section aria-label={label} className={`${C_CARD} ${className}`}>{children}</section>;
}

export function CompactPage({
  eyebrow, title, intro, onBack, backLabel = "Back", top, footer, overlay, children, className = "", bodyClass = "", label,
}: {
  eyebrow?: ReactNode; title?: ReactNode; intro?: ReactNode;
  /** shows a 44 px back button in the header */
  onBack?: () => void; backLabel?: string;
  /** something above the title (a language switch, a progress bar) */
  top?: ReactNode;
  /** the sticky bottom bar (the screen's main action) */
  footer?: ReactNode;
  /** drawn over the page and not scrolled (sheets, toasts) */
  overlay?: ReactNode;
  children: ReactNode; className?: string; bodyClass?: string; label?: string;
}) {
  const device = useDevice();
  return (
    <div className={`absolute inset-0 flex flex-col font-ns font-bold text-ns-ink ${className}`} data-compact={device} aria-label={label} role={label ? "region" : undefined}>
      <div className="@container min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
        <div className={`mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 pt-3 pb-6 ${device === "tablet" ? "pt-6" : ""} ${bodyClass}`}>
          {(onBack || top) && (
            <div className="flex min-h-11 items-center gap-2">
              {/* T4-14, V-13: one back pattern on every game screen, "‹ Back to <place>" (GAME_BACK) */}
              {onBack && (
                <button type="button" onClick={onBack} className={GAME_BACK}>‹ {backLabel}</button>
              )}
              {top && <div className="flex min-w-0 flex-1 items-center gap-2">{top}</div>}
            </div>
          )}
          {(eyebrow || title || intro) && (
            <header className="flex flex-col gap-1">
              {eyebrow && <span className={C_EYE}>{eyebrow}</span>}
              {title && <h1 className={`m-0 leading-[1.15] text-ns-ink text-balance li-display ${device === "tablet" ? "text-[34px]!" : "text-[28px]!"}`}>{title}</h1>}
              {intro && <p className={`${C_SMALL} max-w-[60ch]`}>{intro}</p>}
            </header>
          )}
          {children}
        </div>
      </div>
      {footer && (
        <div className="flex-none border-t-2 border-[#efe4cc] bg-[#fffaf0]/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div className="mx-auto flex w-full max-w-[720px] flex-wrap items-center gap-2 [&>*]:min-w-0 [&>*]:flex-1">{footer}</div>
        </div>
      )}
      {overlay}
      <CompactStyles />
    </div>
  );
}

/** A sheet that slides up from the bottom of a CompactPage (pass it as `overlay`). */
export function CSheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet label={label} onClose={onClose} backdropClassName="absolute inset-0 z-40 flex flex-col justify-end bg-ns-dark/40"
      className="mx-auto flex max-h-[88%] w-full max-w-[720px] flex-col gap-3 overflow-y-auto rounded-t-[24px] border-[3px] border-b-0 border-ns-dark bg-[#fffaf0] px-4 pt-3 pb-5">
        <div className="flex items-center justify-between gap-2">
          <span className="mx-auto h-1.5 w-12 rounded-full bg-[#e2d5b8]" aria-hidden="true" />
        </div>
        {children}
        <button type="button" onClick={onClose} className={cBtn("g", true)}>Close</button>
    </Sheet>
  );
}

/** Notes for reviewers that sit in a side column on desktop: one small disclosure on phone and tablet. */
export function ForReviewers({ children, label = "For reviewers" }: { children: ReactNode; label?: string }) {
  return (
    <details className="rounded-[16px] border-2 border-dashed border-[#d9cfb6] bg-white/60 px-3 py-2 text-[14px] text-[#4e6667]">
      <summary className="flex min-h-11 cursor-pointer items-center font-extrabold text-ns-ink">{label}</summary>
      <div className="flex flex-col gap-2 pb-1">{children}</div>
    </details>
  );
}

/** A box that scrolls sideways on its own, for charts and tables wider than a phone. */
export function ScrollX({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return <div className={`-mx-1 overflow-x-auto px-1 pb-1 ${className}`} role={label ? "region" : undefined} aria-label={label} tabIndex={label ? 0 : undefined}>{children}</div>;
}
