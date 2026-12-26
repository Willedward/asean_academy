"use client";

/* ------------------------------------------------------------------------------------------------
 * Report a problem with a question (prototype rpmod.js, beta feature B-13). Shaped like William's real API:
 *   POST /api/v1/question-reports { session_id, question_key, question_revision, category, comment (1 to 1000 chars) }
 *   categories: possible_error, unclear_wording, display_problem, other
 *   status: open, in_review, resolved, dismissed
 *   GET /api/v1/question-reports lists the student's own reports with status and resolution.
 *
 * ReportFlag   the small "Report" flag in the corner of a question (prototype rpFlag).
 * ReportSheet  the sheet over the practice paper. onSent gets { category, comment } once it is valid; the caller
 *              sends the POST and can add the row to its list with toReportRow().
 * ReportsPage  Me > Settings > Your question reports, inside PageFrame. "‹ Back to Settings" goes to Me, Settings.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import { PageFrame } from "../../components/page-frame";
import { sampleCourse } from "../../content/sample-course";
import { mathsBank } from "../../content/maths-bank";
import type { PageProps } from "../pages/types";
import { PHEAD, eye, h2, kb, small, useCard } from "../pages/me/ui";
import { CompactPage, useCompact } from "../../components/compact";
import { GAME_BACK } from "../../components/game-ui";
import { CheckIcon } from "../../components/icons";
import { playSfx } from "../../lib/sfx";

export type ReportCategory = "possible_error" | "unclear_wording" | "display_problem" | "other";
export type ReportStatus = "open" | "in_review" | "resolved" | "dismissed";

export const REPORT_CATEGORIES: [ReportCategory, string][] = [
  ["possible_error", "The answer or marking seems wrong"],
  ["unclear_wording", "The question is unclear or has a typo"],
  ["display_problem", "Something doesn't show properly (a diagram, the maths or the layout)"],
  ["other", "Something else"],
];
/** Label and pill colours (Tailwind classes) per status. */
export const REPORT_STATUS: Record<ReportStatus, [string, string]> = {
  open: ["Sent", "border-transparent bg-[#f3ead6] text-[#4e6667]"], in_review: ["Being checked", "border-[#9bdccf] bg-[#e3f2f3] text-[#0f3d40]"],
  resolved: ["Fixed", "border-[#2fb5a5] bg-[#e1f5ec] text-[#0e6b47]"], dismissed: ["No change needed", "border-[#f2a93b] bg-[#fdebc8] text-[#8a5a10]"],
};
/** The status pill; add a REPORT_STATUS colour. */
const PILL = "whitespace-nowrap rounded-full border-2 px-[9px] py-[3px] text-[11px] font-black";
export const COMMENT_MAX = 1000;

/** One row of GET /api/v1/question-reports (question_title and when are display fields). */
export interface QuestionReport {
  report_id: string;
  question_key: string;
  question_title: string;
  category: ReportCategory;
  comment: string;
  status: ReportStatus;
  resolution: string | null;
  when: string;
}

// NEW: sample until the API has it (the student's own reports)
export const SAMPLE_REPORTS: QuestionReport[] = [
  { report_id: "r2", question_key: "n1-l2-05", question_title: "Lowest common multiple of three numbers", category: "unclear_wording", comment: "It says 'smallest number' but doesn't say it has to be bigger than 0.", status: "in_review", resolution: null, when: "3 days ago" },
  { report_id: "r1", question_key: "n1-l1-07", question_title: "Prime factorisation of 360", category: "possible_error", comment: "I typed 2^3 x 3^2 x 5 and it said wrong.", status: "resolved", resolution: "Thanks for spotting this! The checker didn't accept a small x for times. We fixed it and gave you the marks. +25 XP", when: "last week" },
];

/** Preview only: the question's title from the repo snapshot (practice and checkpoint questions). In the app the screen passes it. */
export function sampleQuestionTitle(key: string): string | null {
  const q = sampleCourse.questions[key];
  if (q) return q.title;
  for (const c of sampleCourse.checkpoints) for (const f of c.forms) for (const x of f) if (x.key === key) return x.title;
  return mathsBank.questions[key]?.title ?? null;
}

