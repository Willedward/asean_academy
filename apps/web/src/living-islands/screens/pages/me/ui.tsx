/* Shared Tailwind class bundles for the Me page (they replace the prototype's pages.css classes pcard, eye, small,
 * kb, pbadge, phead, tbar ...). Each helper takes the size or colour as an argument where screens differ, so two
 * utilities for the same property never land on one element.
 * Note: while pages.css is still loaded, its plain `h1`, `h2` rules beat Tailwind utilities, so the few headings
 * that differ from those defaults use the `!` modifier. */
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

import { useCompact } from "../../../components/compact";
import { FONT_TITLE_SB, GOLD_BTN, TEAL_BTN } from "../../../components/game-ui";

export const TITLE_F = FONT_TITLE_SB;
export const MUTED = "text-[#4e6667]";
export const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

/** A page card (pcard). `pos` is its place on the 1280 x 800 page. */
export function card(pos: string, o: { dir?: string; gap?: string; pad?: string; position?: string } = {}, compact = false): string {
  /* phone and tablet: the card sits in the column, so its place and size on the 1280 x 800 page are dropped */
  if (compact) pos = pos.split(" ").filter((t) => !/^(left|top|right|bottom|h|w|z|max-h)-/.test(t)).join(" ");
  if (compact && (!o.position || o.position === "absolute")) o = { ...o, position: "relative min-w-0" };
  /* Calm islands (Dec 2026): a white card, 1px hairline, 16px corners, no shadow */
  return `${o.position ?? "absolute"} box-border flex ${o.dir ?? "flex-col"} ${o.gap ?? "gap-[10px]"} ${o.pad ?? "px-5 py-4"} rounded-[16px] border border-[#e4e1d8] bg-white ${pos}`;
}

/** card() for a component: drops the desktop position and size on phone and tablet. */
export function useCard() {
  const compact = useCompact();
  return (pos: string, o: Parameters<typeof card>[1] = {}) => card(pos, o, compact);
}

/** Card title (pcard h2). Pass a `!` size to differ from the 22px default. */
export function h2(size = "text-[20px]"): string {
  return `li-title font-ns font-bold ${size} text-ns-ink`;
}

/** Small uppercase label (eye). */
export function eye(x = "text-[13px] text-[#4e6667]"): string {
  return `font-black uppercase tracking-[.08em] ${x}`;
}

/** Muted small text (small). */
export function small(size = "text-[13px]", x = ""): string {
  return `${size} text-[#4e6667] ${x}`;
}

export const PHEAD = "flex items-center justify-between gap-[10px]";

type BadgeTone = "warn" | "ok" | "soft";
/* calm: pill chips with no outline; warn is a small coral accent, ok is mint on sea */
const BADGE_TONE: Record<BadgeTone, string> = { warn: "bg-[#fbe4dc] text-[#8a3418]", ok: "bg-[#e6f0ef] text-[#17796f]", soft: "bg-[#f3f1ea] text-ns-ink" };
/** The little count badge in a card head (pbadge). */
export function pbadge(tone: BadgeTone = "warn"): string {
  return `whitespace-nowrap rounded-full px-2.5 py-[3px] text-[13px] font-bold ${BADGE_TONE[tone]}`;
}

type KbTone = "p" | "g" | "s" | "dz";
/** The prototype's chunky button (kb). p: amber, g: white, s: teal, dz: danger.
 *  size md is the normal button; sm is the small one on the Progress tab (kb sm), xs the one in the GAT rule rows. */
export function kb(tone: KbTone = "p", size: "md" | "sm" | "xs" = "md", extra = ""): string {
  const tones: Record<KbTone, string> = {
    p: size === "md" ? GOLD_BTN.outline.md : GOLD_BTN.outline.sm,
    s: size === "md" ? TEAL_BTN.outline.md : TEAL_BTN.outline.sm,
    g: "border-2 border-[#e2d5b8] bg-white text-ns-ink",
    dz: "border-2 border-[#e8b7ae] bg-white text-[#a3291d] disabled:opacity-50",
  };
  const sizes = {
    md: "rounded-[16px] px-5 py-[11px] text-[14px] border-b-[5px] active:not-disabled:border-b-2",
    /* audit F-011 and F-055 (2 Dec 2026): 13px text and at least 36px tall, so row buttons can be read and hit */
    sm: "min-h-9 justify-self-end whitespace-nowrap rounded-[12px] px-3 py-[6px] text-[13px] border-b-4 active:not-disabled:border-b-2",
    xs: "min-h-9 justify-self-end whitespace-nowrap rounded-[12px] px-3 py-1 text-[13px] border-b-4 active:not-disabled:border-b-2",
  };
  return `cursor-pointer font-black uppercase tracking-[.04em] ${sizes[size]} ${tones[tone]} disabled:cursor-not-allowed active:not-disabled:[transform:translateY(3px)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0f3d40] ${extra}`;
}

/** One topic bar of the readiness report (tbar): name, bar, marks. */
export function TopicBar({ label, pct, marks, cols = "grid-cols-[250px_1fr_40px] text-[13px]" }: { label: ReactNode; pct: number; marks: string; cols?: string }) {
  return (
    <div className={`grid ${cols} items-center gap-[10px]`}>
      <span className="overflow-hidden text-ellipsis whitespace-nowrap">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-[#ece9e0]"><i className="block h-full rounded-full bg-[#17796f]" style={{ width: `${pct}%` }} /></span>
      <b className="text-right text-[13px]">{marks}</b>
    </div>
  );
}

/**
 * Audit F-056 (2 Dec 2026): the ARIA tabs pattern, lifted from the landing page's app tabs (interest/sections.tsx).
 * One tab is in the Tab order (roving tabindex); Left and Right arrows move between tabs and open them, Home and End
 * jump to the ends; each tab names its panel (aria-controls) and the panel names its tab (aria-labelledby).
 * Usage: const tabs = useTabs(keys, current, setCurrent); <div {...tabs.list("Me")}> <button {...tabs.tab(k)}> and
 * <div {...tabs.panel()}> around the open tab's content.
 */
export function useTabs(keys: string[], current: string, select: (k: string) => void) {
  const base = useId();
  const refs = useRef(new Map<string, HTMLButtonElement | null>());
  const id = (k: string) => `${base}-tab-${k}`;
  const panelId = `${base}-panel`;
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const i = keys.indexOf(current);
    const to = e.key === "ArrowRight" ? (i + 1) % keys.length : e.key === "ArrowLeft" ? (i - 1 + keys.length) % keys.length : e.key === "Home" ? 0 : e.key === "End" ? keys.length - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    const k = keys[to]!;
    select(k);
    refs.current.get(k)?.focus();
  };
  return {
    list: (label: string) => ({ role: "tablist" as const, "aria-label": label, onKeyDown }),
    tab: (k: string) => ({
      id: id(k),
      role: "tab" as const,
      type: "button" as const,
      "aria-selected": k === current,
      "aria-controls": panelId,
      tabIndex: k === current ? 0 : -1,
      ref: (el: HTMLButtonElement | null) => { refs.current.set(k, el); },
      onClick: () => select(k),
    }),
    panel: () => ({ id: panelId, role: "tabpanel" as const, "aria-labelledby": id(current), tabIndex: 0 }),
  };
}
