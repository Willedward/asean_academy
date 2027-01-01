"use client";

/* After the test: "Your 4 months" (22 Dec row 14). A recap card the child can share to WhatsApp, and a simple
 * certificate of effort. Sample numbers only. About effort, never results: no ranks, percentiles or odds.
 * Sharing is a stub in the preview: the sheet shows what would happen, and nothing leaves the page. */
import { useState } from "react";

import { SERIF } from "../../components/calm/tokens";
import { Sheet } from "../../components/sheet";
import { StudentShell } from "../live-hour/student-shell";
import { kb } from "../pages/me/ui";
import { SAMPLE_RECAP, hoursText, shareText, whatsappLink, type Recap } from "./test-season-rules";
import { BODY, Card, Cols, FOCUS, SMALL, Stat } from "./ts-ui";

export type RecapView = "card" | "certificate";
export const isRecapView = (x?: string): x is RecapView => x === "card" || x === "certificate";


function RecapCard({ r }: { r: Recap }) {
  return (
    <figure className="m-0 flex flex-col gap-4 rounded-[24px] bg-[#0f3d40] p-6 text-white" aria-label={`${r.name}'s ${r.months} months`}>
      <span className="text-[13px] font-bold uppercase tracking-[.08em] text-[#9fd6cf]">NextScholar · 2027</span>
      <b className={`text-[30px] leading-[1.1] ${SERIF}`}>{r.name}'s {r.months} months</b>
      <dl className="m-0 grid grid-cols-2 gap-3">
        {([[r.lessons, "lessons"], [hoursText(r.minutes), "of practice"], [`${r.bestMock.got} of ${r.bestMock.max}`, `best ${r.bestMock.subject.toLowerCase()} mock`], [`${r.longestStreak} days`, "longest streak"]] as const).map(([n, t]) => (
          <div key={t} className="flex flex-col-reverse gap-0.5 rounded-[14px] bg-white/10 px-4 py-3"><dt className="text-[14px] text-[#cfe7e3]">{t}</dt><dd className="m-0 text-[26px] font-bold leading-none tabular-nums">{n}</dd></div>
        ))}
      </dl>
      <figcaption className="text-[15px] text-[#cfe7e3]">{r.words} new English words along the way.</figcaption>
    </figure>
  );
}

function Certificate({ r }: { r: Recap }) {
  return (
    <figure className="m-0 flex flex-col items-center gap-3 rounded-[16px] border-[6px] border-double border-[#c9a45c] bg-[#fffdf7] px-6 py-8 text-center text-[#0f3d40]" aria-label="Certificate of effort">
      <span className="text-[13px] font-bold uppercase tracking-[.14em] text-[#8a6d2f]">Certificate of effort</span>
      <span className={SMALL}>This is to say that</span>
      <b className={`text-[36px] leading-[1.1] ${SERIF}`}>{r.name}</b>
      <p className={`${BODY} max-w-[44ch] text-center`}>worked steadily for {r.months} months to get ready for the ASEAN Scholarship tests: {r.lessons} lessons, {hoursText(r.minutes)} of practice and a {r.longestStreak}-day streak.</p>
      <div className="mt-3 flex w-full max-w-[420px] items-end justify-between gap-4 text-[14px]">
        <span className="flex flex-col items-start"><span className="border-b border-[#0f3d40] pb-0.5">April 2027</span><span className={SMALL}>Date</span></span>
        <span className="flex flex-col items-end"><span className={`border-b border-[#0f3d40] pb-0.5 italic ${SERIF}`}>The NextScholar team</span><span className={SMALL}>For NextScholar</span></span>
      </div>
      <span className={`${SMALL} mt-2`}>For effort and practice. It is not a test result.</span>
    </figure>
  );
}

type Shared = "whatsapp" | "copy" | "save" | null;

