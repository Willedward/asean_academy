"use client";

/* ------------------------------------------------------------------------------------------------
 * "Calm islands" design system for the interest page (1 Dec 2026).
 * Direction: design/calm-islands-direction-2026-12.md, section "The system".
 *
 * Tokens
 *   cream #fffaf0 (page) · sea #e6f0ef (panels, tiles) · white (cards) · ink #0f3d40 (text, dark bands)
 *   teal #1b7f88 (the one button, links) · mint #17796f (done, correct) · coral #b5462d (the one italic word)
 *   accent on dark #f0b48a (warm, not pink; 6.4:1 on ink) · muted #4e6667 · hairline #e4e1d8 · gold tint #fbe9c4 · coral tint #f9ddd2
 *   corners: 24 panels and big cards · 16 cards and tiles · 12 inputs and rows · full for buttons and chips
 *   depth: colour only. One soft shadow (FLOAT) for floating or tilted things.
 * Type: Fraunces for display headlines (var(--font-display)), Figtree for everything else.
 * The landing page (interest-page.tsx, sections.tsx, stickers.tsx) imports its UI only from this file (F-017).
 * `in-[.in-desk]:` is the laptop layout; phone is the default.
 * ---------------------------------------------------------------------------------------------- */
import { createContext, useContext, type ReactNode } from "react";

import { FLOAT, FOCUS, FOCUS_DARK, PALETTE, SERIF } from "../../../components/calm/tokens";

/* The palette, the display face and the focus rings come from the one token file (audit F-017, 2 Dec 2026).
 * Re-exported so the landing page imports its whole kit from here. */
export { FLOAT, FOCUS, FOCUS_DARK, SERIF };
export const { ink: INK, teal: TEAL, coral: CORAL, cream: CREAM, sea: SEA, mint: MINT } = PALETTE;
/* The brand pieces the landing form and thanks screen share with the sign-up pages (one copy, in brand-ui). */
export { Avatar, SURFACES, TickIcon, btn } from "../../../components/brand-ui";

/* ---------- type ---------- */
export const CT = {
  hero: `m-0 ${SERIF} text-[40px] leading-[1.04] [font-weight:560] tracking-[-0.025em] text-balance in-[.in-desk]:text-[56px] in-[.in-desk]:leading-[1.03] in-[.in-desk]:tracking-[-0.03em]`,
  h2: `m-0 ${SERIF} text-[32px] leading-[1.08] [font-weight:560] tracking-[-0.02em] text-balance in-[.in-desk]:text-[40px] in-[.in-desk]:leading-[1.08] in-[.in-desk]:tracking-[-0.025em]`,
  h3: `m-0 ${SERIF} text-[24px] leading-[1.15] [font-weight:560] tracking-[-0.015em] text-balance in-[.in-desk]:text-[28px]`,
  h4: "m-0 text-[18px] leading-[1.3] font-bold tracking-[-0.01em] in-[.in-desk]:text-[20px]",
  lead: "m-0 text-[17px] leading-[1.55] text-pretty in-[.in-desk]:text-[19px]",
  body: "m-0 text-[16px] leading-[1.6] text-pretty in-[.in-desk]:text-[17px]",
  small: "text-[14px] leading-[1.45] font-medium",
  num: `${SERIF} [font-weight:520] tabular-nums tracking-[-0.03em]`,
};

/** True inside a dark band. `Band tone="dark"` and `DarkBand` provide it, so the accent word picks its colour from the
 *  band it sits on, not from each caller remembering to pass `dark` (F-083). */
const DarkCtx = createContext(false);
export const DarkBand = DarkCtx.Provider;

/** The one italic accent word in a headline: coral on light, warm sand on dark (plain coral on ink is 2.2:1). */
export function Em({ children, dark }: { children: ReactNode; dark?: boolean }) {
  const onDark = useContext(DarkCtx) || dark;
  return <em className={`${SERIF} [font-weight:520] italic ${onDark ? "text-[#f0b48a]" : "text-[#b5462d]"}`}>{children}</em>;
}

/** Splits "Get your child *ready* for..." into text with one italic word. Keep the accent to the 4 or 5 key headlines
 *  (hero, why, parents, price, join); the rest are plain Fraunces (F-100). */
export function accent(s: string, dark?: boolean): ReactNode {
  const m = s.match(/^(.*?)\*([^*]+)\*(.*)$/);
  if (!m) return s;
  return <>{m[1]}<Em dark={dark}>{m[2]}</Em>{m[3]}</>;
}

/* ---------- labels ---------- */
/** A small pill label above a headline. No section numbers: the bands are not a sequence (F-079). */
export function Label({ children, dark, center, onSea }: { children: ReactNode; dark?: boolean; center?: boolean; onSea?: boolean }) {
  return (
    <span className={`inline-flex h-8 items-center gap-2 ${center ? "self-center" : "self-start"} rounded-full px-3.5 text-[13px] font-bold tracking-[.02em] ${dark ? "bg-white/10 text-[#fbe9c4]" : onSea ? "bg-white text-[#176f77]" : "bg-[#e6f0ef] text-[#176f77]"}`}>
      {children}
    </span>
  );
}

