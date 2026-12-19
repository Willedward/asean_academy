"use client";

/* ------------------------------------------------------------------------------------------------
 * The student's side of the parent's view: Me > Settings > "Your parent and shared links"
 * (prototype pvmod.js pvStudentPage and the data-pvp handlers in wirePv, v25 wording; the monthly report contents from phase 17).
 *   Shared links: one per report, with its state (Working, Turned off, Expired), when it stops, whether the parent
 *                 opened it, "See what your parent sees", Turn off (with a confirm), Share a new link.
 *   Your parent:  read only: the parent who set up the account (sign-up is parent first), their contact and whether
 *                 the monthly report is on. The parent changes these on their dashboard.
 *   What your parent can see: the yes and no list.
 * Links and the parent's details live in parent-store.ts, shared with <ParentView />.
 *
 * onAction targets (the lead opens <ParentView /> for these):
 *   "parent-view:report:first" / "parent-view:report:progress"  the report the link shows (view "report" / "compare")
 *   "parent-view:expired:<first|progress>"                        a link that stopped after 30 days (view "expired")
 *   "parent-view:off:<first|progress>"                            a link the student turned off (view "expired", gone "off")
 *   "parent-view:email"                                           preview of the monthly email (view "email")
 * Back and "Go to Readiness" use onNavigate("me", { tab: "settings" | "readiness" }).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useLayoutEffect, useState } from "react";

import { PageFrame } from "../../components/page-frame";
import { PHEAD, eye, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import { CompactPage, useCompact } from "../../components/compact";
import type { PageProps } from "../pages/types";
import type { ReportKind } from "./parent-data";
import { parentStore, useParentStore, type SharedLink } from "./parent-store";
import { useFamily } from "../signup/signup-store";
import { GAME_BACK } from "../../components/game-ui";

const KIND_NAME: Record<ReportKind, string> = { first: "First readiness report", progress: "First vs final readiness report" };
const PILL_ON = "border-ns-dark bg-[#bfe8d8]";
const PILL_OFF = "border-[#b9ad94] bg-[#eee6d4] text-[#4e6667]";
const STATUS: Record<SharedLink["status"], [string, string]> = { active: ["Working", PILL_ON], off: ["Turned off", PILL_OFF], expired: ["Expired", PILL_OFF] };

/* Tailwind class bundles (they replace the prototype's ptitle, qlink, pv*, srow, swt, toast classes from pages.css).
 * While PageFrame still loads pages.css, its plain h1 rule beats utilities, so the title size uses `!`. */
const PTITLE_H1 = "m-0 li-display text-[36px]! leading-[1.1] text-[#0f3d40] text-balance";
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
const QLINK = `cursor-pointer rounded-[12px] border-2 border-[#e2d5b8] bg-white px-[10px] py-[7px] text-[13px] font-extrabold text-[#0f3d40] ${FOCUS}`;
const SROW = "flex flex-none items-center justify-between gap-[14px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2 [&>div]:flex [&>div]:flex-col [&_b]:text-[15px] [&_b]:text-[#0f3d40]";
const SEES: [string, boolean][] = [
  ["Your band and score", true],
  ["Topic scores and what you're working on next", true],
  ["Your study days and test month", true],
  ["From V2, a monthly report and PDF by subject", true],
  ["Your answers and mistakes", false],
  ["Your review questions and reports", false],
  ["Your chats, essays and notes", false],
];

