"use client";

/* ------------------------------------------------------------------------------------------------
 * Empty, loading and error states (prototype stmod.js, v15). Copy follows William's beta kit (screens/system.tsx):
 * offline, slow internet (loading skeleton), signed out, page not found, something went wrong, practice session closed.
 * Drawn with Tailwind, from the prototype's markup and its styles (stwrap, stcard, stsafe, skel ...).
 *
 * onAction targets (the lead wires these):
 *   "retry"        Try again (offline, something went wrong). A returned string shows under the card; offline with
 *                  no string shows "Still offline. We'll keep trying."
 *   "map"          Back to the map             (then onClose)
 *   "practise"     Practise (page not found)   (then onClose)
 *   "new-session"  Start a new session          (then onClose)
 *   "sign-in"      Sign in with Google          (then onClose)
 * "Copy the code" is handled here. Escape calls onClose. "slow" calls onClose by itself after `loadingMs`, if given.
 * Audit F-013 (2 Dec 2026): drawn with the Calm islands pieces, so the screens a child sees when something breaks look
 * like the rest of the app: cream page, a white 24px card with a hairline (no thick outline), a Fraunces title
 * (PAGE_TITLE), Figtree text, one gold main pill and white secondary pills. The copy is unchanged.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { ISLANDS } from "../../course";
import { sampleProgress } from "../../sample-data";
import { PAGE_TITLE } from "../../components/calm/calm";
import { Flame, StageLayer } from "./stage-layer";
import { useCompact } from "../../components/compact";
import { CheckIcon } from "../../components/icons";

/* Tailwind class bundles (they replace the prototype's st*, sk* and netbar classes from pages.css). */
const BODY = "font-[family-name:var(--font-figtree,Figtree),system-ui,sans-serif]";
const WRAP = `absolute inset-0 flex items-center justify-center bg-[#fffaf0] ${BODY}`;
const CARD = "relative box-border flex w-[560px] flex-col items-center gap-3 rounded-[1.5rem] border border-[#e4e1d8] bg-white px-8 py-7 text-center";
const H1 = `${PAGE_TITLE} text-[30px]!`;
const EYE = "text-[13px] font-bold text-[#4e6667]";
/** Every paragraph straight inside the card (the prototype's .stcard > p, which also wins over .stcode and .sterr). */
const P = "m-0 max-w-[44ch] text-[16px] leading-[1.5] text-[#4e6667]";
const SAFE = "flex items-center gap-2 rounded-[0.75rem] px-3 py-2 text-left text-[14px] font-bold";
const SAFE_WARN = `${SAFE} bg-[#fbeee9] text-[#8a3418]`;
const SAFE_OK = `${SAFE} bg-[#e6f0ef] text-[#0e5f57]`;
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
const PILL = `inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full px-6 text-[16px] font-bold text-[#0f3d40] transition-[background-color,border-color,scale] duration-150 active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS}`;
/** The one gold main pill and the white secondary pill (calm direction: gold is the single next step). */
const MAIN = `${PILL} border-[1.5px] border-[#0f3d40] bg-[#f2a93b] hover:bg-[#f5b552]`;
const SECOND = `${PILL} border border-[#e4e1d8] bg-white hover:border-[#c9c4b5] hover:bg-[#fdfcf8]`;
const SKEL = "rounded-[0.75rem] bg-[linear-gradient(90deg,#ece9e0_0%,#f6f4ee_40%,#ece9e0_80%)] bg-[length:300%_100%] animate-[li-pvshimmer_1.4s_linear_infinite] motion-reduce:animate-none";
const SKCARD = "absolute box-border flex flex-col gap-3 rounded-[1rem] border border-[#e4e1d8] bg-white px-5 py-[18px]";

export type StateKind = "offline" | "slow" | "signed-out" | "not-found" | "error" | "session-closed";

/** Loading lines per page (prototype ST_LOADMSG). */
export const LOADING_MESSAGES: Record<string, string> = {
  me: "Loading your profile…", plan: "Loading your plan…", tryagain: "Loading your review list…", reports: "Loading your reports…",
  streak: "Loading your streak…", quests: "Loading today's quests…", prac: "Loading Practise…",
};

