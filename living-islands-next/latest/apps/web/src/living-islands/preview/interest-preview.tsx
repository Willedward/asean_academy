"use client";

/* ------------------------------------------------------------------------------------------------
 * Preview only (not part of the app): the interest page in the reviewer frame (audit F-067, 2 Dec 2026).
 * The dark bar on top (Screen, Device, Language, Close), the phone or computer frame with a fake address bar, and the
 * notes for reviewers beside the phone; on a real phone or tablet the slim bar and the "For reviewers" disclosure.
 * The page itself, its form, states and sheet come from InterestCore in screens/misc/interest-page.tsx, the same
 * logic the real page (InterestPage) uses, so the two can't drift apart. This file only gives it a frame. Opened from the Demo menu (misc-demo.tsx).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import type { WaitlistRequest, WaitlistResult } from "../api-types";
import { InterestCore, PAGE_SKIN, type Dev, type InterestParts, type InterestState, type InterestView, type Lang } from "../screens/misc/interest-page";
import {
  PV_BAR, PV_CLOSE, PV_PHONE, PV_SCROLL, PV_WIN, PvChrome, PvCompact, PvNotes, PvSeg, PvTitle, PvToast, PvUrl, StageLayer,
  pvStage, useInitialDev, usePvCompact,
} from "../screens/misc/stage-layer";

/** The reviewer notes for each thing the page can show. */
const NOTES: Record<InterestView, { title: string; items: string[] }> = {
  page: { title: "The interest page (Calm islands, 1 Dec)", items: ["Rebuilt 1 Dec in the Calm islands direction (design/calm-islands-direction-2026-12.md).", "Fraunces headlines, one coral italic word each. One teal button: Join the list; the maths check is a quiet link. Phone: a slim Join bar after the hero.", "Hero stickers are real artefacts: map, marked question, sample report, GAT puzzle, hornbill with a flag.", "Order: hero, why (3 facts), letter, 01 to 04 bento, app tabs, sample report, a normal week, steps, price, questions, join, footer.", "Dashed gold chips wait on Alvaro (A108 to A112). No counters, ratings or made-up quotes; the report says Sample."] },
  thanks: { title: "After joining", items: ["Says what happens next and when: a WhatsApp hello with the checklist now, the alert when MOE opens registration (M29).", "If they ticked the early version box, it says they're in the queue. No second step (owner decision 8 Nov).", "Share with another parent is the main follow-up, Instagram second. No referral race for under-15s (A80).", "Focus moves to the heading after joining, so screen readers hear it."] },
  error: { title: "When something is missing", items: ["Friendly errors right under each field, plus a summary that links to each problem.", "Numbers starting 08, 8, 0062 or +62 0 are turned into +62 automatically. Indonesian numbers need +62 then 8 and 8 to 11 more digits. The error says what is wrong: too short, too long, or the wrong start.", "If sending fails, the form says \"Could not send\" and keeps every answer. Try it with +62 812 9999 9999 (F-023)."] },
  closed: { title: "When the early version is full", items: ["When the first group is full the page stays useful: people still join for the 2027 alert and the next group."] },
  privacy: { title: "The privacy notice", items: ["Written in plain words, English and Bahasa. Placeholders for the contact email and the form tool."] },
};

const SCREENS: [InterestState, string][] = [["page", "Page"], ["errors", "Form errors"], ["joined", "Joined"], ["already", "Already on list"], ["full", "List full"]];

export function InterestPreview({ state = "page", lang: lang0 = "en", onClose, onAction, onJoin }: {
  state?: InterestState;
  lang?: Lang;
  onClose: () => void;
  onAction?: (t: string) => string | void;
  onJoin?: (req: WaitlistRequest) => Promise<WaitlistResult>;
}) {
  const [dev0, setDev] = useState<Dev>(useInitialDev<Dev>("phone"));
  /* phone and tablet: always the phone layout, full size */
  const compact = usePvCompact();
  const dev: Dev = compact ? "phone" : dev0;
  const closeBtn = useRef<HTMLButtonElement>(null);
  const url = (inChrome: boolean) => <PvUrl inChrome={inChrome}><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="2" fill="currentColor" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>nextscholar.id/register</PvUrl>;
  const close = <button ref={closeBtn} className={PV_CLOSE} type="button" onClick={onClose}>Close ×</button>;
  /* glitch check 25 Dec: the page's links to its sister pages ("/plans", "/reading-at-home") work in the app but left
   * this one-file preview for an error page. Here they open the preview's own screen, or say there is none. */
  const [note, setNote] = useState("");
  useEffect(() => { if (!note) return; const x = setTimeout(() => setNote(""), 2600); return () => clearTimeout(x); }, [note]);
  const onLink = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest("a[href^='/']");
    if (!a) return;
    e.preventDefault();
    const [path, q] = a.getAttribute("href")!.slice(1).split("?");
    const reply = onAction?.(`${path}::${q === "lang=id" ? "id" : "en"}`);
    if (typeof reply === "string" || !onAction) setNote("In the real site this opens its own page. The preview has no copy of it.");
  };

  const frame = (p: InterestParts) => {
    const notes = NOTES[p.view];
    const body = <div className={`${PV_SCROLL} ${PAGE_SKIN}`} ref={p.scrollRef}>{p.content}</div>;
    const screenSeg = <PvSeg<InterestState> cur={p.cur} label="Screen" opts={SCREENS} onPick={(v) => p.open(v)} />;
    const langSeg = <PvSeg<Lang> cur={p.lang} label="Language" opts={[["en", "EN"], ["id", "ID"]]} onPick={p.changeLang} />;
    if (compact) return (
      <StageLayer layer="intL" label="Interest page" z={72} lang={p.lang}>
        <div className="ns-land contents" onKeyDown={p.onKey} onClickCapture={onLink}>
          <PvCompact title="Interest page" scroller={p.scrollRef} notes={notes} url={url(false)} sheet={p.sheet} toast={<PvToast text={note || p.toast} />}
            close={close} controls={<>{screenSeg}{langSeg}</>}>
            <div className={`in-phone min-h-full ${PAGE_SKIN}`}>{p.content}</div>
          </PvCompact>
        </div>
      </StageLayer>
    );
    return (
      <StageLayer layer="intL" label="Interest page" z={72} lang={p.lang}>
        <div className="ns-land contents" onKeyDown={p.onKey} onClickCapture={onLink}>
          <div className={PV_BAR}>
            <PvTitle title="Interest page" sub="The public sign-up page, before the beta. Brand look." />
            {screenSeg}
            <PvSeg<Dev> cur={dev} label="Device" opts={[["phone", "Phone"], ["desk", "Computer"]]} onPick={setDev} />
            {langSeg}
            {close}
          </div>
          <div className={pvStage(dev, `in-${dev}`)}>
            {dev === "phone" ? (
              <>
                <div className={PV_PHONE}>{url(false)}{body}{p.sheet}</div>
                <PvNotes title={notes.title} items={notes.items} />
              </>
            ) : (
              <div className={PV_WIN}><PvChrome>{url(true)}</PvChrome>{body}{p.sheet}</div>
            )}
            <PvToast text={note || p.toast} />
          </div>
        </div>
      </StageLayer>
    );
  };
  return <InterestCore state={state} lang={lang0} dev={dev} compact={compact} onJoin={onJoin} onAction={onAction} onClose={onClose}
    onOpened={() => closeBtn.current?.focus({ preventScroll: true })} frame={frame} />;
}