export function RecapScreen({ view: view0, onBack, onAction }: { view: RecapView; onBack: () => void; onAction: (t: string) => string | void }) {
  const [view, setView] = useState<RecapView>(view0);
  const [sheet, setSheet] = useState(false);
  const [done, setDone] = useState<Shared>(null);
  const r = SAMPLE_RECAP, text = shareText(r);
  const said: Record<Exclude<Shared, null>, string> = {
    whatsapp: "In the app this opens WhatsApp with the picture and the message. Nothing was sent from the preview.",
    copy: "In the app the message is copied, ready to paste.",
    save: `In the app the ${view === "card" ? "card" : "certificate"} is saved to your photos.`,
  };
  return (
    <StudentShell title={view === "card" ? `Your ${r.months} months` : "Your certificate"} backLabel="Back" onBack={onBack} pageKey={view}
      intro={view === "card" ? "Look at what you did. Every lesson and every minute counts, whatever the result." : "For the work you put in. Print it, or save it and share it."}>
      <Cols wide>
        {view === "card" ? <RecapCard r={r} /> : <Certificate r={r} />}
        <div className="flex flex-col gap-5">
          <Card title="Share it" label="Share it">
            <p className={BODY}>Send it to family or friends. Only your first name and these numbers are on it.</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={kb("p")} onClick={() => { setDone(null); setSheet(true); }}>Share</button>
              <button type="button" className={kb("g")} onClick={() => setDone("save")}>Save picture</button>
            </div>
            {done && !sheet && <p className={SMALL} role="status">{said[done]}</p>}
          </Card>
          <Card title={view === "card" ? "Your certificate" : "Your recap card"}>
            <p className={BODY}>{view === "card" ? "A simple certificate of effort, with your name on it." : "Your 4 months on one card."}</p>
            <button type="button" className={`${kb("s")} self-start`} onClick={() => setView(view === "card" ? "certificate" : "card")}>{view === "card" ? "See your certificate" : "See your recap card"}</button>
          </Card>
          <Card>
            <div className="grid grid-cols-2 gap-2.5"><Stat n={r.words} t="new English words" /><Stat n={r.months} t="months of practice" /></div>
            <button type="button" className={`${kb("g")} self-start`} onClick={() => onAction("season-after")}>While you wait</button>
          </Card>
          <p className={SMALL}>Sample numbers in this preview.</p>
        </div>
      </Cols>
      {sheet && (
        <Sheet label="Share" onClose={() => setSheet(false)} backdropClassName="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(10,42,44,.35)]"
          className="box-border flex w-full max-w-[520px] flex-col gap-3 rounded-t-[20px] bg-white p-5" dialogProps={{ "data-ui": "study", "data-calm": "" }}>
          <h2 className="m-0 text-[20px] font-semibold text-ns-ink">Share</h2>
          <p className={`${SMALL} rounded-[12px] bg-[#f6f4ee] px-3 py-2`}>{text}</p>
          {done && <p className={SMALL} role="status">{said[done]}</p>}
          <div className="flex flex-col gap-2">
            <button type="button" data-href={whatsappLink(text)} className={`flex min-h-12 cursor-pointer items-center rounded-[12px] border border-[#e4e1d8] bg-white px-4 text-[16px] font-semibold text-ns-ink hover:border-[#1b7f88] ${FOCUS}`} onClick={() => setDone("whatsapp")}>WhatsApp</button>
            <button type="button" className={`flex min-h-12 cursor-pointer items-center rounded-[12px] border border-[#e4e1d8] bg-white px-4 text-[16px] font-semibold text-ns-ink hover:border-[#1b7f88] ${FOCUS}`} onClick={() => setDone("copy")}>Copy the message</button>
            <button type="button" className={`flex min-h-12 cursor-pointer items-center rounded-[12px] border border-[#e4e1d8] bg-white px-4 text-[16px] font-semibold text-ns-ink hover:border-[#1b7f88] ${FOCUS}`} onClick={() => setDone("save")}>Save picture</button>
          </div>
          <button type="button" className={`${kb("g")} self-end`} onClick={() => setSheet(false)}>Close</button>
        </Sheet>
      )}
    </StudentShell>
  );
}
