/* ------------------------------------------------------------------------------------------------
 * Tailwind class bundles for the lesson screen and the exam-paper screens (practice paper, checkpoint, review
 * session, recheck). They replace the old learn.css (prototype v25.28 lesson and paper CSS).
 * Keyframes live in learn-anim.css (li-q3stamp, li-q3rise, li-q3hop, li-q3dance, li-q3shake, li-tspin);
 * li-pin comes from components/frame-anim.css.
 * ---------------------------------------------------------------------------------------------- */

import { isCompact, useDevice } from "../lib/viewport";
import { FONT_TITLE } from "../components/game-ui";
import { useFocusLook } from "../lib/look";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const TITLE_F = FONT_TITLE;
const TITLE_FONT = "li-title font-ns";
/* kb, QKEYS, FRAC and the focus rings live in components/learn-keys.ts (audit F-066), re-exported here. */
import { FOCUS3 } from "../components/learn-keys";
export { FOCUS2, FOCUS3, FRAC, FRAC_BOT, FRAC_TOP, QKEYS, kb } from "../components/learn-keys";

/* ---------- the exam paper ---------- */
export const P = {
  /** the layer root (was .li-learn.li-q) */
  root: "absolute inset-0 z-[45] bg-[#fffaf0] text-[#0f3d40]",
  q3: "relative grid h-full grid-rows-[80px_1fr] font-ns text-[16px] font-bold leading-[1.45]",
  /* Calm islands (Dec 2026): a quiet top bar: close, the label, a thin progress bar with "4 of 10", then the chips */
  top: "flex items-center gap-[18px] border-b border-[#e4e1d8] bg-[#fffaf0] px-9",
  /* A-12: the paper bar label is the page h1 (same look as before) */
  topEye: "m-0 whitespace-nowrap text-[13px]",
  xbtn: "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] hover:bg-[#f3ead6] [&_svg]:h-[26px] [&_svg]:w-[26px]",
  /** the thin progress bar (one segment a question: done mint, now ink, to come hairline) */
  dots: "grid h-1.5 flex-1 gap-[3px]",
  dot: (s: "on" | "now" | "") => cx("block h-1.5 rounded-full transition-colors duration-300 motion-reduce:transition-none", s === "on" ? "bg-[#17796f]" : s === "now" ? "bg-[#0f3d40]" : "bg-[#e4e1d8]"),
  /** "4 of 10" beside the bar */
  count: "flex-none whitespace-nowrap text-[14px] font-bold text-[#4e6667] tabular-nums",
  roll: (hot: boolean) => cx("flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-[5px] text-[13px] font-extrabold", hot ? "border-[#e0b65c] bg-[#fdf5e1]" : "border-[#e4e1d8] bg-white"),
  rollDot: (on: boolean) => cx("inline-block h-2.5 w-2.5 rounded-full", on ? "bg-[#f2a93b]" : "bg-[#e4e1d8]"),
  xp: "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#fdf0d5] px-3 py-1 text-[14px] font-extrabold text-[#6b4a10] tabular-nums",
  ask: "flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#1b7f88] bg-white px-3.5 py-[7px] text-[14px] font-extrabold text-[#0f3d40] hover:bg-[#e6f0ef] aria-pressed:bg-[#e6f0ef] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
  tpill: "whitespace-nowrap rounded-full bg-[#f3ead6] px-3 py-[5px] text-[13px] font-black text-[#4e6667]",
  body: (chat = false) => cx("grid min-h-0 gap-[22px] overflow-hidden px-[34px] pb-0 pt-5", chat ? "grid-cols-[1fr_480px]" : "grid-cols-[230px_1fr]"),
  buddy: "flex flex-col items-center gap-2.5",
  bird: "h-[178px] w-[170px] [&_svg]:mx-auto [&_svg]:block",
  say: "relative w-[230px] rounded-2xl border-2 border-[#e8dcc3] bg-white px-3.5 py-2.5 text-center text-[15px] before:absolute before:-top-[9px] before:left-1/2 before:h-3.5 before:w-3.5 before:border-l-2 before:border-t-2 before:border-[#e8dcc3] before:bg-white before:content-[''] before:[transform:translateX(-50%)_rotate(45deg)]",
  /** the paper sheet; total = the score bar is showing under it */
  paper: (kind: "" | "score" | "intro" | "center" = "", total = false) => cx(
    "relative flex h-[calc(100%-18px)] min-w-0 flex-col overflow-y-auto overflow-x-hidden rounded-[1.25rem] border border-[#e4e1d8] bg-white pl-16 pr-[120px] pt-[22px]",
    "before:absolute before:bottom-0 before:left-[44px] before:top-0 before:min-h-full before:w-0.5 before:bg-[#ffd2bf] before:content-['']",
    "after:absolute after:bottom-0 after:right-[96px] after:top-0 after:w-0.5 after:bg-[#f3ead6] after:content-['']",
    total ? "pb-[130px]" : "pb-[22px]",
    kind === "score" ? "gap-3" : "gap-3.5",
    (kind === "intro" || kind === "center") && "justify-start",
    kind === "center" && "items-start",
  ),
  big: `m-0 ${TITLE_FONT} li-display text-[34px] font-semibold leading-[1.15] text-[#0f3d40]`,
  /* 25 Dec look check (LESA-02, MOCK-01): intro and score titles are page titles, so Fraunces (.li-display) */
  bigSoft: `m-0 ${TITLE_FONT} li-display text-[40px] font-semibold text-[#0f3d40]`,
  bigIntro: `m-0 ${TITLE_FONT} li-display text-[36px] font-semibold leading-[1.1] text-[#0f3d40]`,
  meta: "flex flex-wrap items-center gap-2",
  pill: (calc = false) => cx("rounded-full px-2.5 py-[3px] text-[13px] font-black uppercase tracking-[.05em]", calc ? "bg-[#e3f2f3] text-[#0f3d40]" : "bg-[#f3ead6] text-[#4e6667]"),
  diff: "ml-auto inline-flex gap-[3px]",
  diffDot: (on: boolean) => cx("h-2 w-2 rounded-full", on ? "bg-[#0f3d40]" : "bg-[#e4e1d8]"),
  stem: `${TITLE_F} text-[24px] font-medium leading-[1.3]`,
  part: "relative flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pb-3 pt-2.5",
  lab: `absolute -left-[46px] top-3 w-[30px] text-center ${TITLE_FONT} text-[20px] font-semibold text-[#4e6667]`,
  mk: `absolute -right-[104px] top-2.5 w-[88px] text-center ${TITLE_FONT} text-[18px] text-[#4e6667]`,
  ptext: `${TITLE_F} text-[22px] font-medium leading-[1.35]`,
  arow: "flex flex-wrap items-center gap-2.5",
  /** the answer box: input, or a div once it is marked */
  ans: (st: "" | "no" | "ok" | "shown" = "", div = false) => cx(
    `w-[260px] rounded-[0.75rem] border-[1.5px] px-3.5 py-2 ${TITLE_FONT} text-[24px] font-semibold ${FOCUS3}`,
    st === "no" ? "border-[#b5462d] bg-white" : st === "ok" ? "border-[#17796f] bg-[#e5f2ee]" : "border-[#d6d2c6] focus:border-[#1b7f88]",
    st === "shown" ? "bg-[#f8f4ea] text-[#8a928e]" : st === "" ? "bg-white text-[#0f3d40]" : "text-[#0f3d40]",
    "placeholder:text-[#5f716f] placeholder:opacity-100",
    div && "flex min-h-[50px] items-center",
  ),
  clue: "min-h-[44px] cursor-pointer rounded-full border border-[#d6d2c6] bg-white px-3.5 py-2 text-[13px] font-extrabold text-[#0f3d40] hover:border-[#1b7f88] disabled:cursor-default disabled:opacity-45",
  /* T4-27: still readable while it waits (Show me how opens after 2 wrong tries): no fade, a 5:1 grey */
  ghost: "min-h-[44px] cursor-pointer px-1.5 py-0 text-[13px] font-extrabold text-[#4e6667] underline underline-offset-3 disabled:cursor-not-allowed disabled:text-[#5f716f] disabled:no-underline",
  ghostLeft: "min-h-8 cursor-pointer self-start p-0 text-[13px] font-extrabold text-[#4e6667] underline underline-offset-3 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-45",
  reads: "min-h-0 text-[14px] text-[#4e6667] empty:hidden [&_sup]:text-[.6em]",
  clueCard: "flex items-start gap-2 rounded-[0.75rem] bg-[#e6f0ef] px-3.5 py-2.5 text-[15px] [&>b]:whitespace-nowrap",
  /** the feedback line under the answer: mint or coral text, no loud box */
  msg: (k: "ok" | "no") => cx("rounded-none border-l-[3px] bg-transparent py-1 pl-3 pr-2 text-[15px] font-bold", k === "ok" ? "border-[#17796f] text-[#17796f]" : "border-[#b5462d] text-[#9a3a24]"),
  stamp: "absolute -right-[104px] top-10 z-[3] flex w-[88px] flex-col items-center gap-1",
  stampMark: (zero: boolean, anim: boolean, i = 0) => cx(
    `rounded-[10px] border-[3px] bg-[rgba(255,255,255,.85)] px-2 ${TITLE_FONT} text-[20px] font-bold [transform:rotate(-8deg)]`,
    zero ? "border-[#c9c1ad] text-[#8a928e]" : "border-[#1b7f88] text-[#1b7f88]",
    anim && "animate-[li-q3stamp_.45s_cubic-bezier(.3,1.4,.5,1)_both] motion-reduce:animate-none",
    anim && i === 1 && "[animation-delay:.15s]",
    anim && i === 2 && "[animation-delay:.3s]",
  ),
  stampNote: "text-center text-[13px] font-extrabold leading-[1.2] text-[#4e6667]",
  /** the worked solution, shown calmly: white, hairline, one line at a time */
  work: "flex flex-col gap-1.5 rounded-[0.75rem] border border-[#e4e1d8] bg-[#fbfaf7] px-4 py-3",
  line: `flex items-center gap-2.5 ${TITLE_FONT} text-[20px] [&>div]:min-w-0 [&>div]:flex-1`,
  lmk: "flex-none rounded-[8px] border-2 border-[#1b7f88] px-1.5 font-ns text-[13px] font-extrabold text-[#1b7f88]",
  chat: "flex h-[calc(100%-18px)] flex-col overflow-hidden rounded-[20px] border-2 border-[#efe4cc] bg-white",
  chatHead: "flex items-center gap-2.5 border-b-2 border-[#f3ead6] px-3.5 py-3",
  chatFace: "h-10 w-10 flex-none overflow-hidden rounded-full bg-[#e9f6f3]",
  chatLog: "flex flex-1 flex-col gap-2 overflow-auto p-3",
  bub: (who: "t" | "s") => cx("max-w-[88%] rounded-[16px] px-3 py-2 text-[14px]", who === "t" ? "self-start bg-[#e3f2f3]" : "self-end bg-[#fdebc8]"),
  chips: "flex flex-wrap gap-1.5 border-t-2 border-[#f3ead6] px-3 py-2.5",
  chipBtn: "cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white px-2.5 py-1.5 text-[13px] font-extrabold",
  typer: "mx-3 mb-3 rounded-[12px] border-2 border-[#efe4cc] px-3 py-2 text-[13px] text-[#8a928e]",
  /** after a question: the feedback line above the gold button (Talkie grammar) */
  total: "absolute bottom-0 left-0 right-0 z-[6] border-t border-[#e4e1d8] bg-white",
  totalIn: "mx-auto flex w-[1000px] items-center justify-between gap-5 py-4 [&_p]:m-0",
  totalH: "m-0 text-[22px] font-extrabold text-[#17796f]",
  trow: "flex flex-wrap items-center gap-3",
  rlist: "m-0 flex list-none flex-col p-0 [&_em]:text-[13px] [&_em]:not-italic [&_em]:text-[#4e6667]",
  rli: "flex items-center gap-3.5 border-t-2 border-dashed border-[#f3ead6] py-2.5",
  rn: `-ml-[46px] w-[30px] text-center ${TITLE_FONT} text-[20px] text-[#4e6667]`,
  rt: "flex-1 text-[17px]",
  rm: (zero: boolean) => cx(`-mr-[104px] w-[88px] text-center ${TITLE_FONT} text-[18px] font-bold`, zero ? "text-[#8a928e]" : "text-[#1b7f88]"),
  rmk: (ok: boolean) => cx("flex-none rounded-full px-2.5 py-0.5 text-[13px] font-extrabold", ok ? "bg-[#e5f2ee] text-[#17796f]" : "bg-[#fbeee9] text-[#9a3a24]"),
  rules: "m-0 flex flex-col gap-2 pl-[22px] text-[17px] [&_b]:font-black [&_b]:text-[#0f3d40]",
  spin: "h-[54px] w-[54px] animate-[li-tspin_1s_linear_infinite] rounded-full border-[6px] border-[#f1e4c6] border-t-[#1b7f88] motion-reduce:animate-none",
  cpres: "flex items-center gap-[22px]",
  cpbig: (ok: boolean) => cx("flex h-32 w-32 flex-none flex-col items-center justify-center rounded-full", ok ? "bg-[#e5f2ee] text-[#17796f]" : "bg-[#fdf0d5] text-[#8a5a10]"),
  cpbigNum: "[font-family:var(--font-display,Fraunces,Georgia,serif)] text-[38px] font-medium leading-none tracking-[-0.02em]",
  cpbigSub: "text-[15px] font-black",
  arev: "flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] py-3.5",
  arhead: "flex items-center gap-3",
  arTitle: "flex-1 text-[17px]",
  arline: "grid grid-cols-[auto_1fr_auto_1fr] items-baseline gap-x-3 gap-y-1.5 text-[14px] text-[#4e6667]",
  arAns: (ok: boolean) => cx(`${TITLE_FONT} text-[20px] font-semibold`, ok ? "text-[#17796f]" : "text-[#b5462d]"),
  /** phase 19: the sticky bottom bar for Check / Clue / Give up / Lock in on phone and tablet (empty on desktop) */
  bar: "",
  /** the same bar, not sticky (later parts of a question while an earlier part is still open) */
  barFlat: "",
};

