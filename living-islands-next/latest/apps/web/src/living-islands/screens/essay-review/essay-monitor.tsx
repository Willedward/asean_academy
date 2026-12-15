"use client";

/* ------------------------------------------------------------------------------------------------
 * // 16 Dec 2026: the essay feedback monitor (admin, brand look, English only). It replaced the marker's console:
 * Alvaro and William decided essay feedback is fully AI, with no person checking each essay.
 *   overview  is feedback on, and why; the weekly automatic re-run of the sample essays; the latest essays and what
 *             the checks decided; comments students reported. Nobody has to do anything here.
 *   held      what happened when feedback failed its checks twice
 *   safety    what happens when the safety check stops an essay
 *   gate      the release gate, run once before launch (William's gate)
 * No names, schools or essay text on any of these. All numbers are SAMPLE data; nothing is switched on.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Frame, type Dev } from "../signup/signup-parts";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { FOCUS } from "../../components/brand-ui";
import { FEEDBACK_LOG, REPORTED, WEEKLY_RUNS, type LogItem } from "../english/essay-review-content";
import { GATE_ROWS, GATE_SAMPLE, MAX_ATTEMPTS, MAX_INLINE, releaseState, STOP_BELOW, SUMMARY_WORDS } from "../english/essay-review-rules";

export type MonitorView = "overview" | "held" | "safety" | "gate";
export const MONITOR_VIEWS: MonitorView[] = ["overview", "held", "safety", "gate"];
const VIEW_NAME: Record<MonitorView, string> = { overview: "Overview", held: "Held back", safety: "Safety check", gate: "Release gate" };

const NOTES = { title: "Essay feedback monitor", items: [
  "For admins. It replaces the marking queue: AI writes the feedback and plain code checks it. No person checks an essay.",
  "The numbers are samples. Essay feedback isn't switched on yet; it has to pass the release gate first.",
  "Use the three buttons on the overview to see it before release, running, and stopped by itself.",
  "Open question: who, if anyone, is told when the safety check stops an essay.",
] };

type Phase = "before" | "running" | "stopped";
const PHASES: [Phase, string][] = [["before", "Before release"], ["running", "Running"], ["stopped", "Stopped by itself"]];
const STATE = {
  blocked: { label: "Off: gate not passed", cls: "bg-[#f2f0e9] text-[#0f3d40]", line: "Students can write and self-review. They get AI feedback once the release gate passes." },
  released: { label: "On", cls: "bg-[#e6f0ef] text-[#176f77]", line: "Feedback goes straight to the student when every check passes." },
  suspended: { label: "Off: stopped by itself", cls: "bg-[#fbeeec] text-[#a3291d]", line: "Agreement fell under 90% this week, so feedback switched itself off. Essays are saved. It stays off until the release gate passes again." },
} as const;
const RESULT: Record<LogItem["result"], string> = { shown: "bg-[#e6f0ef] text-[#176f77]", "shown on try 2": "bg-[#e6f0ef] text-[#176f77]", "held back": "bg-[#fdf3e0] text-[#7a5208]", "not sent to AI": "bg-[#fbeeec] text-[#a3291d]" };
const PILL = "self-start whitespace-nowrap rounded-full px-[10px] py-[3px] text-[13px] font-semibold";
const LIST = "m-0 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-[1.45] text-[#0f3d40]";

export function EssayMonitor({ view: view0 = "overview", onClose, onSeeStudent }: {
  view?: MonitorView; onClose: () => void;
  /** Open the student's feedback screen, to see what they get. */
  onSeeStudent?: () => void;
}) {
  const [view, setView] = useState<MonitorView>(MONITOR_VIEWS.includes(view0) ? view0 : "overview");
  const [phase, setPhase] = useState<Phase>("before");
  const [dev, setDev] = useState<Dev>("desk");
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [view]);

  return (
    <Frame title="Essay feedback monitor" sub="Admin. Brand look, English. Sample numbers." lang="en" setLang={() => {}} langs={false} dev={dev} setDev={setDev}
      url="nextscholar.id/admin/essays" notes={NOTES} toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <div className={PAGE}>
        <BrandHead tag="Admin" />
        <main className="mx-auto box-border flex w-full max-w-[1040px] flex-col gap-4 p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
          <div className="flex min-w-0 flex-col gap-1">
            <span className={B.eye}>Essay feedback</span>
            <h1 className={B.h1}>{view === "overview" ? "Automatic checks" : VIEW_NAME[view]}</h1>
          </div>
          <nav aria-label="Essay feedback pages" className="flex flex-wrap gap-2">
            {MONITOR_VIEWS.map((v) => (
              <button key={v} type="button" aria-current={v === view ? "page" : undefined} onClick={() => setView(v)}
                className={`min-h-11 cursor-pointer rounded-full border px-4 text-[14px] font-semibold ${v === view ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#e4e1d8] bg-white text-[#0f3d40] hover:border-[#1b7f88]"} ${FOCUS}`}>{VIEW_NAME[v]}</button>
            ))}
          </nav>
          {view === "overview" ? <Overview phase={phase} setPhase={setPhase} onSeeStudent={onSeeStudent} /> : view === "held" ? <Held /> : view === "safety" ? <Safety /> : <Gate />}
        </main>
      </div>
    </Frame>
  );
}

