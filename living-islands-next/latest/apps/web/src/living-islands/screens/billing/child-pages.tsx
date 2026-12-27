"use client";

/* The two money-adjacent pages a student sees (game study look, English like the other student screens; the message
 * to the parent is Bahasa first, since parents pay). Students never see prices.
 *   AskParent      William's /ask-parent: shown instead of the course when access has ended or not started, with a
 *                  real share link to the pay page and the student's email to type. Also the 7-day renewal line and
 *                  the free beta ending.          targets: ask-parent, ask-parent:renew, ask-parent:beta-ending, ask-parent:new, ask-parent:locked (from a lock sheet)
 *   ChildLinkCode  Me › Settings › Your parent: a one-time code (24 hours) a parent enters on /parent to link.
 *                                                 targets: link-code, link-code:new (nobody linked yet)
 * Rules: billing/pay-rules.ts. State: billing/plan-store.ts. */
import { useState } from "react";

import type { ExtraProps } from "../../preview/extra/types";
import { LINK_CODE_HOURS, PAY_LINK, addDays, askParentMessage, hoursLeft } from "../../billing/pay-rules";
import { SAMPLE_CHILD_EMAIL, planStore, usePlan } from "../../billing/plan-store";
import { today as appToday, now as appNow } from "../../lib/dates";
import { useProfile } from "../../student-store";
import { S, StudyPage } from "../after-mock/study-page";
import { kb } from "../learn-ui";
import { fmtDay } from "./billing-parts";

const LINK = "font-bold text-[#176f77] underline underline-offset-3 [overflow-wrap:anywhere] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
const SEG = "min-h-11 cursor-pointer rounded-full border-2 border-transparent px-3 text-[14px] font-extrabold text-[#4e6667] aria-pressed:border-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

function useCopied(): [string, (key: string, text: string) => void] {
  const [k, setK] = useState("");
  return [k, (key, text) => { void navigator.clipboard?.writeText(text).catch(() => {}); setK(key); setTimeout(() => setK((x) => (x === key ? "" : x)), 2000); }];
}

export type AskState = "ended" | "renew" | "beta-ending" | "new" | "locked";

export function AskParent({ arg, onClose, onAction }: Pick<ExtraProps, "arg" | "onClose" | "onAction">) {
  const state: AskState = arg === "renew" || arg === "beta-ending" || arg === "new" || arg === "locked" ? arg : "ended";
  const name = useProfile().firstName || "Dimas";
  const [lang, setLang] = useState<"id" | "en">("id");
  const [copied, copy] = useCopied();
  const [shared, setShared] = useState("");
  const today = appToday(), ends = addDays(today, 5);
  const msg = askParentMessage(lang, name, SAMPLE_CHILD_EMAIL);
  const url = `https://${PAY_LINK}${lang === "id" ? "?lang=id" : ""}`;
  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void> };
    if (nav.share) {
      try { await nav.share({ title: "NextScholar", text: msg }); setShared("Shared."); return; } catch { /* closed the sheet: fall back to copying */ }
    }
    copy("msg", msg); setShared("Copied. Paste it in a chat with your parent.");
  };
  const title = state === "renew" ? `Your access ends on ${fmtDay(ends, "en")}` : state === "beta-ending" ? `The free beta ends on ${fmtDay(ends, "en")}` : state === "locked" ? "Your parent can turn this on" : "Ask your parent to subscribe";
  const lead = state === "renew" ? "Ask your parent to renew so you can keep learning. Nothing renews by itself."
    : state === "beta-ending" ? "After that you move to the free plan. Your progress is saved. Ask your parent if you'd like to keep everything open."
    : state === "locked" ? "It comes with a paid plan. Send your parent this link, and they can choose one."
    : state === "new" ? "Your NextScholar access hasn't started yet. Your progress is saved."
    : "Your NextScholar access has ended. Your progress is saved.";
  return (
    <StudyPage label="Ask your parent" onClose={onClose}>
      <header className="flex flex-col gap-2">
        <h1 className={S.h1}>{title}</h1>
        <p className={S.text}>{lead}</p>
      </header>
      <section className={S.card} aria-labelledby="ap-send">
        <h2 id="ap-send" className={S.h2}>Send your parent this link</h2>
        <p className={S.text}>They open it on their phone, pay with QRIS or a bank transfer, and type your email:</p>
        <p className="m-0 flex flex-wrap items-center gap-2"><b className="rounded-[10px] bg-[#f3f1ea] px-3 py-1.5 text-[17px] font-extrabold [overflow-wrap:anywhere]">{SAMPLE_CHILD_EMAIL}</b>
          <button type="button" className={kb("g", true)} onClick={() => copy("email", SAMPLE_CHILD_EMAIL)}>{copied === "email" ? "Copied" : "Copy email"}</button></p>
        <p className="m-0 text-[16px]"><a href={url} className={LINK} onClick={(e) => { e.preventDefault(); onAction(`pay::${lang}`); }}>{PAY_LINK}{lang === "id" ? "?lang=id" : ""}</a></p>
        <div className="flex flex-col gap-2 rounded-[14px] border border-[#e4e1d8] bg-[#fbfaf7] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-bold text-[#4e6667]">Message in</span>
            <span className="flex gap-1" role="group" aria-label="Message language">
              <button type="button" className={SEG} aria-pressed={lang === "id"} onClick={() => setLang("id")}>Bahasa Indonesia</button>
              <button type="button" className={SEG} aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            </span>
          </div>
          <p className="m-0 whitespace-pre-line text-[15px] font-medium leading-[1.5]" lang={lang}>{msg}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className={kb("", false)} href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">Send on WhatsApp<span className="sr-only"> (opens WhatsApp)</span></a>
          <button type="button" className={kb("g")} onClick={() => void share()}>Share another way</button>
          <button type="button" className={kb("g")} onClick={() => copy("msg", msg)}>{copied === "msg" ? "Copied" : "Copy message"}</button>
        </div>
        {shared && <p role="status" className={S.small}>{shared}</p>}
      </section>
      <section className={S.card}>
        <h2 className={S.h2}>What happens next</h2>
        <p className={S.text}>We check the payment by hand, usually within 1 to 2 days. Then you carry on where you left off.</p>
        {state !== "new" && <p className={S.small}>Until then you still have the free plan: the first lesson of every unit, hints, and 5 worked solutions a week.</p>}
      </section>
      <p className={S.small}>Questions: nextscholar1@gmail.com</p>
    </StudyPage>
  );
}