const SAMPLE_STAGE: Stage = 1; // NEW: sample until the API has it (Dimas, Level 7: fledgling)
const SAMPLE_STREAK_DAYS = 12; // NEW: sample until the API has it
const SAMPLE_ANSWERED = 3; // NEW: sample until the API has it (answers kept from the closed session)
const SAMPLE_SESSION = { islandTitle: ISLANDS[sampleProgress.maths.island]?.title ?? "Percentage", lesson: sampleProgress.maths.lessonsDone + 1 };
const REQUEST_ID: Record<404 | 500, string> = { 404: "7f3a2c", 500: "c81d09" }; // NEW: sample until the API has it

export interface StateScreenProps {
  kind: StateKind;
  onClose: () => void;
  onAction?: (t: string) => string | void;
  /** Hornbill growth stage for the picture. */
  stage?: Stage;
  streakDays?: number;
  /** Session closed: the island title and lesson number the answers count toward. */
  session?: { islandTitle: string; lesson: number };
  /** Slow internet: which page is loading (a key of LOADING_MESSAGES). */
  page?: string;
  /** Slow internet: close by itself after this many ms (the prototype shows the page after 1300 ms). */
  loadingMs?: number;
}

function Code({ n }: { n: 404 | 500 }) {
  return <p className={P}>Error code <b>NS-{n}</b> · request {REQUEST_ID[n]}</p>;
}

/** The offline banner at the bottom of the app (prototype netBar). Put it inside the 1280 x 800 stage. */
export function OfflineBanner() {
  const cc = useCompact();
  return (
    <div className={`pointer-events-none absolute inset-0 font-bold text-[#0f3d40] ${BODY}`} style={{ zIndex: 80 }}>
      <div className={`pointer-events-auto absolute z-[80] ${cc ? "inset-x-3 bottom-3" : "bottom-[14px] left-1/2 [transform:translateX(-50%)]"} flex items-center gap-[10px] rounded-[16px] bg-[#0f3d40] px-4 py-2 text-[14px] text-[#fffaf0] shadow-[0_6px_20px_rgba(10,42,44,.25)] animate-[li-pvnetin_.35s_ease-out] motion-reduce:animate-none [&_b]:text-[#fdebc8] [&_svg]:h-5 [&_svg]:w-5 [&_svg]:flex-none`} role="status">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><path d="M3 3 L21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        <span><b>You&apos;re offline.</b> Keep reading. Anything you type is kept and sends when you&apos;re back.</span>
      </div>
    </div>
  );
}