/* ---------- phase 19: the exam paper on phone and tablet ----------
 * One column, no 1280 x 800 stage: a compact top bar (close, label, XP, AI tutor; the question dots on their own
 * row), the hornbill as a small avatar with its speech line, the paper full width (up to 760 px on a tablet) with
 * the question numbers and marks inline, and the score bar as a footer instead of floating over the paper.
 * The root is a container (@container), so @max-[480px]: styles only apply on narrow phones. */
const PC_PAPER = (kind: "" | "score" | "intro" | "center" = "", _total = false) => cx(
  "relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden rounded-t-[1rem] border border-b-0 border-[#e4e1d8] bg-white px-4 pb-3 pt-3",
  kind === "score" ? "gap-3" : "gap-3.5",
  kind === "center" && "items-start",
);
export const PC: typeof P = {
  ...P,
  root: "@container absolute inset-0 z-[45] bg-[#fffaf0] text-[#0f3d40]",
  q3: "relative flex h-full flex-col font-ns text-[16px] font-bold leading-[1.45]",
  top: "flex flex-none flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-[#e4e1d8] bg-[#fffaf0] px-2 py-1.5",
  /* 25 Dec look check (LESA-01, LESB-3): the label keeps at least ~45% of the row and wraps to 2 lines, so the
   * progress bar (basis 100% - 72px) can no longer squeeze it to one letter; it drops onto its own row instead */
  topEye: "m-0 min-w-[45%] flex-1 line-clamp-2 text-[13px] leading-[1.25]",
  dots: "order-last grid h-1.5 min-w-0 flex-1 basis-[calc(100%-72px)] gap-[2px] pl-1",
  dot: (s: "on" | "now" | "") => cx("block h-1.5 rounded-full", s === "on" ? "bg-[#17796f]" : s === "now" ? "bg-[#0f3d40]" : "bg-[#e4e1d8]"),
  count: "order-last flex-none whitespace-nowrap pr-1 text-[13px] font-bold text-[#4e6667] tabular-nums",
  roll: (hot: boolean) => cx("flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[13px] font-extrabold @max-[480px]:hidden", hot ? "border-[#e0b65c] bg-[#fdf5e1]" : "border-[#e4e1d8] bg-white"),
  /* 25 Dec look check (LESA-05): no XP chip in the header on narrow phones (the result screen still shows XP) */
  xp: "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#fdf0d5] px-2.5 py-0.5 text-[13px] font-extrabold text-[#6b4a10] tabular-nums @max-[480px]:hidden",
  ask: "flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#1b7f88] bg-white px-3 text-[13px] font-extrabold text-[#0f3d40] aria-pressed:bg-[#e6f0ef]",
  tpill: "whitespace-nowrap rounded-full bg-[#f3ead6] px-2.5 py-1 text-[13px] font-black text-[#4e6667] @max-[480px]:hidden",
  body: () => "mx-auto flex min-h-0 w-full max-w-[760px] flex-1 flex-col gap-2 px-2 pt-2",
  buddy: "flex flex-none items-center gap-2 px-1",
  bird: "h-12 w-12 flex-none overflow-hidden rounded-full bg-[#e9f6f3] [&_svg]:mx-auto [&_svg]:mt-0.5 [&_svg]:block [&_svg]:h-[50px] [&_svg]:w-[48px]",
  say: "min-w-0 flex-1 rounded-[16px] border-2 border-[#e8dcc3] bg-white px-2.5 py-1.5 text-[14px] leading-[1.35]",
  paper: PC_PAPER,
  big: `m-0 ${TITLE_FONT} li-display text-[28px] font-semibold leading-[1.1] text-[#0f3d40]`,
  bigSoft: `m-0 ${TITLE_FONT} li-display text-[28px] font-semibold leading-[1.1] text-[#0f3d40]`,
  bigIntro: `m-0 ${TITLE_FONT} li-display text-[26px] font-semibold leading-[1.15] text-[#0f3d40]`,
  stem: `${TITLE_F} text-[20px] font-medium leading-[1.35]`,
  part: "relative flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pb-3 pt-2.5",
  lab: `self-start pr-12 ${TITLE_FONT} text-[16px] font-semibold text-[#4e6667]`,
  mk: `absolute right-0 top-2.5 ${TITLE_FONT} text-[16px] text-[#4e6667]`,
  ptext: `${TITLE_F} text-[18px] font-medium leading-[1.4]`,
  arow: "flex flex-wrap items-center gap-2",
  ans: (st: "" | "no" | "ok" | "shown" = "", div = false) => cx(
    `w-full min-w-0 rounded-[0.75rem] border-[1.5px] px-3.5 py-2 ${TITLE_FONT} text-[20px] font-semibold ${FOCUS3}`,
    st === "no" ? "border-[#b5462d] bg-white" : st === "ok" ? "border-[#17796f] bg-[#e5f2ee]" : "border-[#d6d2c6] focus:border-[#1b7f88]",
    st === "shown" ? "bg-[#f8f4ea] text-[#8a928e]" : st === "" ? "bg-white text-[#0f3d40]" : "text-[#0f3d40]",
    "placeholder:text-[#5f716f] placeholder:opacity-100",
    div && "flex min-h-[50px] items-center",
  ),
  ghostLeft: "min-h-[44px] cursor-pointer self-start p-0 text-[13px] font-extrabold text-[#4e6667] underline underline-offset-3 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-45",
  stamp: "flex flex-wrap items-center gap-1.5 self-start",
  line: `flex items-center gap-2.5 ${TITLE_FONT} text-[17px] [&>div]:min-w-0 [&>div]:flex-1`,
  chat: "flex h-full flex-col overflow-hidden rounded-t-[20px] border-2 border-b-0 border-[#efe4cc] bg-white",
  chatLog: "flex flex-1 flex-col gap-2 overflow-auto p-3",
  bub: (who: "t" | "s") => cx("max-w-[92%] rounded-[16px] px-3 py-2 text-[14px]", who === "t" ? "self-start bg-[#e3f2f3]" : "self-end bg-[#fdebc8]"),
  chipBtn: "min-h-[44px] cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white px-3 py-1.5 text-[13px] font-extrabold",
  total: "relative z-[6] flex-none border-t border-[#e4e1d8] bg-white",
  totalIn: "mx-auto flex w-full max-w-[760px] flex-col items-stretch gap-2 px-4 py-2.5 [&_p]:m-0 [&_p]:text-[14px]",
  totalH: "m-0 text-[19px] font-extrabold text-[#17796f]",
  /* the note ("back tomorrow · 1 s") gets its own line under the title, so the title doesn't wrap word by word */
  rli: "flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t-2 border-dashed border-[#f3ead6] py-2.5 [&>em]:order-last [&>em]:basis-full [&>em]:pl-9",
  rn: `w-6 flex-none text-center ${TITLE_FONT} text-[17px] text-[#4e6667]`,
  rt: "min-w-0 flex-1 text-[15px]",
  rm: (zero: boolean) => cx(`flex-none ${TITLE_FONT} text-[16px] font-bold`, zero ? "text-[#8a928e]" : "text-[#1b7f88]"),
  rules: "m-0 flex flex-col gap-2 pl-5 text-[15px] [&_b]:font-black [&_b]:text-[#0f3d40]",
  cpres: "flex flex-wrap items-center gap-4",
  cpbig: (ok: boolean) => cx("flex h-28 w-28 flex-none flex-col items-center justify-center rounded-full px-2 text-center", ok ? "bg-[#e5f2ee] text-[#17796f]" : "bg-[#fdf0d5] text-[#8a5a10]"),
  cpbigNum: "[font-family:var(--font-display,Fraunces,Georgia,serif)] text-[30px] font-medium leading-none tracking-[-0.02em]",
  cpbigSub: "text-[13px] font-black leading-tight",
  arTitle: "min-w-0 flex-1 text-[16px]",
  arline: "grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 text-[14px] text-[#4e6667]",
  bar: "sticky bottom-0 z-[5] -mx-4 flex flex-wrap items-center gap-2 border-t border-[#e4e1d8] bg-white px-4 py-2",
  barFlat: "flex flex-wrap items-center gap-2 pt-1",
};

