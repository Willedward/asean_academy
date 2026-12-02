/* Tailwind class bundles for the English lesson and paper screens. Same look as the maths lesson and exam paper
 * (screens/learn-ui.ts: kb() buttons, P paper classes), with the English accent colour coral #e07a5f and the
 * harbour background. Keyframes come from screens/learn-anim.css (li-q3rise, li-q3shake) and components/frame-anim.css (li-pin). */
import { isCompact, useDevice } from "../../lib/viewport";
import { cx } from "../learn-ui";
import { optKey, optRow } from "../../components/calm-app/calm-ui";

export const CORAL = "#e07a5f";
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
export const TITLE_FONT = "li-title font-ns font-bold";

export const E = {
  /** the harbour background behind the lesson (sea blue fading into paper) */
  harbour: "absolute inset-0 z-[20] overflow-hidden bg-[linear-gradient(#d7ecf2,#fffaf0_42%)] font-ns font-bold text-[#0f3d40] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none",
  /** coral pill (question type, module) and a plain one */
  pill: (coral = true) => cx("whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12px] font-black uppercase tracking-[.05em]", coral ? "bg-[#fde4dc] text-[#8f3b23]" : "bg-[#f3ead6] text-[#4e6667]"),
  eye: "text-[12px] font-black uppercase tracking-[.08em] text-[#4e6667]",
  small: "m-0 text-[13px] text-[#4e6667]",
  muted: "text-[#4e6667]",

  /* ---------- one question ---------- */
  qhead: "flex flex-wrap items-center gap-2",
  qtitle: `m-0 ${TITLE_FONT} text-[22px] leading-[1.2]`,
  instr: "m-0 max-w-[70ch] text-[16px] leading-[1.5] text-[#2c4a48]",
  /** the composition prompt, set apart like an exam box */
  taskBox: "rounded-[16px] border-2 border-[#efe4cc] border-l-[6px] border-l-[#e07a5f] bg-[#fffaf0] px-4 py-3 text-[16px] leading-[1.55]",
  report: `ml-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-[12px] font-extrabold text-[#4e6667] underline underline-offset-3 hover:bg-[#f3ead6] ${FOCUS} [&_svg]:h-4 [&_svg]:w-4`,
  diff: "inline-flex gap-[3px]",
  diffDot: (on: boolean) => cx("h-[9px] w-[9px] rounded-full border-2 border-ns-dark", on ? "bg-[#e07a5f]" : "bg-[#e8e3d6]"),

  part: "relative flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pt-3 pb-1 first:border-t-0 first:pt-0",
  partActive: "before:absolute before:-left-3 before:top-3 before:bottom-1 before:w-1 before:rounded-full before:bg-[#e07a5f] before:content-[''] first:before:top-0",
  plab: "flex h-7 min-w-7 flex-none items-center justify-center rounded-full bg-[#0f3d40] px-1.5 text-[13px] font-black text-[#fffaf0]",
  prompt: `${TITLE_FONT} text-[20px] font-medium leading-[1.35]`,
  opts: "flex flex-col gap-2",
  /** one choice; s = how it looks now. Calm islands: full-width rows (components/calm-app/calm-ui.tsx) */
  opt: (s: "" | "sel" | "right" | "wrong" | "missed" | "peek", locked: boolean) => optRow(s, locked),
  optKey: (s: "" | "sel" | "right" | "wrong" | "missed" | "peek", multi: boolean) => optKey(s === "missed" || s === "peek" ? "" : s, multi),
  mark: (ok: boolean) => cx("ml-auto flex-none self-center text-[18px] font-black", ok ? "text-[#17796f]" : "text-[#b5462d]"),
  /** typed answer box (reading short text) */
  input: (st: "" | "ok" | "no") => cx(
    `w-full max-w-[420px] rounded-[16px] border-2 border-b-4 bg-white px-3.5 py-2 ${TITLE_FONT} text-[20px] text-[#0f3d40] ${FOCUS}`,
    st === "ok" ? "border-[#1f9d6b] bg-[#e1f5ec]" : st === "no" ? "border-[#c2412d] bg-[#ffe9e2]" : "border-[#e8dcc3]",
  ),
  arow: "flex flex-wrap items-center gap-2.5",
  hintBtn: "min-h-[40px] cursor-pointer rounded-[12px] border-2 border-dashed border-[#f2a93b] bg-[#fffaf0] px-3 py-1.5 text-[13px] font-black text-[#0f3d40] disabled:cursor-default disabled:opacity-45",
  hint: "flex items-start gap-2 rounded-[12px] bg-[#fdebc8] px-3 py-2 text-[15px] leading-[1.4] [&>b]:whitespace-nowrap animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none",
  /** Calm islands: the feedback line (mint or coral) and the worked reason in a quiet white box */
  fb: (ok: boolean) => cx("flex flex-col gap-1 rounded-[0.75rem] border border-[#e4e1d8] border-l-[3px] bg-white px-3.5 py-2.5 text-[15px] leading-[1.45] text-[#0f3d40] animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none [&_p]:m-0", ok ? "border-l-[#17796f]" : "border-l-[#b5462d]"),
  fbHead: "text-[17px] font-extrabold",
  why: "rounded-[0.75rem] border border-[#e4e1d8] bg-[#e6f0ef] px-3.5 py-2.5 text-[15px] leading-[1.45] [&_b]:font-black",
  tapNote: "m-0 text-[13px] text-[#4e6667]",
  groupBar: "flex flex-wrap items-center gap-3 rounded-[16px] bg-[#f8f4ea] px-3.5 py-2.5",

  /* ---------- passage layout ---------- */
  split: "grid min-h-0 grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-4",
  pane: "min-h-0 overflow-y-auto overscroll-contain rounded-[16px] border-2 border-[#efe4cc] bg-white px-5 py-4",
  passagePane: "min-h-0 overflow-y-auto overscroll-contain rounded-[16px] border-2 border-[#efe4cc] border-t-[6px] border-t-[#e07a5f] bg-[#fffdf8] px-6 py-4",
  ptitle: `m-0 mb-1 ${TITLE_FONT} text-[22px] leading-[1.2]`,
  para: "m-0 text-[17px] leading-[1.65] text-[#1d3a39]",
  /** cloze paragraphs need room for the inline gaps */
  clozePara: "m-0 text-[17px] leading-[2.6] text-[#1d3a39]",
  rpara: (on: boolean) => cx("relative scroll-mt-4 rounded-[12px] border-2 py-2 pl-11 pr-3 transition-colors duration-200", on ? "border-[#e07a5f] bg-[#fdeee9]" : "border-transparent"),
  rnum: (on: boolean) => cx("absolute left-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-black", on ? "bg-[#b5462d] text-white" : "bg-[#f3ead6] text-[#4e6667]"),
  pnav: "flex flex-wrap items-center gap-1.5",
  pnavBtn: (on: boolean) => cx(`h-8 w-8 cursor-pointer rounded-full border-2 text-[13px] font-black ${FOCUS}`, on ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#e2d5b8] bg-white text-[#0f3d40] hover:border-[#e07a5f]"),
  attrib: "m-0 mt-2 text-[12px] text-[#8a928e]",

  bank: "sticky top-0 z-[2] -mx-1 mb-2 flex flex-col gap-2 rounded-[16px] border-2 border-[#f4cfc2] bg-[#fff7f3] px-3 py-2.5 shadow-[0_6px_10px_-8px_rgba(0,0,0,.25)]",
  bankChip: (used: boolean, active: boolean) => cx(
    `cursor-pointer rounded-full border-2 px-3 py-1 text-[14px] font-extrabold ${FOCUS} disabled:cursor-default`,
    used ? "border-[#e2d5b8] bg-[#f1ece0] text-[#a49d8c] line-through decoration-2" : active ? "border-[#e07a5f] bg-white text-[#0f3d40] hover:bg-[#fdeee9]" : "border-[#e2d5b8] bg-white text-[#0f3d40] hover:border-[#e07a5f]",
  ),
  /** an inline gap: select (banked) or input (open) inside the passage */
  gap: (st: "" | "ok" | "no", active: boolean) => cx(
    "mx-0.5 inline-flex items-center gap-1 rounded-[10px] border-2 border-b-[3px] bg-white align-middle leading-none",
    st === "ok" ? "border-[#1f9d6b] bg-[#e1f5ec]" : st === "no" ? "border-[#c2412d] bg-[#ffe9e2]" : active ? "border-[#e07a5f] shadow-[0_0_0_3px_#fbd5c8]" : "border-[#cfc3a6]",
  ),
  gapNum: "pl-1.5 text-[11px] font-black text-[#8f3b23]",
  gapSel: `h-8 w-[128px] cursor-pointer rounded-[8px] border-0 bg-transparent pl-1 pr-1 text-[15px] font-extrabold text-[#0f3d40] disabled:cursor-default disabled:opacity-100 ${FOCUS}`,
  gapIn: `h-8 w-[104px] rounded-[8px] border-0 bg-transparent px-1.5 text-center text-[15px] font-extrabold text-[#0f3d40] placeholder:text-[#b5ab95] disabled:opacity-100 ${FOCUS}`,
  gapFix: "pr-1.5 text-[13px] font-black text-[#0e6b47]",
  gapRow: (active: boolean) => cx("flex flex-col gap-1.5 rounded-[12px] border-2 px-3 py-2", active ? "border-[#e07a5f] bg-[#fffaf7]" : "border-transparent"),
};

/* ---------- phase 19: phone and tablet ----------
 * The same look in one column: the harbour layer scrolls (no 1280 x 800 stage); a passage and its questions stay
 * side by side on a tablet and stack behind a Passage / Questions switch on a phone (english-question.tsx); the
 * paragraph navigator and gap boxes are 44 px to tap, and the hint button is 44 px tall. The root is a container (@container) for narrow-phone tweaks. */
export const EC: typeof E = {
  ...E,
  harbour: "@container absolute inset-0 z-[20] overflow-y-auto overflow-x-hidden bg-[linear-gradient(#d7ecf2,#fffaf0_42%)] font-ns font-bold text-[#0f3d40] animate-[li-pin_.28s_ease-out] motion-reduce:animate-none",
  qtitle: `m-0 ${TITLE_FONT} text-[20px] leading-[1.2]`,
  prompt: `${TITLE_FONT} text-[18px] font-medium leading-[1.35]`,
  opt: (s: "" | "sel" | "right" | "wrong" | "missed" | "peek", locked: boolean) => cx(E.opt(s, locked), "min-h-[48px]"),
  input: (st: "" | "ok" | "no") => cx(
    `w-full rounded-[16px] border-2 border-b-4 bg-white px-3.5 py-2 ${TITLE_FONT} text-[20px] text-[#0f3d40] ${FOCUS}`,
    st === "ok" ? "border-[#1f9d6b] bg-[#e1f5ec]" : st === "no" ? "border-[#c2412d] bg-[#ffe9e2]" : "border-[#e8dcc3]",
  ),
  hintBtn: "min-h-[44px] cursor-pointer rounded-[12px] border-2 border-dashed border-[#f2a93b] bg-[#fffaf0] px-3 py-1.5 text-[13px] font-black text-[#0f3d40] disabled:cursor-default disabled:opacity-45",
  report: `ml-auto inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-[13px] font-extrabold text-[#4e6667] underline underline-offset-3 hover:bg-[#f3ead6] ${FOCUS} [&_svg]:h-4 [&_svg]:w-4`,
  para: "m-0 text-[16px] leading-[1.6] text-[#1d3a39]",
  clozePara: "m-0 text-[16px] leading-[2.9] text-[#1d3a39]",
  rpara: (on: boolean) => cx("relative scroll-mt-16 rounded-[12px] border-2 py-2 pl-10 pr-2 transition-colors duration-200", on ? "border-[#e07a5f] bg-[#fdeee9]" : "border-transparent"),
  rnum: (on: boolean) => cx("absolute left-2 top-2.5 flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-black", on ? "bg-[#b5462d] text-white" : "bg-[#f3ead6] text-[#4e6667]"),
  pnavBtn: (on: boolean) => cx(`h-11 w-11 cursor-pointer rounded-full border-2 text-[14px] font-black ${FOCUS}`, on ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#e2d5b8] bg-white text-[#0f3d40] hover:border-[#e07a5f]"),
  bankChip: (used: boolean, active: boolean) => cx(E.bankChip(used, active), "min-h-[44px] px-3.5"),
  gapSel: `h-11 w-[124px] max-w-[42vw] cursor-pointer rounded-[8px] border-0 bg-transparent pl-1 pr-1 text-[15px] font-extrabold text-[#0f3d40] disabled:cursor-default disabled:opacity-100 ${FOCUS}`,
  gapIn: `h-11 w-[104px] rounded-[8px] border-0 bg-transparent px-1.5 text-center text-[16px] font-extrabold text-[#0f3d40] placeholder:text-[#b5ab95] disabled:opacity-100 ${FOCUS}`,
};
/** phase 19: the English classes for this device (desktop gets E, unchanged). */
export const useE = (): typeof E => (isCompact(useDevice()) ? EC : E);

export const FLAG = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></svg>;
export const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;
