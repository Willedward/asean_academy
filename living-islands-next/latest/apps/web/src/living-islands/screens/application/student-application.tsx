"use client";

/* Me > Application (4 Dec 2026, student, English only): the child writes their best 5 for MOE's form and ticks the jobs
 * they can do. The parent sees both on the application helper and fills in the form. Reads applicationStore. */
import { useEffect, useRef, useState } from "react";

import { useCompact } from "../../components/compact";
import { PHEAD, h2, kb, pbadge, small, useCard } from "../pages/me/ui";
import { BEST_MAX, MOE, READY, dateState, newestFirst, phaseOf, type Best, type DateId, type ReadyId } from "./application-rules";
import { applicationStore as store, useApplication } from "./application-store";

const FLD = "flex flex-col gap-1 text-[14px] font-bold text-ns-ink";
const FIELD = "box-border w-full rounded-[12px] border border-[#7f9292] bg-white px-3 py-2 text-[16px] font-medium text-ns-ink placeholder:text-[#617576] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ns-ink";
const JOBS: Partial<Record<ReadyId, [string, string]>> = {
  results: ["Find your last 2 report books", "Your parent copies the marks into the form."],
  best5: ["Finish your best 5", "Tick this when you're happy with the list."],
  slips: ["Put your result slips in one folder", "MOE asks for them if you're shortlisted."],
};
const DATES: [DateId, string, string][] = [["opens", "4 January", "The form opens"], ["closes", "22 February", "Last day to send it"], ["tests", "3 or 4 April", "Selection tests"], ["interview", "May", "Interview"], ["result", "June", "Results"]];

