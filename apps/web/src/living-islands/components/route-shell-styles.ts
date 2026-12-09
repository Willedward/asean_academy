/* The calm page pieces the standalone Living Islands screens (Mixed problems islands, maths mocks) share with the lesson
 * and topic island screens: cream page, white hairline cards, Fraunces page title, gold and teal game buttons. A plain
 * module, so server components can use the class names too. */
import { PAGE_TITLE } from "./calm/calm";
import { GAME_BACK, GAME_FOCUS, GAME_PRESS, GOLD_BTN, TEAL_BTN } from "./game-ui";

export const RS = {
  /** The page column inside the shell. */
  page: "mx-auto flex w-full max-w-[880px] flex-col gap-4 px-4 pt-4 pb-12 text-[#0f3d40] md:px-8 md:pt-8",
  eyebrow: "m-0 text-[13px] font-black uppercase tracking-[.08em] text-[#4e6667]",
  /* Fraunces like the lesson title (the study look sets h1 in Figtree otherwise) */
  title: `${PAGE_TITLE} text-[30px] md:text-[38px] [font-family:var(--font-display,Fraunces),Georgia,serif]! [font-weight:560]!`,
  lead: "m-0 max-w-[68ch] text-[16px] leading-[1.5] text-[#4e6667]",
  card: "flex flex-col gap-2.5 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-5 py-4",
  /** The practice card look of the lesson screen: a sea panel. */
  sea: "flex flex-col gap-2.5 rounded-[1.5rem] bg-[#e6f0ef] px-5 py-4",
  h2: "li-title m-0 font-ns text-[20px] font-bold text-[#0f3d40]",
  text: "m-0 max-w-[68ch] text-[15px] leading-[1.55] text-[#0f3d40]",
  small: "m-0 text-[13px] text-[#4e6667]",
  chip: "inline-flex items-center gap-1.5 self-start rounded-full bg-[#e6f0ef] px-2.5 py-[3px] text-[12px] font-extrabold text-[#0f3d40]",
  /** A chip on the sea panel. */
  chipOnSea: "inline-flex items-center gap-1.5 self-start rounded-full bg-white px-2.5 py-[3px] text-[12px] font-extrabold text-[#0f3d40]",
  done: "inline-flex items-center gap-1.5 self-start rounded-full bg-[#e6f0ef] px-2.5 py-[3px] text-[12px] font-extrabold text-[#17796f]",
  /** The gold main button (lesson "Start practice"). */
  primary: `inline-flex min-h-11 cursor-pointer items-center justify-center self-start rounded-[16px] px-5 py-[9px] text-[15px] font-black text-ns-ink no-underline ${GOLD_BTN.md} ${GAME_FOCUS} ${GAME_PRESS}`,
  /** The teal second button. */
  teal: `inline-flex min-h-11 cursor-pointer items-center justify-center self-start rounded-[16px] px-5 py-[9px] text-[15px] font-black no-underline ${TEAL_BTN.md} ${GAME_FOCUS} ${GAME_PRESS}`,
  /** A quiet white button. */
  quiet: `inline-flex min-h-11 cursor-pointer items-center justify-center self-start rounded-[16px] border-2 border-b-4 border-[#e2d5b8] bg-white px-4 py-2 text-[15px] font-extrabold text-ns-ink no-underline hover:bg-[#fdebc8] disabled:cursor-not-allowed disabled:opacity-60 ${GAME_FOCUS} ${GAME_PRESS}`,
  back: `${GAME_BACK} no-underline`,
} as const;
