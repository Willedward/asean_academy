"use client";

import { useFamily } from "../signup/signup-store";
import { parentStore } from "../parent/parent-store";
import type { ReportKind } from "../parent/parent-data";
import { useState, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { useFocusLook } from "../../lib/look";
import { CompactStyles, useCompact } from "../../components/compact";
import { useDevice } from "../../lib/viewport";
import { GOLD_BTN, TEAL_BTN } from "../../components/game-ui";

/* ------------------------------------------------------------------------------------------------
 * Small pieces of the first-visit layer (prototype newmod.js: eggBig, obCard, obDots, tTop, tBuddy), styled with
 * Tailwind to match the prototype. `tw` holds the class bundles the start screens share (buttons, eyebrow, card text).
 * Keyframes (li-start-*) live in start-anim.css.
 * ---------------------------------------------------------------------------------------------- */

const KB_CORE = "cursor-pointer rounded-[14px] font-black uppercase tracking-[0.04em] disabled:cursor-not-allowed enabled:active:translate-y-[3px] enabled:active:border-b-2 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink";
const KB_BASE = `${KB_CORE} px-5 py-[11px] text-[14px]`;
const KB_AMBER = `border-solid ${GOLD_BTN.md}`;
const OUTLINE2 = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const QLINK = `cursor-pointer rounded-[12px] border-2 border-solid border-[#e2d5b8] bg-white font-extrabold text-ns-ink ${OUTLINE2}`;
/** The bubble's little tail on top (prototype .sbub::before / .say::before). */
const TAIL = "before:absolute before:left-1/2 before:top-[-9px] before:h-[14px] before:w-[14px] before:border-l-2 before:border-t-2 before:border-[#e8dcc3] before:bg-white before:content-[''] before:[transform:translateX(-50%)_rotate(45deg)]";

export const tw = {
  title: "li-title font-ns",
  /** Small uppercase label (prototype .eye). */
  eye: "text-[12px] font-black uppercase tracking-[.08em] text-[#4e6667]",
  /** Amber main button (prototype .kb). */
  kb: `${KB_BASE} ${KB_AMBER}`,
  /** The wide sign-in button (prototype .kb.obbig). */
  kbBig: `${KB_CORE} ${KB_AMBER} self-stretch px-6 py-3.5 text-center text-[16px]`,
  /** White button (prototype .kb.g). */
  kbG: `${KB_BASE} border-2 border-b-[5px] border-solid border-[#e2d5b8] bg-white text-ns-ink`,
  /** Teal button (prototype .kb.s). */
  kbS: `${KB_BASE} border-solid ${TEAL_BTN.md}`,
  /** Underlined text button on a card (prototype .obcard .ghost). */
  ghost: "min-h-[44px] cursor-pointer border-0 bg-transparent px-1.5 py-0 text-[14px] font-extrabold text-[#4e6667] underline underline-offset-3",
  /** Small outlined link button (prototype .qlink). */
  qlink: `${QLINK} inline-flex min-h-11 items-center justify-center px-2.5 py-[7px] text-[13px]`,
  /** The smaller one inside a list (prototype .egl .qlink). */
  qlinkSm: `${QLINK} ml-1 px-2 py-0.5 text-[12px]`,
  outline2: OUTLINE2,
  /** Card heading, small text and button row (prototype .obcard h1, .obcard .small, .obcard .trow). */
  h1: "m-0 li-display text-[32px] leading-[1.15] text-balance text-ns-ink",
  small: "m-0 text-[15px] text-[#4e6667]",
  trow: "li-trow mt-1.5 flex flex-wrap items-center gap-3",
  /** The readiness rules list (prototype .trules). */
  rules: "m-0 flex flex-col gap-2 pl-[22px] text-[17px] [&_b]:font-black [&_b]:text-ns-ink",
  /** Spinner while marking (prototype .tspin). */
  spin: "mt-2 h-[54px] w-[54px] animate-[li-start-spin_1s_linear_infinite] rounded-full border-6 border-solid border-[#f1e4c6] border-t-[#1b7f88] motion-reduce:animate-none",
  tail: TAIL,
  /** The full-layer screen behind a card: soft teal glow on the left (prototype .obscreen). On a laptop the glow fades
   *  out before the left edge, so it never ends in a straight line when the main area is wider than the stage. */
  screen: "absolute inset-0 bg-[radial-gradient(circle_at_24%_50%,#d6f0ea_0_300px,#fffaf0_520px)] lg:bg-[radial-gradient(circle_closest-side_at_24%_50%,#d6f0ea_55%,#fffaf0_100%)]",
};

const D = "#0a2a2c";
export const EGG = { cream: "#fffaf0", woodD: "#6d4724", wood: "#9a6a3a", gold: "#f2a93b", teal: "#1b7f88", coral: "#ff9f7a" };

/** The egg in its nest (prototype eggBig), bobbing gently. */
export function EggBig({ size }: { size: number }) {
  return (
    <svg viewBox="-60 -70 120 110" width={size} height={Math.round((size * 110) / 120)} aria-hidden>
      <ellipse cx="0" cy="22" rx="46" ry="14" fill={EGG.woodD} stroke={D} strokeWidth="3" />
      <path d="M-40 18 C -30 30 30 30 40 18" fill="none" stroke={D} strokeWidth="3" />
      <g className="animate-[li-start-bob_2.6s_ease-in-out_infinite] motion-reduce:animate-none">
        <path d="M-26 14 C -30 -16 -18 -46 0 -46 C 18 -46 30 -16 26 14 C 20 24 -20 24 -26 14Z" fill={EGG.cream} stroke={D} strokeWidth="4" />
        <circle cx="-9" cy="-14" r="5" fill={EGG.gold} />
        <circle cx="10" cy="-26" r="4" fill={EGG.teal} />
        <circle cx="8" cy="2" r="5" fill={EGG.coral} />
      </g>
    </svg>
  );
}

/** The 1280 x 800 first-visit layer (prototype #obL). Sits inside the stage: absolute, fills it. */
export function ObLayer({ label, children, study }: { label: string; children: ReactNode; /** phase 35: put the layer on the study layer (look.css), e.g. the readiness check */ study?: boolean }) {
  const device = useDevice();
  const ui = study ? "study" : undefined;
  /* phone and tablet: fills the app box */
  if (device !== "desktop") return (
    <div className="absolute inset-0 overflow-hidden font-ns font-bold text-ns-ink" data-compact={device} data-ui={ui}>
      <section className="absolute inset-0 z-60 bg-[#fffaf0]" aria-label={label}>{children}</section>
      <CompactStyles />
    </div>
  );
  return (
    <div className="absolute left-0 top-0 h-[800px] w-[1280px] overflow-hidden font-ns font-bold text-ns-ink [contain:layout_paint]" data-ui={ui}>
      <section className="absolute inset-0 z-60 bg-[#fffaf0]" aria-label={label}>{children}</section>
    </div>
  );
}

/** The two-column card screen (prototype obCard): egg or hornbill on the left with an optional speech bubble. */
export function ObCard({ side, stage, say, children }: { side: "egg" | "bird" | ReactNode; stage: Stage; say?: ReactNode; children: ReactNode }) {
  /* phone and tablet: one scrolling column, a smaller egg or bird on top, the card's button row sticks to the bottom */
  if (useCompact()) return (
    <div className="absolute inset-0 overflow-y-auto overflow-x-hidden">
      <div className="mx-auto flex min-h-full w-full max-w-[560px] flex-col gap-3 px-4 pt-4 pb-4">
        <div className="flex items-center gap-3 [&>svg]:max-h-[120px] [&>svg]:w-auto [&>svg]:flex-none">
          {side === "egg" ? <EggBig size={110} /> : side === "bird" ? <HornbillPortrait stage={stage} size={110} mood="happy" /> : side}
          {say && <div className="relative min-w-0 rounded-[16px] border-2 border-solid border-[#e8dcc3] bg-white px-3.5 py-2.5 text-[15px] font-extrabold" role="status">{say}</div>}
        </div>
        <div className="@container flex flex-1 flex-col gap-[14px] rounded-[24px] border-3 border-b-[7px] border-solid border-ns-dark bg-white px-5 pt-5 [&_h1]:text-[26px]! [&_.li-trow]:sticky [&_.li-trow]:bottom-0 [&_.li-trow]:z-[2] [&_.li-trow]:-mx-5 [&_.li-trow]:mt-auto [&_.li-trow]:border-t-2 [&_.li-trow]:border-[#f3ead6] [&_.li-trow]:bg-white/95 [&_.li-trow]:px-5 [&_.li-trow]:py-3 [&_.li-trow>button]:min-h-12 [&_.li-trow>button]:flex-1 [&_.li-trow>input]:min-w-0 [&_.li-trow>input]:flex-1">{children}</div>
      </div>
    </div>
  );
  return (
    <div className="grid h-full grid-cols-[400px_580px] items-center justify-center gap-[70px]">
      <div className="flex flex-col items-center gap-[18px]">
        {side === "egg" ? <EggBig size={200} /> : side === "bird" ? <HornbillPortrait stage={stage} size={200} mood="happy" /> : side}
        {say && <div className={`relative max-w-[300px] rounded-[16px] border-2 border-solid border-[#e8dcc3] bg-white px-4 py-2.5 text-center text-[16px] font-extrabold ${TAIL}`} role="status">{say}</div>}
      </div>
      <div className="flex flex-col gap-[14px] rounded-[24px] border-3 border-b-[7px] border-solid border-ns-dark bg-white px-[34px] py-[30px]">{children}</div>
    </div>
  );
}

export function ObDots({ k, of = 4 }: { k: number; of?: number }) {
  if (useCompact()) return <div className="flex gap-1.5" role="img" aria-label={`Step ${k} of ${of}`}>{Array.from({ length: of }, (_, j) => j + 1).map((i) => <i key={i} className={`h-2 flex-1 rounded-full ${i <= k ? "bg-[#2fb5a5]" : "bg-[#f1e4c6]"}`} />)}</div>;
  return <div className="flex gap-1.5" role="img" aria-label={`Step ${k} of ${of}`}>{Array.from({ length: of }, (_, j) => j + 1).map((i) => <i key={i} className={`h-2 w-12 rounded-full ${i <= k ? "bg-[#2fb5a5]" : "bg-[#f1e4c6]"}`} />)}</div>;
}

const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;

/** The question screen's top bar (prototype tTop): close, label, one dot per question, a pill. A-17: the current dot has
 *  an ink outline and the row is announced as "Question 3 of 9". */
export function QTop({ label, n, cur, done, pill, onClose }: { label: string; n: number; cur: number; done: boolean[]; pill?: string; onClose: () => void }) {
  /* phone and tablet: close, label and pill on one line, the question dots as a thin bar under them */
  if (useCompact()) return (
    <div className="flex flex-col gap-1.5 border-b-2 border-solid border-[#f3ead6] px-3 pt-1.5 pb-2">
      <div className="flex items-center gap-2">
        <button className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border-0 bg-transparent hover:bg-[#f3ead6] [&_svg]:h-[24px] [&_svg]:w-[24px]" type="button" aria-label="Save and leave" onClick={onClose}>{XICON}</button>
        <span className={`${tw.eye} min-w-0 flex-1 truncate text-[13px]`}>{label}</span>
        {pill && <span className="whitespace-nowrap rounded-full bg-[#f3ead6] px-3 py-[5px] text-[13px] font-black text-[#4e6667]">{pill}</span>}
      </div>
      {n ? (
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${n},1fr)` }} role="img" aria-label={`Question ${cur + 1} of ${n}`}>
          {Array.from({ length: n }, (_, i) => <i key={i} className={`h-2 rounded-full ${i === cur ? "outline-2 outline-ns-dark" : ""} ${done[i] ? "bg-[#2fb5a5]" : i === cur ? "bg-[#9bdccf]" : "bg-[#f1e4c6]"}`} />)}
        </div>
      ) : null}
    </div>
  );
  return (
    <div className="flex items-center gap-[18px] border-b-2 border-solid border-[#f3ead6] px-9">
      <button className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border-0 bg-transparent hover:bg-[#f3ead6] [&_svg]:h-[26px] [&_svg]:w-[26px]" type="button" aria-label="Save and leave" onClick={onClose}>{XICON}</button>
      <span className={`${tw.eye} whitespace-nowrap text-[13px]`}>{label}</span>
      {n ? (
        <div className="grid flex-1 gap-[5px]" style={{ gridTemplateColumns: `repeat(${n},1fr)` }} role="img" aria-label={`Question ${cur + 1} of ${n}`}>
          {Array.from({ length: n }, (_, i) => <i key={i} className={`h-3.5 rounded-full ${i === cur ? "outline-2 outline-ns-dark" : ""} ${done[i] ? "bg-[#2fb5a5]" : i === cur ? "bg-[#9bdccf]" : "bg-[#f1e4c6]"}`} />)}
        </div>
      ) : <div style={{ flex: 1 }} />}
      {pill && <span className="whitespace-nowrap rounded-full bg-[#f3ead6] px-3 py-[5px] text-[12px] font-black text-[#4e6667]">{pill}</span>}
    </div>
  );
}

/** The study buddy beside a question (prototype tBuddy); before hatching it is the egg. */
export function Buddy({ stage, text, egg, mood = "calm" }: { stage: Stage; text: string; egg?: boolean; mood?: "calm" | "happy" }) {
  /* phase 35: Focus shows no hornbill inside a test, only the coach line (the egg before hatching stays) */
  const focus = useFocusLook();
  if (focus && !egg) return <div className="w-[230px] rounded-[12px] border border-[#e4e1d8] bg-white px-3.5 py-2.5 text-left text-[15px] font-semibold" role="status">{text}</div>;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="h-[178px] w-[170px]">{egg ? <EggBig size={170} /> : <HornbillPortrait stage={stage} size={170} mood={mood} />}</div>
      <div className={`relative w-[230px] rounded-[16px] border-2 border-solid border-[#e8dcc3] bg-white px-3.5 py-2.5 text-center text-[15px] ${TAIL}`} role="status">{text}</div>
    </div>
  );
}

const SHEET_SMALL = "m-0 text-[14px] text-[#4e6667]";

/** Share with a parent (prototype dgShareHtml / egShareHtml, plus pvmod's "See what your parent sees"). */
export function ShareSheet({ title, lines, parent: parent0, onClose, onPreview, kind = "first" }: {
  title: string; lines: string[]; parent: string; onClose: () => void; onPreview?: () => void;
  /** Which report the link shows (it joins the student's shared links list). */
  kind?: ReportKind;
}) {
  const [msg, setMsg] = useState("");
  /* QA T2-07: the parent from sign-up, when the caller has none; the link is listed in Me, Settings */
  const fam = useFamily().parent?.email ?? "";
  const parent = parent0 || fam;
  const cc = useCompact();
  return (
    <div className={`absolute inset-0 z-5 flex justify-center bg-[rgba(10,42,44,.45)] ${cc ? "items-end" : "items-center"}`} role="dialog" aria-modal="true" aria-label="Share with a parent">
      <div className={`flex ${cc ? "max-h-[92%] w-full max-w-[560px] overflow-y-auto rounded-b-none! border-b-0! [&_button.uppercase]:min-h-12" : "w-[460px]"} flex-col gap-2.5 rounded-[22px] border-3 border-b-[7px] border-solid border-ns-dark bg-[#fffaf0] px-[22px] py-[18px]`}>
        <div className="flex items-center justify-between"><span className={tw.eye}>Share with a parent</span><button className="h-10 w-10 cursor-pointer rounded-[12px] border-0 bg-[#f3ead6] px-1.5 py-0.5 text-[24px] text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink" type="button" aria-label="Close" onClick={onClose}>×</button></div>
        <h3 className={`m-0 ${tw.title} text-[24px] font-semibold`}>Your parent sees this</h3>
        <div className="flex flex-col gap-[3px] rounded-[14px] border-2 border-solid border-[#efe4cc] bg-white px-3.5 py-3 text-[15px]">
          <b className={`${tw.title} text-[19px] font-semibold`}>{title}</b>
          {lines.map((l) => <span key={l}>{l}</span>)}
          <span className={SHEET_SMALL}>Scores only. Never individual answers.</span>
        </div>
        <p className={SHEET_SMALL}>{parent ? `We'll send it to ${parent}.` : "Copy a private link. It stops working after 30 days."}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button className={tw.kb} type="button" onClick={() => { parentStore.share(kind); setMsg(parent ? "Sent (in the real app this goes by email or WhatsApp)." : "Link copied (in the real app this is a private link)."); }}>
            {parent ? `Send to ${parent}` : "Copy private link"}
          </button>
        </div>
        <p className={SHEET_SMALL} aria-live="polite">{msg}</p>
        {onPreview && (
          <div className="flex flex-col items-start gap-1 border-t-2 border-dashed border-[#f1e4c6] pt-2.5">
            <button className={tw.qlink} type="button" onClick={onPreview}>See what your parent sees</button>
            <span className="text-[12.5px] text-[#4e6667]">Turn it off any time in Me, Settings.</span>
          </div>
        )}
      </div>
    </div>
  );
}
