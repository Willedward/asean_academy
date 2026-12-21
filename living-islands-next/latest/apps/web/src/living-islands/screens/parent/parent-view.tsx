"use client";

/* ------------------------------------------------------------------------------------------------
 * The parent's view (prototype pvmod.js as in v25, plus regmod.js v25.15 for the monthly email by subject).
 * A private link, no sign-in, scores only, never answers. Stops after 30 days or when the student turns it off.
 * A calm separate web page: thin lines, no game look, fades only (Tailwind, from the prototype's .pv* styles).
 *
 * Screens: the message with the link, the report (first check, or first vs final), the link stopped page
 * (expired or turned off) and the monthly email (V2). Each opens on a phone or a computer, in English or Bahasa
 * Indonesia. The dark bar on top is the prototype's reviewer bar (switch screen, report, device, language).
 * The report has the free call booking sheet (V2). The monthly email is the approved monthly parent report
 * (phase 17, numbers from month-report.ts).
 *
 * Mount it full screen: the lead puts it `absolute inset-0` in the 1280 x 800 stage. Close (the bar's button or
 * Escape) calls onClose. Shared links and the parent's details come from parent-store.ts, which the student's
 * shared links page also uses.
 * ---------------------------------------------------------------------------------------------- */
import { useTrack } from "../../student-store";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { ISLANDS } from "../../course";
import { sampleProgress } from "../../sample-progress";
import { samplePlayer } from "../../sample-player";
import type { Band } from "../pages/me/data";
import {
  CHECK_DATE, DAY, FINAL_CHECK, FIRST_CHECK, NOTES, SAMPLE_PARENT, SAMPLE_PLAN, SELECTION_TEST_MONTH, SLOTS,
  compareChecks, nextTopics, strongTopics, subjectLine, words,
  type CheckResult, type Lang, type ParentPlan, type ReportKind, type Topic, type Words,
} from "./parent-data";
import {
  MONTHS_EN as MON_EN, SAMPLE_MONTH, SAMPLE_PREV_MONTH, SAMPLE_SENT, cycleDates, fmtTime, monthReport, totals,
  type CycleDate, type CycleKey, type MetricRow, type SubjectKey,
} from "./month-report";
import { parentStore, useParentStore, type SharedLink } from "./parent-store";
import { BP, BrandHead, BrandLogo, PAGE } from "./parent-brand";
import { FOCUS, TickIcon } from "../../components/brand-ui";
import { WaffleGrid } from "../../components/calm/calm";
import { useInitialDev, PV_BAR, PV_CLOSE, PV_PHONE, PV_SCROLL, PV_WIN, PvChrome, PvNotes, PvSeg, PvTitle, PvCompact, PvToast, PvUrl, StageLayer, pvStage, usePvCompact } from "../misc/stage-layer";
import { dk } from "../../lib/dark";

export type ParentScreen = "message" | "report" | "compare" | "expired" | "email";
type Scr = "msg" | "report" | "gone" | "email";
type Dev = "phone" | "desk";
type Gone = "expired" | "off";

export interface ParentViewProps {
  view: ParentScreen;
  lang?: "en" | "id";
  onClose: () => void;
  /** For "message" and "expired": which report the link is for (default: first check). */
  kind?: ReportKind;
  /** For "expired": "off" shows "This link was turned off". Without it, the Demo menu's case: the first link has expired. */
  gone?: Gone;
  /** The student's first name (default: the sample player). */
  name?: string;
  /** Maths island index the student is on, for the email (default: sample progress). */
  mathsIsland?: number;
  /** The student's study plan (default: none set up, as in the prototype). */
  plan?: ParentPlan | null;
  /** Selection test month, e.g. "April 2027". */
  test?: string;
}

interface Call { slot: number | null; cl: Lang; phone: string; err: string; done: boolean }

const FALLBACK_LINK: SharedLink = { k: "first", code: "7Kp2-Xq9m", sd: 23, sm: 9, ud: 22, um: 10, status: "active", opened: false };

/* ---------------- Tailwind class bundles ----------------
 * They replace the prototype's .pv* classes (pages.css), in the calm brand look (parent-brand.tsx): Figtree, off-white
 * page, white cards with a hairline, sand tiles, teal pills, teal bars on sea. Rules for one kind of child (".pvcard p")
 * are written as `[&_p]:` on the parent, the computer and phone rules (".pv-desk .pvgrid") as `in-[.pv-desk]:`,
 * because the stage carries the marker class pv-desk or pv-phone (see pvStage). */
const CARD_BASE = "flex flex-col gap-3 rounded-[20px] border bg-white p-5 in-[.pv-desk]:p-6 [&_h2]:m-0 [&_h2]:text-[20px] [&_h2]:font-bold [&_h2]:leading-[1.3] [&_h2]:tracking-[-0.01em] [&_h2]:text-[#0f3d40] [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]";
const LIST = "m-0 flex list-none flex-col gap-[10px] p-0 text-[15px] text-[#0f3d40]";
const BR_BASE = "grid items-center gap-2 text-[14px] text-[#0f3d40] [&>span:first-child]:min-w-0 [&>span:first-child]:overflow-hidden [&>span:first-child]:text-ellipsis [&>span:first-child]:whitespace-nowrap [&_b]:text-right [&_b]:text-[13px] [&_b]:font-semibold [&_b]:tabular-nums";
const MAIN_FX = "mx-auto box-border flex max-w-[760px] flex-col animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:gap-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-6";
const SLOTS_BASE = `flex gap-[6px] [&_button]:min-h-[44px] [&_button]:cursor-pointer [&_button]:rounded-[12px] [&_button]:border [&_button]:border-[#e4e1d8] [&_button]:bg-white [&_button]:px-3 [&_button]:py-[10px] [&_button]:text-left [&_button]:text-[15px] [&_button]:font-semibold [&_button]:text-[#0f3d40] [&_button:hover]:border-[#1b7f88] [&_button[aria-pressed=true]]:border-[#1b7f88] [&_button[aria-pressed=true]]:bg-[#e6f0ef] [&_button[aria-pressed=true]]:shadow-[inset_0_0_0_1px_#1b7f88]`;
const TILE = "rounded-[12px] bg-[#f2f0e9] px-3 py-[10px]";
/* Calm islands (Dec 2026, direction item 6): the report card the landing page promises. Fraunces for the headline and
 * the big numbers, and a grid of squares for the marks (one square per mark). */
