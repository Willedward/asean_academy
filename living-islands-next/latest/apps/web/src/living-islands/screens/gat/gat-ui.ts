/* Shared Tailwind class bundles for the GAT screens (they replace the prototype's pt* classes in pages.css).
 * Buttons reuse the Me page's kb() helper so every chunky button in the app is the same. */
import { isCompact, useDevice } from "../../lib/viewport";
import { FONT_TITLE_SB } from "../../components/game-ui";

export { FOCUS, kb } from "../pages/me/ui";

export const TITLE_F = FONT_TITLE_SB;
export const MUTED = "text-[#4e6667]";
/** The GAT layer: fills the 1280 x 800 stage (prototype #patL). */
export const LAYER = "absolute inset-0 z-[74] grid grid-rows-[60px_1fr] bg-[linear-gradient(#d9f2ec,#fffaf0_70%)] font-ns font-bold text-[#0f3d40]";
export const BODY = "relative min-h-0";
/** Two columns: puzzle on the left, side panel on the right (ptq, ptles). */
/* QA T4-12: the puzzle and its choices sit together at the top (items-start), not centred in tall empty boxes */
export const SPLIT = "absolute inset-0 box-border grid grid-cols-[520px_1fr] items-start gap-[26px] px-[30px] pt-[22px] pb-[18px]";
/* Calm islands (Dec 2026): white cards with a hairline and 20px corners, no thick outline or lip */
export const PUZ = "box-border flex flex-col items-center justify-center gap-[10px] rounded-[1.25rem] border border-[#e4e1d8] bg-white p-4";
export const PUZ_T = "self-start text-[15px] font-extrabold text-[#4e6667]";
export const SIDE = "flex min-h-0 flex-col gap-3";
export const CARD = "box-border flex min-h-0 flex-col gap-[10px] rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-[18px] py-4";
export const H1 = `m-0 li-display text-[34px] leading-tight`;
export const H2 = `m-0 ${TITLE_F} text-[22px] leading-tight`;
export const SMALL = "m-0 text-[13px] text-[#4e6667]";
export const P = "m-0 text-[16px] leading-normal";
export const ACT = "mt-auto flex flex-wrap items-center gap-[10px]";
export const HINT = "rounded-[0.75rem] bg-[#e6f0ef] px-[14px] py-[10px] text-[15px] leading-[1.4] [&_b]:text-[#0f3d40]";
export const STEP = "rounded-xl border-2 border-[#f2a93b] bg-[#fff6dc] px-3 py-2 text-[15px] leading-[1.45]";
export const PART = "rounded-lg bg-[#0f3d40] px-2 py-[2px] text-[13px] font-black text-[#fffaf0]";
export const CHIP_XP = "inline-flex flex-none gap-1 whitespace-nowrap rounded-full bg-[#fdf0d5] px-3 py-1 text-[14px] font-extrabold text-[#6b4a10] tabular-nums";
export const BAR_BTN = "cursor-pointer rounded-full border border-[#d6d2c6] bg-white px-3.5 py-[5px] text-[14px] font-extrabold text-[#0f3d40] hover:border-[#1b7f88] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

/** The choices grid (ptopts): 4 choices in a 2 by 2 block, 3 a row for 5 or 6, 4 a row for 8. */
export const opts = (n: number) => `grid gap-3 ${n === 4 ? "grid-cols-[repeat(2,150px)]" : n > 6 ? "grid-cols-[repeat(4,120px)]" : "grid-cols-[repeat(3,132px)]"}`;
const optSize = (n: number) => (n === 4 ? "h-[150px] w-[150px]" : n > 6 ? "h-[120px] w-[120px]" : "h-[132px] w-[132px]");
/** The picture inside a choice button, in px. */
export const optPic = (n: number) => (n === 4 ? 124 : n > 6 ? 98 : 108);
export type OptState = "" | "sel" | "right" | "wrong" | "why" | "wrongwhy";
/** One choice button (ptopt) in a state. */
export function opt(n: number, s: OptState): string {
  const size = optSize(n);
  /* Calm islands: the option-row grammar on picture tiles: white with a hairline, selected in sea with a teal border,
   * correct in mint, wrong in coral (12px corners, a 2px ring drawn inside so nothing jumps) */
  const tone = s === "sel" ? "border-[#1b7f88] bg-[#e6f0ef] [box-shadow:inset_0_0_0_2px_#1b7f88]"
    : s === "right" ? "border-[#17796f] bg-[#e5f2ee] [box-shadow:inset_0_0_0_2px_#17796f]"
    : s === "wrong" || s === "wrongwhy" ? "border-[#b5462d] bg-[#fbeee9] [box-shadow:inset_0_0_0_2px_#b5462d] animate-[li-ptshake_.35s] motion-reduce:animate-none"
    : s === "why" ? "border-[#c9a24a] bg-[#fdf5e1] [box-shadow:inset_0_0_0_2px_#c9a24a]"
    : "border-[#e4e1d8] bg-white hover:border-[#1b7f88]";
  return `relative ${size} flex cursor-pointer items-center justify-center rounded-[0.75rem] border p-0 transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none ${tone} focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]`;
}
export const OPT_LETTER = "absolute top-1.5 left-2 text-[14px] font-extrabold text-[#4e6667]";
export const OPT_TICK = "absolute top-1 right-[6px] text-[16px] font-black";
/** A worded answer ("which rule was it?", quick questions, spot the pattern) and the toggles in the lesson demos: the same states
 *  as a picture choice. The study look strips the colours of a normal button, so these carry their own. */