function BestForm({ b, onDone }: { b?: Best; onDone: () => void }) {
  const years = Array.from({ length: 6 }, (_, i) => Math.max(+store.today().slice(0, 4), b?.year ?? 0) - i);
  const [kind, setKind] = useState<Best["kind"]>(b?.kind ?? "award");
  const [title, setTitle] = useState(b?.title ?? ""), [did, setDid] = useState(b?.did ?? ""), [year, setYear] = useState(b?.year ?? years[0]!);
  const [err, setErr] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) { setErr(true); first.current?.focus(); return; } store.saveBest({ id: b?.id, kind, title, did, year }); onDone(); }}>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What kind is it?">
        {([["award", "An award or competition"], ["cca", "A club or activity"]] as const).map(([k, label]) => (
          <label key={k} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] border px-4 text-[15px] font-bold text-ns-ink ${kind === k ? "border-[#1b7f88] bg-[#e6f0ef]" : "border-[#e4e1d8] bg-white"}`}>
            <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="size-4 accent-[#1b7f88]" />{label}
          </label>
        ))}
      </div>
      <label className={FLD}>What was it?
        <input ref={first} className={FIELD} value={title} maxLength={80} aria-invalid={err} aria-describedby={err ? "li-best-err" : undefined} onChange={(e) => { setTitle(e.target.value); setErr(false); }} placeholder={kind === "award" ? "Second place, city maths olympiad" : "Scout patrol leader"} />
        {err && <span id="li-best-err" role="alert" className="text-[14px] font-bold text-[#a3291d]">Write its name first.</span>}
      </label>
      <label className={FLD}>Year
        <select className={`${FIELD} max-w-[140px]`} value={year} onChange={(e) => setYear(+e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
      </label>
      <label className={FLD}>What did you do?
        <textarea className={`${FIELD} min-h-[92px] resize-none`} value={did} maxLength={200} onChange={(e) => setDid(e.target.value)} placeholder="Start with I. Say what you did, not only what you won." />
        <span className={small("text-[13px]", "font-medium")}>One or two sentences, in English like the form.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={kb("p")}>Save</button>
        <button type="button" className={kb("g")} onClick={onDone}>Cancel</button>
        {b && <button type="button" className={kb("dz", "md", "ml-auto")} onClick={() => { store.removeBest(b.id); onDone(); }}>Remove</button>}
      </div>
    </form>
  );
}

export function ApplicationTab() {
  const s = useApplication(), today = store.today();
  const card = useCard(), cc = useCompact();
  const [edit, setEdit] = useState<string | "new" | null>(null);
  const best = newestFirst(s.best), left = BEST_MAX - best.length, phase = phaseOf(s, today);
  const jobs = READY.filter((x) => x.child), todo = jobs.filter((x) => !s.ready.includes(x.id)).length;
  return (
    <>
      <div className={card("left-10 top-[156px] h-[618px] w-[640px]", { gap: "gap-3" })} aria-label="Your best 5">
        <div className={PHEAD}><h2 className={h2()}>Your best 5</h2><span className={pbadge(left ? "soft" : "ok")}>{best.length} of {BEST_MAX}</span></div>
        {edit ? <BestForm key={edit} b={best.find((x) => x.id === edit)} onDone={() => setEdit(null)} /> : (
          <>
            <p className="m-0 text-[15px] font-medium leading-[1.45] text-ns-ink">The scholarship form asks what you've done outside class. Write it here and your parent copies it in. Only put things that are true, because you may be asked about them in the interview.</p>
            <ol className={`m-0 flex list-none flex-col p-0 ${cc ? "" : "min-h-0 overflow-y-auto pr-1"}`}>
              {best.map((x) => (
                <li key={x.id} className="flex items-start gap-3 border-t border-[#e4e1d8] py-3 first:border-t-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                    <b className="text-[16px] font-bold leading-[1.3] text-ns-ink">{x.title}</b>
                    <span className={small("text-[14px]", "leading-[1.4] font-medium")}>{x.year}{x.did ? ` · ${x.did}` : ""}</span>
                    {!x.did && <span className="text-[14px] font-bold text-[#8a3418]">Add what you did</span>}
                  </div>
                  <button type="button" className={kb("g", "sm", cc ? "min-h-11!" : "")} aria-label={`Change: ${x.title}`} onClick={() => setEdit(x.id)}>Change</button>
                </li>
              ))}
              {best.length === 0 && <li className="rounded-[16px] bg-[#f3f1ea] px-4 py-4 text-[15px] font-medium leading-[1.5] text-ns-ink">Nothing here yet. Think of a competition, a club, a sport, music, or a time you led a group or helped people.</li>}
            </ol>
            {left > 0 ? <button type="button" className={kb("p", "md", "self-start")} onClick={() => setEdit("new")}>Add one</button>
              : <p className={small("text-[14px]", "font-medium")}>That's all five. To add another, change or remove one.</p>}
          </>
        )}
      </div>
      <div className={card("left-[700px] top-[156px] h-[304px] w-[540px]", { gap: "gap-2" })} aria-label="Dates">
        <div className={PHEAD}><h2 className={h2()}>Dates for 2027</h2>{phase === "sent" && <span className={pbadge("ok")}>Form sent</span>}</div>
        <ol className="m-0 flex list-none flex-col p-0">
          {DATES.map(([id, when, what]) => {
            const st = dateState(id, today);
            return (
              <li key={id} aria-current={st === "next" ? "step" : undefined} className={`grid grid-cols-[130px_1fr_auto] items-center gap-3 rounded-[10px] px-3 py-[7px] text-[15px] ${st === "next" ? "bg-[#e6f0ef] text-ns-ink" : st === "past" ? "text-[#4e6667]" : "text-ns-ink"}`}>
                <b className="font-bold">{when}</b><span className="font-medium">{what}</span>{st !== "later" && <span className="text-[13px] font-bold">{st === "next" ? "Next" : "Past"}</span>}
              </li>
            );
          })}
        </ol>
        <p className={small("text-[13px]", "mt-auto font-medium")}>From Singapore's Ministry of Education (MOE), checked {+MOE.checked.slice(8)} December 2026. They may still change.</p>
      </div>
      <div className={card("left-[700px] top-[476px] h-[298px] w-[540px]", { gap: "gap-2" })} aria-label="Jobs you can do">
        <div className={PHEAD}><h2 className={h2()}>Jobs you can do</h2><span className={pbadge(todo ? "warn" : "ok")}>{todo ? `${todo} to do` : "All done"}</span></div>
        <ul className="m-0 flex list-none flex-col p-0">
          {jobs.map(({ id }) => (
            <li key={id} className="border-t border-[#e4e1d8] first:border-t-0">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 py-[10px]">
                <input type="checkbox" checked={s.ready.includes(id)} onChange={() => store.ready(id)} className="size-6 flex-none cursor-pointer accent-[#1b7f88] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink" />
                <span className="flex min-w-0 flex-col"><b className="text-[16px] font-bold leading-[1.3] text-ns-ink">{JOBS[id]![0]}</b><span className={small("text-[14px]", "font-medium")}>{JOBS[id]![1]}</span></span>
              </label>
            </li>
          ))}
        </ul>
        <p className={small("text-[14px]", "mt-auto font-medium")}>Your parent does the rest and sees what you tick.</p>
      </div>
    </>
  );
}