/** phase 19: true on phone and tablet. */
export const useCompact = () => isCompact(useDevice());
/* phase 35: in the Focus look there is no hornbill inside lessons, papers and checkpoints (plan 5, "Lesson"). The
 * bird box is hidden and the speech bubble becomes a plain coach note (no pointer up to the bird). Every screen that
 * draws the buddy through usePaper() gets this for free: practice paper, checkpoint, review, recheck, mocks, English. */
const P_FOCUS: typeof P = {
  ...P,
  bird: "hidden",
  say: "w-[230px] rounded-[12px] border border-[#e4e1d8] bg-white px-3.5 py-2.5 text-left text-[15px] font-semibold text-[#0f3d40]",
};
const PC_FOCUS: typeof P = {
  ...PC,
  bird: "hidden",
  say: "min-w-0 flex-1 rounded-[10px] border border-[#e4e1d8] bg-white px-2.5 py-1.5 text-[14px] font-semibold leading-[1.35]",
};
/** phase 19: the exam-paper classes for this device (desktop gets P, unchanged). Phase 35: and for this look. */
export const usePaper = (): typeof P => {
  const compact = isCompact(useDevice()), focus = useFocusLook();
  return compact ? (focus ? PC_FOCUS : PC) : focus ? P_FOCUS : P;
};

/** Animation classes for the hornbill and new rows (prototype li-q3hop / li-q3dance / li-q3shake / li-q3rise). */
export const ANIM = {
  hop: "animate-[li-q3hop_.6s_ease-out] motion-reduce:animate-none",
  dance: "animate-[li-q3dance_1.1s_ease-in-out] motion-reduce:animate-none",
  shake: "animate-[li-q3shake_.28s_ease-in-out] motion-reduce:animate-none",
  rise: "animate-[li-q3rise_.35s_ease-out_both] motion-reduce:animate-none",
};