function Skeleton({ stage, message }: { stage: Stage; message: string }) {
  if (useCompact()) return (
    <div className={`absolute inset-0 flex flex-col gap-3 overflow-hidden bg-[#fffaf0] px-4 pt-5 ${BODY}`} aria-busy="true">
      <div className={`${SKEL} h-3 w-[90px]`} /><div className={`${SKEL} h-9 w-[70%]`} /><div className={`${SKEL} h-4 w-[90%]`} />
      <div className="flex flex-col gap-3 rounded-[1rem] border border-[#e4e1d8] bg-white px-4 py-4">
        <div className={SKEL} style={{ width: "40%", height: 22 }} /><div className={SKEL} style={{ height: 14 }} /><div className={SKEL} style={{ width: "70%", height: 14 }} />
        <div className={SKEL} style={{ height: 44 }} /><div className={SKEL} style={{ height: 44 }} /><div className={SKEL} style={{ height: 44 }} />
      </div>
      <div className="flex flex-col gap-3 rounded-[1rem] border border-[#e4e1d8] bg-white px-4 py-4"><div className={SKEL} style={{ width: "50%", height: 22 }} /><div className={SKEL} style={{ height: 14 }} /></div>
      <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-[10px] text-[15px] font-bold text-[#4e6667]" role="status"><span className="inline-block animate-[li-pvbob_1.6s_ease-in-out_infinite] motion-reduce:animate-none"><HornbillPortrait stage={stage} size={54} /></span>{message}</div>
    </div>
  );
  return (
    <div className={`absolute inset-0 bg-[#fffaf0] ${BODY}`} aria-busy="true">
      <div className={`${SKEL} absolute left-10 top-9 h-3 w-[90px]`} /><div className={`${SKEL} absolute left-10 top-[58px] h-10 w-[360px]`} /><div className={`${SKEL} absolute left-10 top-[110px] h-4 w-[520px]`} />
      <div className={`${SKCARD} left-10 top-[150px] h-[560px] w-[760px]`}>
        <div className={SKEL} style={{ width: "40%", height: 22 }} /><div className={SKEL} style={{ height: 14 }} /><div className={SKEL} style={{ width: "70%", height: 14 }} />
        <div className={SKEL} style={{ height: 44 }} /><div className={SKEL} style={{ height: 44 }} /><div className={SKEL} style={{ height: 44 }} /><div className={SKEL} style={{ width: "60%", height: 44 }} />
      </div>
      <div className={`${SKCARD} left-[820px] top-[150px] h-[260px] w-[420px]`}><div className={SKEL} style={{ width: "50%", height: 22 }} /><div className={SKEL} style={{ height: 14 }} /><div className={SKEL} style={{ height: 40, width: "45%" }} /></div>
      <div className={`${SKCARD} left-[820px] top-[426px] h-[284px] w-[420px]`}><div className={SKEL} style={{ width: "40%", height: 22 }} /><div className={SKEL} style={{ height: 14 }} /><div className={SKEL} style={{ height: 14, width: "80%" }} /></div>
      <div className="absolute inset-x-0 bottom-[18px] flex items-center justify-center gap-[10px] text-[15px] font-bold text-[#4e6667]" role="status"><span className="inline-block animate-[li-pvbob_1.6s_ease-in-out_infinite] motion-reduce:animate-none"><HornbillPortrait stage={stage} size={54} /></span>{message}</div>
    </div>
  );
}

export function StateScreen({ kind, onClose, onAction, stage = SAMPLE_STAGE, streakDays = SAMPLE_STREAK_DAYS, session = SAMPLE_SESSION, page, loadingMs }: StateScreenProps) {
  const [msg, setMsg] = useState("");
  const card = useRef<HTMLDivElement>(null);
  /* phone and tablet: the card fits the width, scrolls if it must, and its buttons stack full width */
  const cc = useCompact();
  const WRAP_ = cc ? "absolute inset-0 flex items-center justify-center overflow-y-auto py-4" : WRAP;
  const CARD_ = cc ? CARD.replace("w-[560px]", "my-auto w-[calc(100%-32px)] max-w-[560px]").replace("px-8", "px-5") : CARD;
  const ACTS = cc ? "mt-1 flex w-full flex-col gap-2" : "mt-1 flex flex-wrap items-center justify-center gap-3";
  useEffect(() => { setMsg(""); }, [kind]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => {
    if (kind !== "slow" || loadingMs === undefined) return;
    const t = setTimeout(onClose, loadingMs);
    return () => clearTimeout(t);
  }, [kind, loadingMs, onClose]);
  useEffect(() => { if (kind === "signed-out") card.current?.querySelector<HTMLButtonElement>("button")?.focus(); }, [kind]);

  const leave = (t: string) => { onAction?.(t); onClose(); };
  const retry = () => {
    const r = onAction?.("retry");
    if (typeof r === "string") setMsg(r);
    else if (kind === "offline") setMsg("Still offline. We'll keep trying.");
    else if (kind === "error") setMsg("Still not working. Try again in a minute, or send us the code.");
  };
  const copy = () => {
    try { void navigator.clipboard?.writeText("NS-500 c81d09").catch(() => {}); } catch { /* no clipboard */ }
    setMsg("Code copied: NS-500 c81d09");
  };

  if (kind === "slow") {
    return <StageLayer layer="pageL" label="Loading"><Skeleton stage={stage} message={LOADING_MESSAGES[page ?? ""] ?? "Loading…"} /></StageLayer>;
  }

  const bird = <div className="[&_svg]:block"><HornbillPortrait stage={stage} size={130} /></div>;

  if (kind === "signed-out") {
    return (
      <StageLayer layer="obL" label="Signed out">
        <div className="absolute inset-0 bg-[linear-gradient(#e6f0ef,#fffaf0_62%)]">
          <div className={WRAP_}>
            <div className={CARD_} ref={card}>
              {bird}
              <span className={EYE}>Signed out</span>
              <h1 className={H1}>Please sign in again</h1>
              <p className={P}>You were signed out to keep your account safe. Your answers and progress are saved.</p>
              <div className={SAFE_WARN}><span aria-hidden="true"><Flame size={22} /></span>Your streak, XP and badges are all saved.</div>
              <div className={ACTS}><button className={MAIN} type="button" onClick={() => leave("sign-in")}>Sign in with Google</button></div>
            </div>
          </div>
        </div>
      </StageLayer>
    );
  }

  let eye = "", h = "", p = "", extra: ReactNode = null, acts: ReactNode = null, foot: ReactNode = null;
  if (kind === "offline") {
    eye = "No connection"; h = "You're offline"; p = "We couldn't reach NextScholar. Check your Wi-Fi or mobile data, then try again.";
    extra = <>
      <div className={SAFE_WARN}><span aria-hidden="true"><Flame size={22} /></span>Your {streakDays}-day streak is safe. Practise any time before midnight.</div>
      {msg && <p className={`${P} font-bold`} role="status">{msg}</p>}
    </>;
    acts = <><button className={MAIN} type="button" onClick={retry}>Try again</button><button className={SECOND} type="button" onClick={() => leave("map")}>Back to the map</button></>;
  } else if (kind === "not-found") {
    eye = "Page not found"; h = "This page isn't here"; p = "It may have moved, or the lesson is still being reviewed. Your progress is safe.";
    acts = <><button className={MAIN} type="button" onClick={() => leave("map")}>Back to the map</button><button className={SECOND} type="button" onClick={() => leave("practise")}>Practise</button></>;
    foot = <Code n={404} />;
  } else if (kind === "error") {
    eye = "Something went wrong"; h = "Something went wrong on our side"; p = "It's not you. Try again, or go back to the map.";
    /* QA T1-04: a way back on phones, where the tab bar is hidden and there is no Escape key */
    acts = <><button className={MAIN} type="button" onClick={retry}>Try again</button><button className={SECOND} type="button" onClick={() => leave("map")}>Back to the map</button></>;
    foot = <><Code n={500} /><button type="button" className={`min-h-11 cursor-pointer rounded-[10px] bg-transparent px-2 text-[14px] font-bold text-[#176f77] underline underline-offset-2 ${FOCUS}`} onClick={copy}>Copy the code</button>{msg && <p className="m-0 max-w-[44ch] text-[13px] text-[#4e6667]" role="status">{msg}</p>}</>;
  } else {
    eye = "Practice"; h = "This practice session has closed"; p = "Sessions close after a week without activity, so your questions stay fresh. Start a new one to keep going.";
    extra = <div className={SAFE_OK}><span className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full bg-[#17796f] font-black text-white" aria-hidden="true"><CheckIcon /></span><span><b>Nothing is lost.</b> The {SAMPLE_ANSWERED} questions you answered still count toward {session.islandTitle}, lesson {session.lesson}.</span></div>;
    acts = <><button className={MAIN} type="button" onClick={() => leave("new-session")}>Start a new session</button><button className={SECOND} type="button" onClick={() => leave("map")}>Back to the map</button></>;
  }

  return (
    <>
      <StageLayer layer="pageL" label={eye}>
        <div className={WRAP_}>
          <div className={CARD_} ref={card}>
            {bird}
            {/* U-11: no eyebrow on the error card, where it only repeated the heading */}
            {kind !== "error" && <span className={EYE}>{eye}</span>}
            <h1 className={H1}>{h}</h1>
            <p className={P}>{p}</p>
            {extra}
            <div className={ACTS}>{acts}</div>
            {foot}
          </div>
        </div>
      </StageLayer>
      {kind === "offline" && <OfflineBanner />}
    </>
  );
}