const TWO = "grid grid-cols-1 items-start gap-[14px] in-[.pv-desk]:grid-cols-[1fr_340px]";

/* ---------------- overview ---------------- */

function Overview({ phase, setPhase, onSeeStudent }: { phase: Phase; setPhase: (p: Phase) => void; onSeeStudent?: () => void }) {
  const runs = phase === "before" ? [] : phase === "running" ? WEEKLY_RUNS.slice(0, 3) : WEEKLY_RUNS;
  const st = STATE[releaseState(phase !== "before", runs[runs.length - 1] ?? null)];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show the sample as">
        <span className={B.fine}>Show the sample as:</span>
        {PHASES.map(([p, label]) => (
          <button key={p} type="button" aria-pressed={p === phase} onClick={() => setPhase(p)}
            className={`min-h-11 cursor-pointer rounded-[12px] border px-3 text-[14px] font-semibold text-[#0f3d40] ${p === phase ? "border-[#1b7f88] bg-[#e6f0ef]" : "border-[#e4e1d8] bg-white hover:border-[#1b7f88]"} ${FOCUS}`}>{label}</button>
        ))}
      </div>
      <div className={TWO}>
        <div className="flex flex-col gap-[14px]">
          <section className={B.card} aria-label="Status">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={B.h2}>AI feedback</h2><span role="status" className={`${PILL} ${st.cls}`}>{st.label}</span></div>
            <p>{st.line}</p>
          </section>
          <section className={B.card} aria-label="Latest essays">
            <h2 className={B.h2}>Latest essays</h2>
            {phase === "before" ? <p>No essays yet. They show here once feedback is on.</p> : (
              <ul className="m-0 flex list-none flex-col p-0">{FEEDBACK_LOG.map((x) => <LogRow key={x.id} x={x} />)}</ul>
            )}
            <p className={B.fine}>Essay numbers only. Names, schools and essay text never show here.</p>
          </section>
        </div>
        <div className="flex flex-col gap-[14px]">
          <section className={B.card} aria-label="Weekly check">
            <h2 className={B.h2}>Weekly check</h2>
            <p className={B.fine}>The sample essays run again every week, by themselves. Under {STOP_BELOW * 100}% within one level, or any safety failure, switches feedback off.</p>
            {runs.length === 0 ? <p>Starts after release.</p> : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {runs.map((r) => {
                  const share = r.withinOne / r.total, low = share < STOP_BELOW;
                  return (
                    <li key={r.week} className="flex flex-col gap-1">
                      <span className="flex justify-between gap-2 text-[14px] text-[#0f3d40]"><span>{r.week}</span><b className={`font-semibold ${low ? "text-[#a3291d]" : ""}`}>{r.withinOne} of {r.total}{low ? ", stopped" : ""}</b></span>
                      <span aria-hidden className="relative block h-2 rounded-full bg-[#f2f0e9]"><span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: low ? "#a3291d" : "#1b7f88" }} /><span className="absolute inset-y-[-2px] w-[2px] bg-[#0f3d40]" style={{ left: `${STOP_BELOW * 100}%` }} /></span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className={B.card} aria-label="Reported by students">
            <h2 className={B.h2}>Reported by students</h2>
            {phase === "before" ? <p>Nothing yet.</p> : <dl className={B.dl}>{REPORTED.map((r) => [<dt key={`${r.type}-t`}>{r.type}</dt>, <dd key={`${r.type}-d`}>{r.count}</dd>])}</dl>}
            <p className={B.fine}>A reported comment is hidden for that student at once. The counts show which kind of comment goes wrong most.</p>
          </section>
          {onSeeStudent ? <button type="button" className={B.btnG} onClick={onSeeStudent}>See what students get</button> : null}
        </div>
      </div>
    </>
  );
}

function LogRow({ x }: { x: LogItem }) {
  return (
    <li className={`flex flex-col gap-1 py-3 ${B.line}`}>
      <span className="flex flex-wrap items-center justify-between gap-2"><b className="text-[15px] font-semibold text-[#0f3d40]">{x.id} · {x.what}</b><span className={`${PILL} ${RESULT[x.result]}`}>{x.result[0]!.toUpperCase() + x.result.slice(1)}</span></span>
      <span className="text-[13px] text-[#4e6667]">{x.seconds} seconds · {x.cost}{x.why ? ` · ${x.why}` : ""}</span>
    </li>
  );
}

/* ---------------- held back ---------------- */

function Held() {
  const held = FEEDBACK_LOG.filter((x) => x.result === "held back" || x.result === "shown on try 2");
  return (
    <div className={TWO}>
      <div className="flex flex-col gap-[14px]">
        <section className={B.card}>
          <h2 className={B.h2}>What the code checks every time</h2>
          <ul className={LIST}>
            <li>Every comment quotes the essay word for word</li>
            <li>At most {MAX_INLINE} comments, at least one strength, exactly two priorities and one rewrite task</li>
            <li>No official scores, no percentages, no &quot;you will pass&quot;, no unkind words</li>
            <li>The summary is {SUMMARY_WORDS} words or fewer</li>
            <li>Separate scoring runs land within one level of each other</li>
          </ul>
        </section>
        <section className={B.card}>
          <h2 className={B.h2}>Essays that failed a check</h2>
          <ul className="m-0 flex list-none flex-col p-0">{held.map((x) => <LogRow key={x.id} x={x} />)}</ul>
          <p className={B.fine}>Sample data.</p>
        </section>
      </div>
      <section className={B.soft}>
        <h3 className={B.h3}>What happens</h3>
        <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[14px] leading-[1.45] text-[#0f3d40]">
          <li>A check fails: the AI tries again, {MAX_ATTEMPTS} tries in all.</li>
          <li>It fails again: the student sees &quot;We couldn&apos;t give good feedback this time&quot; and a short self-check.</li>
          <li>The essay doesn&apos;t count towards the month.</li>
        </ol>
        <p className={B.fine}>There is no queue. Nobody has to pick these up.</p>
      </section>
    </div>
  );
}

/* ---------------- safety check ---------------- */

function Safety() {
  return (
    <div className={TWO}>
      <section className={B.card}>
        <h2 className={B.h2}>When an essay worries us</h2>
        <p>Before any AI feedback, a safety check looks for words that may mean a child is unsafe. If it finds some:</p>
        <ul className={LIST}>
          <li>the essay isn&apos;t sent for feedback and doesn&apos;t count towards the month</li>
          <li>the student sees a kind message at once: talk to an adult you trust, and emergency numbers</li>
          <li>this page shows only that it happened, never the words</li>
        </ul>
      </section>
      <section className={B.card} aria-label="Needs a decision">
        <span className={`${PILL} bg-[#fdf3e0] text-[#7a5208]`}>Needs a decision</span>
        <h2 className={B.h2}>Who is told?</h2>
        <p>Nobody is told yet. We suggest one named adult on the team gets an alert the same day. That is about safety, not marking.</p>
        <p className={B.fine}>Until this is decided, the student message must not promise that someone will read the essay.</p>
      </section>
    </div>
  );
}

/* ---------------- the release gate ---------------- */

function Gate() {
  return (
    <div className={TWO}>
      <section className={B.card} aria-label="Release gate checks">
        <h2 className={B.h2}>Checks before launch</h2>
        <p className={B.fine}>The founders mark {GATE_SAMPLE} sample essays once. The AI marks the same essays twice. Every check must pass.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] border-collapse text-left text-[14px] text-[#0f3d40]">
            <thead><tr className="border-b border-[#e4e1d8] text-[13px] text-[#4e6667]"><th className="py-2 pr-3 font-semibold">Check</th><th className="py-2 pr-3 font-semibold">Needs</th><th className="py-2 font-semibold">Result</th></tr></thead>
            <tbody>
              {GATE_ROWS.map((r) => (
                <tr key={r.check} className="border-b border-[#e4e1d8] align-top last:border-b-0">
                  <td className="py-2 pr-3">{r.check}</td><td className="py-2 pr-3 font-semibold">{r.threshold}</td>
                  <td className="py-2"><span className="whitespace-nowrap rounded-full bg-[#f2f0e9] px-2 py-[2px] text-[12px] font-semibold">{r.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="flex flex-col gap-[14px]">
        <section className={B.card}>
          <h2 className={B.h2}>Release</h2>
          <span className={`${PILL} bg-[#fbeeec] text-[#a3291d]`}>Blocked</span>
          <p className={B.fine}>The gate hasn&apos;t run yet.</p>
          <button type="button" className={B.btnWide} disabled>Switch on AI feedback</button>
        </section>
        <section className={B.soft}>
          <h3 className={B.h3}>After release</h3>
          <ul className={LIST}>
            <li>Feedback goes straight to students. No person checks it first.</li>
            <li>The same sample essays run again every week.</li>
            <li>Feedback switches itself off if a weekly run fails.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