export const word = (s: OptState, extra = "") => `cursor-pointer rounded-[0.75rem] border px-4 py-2.5 min-h-[44px] text-left text-[15px] font-extrabold leading-snug text-[#0f3d40] transition-[background-color,border-color] duration-150 motion-reduce:transition-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] ${
  s === "right" ? "border-[#17796f] bg-[#e5f2ee] [box-shadow:inset_0_0_0_2px_#17796f]" : s === "wrong" ? "border-[#b5462d] bg-[#fbeee9] [box-shadow:inset_0_0_0_2px_#b5462d]" : s === "sel" ? "border-[#1b7f88] bg-[#e6f0ef] [box-shadow:inset_0_0_0_2px_#1b7f88]" : "border-[#d6d2c6] bg-white hover:border-[#1b7f88]"} ${extra}`;
/** Feedback box after answering (ptfb). */
/* Calm islands: the feedback line in mint or coral, and the worked step under it in a quiet white box */
export const fb = (ok: boolean) => `rounded-[0.75rem] border border-[#e4e1d8] border-l-[3px] bg-white px-4 py-3 text-[16px] leading-[1.45] text-[#0f3d40] ${ok ? "border-l-[#17796f] [&_h3]:text-[#17796f]" : "border-l-[#b5462d] [&_h3]:text-[#9a3a24]"} [&_h3]:m-0 [&_h3]:mb-1 [&_h3]:text-[18px] [&_h3]:font-extrabold [&_p]:m-0`;
export const WHY = "!mt-[6px] text-[14px] text-[#4e6667] [&_b]:text-[#0f3d40]";

/* ---------- phase 19: phone and tablet ----------
 * No 1280 x 800 stage: the layer is a column (top bar, then a scrolling body), the puzzle sits above the choices and
 * is scaled to the width (puzzle.tsx FitWidth), the choices are a row of 4 (3 a row for 5 or 6, 4 a row for 8) with
 * square buttons that fill their cell, and the action row sticks to the bottom. The layer is a container
 * (@container) so the tablet tweaks follow the app's width, not the window's. */
const C = {
  LAYER: "@container absolute inset-0 z-[74] flex flex-col bg-[linear-gradient(#d9f2ec,#fffaf0_70%)] font-ns font-bold text-[#0f3d40]",
  BODY: "relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden",
  SPLIT: "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3",
  PUZ: "box-border flex w-full flex-col items-center gap-2 rounded-[1.25rem] border border-[#e4e1d8] bg-white p-3",
  SIDE: "flex flex-col gap-3",
  CARD: "box-border flex flex-col gap-[10px] rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3.5",
  H1: `m-0 li-display text-[26px] leading-tight`,
  ACT: "sticky bottom-0 z-[3] -mx-3 mt-auto flex flex-wrap items-center gap-2 border-t border-[#e4e1d8] bg-[#fffaf0] px-3 py-2",
  opts: (n: number) => n === 4 ? "grid w-full grid-cols-4 gap-2" : `grid w-full grid-cols-3 gap-2 ${n > 6 ? "@min-[600px]:grid-cols-4" : "@min-[600px]:grid-cols-6"}`,
  opt: (n: number, s: OptState) => opt(n, s).replace(optSize(n), "aspect-square w-full min-h-[44px] [&>svg]:h-auto [&>svg]:w-[80%]"),
};
const D = { LAYER, BODY, SPLIT, PUZ, SIDE, CARD, H1, ACT, opts, opt };
/** phase 19: the GAT layout classes for this device (desktop gets the constants above, unchanged). */
export const useGat = (): typeof D & { compact: boolean } => {
  const compact = isCompact(useDevice());
  return { ...(compact ? C : D), compact };
};