/** Me › Settings › Your parent: the one-time link code. */
export function ChildLinkCode({ arg, onClose, onAction }: Pick<ExtraProps, "arg" | "onClose" | "onAction">) {
  const s = usePlan(), name = useProfile().firstName || "Dimas";
  const [copied, copy] = useCopied();
  const mine = s.codes.find((c) => c.child === name && !c.used);
  const now = appNow();
  const left = mine ? hoursLeft(mine.madeAt, now) : 0;
  const parents = arg !== "new" && s.linked.includes(name) ? ["Rahma Sari"] : [];
  return (
    <StudyPage label="Settings: your parent" onClose={onClose}>
      <header className="flex flex-col gap-2">
        <h1 className={S.h1}>Link your parent</h1>
        <p className={S.text}>A code lets your parent see your progress and pay for your plan from their own page.</p>
      </header>
      <section className={S.card} aria-labelledby="lc-code">
        <h2 id="lc-code" className={S.h2}>Your code</h2>
        {mine && left > 0 ? (
          <>
            <p className="m-0 flex flex-wrap items-center gap-3">
              <b className="rounded-[12px] border-2 border-[#0f3d40] bg-[#fdf0d5] px-4 py-2 font-mono text-[28px] font-extrabold tracking-[0.06em]" aria-label={`Code ${mine.code.split("").join(" ")}`}>{mine.code}</b>
              <button type="button" className={kb("g", true)} onClick={() => copy("code", mine.code)}>{copied === "code" ? "Copied" : "Copy code"}</button>
            </p>
            <p className={S.text}>Ask your parent to open <button type="button" className={LINK} onClick={() => onAction("parent-link::id")}>nextscholar.id/parent</button> and type this code.</p>
            <p className={S.small}>It works once, for {LINK_CODE_HOURS} hours ({left} {left === 1 ? "hour" : "hours"} left). A new code stops the old one.</p>
            <div className="flex flex-wrap gap-2"><button type="button" className={kb("g")} onClick={() => planStore.shareCode(name, appNow())}>New code</button></div>
          </>
        ) : (
          <>
            {mine && <p className={S.small}>Your last code ran out. Make a new one.</p>}
            <p className={S.text}>Share a code so your parent can see your progress.</p>
            <div className="flex flex-wrap gap-2"><button type="button" className={kb("")} onClick={() => planStore.shareCode(name, appNow())}>Share a code</button></div>
          </>
        )}
      </section>
      <section className={S.card} aria-labelledby="lc-who">
        <h2 id="lc-who" className={S.h2}>Linked parents</h2>
        {parents.length ? <ul className="m-0 flex list-none flex-col gap-1 p-0">{parents.map((p) => <li key={p} className={S.text}>{p}</li>)}</ul> : <p className={S.small}>Nobody yet.</p>}
        <p className={S.small}>Your parent can also delete your account or download your data from their page.</p>
      </section>
    </StudyPage>
  );
}
