/* ------------------------------------------------------------------------------------------------
 * The chunky game button (kb), the maths keys and the fraction markup, shared by lessons, papers, the first visit
 * and components (plan-lock, maths-keys). Audit F-066 (2 Dec 2026): moved here from screens/learn-ui.ts so shared
 * components do not import from a screen; learn-ui.ts re-exports all of it. Class strings unchanged.
 * ---------------------------------------------------------------------------------------------- */
import { GOLD_BTN, TEAL_BTN } from "./game-ui";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const FOCUS2 = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
export const FOCUS3 = "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0f3d40]";

/* ---------- buttons ---------- */
const KB_BASE = `cursor-pointer font-black uppercase tracking-[0.04em] ${FOCUS3} transition-transform duration-100 active:not-disabled:translate-y-[3px] motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-[#e8e3d6] disabled:text-[#6f7a76] disabled:border-b-[#cfc8b6]`;
const KB_MD = "rounded-[16px] border-b-[5px] px-5 py-[11px] text-[14px] active:not-disabled:border-b-2";
/* the paper's small button keeps its 4px edge when pressed, as in the prototype */
const KB_SM = "min-h-[44px] rounded-[12px] border-b-4 px-[18px] py-[9px] text-[13px]";
const KB_COLOR = {
  "": GOLD_BTN,
  s: TEAL_BTN,
  g: "bg-white text-[#0f3d40] border-2 border-[#e2d5b8]",
} as const;
/** The chunky game button (prototype .kb): "" orange, "s" teal, "g" white; sm is the paper's smaller one. */
export const kb = (v: "" | "s" | "g" = "", sm = false, extra?: string) => {
  const c = KB_COLOR[v];
  return cx(KB_BASE, typeof c === "string" ? c : sm ? c.outline.sm : c.outline.md, sm ? KB_SM : KB_MD, extra);
};

/* ---------- maths keys and the "reads as" markup (also used by screens/start) ---------- */
export const QKEYS = {
  lg: "flex gap-2 rounded-[16px] bg-[#f3ead6] p-2",
  sm: "flex gap-1.5 self-start rounded-[12px] bg-[#f3ead6] p-1.5",
  key: `flex cursor-pointer items-center justify-center border-2 border-b-4 border-ns-dark bg-white font-extrabold text-[#0f3d40] hover:bg-[#fdebc8] ${FOCUS2}`,
  keyLg: "h-[46px] min-w-[52px] rounded-[12px] text-[20px]",
  /* T4-27: 40 x 44 on the stage, so about 34 px on a laptop screen */
  keySm: "h-10 min-w-11 rounded-[10px] text-[16px]",
  /** phase 19, phone and tablet: keys 44 px. V-14: two rows of four, so nothing is clipped at 390 px */
  compact: "grid max-w-full grid-cols-4 gap-1.5 self-stretch rounded-[12px] bg-[#f3ead6] p-1.5",
  keyCompact: "h-11 min-w-11 w-full rounded-[10px] text-[20px]",
};
export const FRAC = "inline-flex flex-col items-center align-middle text-[.72em] leading-none";
export const FRAC_TOP = "not-italic border-b-2 border-current px-[2px]";
export const FRAC_BOT = "not-italic";