export function SharedLinksPage(props: PageProps & { /** Demo menu "Student: shared links": make sure one link exists. */ demo?: boolean }) {
  const st = useParentStore();
  const [confirm, setConfirm] = useState<SharedLink | null>(null);
  const fam = useFamily();
  const [toast, setToast] = useState("");

  useLayoutEffect(() => { if (props.demo && !parentStore.get().links.length) parentStore.share("first"); }, [props.demo]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 1900);
    return () => clearTimeout(t);
  }, [toast]);

  const act = (target: string) => { const r = props.onAction(target); if (typeof r === "string" && r) setToast(r); };
  const working = st.links.filter((l) => l.status === "active").length;
  const preview = (l: SharedLink) => {
    if (l.status === "active") return act("parent-view:report:" + l.k);
    act("parent-view:" + l.status + ":" + l.k);
  };

  const card = useCard(), cc = useCompact();
  const toastEl = <div className={`pointer-events-none absolute z-[8] rounded-[16px] bg-[#0f3d40] px-[18px] py-[10px] text-[16px] font-black text-[#fffaf0] [transition:opacity_.25s] ${cc ? "inset-x-3 bottom-3 text-center" : "left-1/2 top-6 -translate-x-1/2 whitespace-nowrap"} ${toast ? "opacity-100" : "opacity-0"}`} role="status" aria-live="polite">{toast}</div>;
  const cards = (
      <>
        <div className={card("left-10 top-[150px] h-[626px] w-[760px]")}>
          <div className={PHEAD}><h2 className={h2()}>Shared links</h2><span className={small()}>{working ? working + " working" : st.links.length ? "none working" : ""}</span></div>
          {!st.links.length ? (
            <div className="flex flex-col items-start gap-[10px]">
              <p className={small("text-[13px]", "m-0")}>Nothing shared yet. Share your readiness report from Me, then Readiness, and the link shows up here.</p>
              <button className={kb("g")} type="button" onClick={() => props.onNavigate("me", { tab: "readiness" })}>Go to Readiness</button>
            </div>
          ) : (
            <ul className="m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0">
              {st.links.map((l) => {
                const s = STATUS[l.status];
                const meta = "Shared " + l.sd + " Oct · " + (l.status === "active" ? "stops working " + l.ud + " Nov" : l.status === "off" ? "turned off by you" : "stopped after 30 days") + " · " + (l.opened ? "opened by your parent" : "not opened yet");
                return (
                  <li key={l.code + l.k} className={`flex flex-col gap-[6px] rounded-[16px] border-2 border-[#efe4cc] px-[14px] py-[10px] ${l.status !== "active" ? "bg-[#faf6ec]" : "bg-white"}`}>
                    <div className="flex items-center justify-between gap-[10px]"><b className="text-[15px] text-[#0f3d40]">{KIND_NAME[l.k]}</b><span className={`rounded-[10px] border-2 px-[9px] py-[2px] text-[12px] font-black ${s[1]}`}>{s[0]}</span></div>
                    <span className={small("text-[13px]")}>nextscholar.id/r/{l.code} · {meta}</span>
                    {confirm === l ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-[#fff1ea] px-[10px] py-2">
                        <span className="flex-[1_1_220px] text-[13px] font-extrabold text-[#8a3418]">Turn off this link? Your parent won&apos;t be able to open it any more.</span>
                        <button className={kb("dz")} type="button" autoFocus onClick={() => { parentStore.setStatus(l, "off"); setConfirm(null); setToast("Link turned off. It now shows \"This link was turned off\"."); }}>Turn off</button>
                        <button className={kb("g")} type="button" onClick={() => setConfirm(null)}>Keep it</button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <button className={QLINK} type="button" onClick={() => preview(l)}>{l.status === "active" ? "See what your parent sees" : "See what the link shows now"}</button>
                        {l.status === "active"
                          ? <button className={QLINK} type="button" onClick={() => setConfirm(l)}>Turn off</button>
                          : parentStore.active(l.k) ? null
                          : <button className={QLINK} type="button" onClick={() => { parentStore.share(l.k); setToast("New link made. Send it from the share sheet, or copy it here."); }}>Share a new link</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={card("left-[820px] top-[150px] h-[364px] w-[420px]")}>
          <h2 className={h2()}>Your parent</h2>
          {/* QA T2-18, T3-14: parents sign up first (round 6 A1 a), so the student only sees what their parent set up.
              No "add a parent" or consent tick here: the parent changes these on their dashboard. */}
          {fam.parent ? (
            <>
              <div className="flex flex-col"><span className="text-[13px] font-extrabold text-[#1b7f88]">Your parent set this up</span><b className="text-[16px] text-[#0f3d40] [overflow-wrap:anywhere]">{fam.parent.name}</b><span className={small("text-[13px]")}>{fam.parent.email}{fam.parent.whatsapp ? ` · ${fam.parent.whatsapp}` : ""}</span></div>
              <div className={SROW}><div><b>Reports you share</b><span className={small("text-[13px]")}>Sent straight to them, no copying links.</span></div><span className={pbadge("ok")}>On</span></div>
              <div className={SROW}>
                <div><b>Monthly report · V2</b><span className={small("text-[13px]")}>On the 1st: progress by subject, what to work on, dates ahead, a PDF. <button className="cursor-pointer bg-transparent p-0 font-extrabold text-[#1b5e63] underline" type="button" onClick={() => act("parent-view:email")}>Preview</button></span></div>
                <span className={pbadge(fam.choices.monthlyReport ? "ok" : "soft")}>{fam.choices.monthlyReport ? "On" : "Off"}</span>
              </div>
              <p className={small("text-[13px]", "m-0")}>Your parent can change these on their dashboard.</p>
            </>
          ) : (
            <p className={small("text-[13px]", "m-0")}>Ask a parent to set up your account. They sign up first, then add you.</p>
          )}
          <p className="mt-auto! mb-0 text-[12px] text-[#4e6667]">Their details are only used for these messages.</p>
        </div>

        <div className={card("left-[820px] top-[528px] h-[248px] w-[420px]")}>
          <h2 className={h2()}>What your parent can see</h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px] text-[#0f3d40]">
            {SEES.map(([t, y]) => (
              <li key={t} className={`flex items-baseline gap-[9px] before:inline-flex before:h-5 before:w-5 before:flex-none before:translate-y-[3px] before:items-center before:justify-center before:rounded-full before:text-[12px] before:font-black ${y ? "before:bg-[#bfe8d8] before:text-[#0f3d40] before:content-['✓']" : "text-[#4e6667] before:bg-[#f3e3dc] before:text-[#8a3418] before:content-['✕']"}`}>{t}</li>
            ))}
          </ul>
        </div>
      </>
  );
  if (cc) return (
    <PageFrame layer="pageL" label="Your parent and shared links">
      <CompactPage eyebrow="Me · Settings" title="Your parent and shared links" onBack={() => props.onNavigate("me", { tab: "settings" })} backLabel="Back to Settings"
        intro="Your parent only sees what you share, and you can turn any link off." overlay={toastEl}>
        {cards}
      </CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Your parent and shared links">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-7 flex w-[700px] flex-col gap-1">
          <span className={eye()}>Me · Settings</span>
          <h1 className={PTITLE_H1}>Your parent and shared links</h1>
          <p className="m-0 max-w-[60ch] text-[16px] text-[#4e6667]">Your parent only sees what you share, and you can turn any link off.</p>
        </div>
        <button className={`${GAME_BACK} absolute right-10 top-9`} type="button" onClick={() => props.onNavigate("me", { tab: "settings" })}>‹ Back to Settings</button>

        {cards}
        {toastEl}
      </div>
    </PageFrame>
  );
}