/** The new row to put at the top of the list after a report is sent. */
export function toReportRow(questionKey: string, questionTitle: string, r: { category: string; comment: string }, n: number): QuestionReport {
  return { report_id: `r${n + 1}`, question_key: questionKey, question_title: questionTitle, category: r.category as ReportCategory, comment: r.comment, status: "open", resolution: null, when: "just now" };
}

/** The "Report" flag on a question (prototype rpFlag), in the corner of its positioned parent. */
export function ReportFlag({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="absolute right-[14px] top-[14px] z-[2] inline-flex cursor-pointer items-center gap-[5px] rounded-[10px] border-2 border-[#efe4cc] bg-white px-[9px] py-1 text-[12px] font-extrabold text-[#4e6667] hover:border-[#ff9f7a] hover:text-[#8a3418] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] in-[.arhead]:static in-[.arhead]:ml-2 [&_svg]:h-[14px] [&_svg]:w-[14px]" type="button" title="Report a problem with this question" aria-label="Report a problem with this question" onClick={onOpen}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 18 L5 3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /><path d="M5.5 3.5 L15 6 L5.5 9.5Z" fill="currentColor" /></svg>Report
    </button>
  );
}

/* The sheet (prototype .rpsheet). Its buttons sit side by side in a plain block, as in the prototype. */
const SHEET = "flex max-h-[720px] w-[600px] flex-col gap-3 overflow-y-auto rounded-[24px] border-[3px] border-b-[7px] border-ns-dark bg-[#fffaf0] px-[26px] py-[22px] font-ns text-[#0f3d40] animate-[li-pvrise_.28s_ease-out] motion-reduce:animate-none [&_h2]:m-0 [&_h2]:li-title font-ns [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:text-[#0f3d40]";
const SMALL = "m-0 text-[13px] text-[#4e6667]";

