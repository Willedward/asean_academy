"use client";
/* ------------------------------------------------------------------------------------------------
 * Question reports on real data (port slice 9, 3 Dec 2026), in the look of report.tsx.
 *   LiveReportSheet  over a practice paper or a checkpoint: POST /question-reports, "sent" only once it is saved.
 *   LiveReportsPage  the learner's own reports with their status.
 * The copy promises only what the server does: no XP, no reply time and no corrected marks. No bank imports (F-02).
 * ---------------------------------------------------------------------------------------------- */
import { useRef, useState } from "react";

import { useCompact } from "../../components/compact";
import { CheckIcon } from "../../components/icons";
import { Sheet } from "../../components/sheet";
import { kb } from "../learn-ui";
import { COMMENT_MAX, PILL, REPORT_CATEGORIES, REPORT_STATUS, SHEET, SMALL, type QuestionReport, type ReportCategory } from "./report-shared";

export interface ReportTarget { key: string; title: string; revision: number }

export function LiveReportSheet({ question, onClose, send }: {
  question: ReportTarget;
  onClose: () => void;
  /** Saves the report; rejects with a message to show. */
  send: (r: { category: ReportCategory; comment: string }) => Promise<void>;
}) {
  const compact = useCompact();
  const [cat, setCat] = useState<ReportCategory | "">("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const busy = useRef(false);

  const submit = async () => {
    if (busy.current) return;
    if (!cat) { setErr("Pick what's wrong first."); return; }
    if (!note.trim()) { setErr("Write a sentence about what you noticed, so the team knows where to look."); return; }
    busy.current = true; setErr(""); setState("sending");
    try { await send({ category: cat, comment: note.trim().slice(0, COMMENT_MAX) }); setState("sent"); }
    catch (e) { setState("idle"); setErr(e instanceof Error && e.message ? e.message : "The report could not be sent. Try again."); }
    finally { busy.current = false; }
  };

  return (
    <Sheet labelledBy="rpT" onClose={onClose}
      backdropClassName={`absolute inset-0 z-[70] flex justify-center bg-[rgba(10,42,44,.38)] font-bold ${compact ? "items-end" : "items-center"}`}
      className={compact ? `${SHEET} max-h-[92%]! w-full! max-w-[640px] rounded-b-none! px-4!` : SHEET}>
      {state === "sent" ? (
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-ns-dark bg-ns-mint-strong text-[32px] text-white" aria-hidden="true"><CheckIcon /></div>
          <h2 id="rpT">Thanks! Report sent</h2>
          <p className="m-0">The team can now look at this exact question. You can keep going.</p>
          <button className={kb()} type="button" autoFocus onClick={onClose}>Back to the question</button>
        </div>
      ) : (
        <>
          <h2 id="rpT">Report a problem with this question</h2>
          <p className="m-0 rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-2 text-[15px]">{question.title}</p>
          <fieldset className="m-0 flex flex-col gap-[6px] border-0 p-0" disabled={state === "sending"}>
            <legend className="mb-[6px] p-0 text-[14px] font-black">What&apos;s wrong?</legend>
            {REPORT_CATEGORIES.map(([v, label]) => (
              <label key={v} className={`flex min-h-[44px] cursor-pointer items-center gap-[10px] rounded-[12px] border-2 px-3 py-[6px] text-[15px] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#0f3d40] ${cat === v ? "border-[#f2a93b] bg-[#fdf0d5]" : "border-[#efe4cc] bg-white"}`}>
                <input type="radio" name="rpcat" value={v} checked={cat === v} onChange={() => { setCat(v); setErr(""); }} />{label}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col gap-[5px] text-[14px] font-black">
            What did you notice?
            <textarea className="min-h-[76px] resize-y rounded-[12px] border-2 border-[#e2d5b8] bg-white px-3 py-[10px] text-[15px] font-semibold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]"
              maxLength={COMMENT_MAX} rows={3} placeholder="A sentence is enough." value={note} disabled={state === "sending"} onChange={(e) => { setNote(e.target.value); setErr(""); }} />
          </label>
          {err && <p className="m-0 rounded-[10px] bg-[#fff1ea] px-[10px] py-[6px] text-[14px] font-extrabold text-[#8a3418]" role="alert">{err}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button className={kb()} type="button" disabled={state === "sending"} onClick={() => void submit()}>{state === "sending" ? "Sending…" : "Send report"}</button>
            <button className="min-h-[44px] cursor-pointer bg-transparent text-[14px] font-extrabold text-[#4e6667] underline" type="button" onClick={onClose}>Cancel</button>
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Your question reports: a plain page (its own route), newest first as the API lists them. */
export function LiveReportsPage({ reports, backHref }: { reports: QuestionReport[]; backHref: string }) {
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] px-4 py-6 font-ns font-bold text-[#0f3d40] min-[700px]:px-10">
      <div className="mx-auto flex max-w-[760px] flex-col gap-4">
        <a className="inline-flex min-h-[44px] items-center self-start underline" href={backHref}>‹ Back to the map</a>
        <h1 className="li-display m-0 text-[32px] leading-[1.1]">Your question reports</h1>
        {!reports.length ? <p className={SMALL}>No reports yet. If a question looks wrong, choose Report a problem on it.</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {reports.map((r) => (
              <li key={r.report_id} className="flex flex-col gap-1 rounded-[16px] border-2 border-[#efe4cc] bg-white px-[14px] py-[10px]">
                <div className="flex flex-wrap items-center justify-between gap-[10px]"><b className="text-[15px]">{r.question_title}</b><span className={`${PILL} ${REPORT_STATUS[r.status][1]}`}>{REPORT_STATUS[r.status][0]}</span></div>
                <span className="text-[12px] text-[#4e6667]">{REPORT_CATEGORIES.find((c) => c[0] === r.category)?.[1] ?? r.category} · {r.when}</span>
                <p className="m-0 text-[14px] italic">“{r.comment}”</p>
                {r.resolution && <p className="m-0 rounded-[10px] bg-[#e1f5ec] px-[10px] py-[6px] text-[13px] text-[#0e6b47]"><b>Reply:</b> {r.resolution}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