const DISP = "font-[family-name:var(--font-display)] font-semibold tracking-[-0.02em]";
/** The marks as a grid of squares on a sea panel, with the number beside it. */
function MarksGrid({ w, got, max, title }: { w: Words; got: number; max: number; title: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[16px] bg-[#e6f0ef] px-4 py-3">
      <WaffleGrid got={got} max={max} cols={16} size={9} gap={3} label={w.t(got + " of " + max + " marks", got + " dari " + max + " nilai")} />
      <div className="flex min-w-0 flex-col gap-[2px]">
        <span className="text-[13px] font-semibold text-[#4e6667]">{title}</span>
        <b className={`${DISP} text-[30px] leading-none text-[#0f3d40] tabular-nums`}>{got}<small className="ml-1 font-[Figtree,sans-serif] text-[14px] font-semibold tracking-normal text-[#4e6667]">{w.t("of " + max + " marks", "dari " + max + " nilai")}</small></b>
        <span className="text-[13px] text-[#4e6667]">{w.t("One square per mark. Filled squares are marks earned.", "Satu kotak per nilai. Kotak terisi adalah nilai yang didapat.")}</span>
      </div>
    </div>
  );
}
const C = {
  card: `${CARD_BASE} border-[#e4e1d8]`,
  cardCall: `${CARD_BASE} relative border-[#1b7f88] shadow-[inset_0_0_0_1px_#1b7f88]`,
  cardSoft: `${CARD_BASE} border-transparent bg-[#f2f0e9]!`,
  fine: "text-[13px]! text-[#4e6667]!",
  v2: BP.v2,
  btn: BP.btn,
  btnG: BP.btnG,
  link: BP.link.replace("text-[15px] ", ""),
  main: `${MAIN_FX} gap-4 p-4`,
  gone: `${MAIN_FX} items-start gap-3 px-5 pt-14 pb-4 text-left [&_h1]:m-0 [&_h1]:text-[30px] [&_h1]:font-[family-name:var(--font-display)] [&_h1]:font-semibold [&_h1]:leading-[1.15] [&_h1]:tracking-[-0.02em] [&_h1]:text-balance [&_p]:m-0 [&_p]:max-w-[460px] [&_p]:text-[16px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]`,
  hero: "flex flex-col gap-3 rounded-[20px] border border-[#e4e1d8] bg-white p-5 in-[.pv-desk]:p-7 [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]",
  heroH1: `${BP.h1.replace("font-extrabold", "")} ${DISP}`,
  eye: `text-balance ${BP.eye}`,
  means: `${TILE} px-4! py-3!`,
  legend: "flex gap-4 text-[13px] font-medium text-[#4e6667] [&_i]:mr-[6px] [&_i]:inline-block [&_i]:h-3 [&_i]:w-3 [&_i]:rounded-full [&_i]:align-[-1px]",
  stats: `grid grid-cols-2 gap-2 in-[.pv-desk]:grid-cols-4 [&>div]:flex [&>div]:flex-col [&>div]:gap-[2px] [&>div]:rounded-[12px] [&>div]:bg-[#f2f0e9] [&>div]:px-3 [&>div]:py-[10px] [&_span]:text-[13px] [&_span]:font-medium [&_span]:text-[#4e6667] [&_b]:text-[28px] [&_b]:font-[family-name:var(--font-display)] [&_b]:font-semibold [&_b]:tracking-[-0.02em] [&_b]:leading-[1.1] [&_b]:tabular-nums [&_small]:text-[13px] [&_small]:font-medium [&_small]:text-[#4e6667]`,
  grid: "grid grid-cols-1 gap-4 in-[.pv-desk]:grid-cols-2",
  ok: `${LIST} [&_li]:grid [&_li]:grid-cols-[16px_1fr_auto] [&_li]:items-baseline [&_li]:gap-x-2 [&_li>svg]:self-start [&_li>svg]:mt-[3px] [&_em]:whitespace-nowrap [&_em]:text-[14px] [&_em]:font-semibold [&_em]:not-italic [&_em]:tabular-nums [&_em]:text-[#4e6667]`,
  next: `${LIST} [counter-reset:n] [&_li]:grid [&_li]:grid-cols-[24px_1fr] [&_li]:gap-x-[10px] [&_li]:[counter-increment:n] [&_li]:before:row-span-2 [&_li]:before:flex [&_li]:before:h-6 [&_li]:before:w-6 [&_li]:before:items-center [&_li]:before:justify-center [&_li]:before:rounded-full [&_li]:before:bg-[#e6f0ef] [&_li]:before:text-[13px] [&_li]:before:font-bold [&_li]:before:text-[#176f77] [&_li]:before:content-[counter(n)] [&_b]:font-semibold [&_span]:text-[14px] [&_span]:text-[#4e6667]`,
  help: `${LIST} [counter-reset:h] [&_li]:flex [&_li]:gap-[10px] [&_li]:leading-[1.5] [&_li]:[counter-increment:h] [&_li]:before:flex [&_li]:before:h-6 [&_li]:before:w-6 [&_li]:before:flex-none [&_li]:before:items-center [&_li]:before:justify-center [&_li]:before:rounded-full [&_li]:before:bg-[#e6f0ef] [&_li]:before:text-[13px] [&_li]:before:font-bold [&_li]:before:text-[#176f77] [&_li]:before:content-[counter(h)]`,
  all: "[&_summary]:flex in-[[data-compact]]:[&_summary]:min-h-11 [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:gap-2 [&_summary]:rounded-[4px] [&_summary]:text-[15px] [&_summary]:font-semibold [&_summary]:text-[#176f77] [&_summary::-webkit-details-marker]:hidden [&_summary]:before:text-[20px] [&_summary]:before:leading-none [&_summary]:before:content-['›'] [&_summary]:before:[transition:transform_.15s] open:[&_summary]:before:[transform:rotate(90deg)]",
  bars: "mt-3 mb-2 flex flex-col gap-2",
  br: `${BR_BASE} grid-cols-[1fr_90px_44px] in-[.pv-desk]:grid-cols-[1fr_200px_48px]`,
  brTwo: `${BR_BASE} grid-cols-[1fr_80px_78px] in-[.pv-desk]:grid-cols-[1fr_200px_84px]`,
  b: "h-2 overflow-hidden rounded-full bg-[#e6f0ef] [&_i]:block [&_i]:h-full [&_i]:rounded-full [&_i]:bg-[#1b7f88]",
  b2: "flex flex-col gap-[2px] [&_i]:block [&_i]:h-[5px] [&_i]:rounded-full",
  lvh: "mt-2 text-[13px] font-semibold text-[#4e6667]",
  week: "flex gap-[5px] [&_span]:flex-1 [&_span]:rounded-full [&_span]:bg-[#f2f0e9] [&_span]:py-[6px] [&_span]:text-center [&_span]:text-[13px] [&_span]:font-semibold [&_span]:text-[#4e6667]",
  foot: "mx-auto flex max-w-[760px] flex-col gap-1 px-4 pt-2 pb-6 [&_p]:m-0 [&_p]:text-left [&_p]:text-[13px] [&_p]:leading-[1.45] [&_p]:text-[#4e6667] in-[.pv-desk]:px-6",
  chat: "flex h-full flex-col bg-[#efe6d2]",
  chtop: "flex items-center gap-[10px] bg-[#0f3d40] px-4 pt-[14px] pb-[10px] text-white [&_small]:block [&_small]:text-[13px] [&_small]:text-[#9bdccf] [&_b]:text-[16px]",
  av: "flex h-9 w-9 items-center justify-center rounded-full bg-[#e6f0ef] font-bold text-[#0f3d40]",
  chbody: "flex flex-1 flex-col items-start gap-[10px] p-[14px]",
  day: "self-center rounded-[8px] bg-white px-[10px] py-[3px] text-[13px] font-semibold text-[#4e6667]",
  bub: "flex max-w-[300px] flex-col gap-[6px] rounded-[4px_16px_16px_16px] bg-white px-3 pt-[10px] pb-2 text-[15px] leading-[1.4] shadow-[0_1px_1px_rgba(15,61,64,.12)] [&_p]:m-0",
  lnk: "break-all font-semibold text-[#176f77] underline",
  /* audit F-103: no thick side stripe; a small teal dot in front of the title marks the link preview */
  prev: `flex cursor-pointer flex-col items-start gap-[3px] rounded-[12px] border border-[#d6e4e2] bg-[#f4f8f6] px-[11px] py-[9px] text-left text-[#0f3d40] [&_b]:text-[15px] [&_b]:font-bold [&_b]:before:mr-2 [&_b]:before:inline-block [&_b]:before:size-2 [&_b]:before:rounded-full [&_b]:before:bg-[#1b7f88] [&_b]:before:align-[2px] [&_b]:before:content-[''] [&_small]:text-[13px] [&_small]:font-medium [&_small]:text-[#4e6667] ${FOCUS}`,
  time: "self-end text-[12px] text-[#4e6667]",
  tap: "ml-1 text-[13px] font-semibold text-[#4e6667]",
  /* the email: the inbox header, then the message on a white sheet */
  mail: "min-h-full bg-[#f2f0e9] pb-4 in-[.pv-desk]:pb-8",
  mhead: "flex flex-col gap-2 border-b border-[#e4e1d8] bg-white px-4 py-[14px] in-[.pv-desk]:px-6 [&_dl]:m-0 [&_dl]:grid [&_dl]:grid-cols-[auto_1fr] [&_dl]:gap-x-[10px] [&_dl]:gap-y-[3px] [&_dl]:text-[13px] [&_dt]:font-medium [&_dt]:text-[#4e6667] [&_dd]:m-0 [&_dd]:min-w-0 [&_dd]:text-[#0f3d40] [&_dd]:[overflow-wrap:anywhere] [&_dd_b]:font-semibold",
  mbody: "mx-3 mt-3 flex max-w-[600px] flex-col gap-3 rounded-[20px] border border-[#e4e1d8] bg-white px-4 pt-5 pb-6 in-[.pv-desk]:mx-auto in-[.pv-desk]:mt-6 in-[.pv-desk]:px-8 in-[.pv-desk]:pt-7 in-[.pv-desk]:pb-8 [&_h1]:mt-2 [&_h1]:mb-0 [&_h1]:text-[28px] [&_h1]:font-[family-name:var(--font-display)] [&_h1]:font-semibold [&_h1]:leading-[1.15] [&_h1]:tracking-[-0.02em] [&_h1]:text-balance [&_h2]:mt-3 [&_h2]:mb-0 [&_h2]:text-[17px] [&_h2]:font-bold [&_h2]:text-[#0f3d40] [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55] [&_p]:text-[#0f3d40]",
  split: "flex h-2 gap-[2px] overflow-hidden rounded-full bg-[#e6f0ef] [&_i]:block [&_i]:min-w-[6px]",
  subs: "flex flex-col gap-2",
  /* audit F-103: the subject colour is a small dot before the subject name, not a thick left stripe */
  sub: "flex flex-col gap-[3px] rounded-[12px] border border-[#e4e1d8] bg-white px-3 py-[10px] [&_p]:text-[14px]! [&_p]:leading-[1.45]!",
  subh: "flex items-baseline justify-between gap-[10px] [&_b]:text-[15px] [&_b]:font-semibold [&_b]:text-[#0f3d40] [&_span]:whitespace-nowrap [&_span]:text-[13px] [&_span]:font-medium [&_span]:tabular-nums [&_span]:text-[#4e6667]",
  q: "rounded-[12px] bg-[#e6f0ef] px-4 py-3 font-semibold",
  sheet: "absolute inset-0 z-[5] flex items-end justify-center bg-[rgba(15,61,64,.4)] in-[.pv-desk]:items-center",
  sheetin: "box-border flex w-full max-w-[460px] flex-col gap-3 rounded-t-[20px] bg-white p-5 font-[Figtree,sans-serif] text-[#0f3d40] shadow-[0_-8px_30px_rgba(15,61,64,.18)] animate-[li-pvup_.25s_ease_both] motion-reduce:animate-none in-[.pv-desk]:rounded-[20px] [&_h3]:m-0 [&_h3]:text-[22px] [&_h3]:font-bold [&_h3]:tracking-[-0.01em] [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.5] [&_p]:text-[#0f3d40]",
  row: "flex flex-wrap items-center gap-2",
  rowSp: "flex flex-nowrap items-center justify-between gap-2",
  x2: `h-10 w-10 flex-none cursor-pointer rounded-full bg-[#f2f0e9] text-[22px] text-[#0f3d40] hover:bg-[#e4e1d8] ${FOCUS}`,
  lab: "text-[14px] font-semibold",
  slots: `${SLOTS_BASE} flex-col`,
  slotsTwo: `${SLOTS_BASE} flex-row [&_button]:flex-1`,
  fld: "flex flex-col gap-1 text-[14px] font-semibold [&_input]:rounded-[12px] [&_input]:border [&_input]:border-[#7f9292] [&_input]:bg-white [&_input]:px-3 [&_input]:py-[10px] [&_input]:text-[16px] [&_input]:font-medium [&_input]:text-[#0f3d40]",
  err: "rounded-[12px] bg-[#fbeeec] px-3 py-2 font-semibold text-[14px]! text-[#a3291d]!",
  /* the monthly report (phase 17) */
  two: "grid grid-cols-1 gap-2 in-[.pv-desk]:grid-cols-2",
  pick: "flex flex-col gap-[3px] rounded-[20px] border px-4 py-[14px] [&_b]:text-[20px] [&_b]:font-bold [&_b]:leading-[1.25] [&_b]:text-[#0f3d40] [&_small]:text-[13px] [&_small]:font-medium [&_small]:text-[#4e6667] [&_p]:mt-1! [&_p]:text-[14px]! [&_p]:leading-[1.45]!",
  pickEye: BP.eye,
  cmp: `grid grid-cols-2 gap-2 [&>div]:flex [&>div]:flex-col [&>div]:gap-[2px] [&>div]:rounded-[12px] [&>div]:bg-[#f2f0e9] [&>div]:px-3 [&>div]:py-[10px] [&_b]:text-[24px] [&_b]:font-[family-name:var(--font-display)] [&_b]:font-semibold [&_b]:tracking-[-0.02em] [&_b]:leading-[1.15] [&_b]:tabular-nums [&>div>span]:text-[13px] [&>div>span]:font-medium [&>div>span]:leading-[1.3] [&>div>span]:text-[#4e6667] [&_small]:mt-1 [&_small]:flex [&_small]:flex-wrap [&_small]:items-center [&_small]:gap-x-[6px] [&_small]:gap-y-[2px] [&_small]:text-[13px] [&_small]:font-medium [&_small]:text-[#4e6667] [&_em]:rounded-full [&_em]:bg-white [&_em]:px-[7px] [&_em]:py-[1px] [&_em]:text-[13px] [&_em]:font-semibold [&_em]:not-italic [&_em]:tabular-nums [&_em]:text-[#4e6667] [&_em]:whitespace-nowrap`,
  dates: "m-0 flex list-none flex-col gap-[6px] p-0 [&_li]:grid [&_li]:grid-cols-[1fr_auto] [&_li]:items-baseline [&_li]:gap-x-2 [&_li]:rounded-[12px] [&_li]:border [&_li]:border-[#e4e1d8] [&_li]:px-3 [&_li]:py-2 [&_li]:text-[14px] [&_li]:in-[.pv-desk]:grid-cols-[170px_1fr_auto] [&_b]:font-semibold [&_b]:text-[#0f3d40] [&_span]:col-start-1 [&_span]:text-[#4e6667] [&_span]:in-[.pv-desk]:col-start-2 [&_span]:in-[.pv-desk]:row-start-1 [&_em]:col-start-2 [&_em]:row-start-1 [&_em]:in-[.pv-desk]:col-start-3 [&_em]:rounded-full [&_em]:bg-[#f2f0e9] [&_em]:px-[8px] [&_em]:py-[1px] [&_em]:text-[13px] [&_em]:font-medium [&_em]:not-italic [&_em]:text-[#4e6667]",
  att: `mt-2 flex w-full cursor-pointer items-center gap-3 rounded-[12px] border border-[#e4e1d8] bg-white px-3 py-[10px] text-left text-[#0f3d40] hover:border-[#1b7f88] [&_b]:text-[15px] [&_b]:font-semibold [&_small]:text-[13px] [&_small]:font-medium [&_small]:text-[#4e6667] ${FOCUS}`,
  attIc: "flex h-10 w-9 flex-none items-center justify-center rounded-[6px] bg-[#0f3d40] text-[11px] font-bold tracking-[.04em] text-white",
  never: `mt-2 ${TILE} px-4! py-3! text-[14px]! leading-[1.5]!`,
  tick: "flex h-12 w-12 items-center justify-center rounded-full bg-[#1b7f88] text-white [&_svg]:h-6 [&_svg]:w-6",
};

/* ---------------- small pieces ---------------- */

/** The logo. `prev`: inside the link preview in the chat and on the email (smaller). */
function Logo({ prev }: { prev?: boolean }) {
  return <BrandLogo small={prev} />;
}
function Lock({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="2" fill="currentColor" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
function Head({ w, tag, setLang }: { w: Words; tag: string; setLang: (l: Lang) => void }) {
  return <BrandHead w={w} setLang={setLang} tag={tag ? <><Lock size={13} />{tag}</> : undefined} />;
}
const topicLine = (w: Words, t: Topic) => t.code + " · " + t.title + (t.level === 2 ? w.t(" (Level 2)", " (Level 2)") : "");

interface Pt { pct: number; cls: "was" | "now"; band: Band; label: string }
/** Where the score sits on William's band lines: under 50, under 80, 80 and up. */
function Scale({ w, pts }: { w: Words; pts: Pt[] }) {
  const last = pts[pts.length - 1];
  const zones: Band[] = ["getting_started", "on_track", "ahead"];
  return (
    <div className="mt-1 flex flex-col gap-[6px]" role="img" aria-label={pts.map((p) => p.label + " " + w.num(p.pct) + "%").join(", ")}>
      <div className="grid grid-cols-[50fr_30fr_20fr] items-end text-[13px] font-medium leading-[1.2] text-[#4e6667]">
        {zones.map((b, i) => (
          <span key={b} className={`${i ? "border-l border-dashed border-[#a9bcbc] pl-[6px] pr-[2px]" : "px-[2px]"}${last?.band === b ? " font-semibold text-[#0f3d40] before:mr-[5px] before:inline-block before:h-[7px] before:w-[7px] before:rounded-full before:bg-[#1b7f88] before:align-[1px] before:content-['']" : ""}`}>{w.band(b)}</span>
        ))}
      </div>
      <div className="relative grid h-[14px] grid-cols-[50fr_30fr_20fr] gap-[3px]">
        <i className="rounded-full bg-[#f2f0e9]" /><i className="rounded-full bg-[#e6f0ef]" /><i className="rounded-full bg-[#c9e1e0]" />
        {pts.map((p) => <b key={p.cls} className={`absolute top-1/2 -mt-[10px] -ml-[10px] h-5 w-5 rounded-full border-[3px] ${p.cls === "now" ? "border-white bg-[#0f3d40] shadow-[0_0_0_2px_#0f3d40]" : "border-[#7f9292] bg-white"}`} style={{ left: Math.min(98.5, Math.max(1.5, p.pct)) + "%" }} />)}
      </div>
      <div className="relative h-[14px] text-[12px] font-medium tabular-nums text-[#4e6667]"><span className="absolute" style={{ left: 0 }}>0%</span><span className="absolute -translate-x-1/2" style={{ left: "50%" }}>50%</span><span className="absolute -translate-x-1/2" style={{ left: "80%" }}>80%</span><span className="absolute -translate-x-full" style={{ left: "100%" }}>100%</span></div>
    </div>
  );
}
function reason(w: Words, p: number, late?: boolean) {
  if (late && p < 50) return w.t("Needs the most practice before the test.", "Paling perlu dilatih sebelum tes.");
  if (p < 50) return w.t("The course starts here, to build the foundation.", "Kursus dimulai di sini untuk membangun dasar.");
  if (p < 80) return w.t("Partly there. Practice turns this into reliable marks.", "Sebagian sudah dikuasai. Latihan akan membuatnya konsisten.");
  return w.t("Already strong; a quick stretch review.", "Sudah kuat; cukup diulas sebagai tantangan.");
}
function bandMeans(w: Words, n: string, b: Band) {
  return {
    getting_started: w.t("Getting started means there's a good amount to learn before the test, and that's normal this early. The course begins with the basics.", "Baru memulai berarti masih cukup banyak yang perlu dipelajari sebelum tes, dan itu wajar di tahap awal. Kursus dimulai dari dasar."),
    on_track: w.t("On track means " + n + " already knows a good part of what the entry test expects at this stage. Regular practice turns the rest into reliable marks.", "Sesuai jalur berarti " + n + " sudah menguasai sebagian besar yang diharapkan tes masuk di tahap ini. Latihan rutin akan mengubah sisanya menjadi nilai yang konsisten."),
    ahead: w.t("Ahead means " + n + " already scores well on most topics. Practice now is about staying sharp and trying harder questions.", "Lebih maju berarti nilai " + n + " sudah baik di sebagian besar topik. Latihan sekarang untuk menjaga kemampuan dan mencoba soal yang lebih sulit."),
  }[b];
}
function TopicNote({ w }: { w: Words }) {
  return w.lang === "id" ? <p className={C.fine}>Nama topik ditulis dalam bahasa Inggris, sama seperti di tes dan di aplikasi.</p> : null;
}
function LevelHead({ w, n }: { w: Words; n: number }) { return <span className={C.lvh}>{w.t("Level " + n + " topics", "Topik Level " + n)}</span>; }

function PlanCard({ w, n, plan, test }: { w: Words; n: string; plan: ParentPlan | null; test: string }) {
  const title = <h2>{w.t(n + "'s study plan", "Rencana belajar " + n)}</h2>;
  if (!plan) return <section className={C.card}>{title}<p>{w.t(n + " hasn't set up a study plan yet. It takes a minute in the app, under Plan.", n + " belum membuat rencana belajar. Hanya butuh satu menit di aplikasi, di menu Plan.")}</p></section>;
  const names = DAY[w.lang], days = names.filter((_, i) => plan.days[i]), dc = days.length;
  const dl = days.length > 1 ? days.slice(0, -1).join(", ") + w.t(" and ", " dan ") + days[days.length - 1] : (days[0] ?? "");
  return (
    <section className={C.card}>
      {title}
      <div className={C.week} aria-hidden="true">{names.map((d, i) => <span key={d} className={plan.days[i] ? "bg-[#1b7f88]! text-white!" : ""}>{d}</span>)}</div>
      <p>{w.t("Practises " + dc + " days a week (" + dl + "), about " + plan.perDay + " lesson" + (plan.perDay > 1 ? "s" : "") + " a day of 10 minutes each, until the selection test in " + w.test(test) + ".", "Belajar " + dc + " hari seminggu (" + dl + "), sekitar " + plan.perDay + " pelajaran sehari, masing-masing 10 menit, sampai tes seleksi pada " + w.test(test) + ".")}</p>
    </section>
  );
}
function Help({ w, n }: { w: Words; n: string }) {
  return (
    <section className={C.card}>
      <h2>{w.t("How you can help", "Cara Anda membantu")}</h2>
      <ol className={C.help}>
        <li>{w.t("Ask " + n + " to show you one finished island each week. Explaining it is great practice.", "Minta " + n + " menunjukkan satu pulau yang sudah selesai setiap minggu. Menjelaskan kembali adalah latihan yang bagus.")}</li>
        <li>{w.t("Praise the effort and the streak more than the score.", "Pujilah usaha dan konsistensinya, lebih dari nilainya.")}</li>
        <li>{w.t("Keep the study days free. Short, regular practice beats long sessions.", "Jaga hari belajarnya tetap kosong. Latihan singkat tapi rutin lebih baik daripada belajar lama sekaligus.")}</li>
      </ol>
    </section>
  );
}
function CallCard({ w, n, prog, onBook }: { w: Words; n: string; prog: boolean; onBook: () => void }) {
  return (
    <section className={C.cardCall}>
      <span className={C.v2}>{w.t("Coming in V2", "Hadir di V2")}</span>
      <h2>{w.t("Talk to a former ASEAN scholar, free", "Bicara dengan alumni penerima beasiswa ASEAN, gratis")}</h2>
      <p>{prog
        ? w.t("15 minutes on a video call to plan the months before the test, and how to support " + n + ".", "15 menit lewat panggilan video untuk merencanakan bulan-bulan sebelum tes, dan cara mendampingi " + n + ".")
        : w.t("15 minutes on a video call. Ask about the scholarship, the selection test and how to support " + n + ". In English or Bahasa Indonesia.", "15 menit lewat panggilan video. Tanyakan tentang beasiswa, tes seleksi, dan cara mendampingi " + n + ". Dalam bahasa Inggris atau Indonesia.")}</p>
      <button className={C.btn} type="button" onClick={onBook}>{w.t("Book a free call", "Pesan panggilan gratis")}</button>
    </section>
  );
}
function Privacy({ w, n, onPdf }: { w: Words; n: string; onPdf: () => void }) {
  return (
    <section className={C.cardSoft}>
      <h2>{w.t("About this page", "Tentang halaman ini")}</h2>
      <p>{w.t("Scores only. " + n + "'s answers, mistakes and messages stay private.", "Hanya nilai. Jawaban, kesalahan, dan pesan " + n + " tetap pribadi.")}</p>
      <p>{w.t("The readiness check is practice, not the scholarship test, and it doesn't predict the result.", "Cek kesiapan ini adalah latihan, bukan tes beasiswa, dan tidak memprediksi hasilnya.")}</p>
      <button className={C.btnG} type="button" onClick={onPdf}>{w.t("Save as PDF", "Simpan sebagai PDF")}</button>
    </section>
  );
}
function Foot({ w, n, l }: { w: Words; n: string; l: SharedLink }) {
  return (
    <footer className={C.foot}>
      <p>{w.t("Shared by " + n + " on " + w.date(l.sd, l.sm, 2026) + ". This link stops working on " + w.date(l.ud, l.um, 2026) + ".", "Dibagikan oleh " + n + " pada " + w.date(l.sd, l.sm, 2026) + ". Tautan ini berhenti berfungsi pada " + w.date(l.ud, l.um, 2026) + ".")}</p>
      <p>{w.t("Questions? Ask " + n + ", or reply to the message this link came in.", "Ada pertanyaan? Tanyakan ke " + n + ", atau balas pesan yang berisi tautan ini.")}</p>
    </footer>
  );
}

/* ---------------- the pages ---------------- */

interface PageCtx { w: Words; n: string; l: SharedLink; plan: ParentPlan | null; test: string; setLang: (l: Lang) => void; onBook: () => void; onPdf: () => void }

function ReportFirst({ c, r }: { c: PageCtx; r: CheckResult }) {
  const { w, n } = c;
  const track = useTrack();
  const h1 = { getting_started: w.t(n + " is getting started", n + " baru memulai"), on_track: w.t(n + " is on track", n + " sudah sesuai jalur"), ahead: w.t(n + " is ahead", n + " sudah lebih maju") }[r.band];
  const good = strongTopics(r), recs = nextTopics(r);
  const row = (x: CheckResult["groups"][number]) => (
    <div key={x.code + x.level} className={C.br}><span>{x.code} · {x.title}</span><span className={C.b}><i style={{ width: Math.max(3, x.pct) + "%" }} /></span><b>{x.pct}%</b></div>
  );
  return (
    <>
      <Head w={w} tag={w.t("Private report", "Laporan pribadi")} setLang={c.setLang} />
      <main className={C.main}>
        <section className={C.hero}>
          <span className={C.eye}>{track === "sec1" ? w.t("Readiness check · Mathematics · Sec 1 entry", "Cek kesiapan · Matematika · Masuk Sec 1") : w.t("Readiness check · Mathematics · Sec 3 entry", "Cek kesiapan · Matematika · Masuk Sec 3")}</span>
          <h1 className={C.heroH1}>{h1}</h1>
          <p>{w.t(r.got + " of " + r.max + " marks (" + w.num(r.pct) + "%) on " + w.date(CHECK_DATE.d, CHECK_DATE.m, CHECK_DATE.y) + ", when the NextScholar early version began.", r.got + " dari " + r.max + " nilai (" + w.num(r.pct) + "%) pada " + w.date(CHECK_DATE.d, CHECK_DATE.m, CHECK_DATE.y) + ", saat versi awal NextScholar dimulai.")}</p>
          <Scale w={w} pts={[{ pct: r.pct, cls: "now", band: r.band, label: w.t("Score", "Nilai") }]} />
          {r.got != null && r.max ? <MarksGrid w={w} got={r.got} max={r.max} title={w.t("Readiness check marks", "Nilai cek kesiapan")} /> : null}
          <p className={C.means}>{bandMeans(w, n, r.band) + " " + w.t("The band shows where to start. It isn't a label, and it doesn't predict the scholarship result.", "Kategori ini menunjukkan titik awal belajar. Ini bukan label, dan tidak memprediksi hasil beasiswa.")}</p>
        </section>
        <div className={C.grid}>
          <section className={C.card}>
            <h2>{w.t("Strengths", "Kekuatan")}</h2>
            {good.length
              ? <ul className={C.ok}>{good.map((t) => <li key={t.code + t.level}><TickIcon /><span>{topicLine(w, t)}</span></li>)}</ul>
              : <p>{w.t("Strengths build up with practice. No topic reached 80% yet, which is normal at the start.", "Kekuatan akan terbentuk lewat latihan. Belum ada topik yang mencapai 80%, dan itu wajar di awal.")}</p>}
          </section>
          <section className={C.card}>
            <h2>{w.t("Working on next", "Fokus berikutnya")}</h2>
            <ol className={C.next}>{recs.map((x) => <li key={x.code + x.level}><b>{topicLine(w, x)}</b><span>{x.pct + "% · " + reason(w, x.pct)}</span></li>)}</ol>
            <p className={C.fine}>{w.t("These topics are marked in " + n + "'s course. Practice adapts as " + n + " improves.", "Topik ini sudah ditandai di kursus " + n + ". Latihan menyesuaikan seiring kemajuan " + n + ".")}</p>
          </section>
        </div>
        <section className={C.card}>
          <details className={C.all}>
            <summary>{w.t("See all " + r.groups.length + " topics", "Lihat semua " + r.groups.length + " topik")}</summary>
            <div className={C.bars}>
              {([1, 2] as const).map((lv) => [<LevelHead key={"h" + lv} w={w} n={lv} />, ...r.groups.filter((x) => x.level === lv).map(row)])}
            </div>
            <TopicNote w={w} />
          </details>
        </section>
        <PlanCard w={w} n={n} plan={c.plan} test={c.test} />
        <Help w={w} n={n} />
        <CallCard w={w} n={n} prog={false} onBook={c.onBook} />
        <Privacy w={w} n={n} onPdf={c.onPdf} />
      </main>
      <Foot w={w} n={n} l={c.l} />
    </>
  );
}

function ReportProgress({ c, a, b }: { c: PageCtx; a: CheckResult; b: CheckResult }) {
  const { w, n } = c;
  const cmp = compareChecks(a, b), same = a.band === b.band, up = cmp.delta > 0;
  const h1 = same
    ? (up ? w.t(n + " is " + w.band(b.band).toLowerCase() + ", and climbing", n + " " + (b.band === "getting_started" ? "masih baru memulai" : "masih " + w.band(b.band).toLowerCase()) + ", dan terus naik") : w.t(n + " is " + w.band(b.band).toLowerCase(), n + " " + w.band(b.band).toLowerCase()))
    : (b.pct > a.pct ? w.t(n + " went from " + w.band(a.band) + " to " + w.band(b.band), n + " naik dari " + w.band(a.band) + " ke " + w.band(b.band)) : w.t(n + " moved from " + w.band(a.band) + " to " + w.band(b.band), n + " berpindah dari " + w.band(a.band) + " ke " + w.band(b.band)));
  const line = up ? w.t("Up " + w.num(cmp.delta) + " points since the first check.", "Naik " + w.num(cmp.delta) + " poin sejak cek pertama.")
    : cmp.delta < 0 ? w.t("A little under the first check. One test on one day can dip; the topics below show where to look.", "Sedikit di bawah cek pertama. Satu tes di satu hari bisa turun; topik di bawah menunjukkan bagian yang perlu dilihat.")
    : w.t("About the same as the first check.", "Kurang lebih sama dengan cek pertama.");
  return (
    <>
      <Head w={w} tag={w.t("Private report", "Laporan pribadi")} setLang={c.setLang} />
      <main className={C.main}>
        <section className={C.hero}>
          <span className={C.eye}>{w.t("Readiness check · start and end of the early version", "Cek kesiapan · awal dan akhir versi awal")}</span>
          <h1 className={C.heroH1}>{h1}</h1>
          <p>{line + " " + w.t("Different questions, the same 19 topics, so it's a fair comparison.", "Soalnya berbeda, topiknya sama (19 topik), jadi perbandingannya adil.")}</p>
          <Scale w={w} pts={[{ pct: a.pct, cls: "was", band: a.band, label: w.t("First check", "Cek pertama") }, { pct: b.pct, cls: "now", band: b.band, label: w.t("Final check", "Cek akhir") }]} />
          <div className={C.legend}><span><i className="border-[3px] border-[#7f9292] bg-white" />{w.t("First check", "Cek pertama")}</span><span><i className="bg-[#0f3d40]" />{w.t("Final check", "Cek akhir")}</span></div>
          {b.got != null && b.max ? <MarksGrid w={w} got={b.got} max={b.max} title={w.t("Final check marks", "Nilai cek akhir")} /> : null}
          <div className={C.stats}>
            <div><span>{w.t("First check · October", "Cek pertama · Oktober")}</span><b>{w.num(a.pct)}%</b><small>{w.band(a.band)}</small></div>
            <div className="bg-[#e6f0ef]!"><span>{w.t("Final check · end of the early version", "Cek akhir · akhir versi awal")}</span><b>{w.num(b.pct)}%</b><small>{w.band(b.band)}</small></div>
            <div><span>{w.t("Change", "Perubahan")}</span><b className={cmp.delta >= 0 ? "text-[#176f77]" : "text-[#4e6667]"}>{(cmp.delta > 0 ? "+" : cmp.delta < 0 ? "−" : "") + w.num(Math.abs(cmp.delta))}</b><small>{w.t("points", "poin")}</small></div>
            <div><span>{w.t("Topics", "Topik")}</span><b>{cmp.up}</b><small>{w.t("up · " + cmp.same + " same · " + cmp.down + " dipped", "naik · " + cmp.same + " sama · " + cmp.down + " turun")}</small></div>
          </div>
        </section>
        <div className={C.grid}>
          <section className={C.card}>
            <h2>{w.t("Biggest gains", "Kemajuan terbesar")}</h2>
            {cmp.gains.length
              ? <ul className={C.ok}>{cmp.gains.map((r) => <li key={r.code + r.level}><TickIcon /><span>{topicLine(w, r)}</span><em>{r.pa}% → {r.pb}%</em></li>)}</ul>
              : <p>{w.t("No topic went up this time.", "Belum ada topik yang naik kali ini.")}</p>}
          </section>
          <section className={C.card}>
            <h2>{w.t("Still working on", "Masih dilatih")}</h2>
            <ol className={C.next}>{cmp.work.map((r) => <li key={r.code + r.level}><b>{topicLine(w, r)}</b><span>{r.pb + "% · " + reason(w, r.pb, true)}</span></li>)}</ol>
          </section>
        </div>
        <section className={C.card}>
          <details className={C.all}>
            <summary>{w.t("See all " + cmp.rows.length + " topics, first and final", "Lihat semua " + cmp.rows.length + " topik, pertama dan akhir")}</summary>
            <div className={C.bars}>
              {([1, 2] as const).map((lv) => [
                <LevelHead key={"h" + lv} w={w} n={lv} />,
                ...cmp.rows.filter((r) => r.level === lv).map((r) => (
                  <div key={r.code + r.level} className={C.brTwo}>
                    <span>{r.code} · {r.title}</span>
                    <span className={C.b2}><i className="bg-[#a9bcbc]" style={{ width: Math.max(2, r.pa) + "%" }} /><i className="bg-[#1b7f88]" style={{ width: Math.max(2, r.pb) + "%" }} /></span>
                    <b>{r.pa}% → {r.pb}%</b>
                  </div>
                )),
              ])}
            </div>
            <TopicNote w={w} />
          </details>
        </section>
        <section className={C.card}>
          <h2>{w.t("What's next", "Selanjutnya")}</h2>
          <p>{w.t("The selection test is in " + w.test(c.test) + ". The topics under Still working on are the best use of practice time until then.", "Tes seleksi pada " + w.test(c.test) + ". Topik di bagian Masih dilatih adalah fokus latihan terbaik sampai saat itu.")}</p>
        </section>
        <Help w={w} n={n} />
        <CallCard w={w} n={n} prog onBook={c.onBook} />
        <Privacy w={w} n={n} onPdf={c.onPdf} />
      </main>
      <Foot w={w} n={n} l={c.l} />
    </>
  );
}

function GonePage({ c, why }: { c: PageCtx; why: Gone }) {
  const { w } = c, ex = why === "expired";
  return (
    <>
      <Head w={w} tag="" setLang={c.setLang} />
      <main className={C.gone}>
        <div aria-hidden="true">
          {ex
            ? <svg viewBox="0 0 48 48" width="56" height="56"><circle cx="24" cy="24" r="19" fill="#e6f0ef" stroke="#1b7f88" strokeWidth="2.5" /><path d="M24 13v12l7 5" fill="none" stroke="#1b7f88" strokeWidth="2.5" strokeLinecap="round" /></svg>
            : <svg viewBox="0 0 48 48" width="56" height="56"><rect x="10" y="21" width="28" height="20" rx="5" fill="#e6f0ef" stroke="#1b7f88" strokeWidth="2.5" /><path d="M16 21v-5a8 8 0 0 1 16 0v5" fill="none" stroke="#1b7f88" strokeWidth="2.5" /></svg>}
        </div>
        <h1>{ex ? w.t("This link has expired", "Tautan ini sudah kedaluwarsa") : w.t("This link was turned off", "Tautan ini sudah dinonaktifkan")}</h1>
        <p>{ex
          ? w.t("Shared reports stop working after 30 days, to keep a student's results private. Ask your child to share a new link from the NextScholar app.", "Laporan yang dibagikan berhenti berfungsi setelah 30 hari, agar hasil siswa tetap pribadi. Minta anak Anda membagikan tautan baru dari aplikasi NextScholar.")
          : w.t("The student who shared it turned it off. If you still need the report, ask them for a new link.", "Siswa yang membagikannya telah menonaktifkannya. Jika Anda masih membutuhkan laporannya, minta tautan baru.")}</p>
        <p className={C.fine}>{w.t("NextScholar · ASEAN Scholarship practice, made by former scholars", "NextScholar · Latihan Beasiswa ASEAN, dibuat oleh para alumni penerima beasiswa")}</p>
      </main>
    </>
  );
}

function Message({ c, onOpen }: { c: PageCtx; onOpen: () => void }) {
  const { w, n, l } = c, prog = l.k === "progress";
  const txt = prog ? w.t("Hi Ma, I finished my final readiness check! Here's how far I've come:", "Ma, aku sudah selesai cek kesiapan akhir! Ini perkembanganku:") : w.t("Hi Ma, here are my readiness check results from NextScholar:", "Ma, ini hasil cek kesiapan NextScholar aku:");
  return (
    <div className={C.chat}>
      <div className={C.chtop}><span className={C.av}>{n.charAt(0)}</span><div><b>{n}</b><small>{w.t("online", "online")}</small></div></div>
      <div className={C.chbody}>
        <span className={C.day}>{w.t("Today", "Hari ini")}</span>
        <div className={C.bub}>
          <p>{txt}</p>
          <p className={C.lnk}>nextscholar.id/r/{l.code}</p>
          <button type="button" className={C.prev} onClick={onOpen}>
            <Logo prev />
            <b>{prog ? w.t(n + "'s progress report", "Laporan perkembangan " + n) : w.t(n + "'s readiness report", "Laporan kesiapan " + n)}</b>
            <small>{w.t("Private report · scores only", "Laporan pribadi · hanya nilai")}</small>
          </button>
          <span className={C.time}>19:42</span>
        </div>
        <span className={C.tap}>{w.t("Tap the link to open it", "Ketuk tautan untuk membukanya")}</span>
      </div>
    </div>
  );
}

/* The monthly report email (approved 3 Nov 2026), in the order a parent reads it: the two headlines (one thing to
 * work on, one that improved), this month vs last month, by subject, where the marks went, the dates ahead, the PDF.
 * Numbers come from month-report.ts. Calm: changes are shown plainly, a dip in grey, never in red. */
const SUBJ: Record<SubjectKey, { c: string; en: string; id: string }> = {
  maths: { c: dk("#0f3d40", "#e3c27a"), en: "Maths", id: "Matematika" },
  english: { c: "#1b7f88", en: "English", id: "Bahasa Inggris" },
  gat: { c: "#8cc3c5", en: "GAT (General Ability)", id: "GAT (Kemampuan Umum)" },
};
const subjShort = (w: Words, k: SubjectKey) => k === "gat" ? "GAT" : w.t(SUBJ[k].en, SUBJ[k].id);
const monthName = (w: Words, m: number) => w.date(1, m).split(" ")[1] ?? "";
function diffText(w: Words, r: MetricRow): string {
  if (r.diff === null) return "";
  if (r.diff === 0) return w.t("same", "sama");
  const sign = r.diff > 0 ? "+" : "−", v = Math.abs(r.diff);
  if (r.k === "time") return sign + fmtTime(v, w.lang);
  if (r.k === "accuracy") return sign + v + w.t(" points", " poin");
  return sign + v;
}
function aboutMonths(w: Words, n: number, cap = false): string {
  const s = n <= 0 ? w.t("this month", "bulan ini") : w.t("about " + n + " month" + (n > 1 ? "s" : ""), "sekitar " + n + " bulan");
  return cap ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function Email({ c, to, island, onReport, onStop, onPdf }: { c: PageCtx; to: string; island: number; onReport: () => void; onStop: () => void; onPdf: () => void }) {
  const { w, n } = c;
  const isl = ISLANDS[Math.min(island, ISLANDS.length - 1)] ?? ISLANDS[0]!;
  const now = SAMPLE_MONTH, prev = SAMPLE_PREV_MONTH, sent = SAMPLE_SENT;
  const rep = monthReport(now, prev), tot = totals(now);
  const mon = monthName(w, now.m), pmon = monthName(w, prev.m), nmon = monthName(w, sent.m);
  const dates = cycleDates({ y: sent.y, m: sent.m }, c.test), testD = dates.find((d) => d.k === "test");
  const dc = c.plan ? c.plan.days.filter(Boolean).length : 0;
  const file = n + "-" + MON_EN[now.m] + "-" + now.y + ".pdf";
  const val = (r: MetricRow) => r.now === null ? "–" : r.k === "time" ? fmtTime(r.now, w.lang) : r.k === "accuracy" ? w.num(r.now) + "%" : String(r.now);
  const pval = (r: MetricRow) => r.prev === null ? "–" : r.k === "time" ? fmtTime(r.prev, w.lang) : r.k === "accuracy" ? w.num(r.prev) + "%" : String(r.prev);
  const label: Record<MetricRow["k"], string> = {
    time: w.t("study time", "waktu belajar"),
    days: dc ? w.t("days active, of " + dc * 4 + " planned", "hari aktif, dari " + dc * 4 + " direncanakan") : w.t("days active", "hari aktif"),
    answered: w.t("questions answered", "soal dikerjakan"),
    accuracy: w.t("right first try", "benar di percobaan pertama"),
  };
  const dateLabel: Record<CycleKey, string> = { open: w.t("Applications open", "Pendaftaran dibuka"), close: w.t("Applications close", "Pendaftaran ditutup"), test: w.t("Selection test", "Tes seleksi"), interview: w.t("Interviews", "Wawancara") };
  const dateWhen = (d: CycleDate) => d.k === "test" ? w.test(c.test === "Not sure yet" ? MON_EN[d.m] + " " + d.y : c.test)
    : d.k === "interview" ? w.t("about May to early June " + d.y, "sekitar Mei sampai awal Juni " + d.y)
    : w.t("about " + MON_EN[d.m] + " " + d.y, "sekitar " + monthName(w, d.m) + " " + d.y);
  const wk = rep.workOn, im = rep.improved;
  return (
    <div className={C.mail}>
      <div className={C.mhead}>
        <span className={C.v2}>{w.t("Coming in V2", "Hadir di V2")}</span>
        <dl>
          <dt>{w.t("From", "Dari")}</dt><dd>NextScholar</dd>
          <dt>{w.t("To", "Kepada")}</dt><dd>{to}</dd>
          <dt>{w.t("Subject", "Subjek")}</dt><dd><b>{w.t(n + "'s " + mon + ": practised on " + now.days + " days, " + fmtTime(tot.minutes, "en") + " in total", "Laporan " + mon + " " + n + ": berlatih " + now.days + " hari, total " + fmtTime(tot.minutes, "id"))}</b></dd>
          <dt>{w.t("Date", "Tanggal")}</dt><dd>{w.date(sent.d, sent.m, sent.y)} · <span className="font-semibold text-[#176f77]">{w.t("1 attachment", "1 lampiran")}</span></dd>
        </dl>
      </div>
      <div className={C.mbody}>
        <Logo prev />
        <h1>{w.t("Here's " + n + "'s " + mon, "Ini bulan " + mon + " " + n)}</h1>
        <p>{w.t("1 to 31 " + mon + " " + now.y + ", compared with " + pmon + ".", "1 sampai 31 " + mon + " " + now.y + ", dibandingkan dengan " + pmon + ".")}</p>

        <div className={C.two}>
          <section className={`${C.pick} border-[#e4e1d8] bg-white`}>
            <span className={C.pickEye}>{w.t("One thing to work on", "Satu hal untuk dilatih")}</span>
            {wk ? (
              <>
                <b>{wk.title}</b><small>{subjShort(w, wk.subject)}</small>
                <p>{w.t(wk.right + " of " + wk.asked + " right first try. The most marks were missed here this month, so it's the best place for practice in " + nmon + ".", wk.right + " dari " + wk.asked + " benar di percobaan pertama. Bulan ini paling banyak nilai terlewat di sini, jadi ini tempat terbaik untuk berlatih di bulan " + nmon + ".")}</p>
              </>
            ) : <p>{w.t("Nothing stood out this month.", "Tidak ada yang menonjol bulan ini.")}</p>}
          </section>
          <section className={`${C.pick} border-transparent bg-[#e6f0ef]`}>
            <span className={C.pickEye}>{w.t("One thing that improved", "Satu hal yang membaik")}</span>
            {im ? (
              <>
                <b>{im.title}</b><small>{subjShort(w, im.subject)}</small>
                <p>{w.t("Up from " + im.prevAcc + "% right in " + pmon + " to " + im.acc + "% in " + mon + ". Worth a word of praise.", "Naik dari " + im.prevAcc + "% benar di " + pmon + " menjadi " + im.acc + "% di " + mon + ". Layak dipuji.")}</p>
              </>
            ) : <p>{w.t("No single topic rose a lot this month. That's normal when much of the work is new.", "Bulan ini belum ada topik yang naik banyak. Itu wajar saat sebagian besar materinya baru.")}</p>}
          </section>
        </div>

        <h2>{w.t(mon + " and " + pmon, mon + " dan " + pmon)}</h2>
        <div className={C.cmp}>
          {rep.rows.map((r) => (
            <div key={r.k}>
              <b>{val(r)}</b>
              <span>{label[r.k]}</span>
              <small>{pmon + ": " + pval(r)}{r.diff !== null && <em className={r.diff > 0 ? "bg-[#e6f0ef]! text-[#176f77]!" : ""}>{diffText(w, r)}</em>}</small>
            </div>
          ))}
        </div>

        <h2>{w.t("By subject", "Per mata pelajaran")}</h2>
        <div className={C.split} role="img" aria-label={w.t("Time by subject", "Waktu per mata pelajaran") + ": " + rep.subjects.map((s) => subjShort(w, s.k) + " " + fmtTime(s.minutes, w.lang)).join(", ")}>
          {rep.subjects.map((s) => <i key={s.k} style={{ flex: Math.max(1, s.minutes), background: SUBJ[s.k].c }} />)}
        </div>
        <div className={C.subs}>
          {rep.subjects.map((s) => (
            <div key={s.k} className={C.sub} style={{ "--acc": SUBJ[s.k].c } as CSSProperties}>
              <div className={C.subh}><b><i aria-hidden className="mr-2 inline-block size-2.5 rounded-full bg-[var(--acc)] align-[1px]" />{w.t(SUBJ[s.k].en, SUBJ[s.k].id)}</b><span>{fmtTime(s.minutes, w.lang) + (s.acc === null ? "" : " · " + w.num(s.acc) + w.t("% right", "% benar"))}</span></div>
              <p>{subjectLine(s.k, w.lang, isl)}</p>
              {s.prevMinutes !== null && <p className={C.fine}>{pmon + ": " + fmtTime(s.prevMinutes, w.lang) + (s.prevAcc === null ? "" : ", " + w.num(s.prevAcc) + w.t("% right", "% benar"))}</p>}
            </div>
          ))}
        </div>

        <h2>{w.t("Where the marks went", "Di mana nilai terlewat")}</h2>
        <p>{w.t("The 3 topics that cost the most marks in " + mon + ". Practice here pays off most.", "3 topik yang paling banyak membuat nilai terlewat di bulan " + mon + ". Latihan di sini paling bermanfaat.")}</p>
        <ol className={C.next}>
          {rep.costly.map((t) => <li key={t.subject + t.code}><b>{t.title}</b><span>{subjShort(w, t.subject) + " · " + w.t(t.right + " of " + t.asked + " right first try · " + t.lost + " marks missed", t.right + " dari " + t.asked + " benar · " + t.lost + " nilai terlewat")}</span></li>)}
        </ol>
        <TopicNote w={w} />

        <h2>{w.t("Dates ahead", "Tanggal penting")}</h2>
        {testD && <p className={C.q}>{testD.away > 0 ? w.t(aboutMonths(w, testD.away, true) + " to the selection test in " + dateWhen(testD) + ".", aboutMonths(w, testD.away, true) + " lagi menuju tes seleksi pada " + dateWhen(testD) + ".") : w.t("The selection test is this month.", "Tes seleksi bulan ini.")}</p>}
        <ul className={C.dates}>
          {dates.map((d) => <li key={d.k}><b>{dateLabel[d.k]}</b><span>{dateWhen(d)}</span><em>{w.t("estimate", "perkiraan")}</em></li>)}
        </ul>
        <p className={C.fine}>{w.t("Estimates from past ASEAN Scholarship years. The official dates are announced each year.", "Perkiraan dari tahun-tahun Beasiswa ASEAN sebelumnya. Tanggal resminya diumumkan setiap tahun.")}</p>

        <h2>{w.t("One question to ask " + n, "Satu pertanyaan untuk " + n)}</h2>
        <p className={C.q}>{w.t("\"What was the hardest question this month, and how did you solve it?\"", "\"Soal apa yang paling sulit bulan ini, dan bagaimana kamu menyelesaikannya?\"")}</p>

        <button type="button" className={C.att} onClick={onPdf}>
          <span className={C.attIc} aria-hidden="true">PDF</span>
          <span className="flex min-w-0 flex-col"><b className="truncate">{file}</b><small>{w.t("2 pages · this report, to print or keep", "2 halaman · laporan ini, untuk dicetak atau disimpan")}</small></span>
        </button>
        <button className={C.btn} type="button" onClick={onReport}>{w.t("See " + n + "'s readiness report", "Lihat laporan kesiapan " + n)}</button>

        <p className={C.never}><b>{w.t("What we never share:", "Yang tidak pernah kami bagikan:")}</b> {w.t(n + "'s chats with the AI tutor, essays and notes. Never answers either.", "Obrolan " + n + " dengan tutor AI, esai, dan catatan. Jawaban juga tidak.")}</p>
        <p className={C.fine}>
          {w.t("You get this once a month, on the 1st, because you turned on the monthly report when you set up " + n + "'s account.", "Anda menerima email ini sebulan sekali, setiap tanggal 1, karena Anda menyalakan laporan bulanan saat membuat akun " + n + ".")}{" "}
          <button className={C.link} type="button" onClick={onStop}>{w.t("Stop these emails", "Berhenti menerima email ini")}</button>
        </p>
      </div>
    </div>
  );
}

function CallSheet({ w, call, setCall }: { w: Words; call: Call; setCall: (c: Call | null) => void }) {
  if (call.done)
    return (
      <div className={C.sheet} role="dialog" aria-modal="true" aria-label={w.t("Call booked", "Panggilan dipesan")}>
        <div className={C.sheetin}>
          <span className={C.tick} aria-hidden="true"><TickIcon className="text-white" /></span>
          <h3>{w.t("Booked", "Sudah dipesan")}</h3>
          <p><b>{w.slot(call.slot ?? 0)}</b> · {call.cl === "id" ? "Bahasa Indonesia" : "English"}</p>
          <p>{w.t("We'll confirm on WhatsApp the day before, with the video link. The call is free.", "Kami akan mengonfirmasi lewat WhatsApp sehari sebelumnya, beserta tautan video. Panggilan ini gratis.")}</p>
          <div className={C.row}><button className={C.btn} type="button" autoFocus onClick={() => setCall(null)}>{w.t("Done", "Selesai")}</button></div>
        </div>
      </div>
    );
  const book = () => {
    if (call.slot === null) return setCall({ ...call, err: w.t("Pick a time first.", "Pilih waktu dulu.") });
    if (!/\d{8,}/.test(call.phone.replace(/[\s\-+]/g, ""))) return setCall({ ...call, err: w.t("Add a WhatsApp number so the scholar can reach you.", "Tambahkan nomor WhatsApp agar alumni dapat menghubungi Anda.") });
    setCall({ ...call, err: "", done: true });
  };
  return (
    <div className={C.sheet} role="dialog" aria-modal="true" aria-label={w.t("Book a free call", "Pesan panggilan gratis")}>
      <div className={C.sheetin}>
        <div className={C.rowSp}>
          <h3>{w.t("Book a free 15-minute call", "Pesan panggilan gratis 15 menit")}</h3>
          <button className={C.x2} type="button" aria-label={w.t("Close", "Tutup")} onClick={() => setCall(null)}>×</button>
        </div>
        <p className={C.fine}>{w.t("A former ASEAN scholar from the NextScholar team calls you. If you'd like, they can also explain the paid plans.", "Seorang alumni penerima beasiswa ASEAN dari tim NextScholar akan menghubungi Anda. Jika Anda mau, mereka juga bisa menjelaskan paket berbayar.")}</p>
        <span className={C.lab}>{w.t("Pick a time", "Pilih waktu")}</span>
        <div className={C.slots}>
          {SLOTS.map((_, i) => <button key={i} type="button" aria-pressed={call.slot === i} onClick={() => setCall({ ...call, slot: i, err: "" })}>{w.slot(i)}</button>)}
        </div>
        <span className={C.lab}>{w.t("Language", "Bahasa")}</span>
        <div className={C.slotsTwo}>
          <button type="button" aria-pressed={call.cl === "id"} onClick={() => setCall({ ...call, cl: "id" })}>Bahasa Indonesia</button>
          <button type="button" aria-pressed={call.cl === "en"} onClick={() => setCall({ ...call, cl: "en" })}>English</button>
        </div>
        <label className={C.fld}>
          <span>{w.t("Your WhatsApp number", "Nomor WhatsApp Anda")}</span>
          <input type="tel" inputMode="tel" placeholder="+62 812 3456 7890" value={call.phone} onChange={(e) => setCall({ ...call, phone: e.target.value })} />
        </label>
        {call.err && <p className={C.err} role="alert">{call.err}</p>}
        <div className={C.row}>
          <button className={C.btn} type="button" onClick={book}>{w.t("Book the call", "Pesan panggilan")}</button>
          <button className={C.btnG} type="button" onClick={() => setCall(null)}>{w.t("Cancel", "Batal")}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- the layer ---------------- */

function scrOf(v: ParentScreen): Scr { return v === "message" ? "msg" : v === "expired" ? "gone" : v === "email" ? "email" : "report"; }
function kindOf(v: ParentScreen, k?: ReportKind): ReportKind { return v === "compare" ? "progress" : v === "report" ? "first" : (k ?? "first"); }

export function ParentView(props: ParentViewProps) {
  const store = useParentStore();
  const n = props.name ?? samplePlayer.displayName.split(" ")[0] ?? samplePlayer.displayName;
  const plan = props.plan === undefined ? SAMPLE_PLAN : props.plan;
  const test = props.test ?? SELECTION_TEST_MONTH;
  const [scr, setScr] = useState<Scr>(scrOf(props.view));
  const [kind, setKind] = useState<ReportKind>(kindOf(props.view, props.kind));
  const [lang, setLang] = useState<Lang>(props.lang ?? "en");
  const [dev, setDev] = useState<Dev>(useInitialDev<Dev>("phone"));
  const [gone, setGone] = useState<Gone>(props.gone ?? "expired");
  const [call, setCall] = useState<Call | null>(null);
  const [toast, setToast] = useState("");
  const closeBtn = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  /* Open as asked; the Demo menu cases set up the link the way the prototype's Demo menu does. */
  useLayoutEffect(() => {
    const k = kindOf(props.view, props.kind);
    setScr(scrOf(props.view)); setKind(k); setLang(props.lang ?? "en"); setCall(null);
    if (props.view === "message") parentStore.share(k);
    if (props.view === "expired") {
      if (props.gone) setGone(props.gone);
      else { const l = parentStore.share(k); parentStore.setStatus(l, "expired"); setGone("expired"); }
    }
    if (props.view === "email" && !parentStore.get().parent) parentStore.setParent(SAMPLE_PARENT, true);
    closeBtn.current?.focus({ preventScroll: true });
  }, [props.view, props.lang, props.kind, props.gone]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  /* new screen, report or device: back to the top (switching language keeps the place) */
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [scr, kind, dev]);

  const w = words(lang);
  const compact = usePvCompact();
  /* phone and tablet: always the phone layout, full size */
  const msg = scr === "msg", d: Dev = msg || compact ? "phone" : dev;
  const l = store.links.find((x) => x.k === kind && x.status === "active") ?? store.links.find((x) => x.k === kind) ?? { ...FALLBACK_LINK, k: kind };
  const openReport = (k: ReportKind) => { setCall(null); setKind(k); setScr("report"); };
  const ctx: PageCtx = {
    w, n, l, plan, test, setLang,
    onBook: () => setCall({ slot: null, cl: lang === "id" ? "id" : "en", phone: store.parent && /^\+?[\d\s-]{8,}$/.test(store.parent) ? store.parent : "", err: "", done: false }),
    onPdf: () => setToast(w.t("In the real app this saves a PDF of this page.", "Di aplikasi asli, ini menyimpan PDF dari halaman ini.")),
  };
  /* open what the parent would see for this link: the report, or the stopped page (prototype pvOpenLink) */
  const openLink = () => {
    const x = parentStore.latest(kind);
    if (x && x.status !== "active") { setGone(x.status === "off" ? "off" : "expired"); setScr("gone"); return; }
    if (x) parentStore.markOpened(kind);
    openReport(kind);
  };

  let page: ReactNode;
  if (msg) page = <Message c={ctx} onOpen={openLink} />;
  else if (scr === "email")
    page = <Email c={ctx} to={store.parent || SAMPLE_PARENT} island={props.mathsIsland ?? sampleProgress.maths.island} onReport={() => openReport("first")}
      onPdf={() => setToast(w.t("In the real app this opens the PDF copy of the report.", "Di aplikasi asli, ini membuka salinan PDF laporan."))}
      onStop={() => { parentStore.setMonthly(false); setToast(w.t("Done. No more monthly emails. (In the prototype this switches it off in the student's settings.)", "Selesai. Tidak ada email bulanan lagi.")); }} />;
  else if (scr === "gone") page = <GonePage c={ctx} why={gone} />;
  else if (kind === "progress") page = <ReportProgress c={ctx} a={FIRST_CHECK} b={FINAL_CHECK} />;
  else page = <ReportFirst c={ctx} r={FIRST_CHECK} />;
  /* the brand page root (the chat stays a messaging app) */
  if (!msg) page = <div className={`${PAGE} ${scr === "email" ? "bg-[#f2f0e9]!" : ""}`}>{page}</div>;

  const url = (inChrome: boolean) => scr === "email"
    ? <PvUrl inChrome={inChrome} left><b>{w.t("Inbox", "Kotak masuk")}</b></PvUrl>
    : <PvUrl inChrome={inChrome}><Lock size={11} />nextscholar.id/r/{l.code}</PvUrl>;
  const sheet = call && <CallSheet w={w} call={call} setCall={setCall} />;
  const notes = NOTES[scr === "report" && kind === "progress" ? "progress" : scr];
  const notesTitle = { msg: "How the parent gets the link", report: kind === "progress" ? "The report after the final check" : "The report a parent opens", gone: gone === "expired" ? "When the link has expired" : "When the student turned it off", email: "The monthly report" }[scr];

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (call) setCall(null); else props.onClose();
  };

  const screenSeg = (
    <PvSeg<Scr> cur={scr} label="Screen" opts={[["msg", "Message"], ["report", "Report"], ["gone", "Link stopped"], ["email", "Monthly email"]]}
      onPick={(v) => {
        setCall(null);
        if (v === "gone") { const x = parentStore.latest(kind); setGone(x && x.status === "off" ? "off" : "expired"); }
        setScr(v);
      }} />
  );
  const langSeg = <PvSeg<Lang> cur={lang} label="Language" opts={[["en", "EN"], ["id", "ID"]]} onPick={setLang} />;
  if (compact) return (
    <StageLayer layer="parL" label="Parent's view" lang={lang}>
      <div className="contents" onKeyDown={onKey}>
        <PvCompact title="Parent's view" scroller={scroller}
          close={<button ref={closeBtn} className={PV_CLOSE} type="button" onClick={props.onClose}>Close ×</button>}
          controls={<>{screenSeg}<PvSeg<ReportKind> cur={kind} label="Report" disabled={scr === "email" || scr === "gone"} opts={[["first", "First check"], ["progress", "First vs final"]]} onPick={(v) => { setCall(null); setKind(v); }} />{langSeg}</>}
          notes={{ title: notesTitle, items: notes }}
          url={msg ? undefined : url(false)} sheet={sheet} toast={<PvToast text={toast} />}>
          {page}
        </PvCompact>
      </div>
    </StageLayer>
  );
  return (
    <StageLayer layer="parL" label="Parent's view" lang={lang}>
      <div className="contents" onKeyDown={onKey}>
        {/* reviewer bar (prototype): what a parent sees from the link */}
        <div className={PV_BAR}>
          <PvTitle title="Parent's view" sub="What a parent sees from the link. No sign-in." />
          <PvSeg<Scr> cur={scr} label="Screen" opts={[["msg", "Message"], ["report", "Report"], ["gone", "Link stopped"], ["email", "Monthly email"]]}
            onPick={(v) => {
              setCall(null);
              if (v === "gone") { const x = parentStore.latest(kind); setGone(x && x.status === "off" ? "off" : "expired"); }
              setScr(v);
            }} />
          <PvSeg<ReportKind> cur={kind} label="Report" disabled={scr === "email" || scr === "gone"} opts={[["first", "First check"], ["progress", "First vs final"]]} onPick={(v) => { setCall(null); setKind(v); }} />
          <PvSeg<Dev> cur={d} label="Device" disabled={msg} opts={[["phone", "Phone"], ["desk", "Computer"]]} onPick={setDev} />
          <PvSeg<Lang> cur={lang} label="Language" opts={[["en", "EN"], ["id", "ID"]]} onPick={setLang} />
          <button ref={closeBtn} className={PV_CLOSE} type="button" onClick={props.onClose}>Close ×</button>
        </div>
        <div className={pvStage(d)}>
          {d === "phone" ? (
            <>
              <div className={PV_PHONE}>
                {!msg && url(false)}
                <div className={PV_SCROLL} ref={scroller}>{page}</div>
                {sheet}
              </div>
              <PvNotes title={notesTitle} items={notes} />
            </>
          ) : (
            <div className={PV_WIN}>
              <PvChrome>{url(true)}</PvChrome>
              <div className={PV_SCROLL} ref={scroller}>{page}</div>
              {sheet}
            </div>
          )}
          <PvToast text={toast} />
        </div>
      </div>
    </StageLayer>
  );
}