export function ReportSheet({ questionKey, questionTitle, revision = 1, onClose, onSent }: {
  questionKey: string;
  /** The question's title; falls back to the preview snapshot, then the key. */
  questionTitle?: string;
  /** question_revision for the POST. */
  revision?: number;
  onClose: () => void;
  onSent: (r: { category: string; comment: string }) => void;
}) {
  const title = questionTitle ?? sampleQuestionTitle(questionKey) ?? questionKey;
  const [cat, setCat] = useState<ReportCategory | "">("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /* phone and tablet: a bottom sheet with full-width buttons */
  const cc = useCompact();
  const SHEET_ = cc ? `${SHEET} max-h-[92%]! w-full! max-w-[640px] rounded-b-none! border-b-0! px-4! [&_h2]:text-[22px]! [&_.li-rp-btns]:flex [&_.li-rp-btns]:flex-wrap [&_.li-rp-btns]:gap-2 [&_.li-rp-btns>button]:min-h-12 [&_.li-rp-btns>button]:flex-1` : SHEET;
  const noteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = root.current; if (!el) return;
    const f = sent ? el.querySelector<HTMLElement>("[data-rp-back]") : err && cat ? noteRef.current : el.querySelector<HTMLElement>(cat ? `input[value="${cat}"]` : "input[name=rpcat]");
    f?.focus({ preventScroll: true });
  }, [sent, err]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = () => {
    if (!cat) { setErr("Pick what's wrong first."); return; }
    if (!note.trim()) { setErr("Write a sentence about what you noticed, so the team knows where to look."); return; }
    setErr(""); setSent(true); playSfx("pop");
    onSent({ category: cat, comment: note.trim().slice(0, COMMENT_MAX) });
  };

  return (
    <div className="absolute inset-0 font-ns font-bold text-[#0f3d40]" style={{ zIndex: 60 }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <div className={`absolute inset-0 z-30 flex justify-center bg-[rgba(10,42,44,.38)] ${cc ? "items-end" : "items-center"}`} ref={root}>
        {sent ? (
          <div className={`${SHEET_} items-center text-center`} role="dialog" aria-modal="true" aria-labelledby="rpT">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-ns-dark bg-ns-mint-strong text-[32px] font-black text-white animate-[li-pvpopin_.35s_cubic-bezier(.3,1.6,.5,1)] motion-reduce:animate-none" aria-hidden="true"><CheckIcon /></div>
            <h2 id="rpT">Thanks! Report sent</h2>
            <p>A former scholar checks every report within 2 days. If the question is wrong, we fix your score, and you get <b>+25 XP</b>.</p>
            <p className={SMALL}>You can keep going. This question still counts as normal.</p>
            <p className={SMALL}>Follow it in Me, then Settings, then Your question reports.</p>
            <div className="li-rp-btns w-full"><button className={kb()} type="button" data-rp-back onClick={onClose}>Back to the question</button></div>
          </div>
        ) : (
          <div className={SHEET_} role="dialog" aria-modal="true" aria-labelledby="rpT">
            <div className="flex items-center justify-between gap-[10px]"><h2 id="rpT">Report a problem with this question</h2><button className="cursor-pointer bg-transparent px-[6px] py-[2px] text-[22px] leading-none text-[#4e6667] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0f3d40]" type="button" aria-label="Close" onClick={onClose}>×</button></div>
            <div className="flex flex-col rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2 [&_b]:text-[15px] [&_span]:text-[12px] [&_span]:text-[#4e6667]"><b>{title}</b><span>{questionKey} · revision {revision}</span></div>
            <fieldset className="m-0 flex flex-col gap-[6px] border-0 p-0 [&_legend]:mb-[6px] [&_legend]:p-0 [&_legend]:text-[14px] [&_legend]:font-black">
              <legend>What&apos;s wrong?</legend>
              {REPORT_CATEGORIES.map(([v, label]) => (
                <label key={v} className={`flex min-h-[44px] cursor-pointer items-center gap-[10px] rounded-[12px] border-2 px-3 py-[6px] text-[15px] font-bold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#0f3d40] [&_input]:absolute [&_input]:h-px [&_input]:w-px [&_input]:opacity-0 ${cat === v ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#efe4cc] bg-white"}`}>
                  <input type="radio" name="rpcat" value={v} checked={cat === v} onChange={() => { setCat(v); setErr(""); }} />
                  <span className={`h-[18px] w-[18px] flex-none rounded-full border-2 border-ns-dark ${cat === v ? "bg-[#f2a93b] shadow-[inset_0_0_0_3px_#fff]" : "bg-white"}`} aria-hidden="true" />{label}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-[5px] [&_span]:text-[14px] [&_span]:font-black">
              <span>What did you notice?</span>
              <textarea className="min-h-[76px] resize-y rounded-[12px] border-2 border-[#e2d5b8] bg-white px-3 py-[10px] text-[15px] font-semibold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]" ref={noteRef} maxLength={COMMENT_MAX} rows={3} placeholder="A sentence is enough. For example: I think the answer should be 12, because…" value={note} onChange={(e) => setNote(e.target.value)} />
              <em className="self-end text-[12px] not-italic text-[#4e6667]"><span>{note.length}</span> / {COMMENT_MAX}</em>
            </label>
            {err && <p className="m-0 rounded-[10px] bg-[#fff1ea] px-[10px] py-[6px] text-[14px] font-extrabold text-[#8a3418]" role="alert">{err}</p>}
            <p className={SMALL}>A former scholar checks every report within 2 days. Reports only see this question, never your other answers.</p>
            <div className="li-rp-btns"><button className={kb()} type="button" onClick={send}>Send report</button><button className="min-h-[44px] cursor-pointer bg-transparent text-[14px] font-extrabold text-[#4e6667] underline" type="button" onClick={onClose}>Cancel</button></div>
          </div>
        )}
      </div>
    </div>
  );
}

/* The page title and its back button (prototype .ptitle, .qlink.tabak). While PageFrame still loads pages.css, its
 * plain h1 rule beats utilities, so the size uses `!`. */
const PTITLE = "absolute left-10 top-7 flex w-[700px] flex-col gap-1";
const PTITLE_H1 = "m-0 li-display text-[40px]! leading-[1.1] text-[#0f3d40] text-balance";

export function ReportsPage({ onNavigate, reports = SAMPLE_REPORTS }: PageProps & { reports?: QuestionReport[] }) {
  const card = useCard(), cc = useCompact();
  const cards = (
    <>
        <div className={card("left-10 top-[150px] h-[626px] w-[760px]")}>
          <div className={PHEAD}><h2 className={h2()}>{reports.length} report{reports.length === 1 ? "" : "s"}</h2><span className={small()}>Newest first</span></div>
          {!reports.length ? <p className={SMALL}>No reports yet. If a question looks wrong, tap Report on it.</p> : (
            <ul className="m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0">
              {reports.map((r) => {
                const st = REPORT_STATUS[r.status];
                const cat = REPORT_CATEGORIES.find((c) => c[0] === r.category);
                return (
                  <li key={r.report_id} className="flex flex-col gap-1 rounded-[16px] border-2 border-[#efe4cc] bg-white px-[14px] py-[10px]">
                    <div className="flex flex-wrap items-center justify-between gap-[10px]"><b className="text-[15px] text-[#0f3d40]">{r.question_title}</b><span className={`${PILL} ${st[1]}`}>{st[0]}</span></div>
                    <span className={small("text-[12px]")}>{cat ? cat[1] : r.category} · {r.when}</span>
                    <p className="m-0 text-[14px] italic text-[#0f3d40]">“{r.comment}”</p>
                    {r.resolution && <p className="m-0 rounded-[10px] bg-[#e1f5ec] px-[10px] py-[6px] text-[13px] text-[#0e6b47]"><b>Reply:</b> {r.resolution}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className={card("left-[820px] top-[150px] h-[400px] w-[420px]")}>
          <h2 className={h2()}>What happens to a report</h2>
          <ol className="m-0 flex list-none flex-col gap-3 p-0 text-[14px] text-[#0f3d40] [&_li]:flex [&_li]:flex-col [&_li]:items-start [&_li]:gap-1">
            <li><span className={`${PILL} ${REPORT_STATUS.open[1]}`}>Sent</span>It reaches the team straight away.</li>
            <li><span className={`${PILL} ${REPORT_STATUS.in_review[1]}`}>Being checked</span>A former scholar looks at the question, usually within 2 days.</li>
            <li><span className={`${PILL} ${REPORT_STATUS.resolved[1]}`}>Fixed</span>The question is corrected, your marks are fixed, and you get +25 XP.</li>
            <li><span className={`${PILL} ${REPORT_STATUS.dismissed[1]}`}>No change needed</span>The question was right. You get a short reply explaining why.</li>
          </ol>
        </div>
    </>
  );
  if (cc) return (
    <PageFrame layer="pageL" label="Your question reports">
      <CompactPage eyebrow="Me · Settings" title="Your question reports" onBack={() => onNavigate("me", { tab: "settings" })} backLabel="Back to Settings"
        intro="Every report is checked by a former scholar. If a question was wrong, it gets fixed and your score too.">{cards}</CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Your question reports">
      <div className="absolute inset-0">
        <div className={PTITLE}><span className={eye()}>Me · Settings</span><h1 className={PTITLE_H1}>Your question reports</h1><p className="m-0 max-w-[60ch] text-[16px] text-[#4e6667]">Every report is checked by a former scholar. If a question was wrong, it gets fixed and your score too.</p></div>
        <button className={`${GAME_BACK} absolute right-10 top-9`} type="button" onClick={() => onNavigate("me", { tab: "settings" })}>‹ Back to Settings</button>
        {cards}
      </div>
    </PageFrame>
  );
}
