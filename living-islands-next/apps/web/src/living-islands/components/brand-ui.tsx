"use client";

/* ------------------------------------------------------------------------------------------------
 * The brand pages' small kit (UI pass 2, plan: design/interest-page-polish-plan-2026-11.md): the sign-up flow, the
 * parent's brand pages, tutoring, and the landing form (through screens/misc/interest/calm-ui.tsx, which re-exports
 * btn, SURFACES, TickIcon and Avatar). Brand layer only (Figtree, calm teal), nothing from the student app look.
 * Audit F-017/F-018 (2 Dec 2026): colours and the focus ring come from components/calm/tokens.ts; the parts nothing
 * imported (type scale, Button, TickList, card, section, Head, placeholder chip, a second dark focus ring) are in
 * living-islands-next/_archive/dead-ui-2026-12-02/. Placeholders use V from the landing kit.
 *
 * Tokens
 *   ink #0f3d40 · teal #1b7f88 · teal-dark #176f77 (hover, small teal text) · muted #4e6667 · line #e4e1d8
 *   field #7f9292 · off-white #fbfaf7 · sand #f2f0e9 · sea #e6f0ef · error #a3291d
 *   gold #C87A1E only for the route in the pictures and for placeholders
 *   corners: 12 (chips, inputs) · 20 (cards) · 32 (panels) · full (buttons, tabs)
 * ---------------------------------------------------------------------------------------------- */
import { FOCUS } from "./calm/tokens";

export { FOCUS };

/* ---------- browser surfaces (selection, caret, scrollbar, placeholder), themed from the palette ---------- */
export const SURFACES = "selection:bg-[#cfe4e2] selection:text-[#0f3d40] [caret-color:#1b7f88] [accent-color:#1b7f88] [scrollbar-color:#7f9292_transparent] [&_input::placeholder]:text-[#617576] [&_input::placeholder]:opacity-100";

/* ---------- motion ---------- */
const PRESS = "transition-[background-color,border-color,scale] duration-150 active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/* ---------- buttons ---------- */
const BTN_BASE = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-[Figtree,sans-serif] font-semibold leading-[1.2] text-center disabled:cursor-default disabled:opacity-60 ${PRESS} ${FOCUS}`;
export const btn = (variant: "main" | "secondary" = "main", size: "md" | "sm" = "md") =>
  `${BTN_BASE} ${size === "md" ? "min-h-12 px-6 py-3 text-[16px]" : "h-11 px-4 text-[14px] whitespace-nowrap"} ${variant === "main"
    ? "bg-[#1b7f88] text-white hover:bg-[#176f77] active:bg-[#135f66]"
    : "border border-[#7f9292] bg-white text-[#0f3d40] hover:border-[#1b7f88] hover:bg-[#e6f0ef]"}`;

/* ---------- tick (one style everywhere) ---------- */
export function TickIcon({ className = "text-[#1b7f88]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------- avatar (until real photos) ---------- */
/** A round photo slot: shows `src` when there is a real photo, otherwise the first letter of the name. */
export function Avatar({ name, size = 56, src }: { name: string; size?: number; src?: string }) {
  const ini = /^\[/.test(name) ? "?" : name.trim().charAt(0).toUpperCase();
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e6f0ef] font-extrabold text-[#0f3d40]" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {src ? <img src={src} alt="" width={size} height={size} className="h-full w-full object-cover" /> : ini}
    </span>
  );
}