/* ---------- buttons ---------- */
/** The one teal action, with an arrow in a round well.
 *  20 Dec 2026 (Alvaro: the join buttons looked different from the rest): now the same button as the sections below
 *  the hero (.nx .btn in ./landing-css.ts): 52px tall, bold, a hard dark shadow under it that it presses into. */
export const CTA = `group inline-flex h-[52px] cursor-pointer items-center justify-center gap-3 rounded-full bg-[#1b7f88] py-0 pr-2.5 pl-7 font-[Figtree,sans-serif] text-[16px] font-bold text-white shadow-[0_4px_0_#0a2a2c] transition-[translate,box-shadow] duration-[120ms] hover:translate-y-[2px] hover:shadow-[0_2px_0_#0a2a2c] active:translate-y-[4px] active:shadow-none disabled:cursor-default disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-[0_4px_0_#0a2a2c] motion-reduce:transition-none ${FOCUS}`;
export function Arrow() {
  return (
    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[.22] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none">
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}
export function JoinButton({ onClick, children, className = "" }: { onClick: () => void; children: ReactNode; className?: string }) {
  return <button type="button" onClick={onClick} className={`${CTA} ${className}`}>{children}<Arrow /></button>;
}
/** A quiet text link (the maths check, the privacy notice). */
export const QUIET = `inline-flex min-h-11 cursor-pointer items-center gap-1.5 bg-transparent p-0 text-[16px] font-semibold text-[#176f77] underline decoration-[#176f77]/35 underline-offset-[5px] hover:decoration-[#176f77] ${FOCUS}`;

/* ---------- tick ---------- */
export function Tick({ dark }: { dark?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${dark ? "bg-white/12 text-[#9fdcd2]" : "bg-[#e6f0ef] text-[#146b62]"}`}>
      <svg viewBox="0 0 16 16" width="13" height="13"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}
export function Ticks({ items, dark, className = "" }: { items: ReactNode[]; dark?: boolean; className?: string }) {
  return (
    <ul className={`m-0 flex list-none flex-col gap-3 p-0 ${className}`}>
      {items.map((x, i) => <li key={i} className="flex items-start gap-3 text-[16px] leading-[1.5] in-[.in-desk]:text-[17px]"><Tick dark={dark} /><span className="min-w-0">{x}</span></li>)}
    </ul>
  );
}

/* ---------- bands ---------- */
export const WRAP = "mx-auto w-full max-w-[1160px] px-4 in-[.in-desk]:px-12";
const BAND = {
  cream: "bg-[#fffaf0] text-[#0f3d40]",
  sea: "bg-[#e6f0ef] text-[#0f3d40]",
  dark: "bg-[#0f3d40] text-[#fffaf0]",
} as const;
export function Band({ tone = "cream", className = "", inner = "", children, tight, ...rest }: { tone?: keyof typeof BAND; className?: string; inner?: string; children: ReactNode; tight?: boolean } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={`relative ${BAND[tone]} ${tight ? "py-12 in-[.in-desk]:py-20" : "py-16 in-[.in-desk]:py-28"} ${className}`} {...rest}>
      <DarkBand value={tone === "dark"}><div className={`${WRAP} relative ${inner}`}>{children}</div></DarkBand>
    </section>
  );
}

/** A section header: label, headline (with *one* accent word), optional lead. */
export function Header({ label, title, lead, id, dark, center, onSea, className = "" }: { label?: string; title: string; lead?: ReactNode; id?: string; dark?: boolean; center?: boolean; onSea?: boolean; className?: string }) {
  return (
    <div className={`flex flex-col gap-4 in-[.in-desk]:gap-5 ${center ? "items-center text-center" : ""} ${className}`}>
      {label && <Label dark={dark} center={center} onSea={onSea}>{label}</Label>}
      <h2 id={id} className={`${CT.h2} ${center ? "max-w-[20ch]" : "max-w-[17ch]"}`}>{accent(title, dark)}</h2>
      {lead && <p className={`${CT.lead} max-w-[52ch] ${dark ? "text-[#fffaf0]/75" : "text-[#4e6667]"}`}>{lead}</p>}
    </div>
  );
}

/* ---------- placeholders (A108 to A112) ---------- */
export function Ph({ children, plain }: { children: ReactNode; plain?: boolean }) {
  if (plain) return <>{children}</>;
  return <span className="inline-block rounded-[6px] border border-dashed border-[#c87a1e] bg-[#fdf1de] px-1.5 font-[Figtree,sans-serif] text-[.82em] leading-[1.35] font-semibold not-italic tracking-normal whitespace-nowrap text-[#8a5413]">{children}</span>;
}
/** A value, wrapped in a placeholder chip while it is still in [BRACKETS]. */
export function V({ v, plain }: { v: string; plain?: boolean }) {
  return /\[[^\]]+\]/.test(v) ? <Ph plain={plain}>{v}</Ph> : <>{v}</>;
}

/* ---------- a drawn sea line ---------- */
export function SeaLine({ className = "", color = PALETTE.teal }: { className?: string; color?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1200 40" preserveAspectRatio="none" className={`block h-[28px] w-full ${className}`}>
      <path d="M0 22 C 50 8 100 8 150 22 S 250 36 300 22 S 400 8 450 22 S 550 36 600 22 S 700 8 750 22 S 850 36 900 22 S 1000 8 1050 22 S 1150 36 1200 22" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
