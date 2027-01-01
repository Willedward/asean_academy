"use client";

import { useEffect, useRef, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { AssetContext, Blocks } from "../../components/blocks";
import { MathsKeys, insertAtCaret } from "../../components/maths-keys";
import { readsAs } from "../../lib/answer-check";
import { Buddy, EggBig, ObCard, QTop, tw } from "./ob-parts";
import { CHECK_PARTS, PART_MINUTES, partEndedAt, partOf, partStarts } from "./readiness-parts";
import { HornbillPortrait } from "../../components/hornbills";
import { useFocusLook } from "../../lib/look";
import { useCompact } from "../../components/compact";
import { useStill } from "../../lib/viewport";
import {
  FINAL_FORM, FIRST_FORM, diagnosticAsset, emptyAnswers, isAnswered, partMax, scoreFinal, scoreFirst, topicLabel,
  type Answers, type FinalResult, type ReadinessResult,
} from "./readiness-data";
import { SHORT_FORM } from "./short-check";

/* ------------------------------------------------------------------------------------------------
 * One run of a readiness check (prototype newmod.js obRender steps intro/q/review/marking, egmod.js egRender).
 *   intro    the rules (38 questions, about an hour, no clues, no timer, saves as you go); "Do it later" / "Not now"
 *   q        one question at a time, Back / Skip / Save and next; the X saves and leaves
 *   break    first check only (4 Dec 2026): after each of its 6 parts, "That's enough for now" or the next part
 *   review   a grid of 38 squares (answered or skipped), jump back to any, "Submit"
 *   marking  a short pause, then the report (the parent draws it from run.first / run.final)
 * The run is kept by the parent so leaving and coming back resumes it.
 * kind "short" (phase 21): the 12-question public check. Its intro and end pages are the public page's own
 * (short-check-flow.tsx); here it only uses the questions and the review, and "Hand in" goes straight to "result"
 * without marking, because nothing about the result shows before sign-up.
 * ---------------------------------------------------------------------------------------------- */

export type CheckKind = "first" | "final" | "short";
export type CheckStep = "locked" | "intro" | "q" | "break" | "review" | "marking" | "result";

export interface CheckRun {
  step: CheckStep;
  /** Started at least once (intro then says "Welcome back" and "Resume at question N"). */
  started: boolean;
  n: number;
  ans: Answers;
  share: boolean;
  /** First check: how many of its parts are finished. */
  part?: number;
  first?: ReadinessResult;
  final?: FinalResult;
}

export const formFor = (kind: CheckKind) => (kind === "first" ? FIRST_FORM : kind === "short" ? SHORT_FORM : FINAL_FORM);
export const newCheckRun = (kind: CheckKind, step: CheckStep = "intro"): CheckRun => ({ step, started: false, n: 0, ans: emptyAnswers(formFor(kind)), share: false });

/* The question paper (prototype .q3 in the #obL layer). MathsKeys, readsAs and Blocks bring their own Tailwind. */
const PAPER = [
  "relative flex h-[calc(100%-18px)] min-w-0 flex-col gap-3.5 overflow-y-auto overflow-x-hidden rounded-[18px] border-2 border-solid border-[#efe4cc] bg-white pb-[22px] pl-16 pr-[120px] pt-[22px]",
  "before:absolute before:bottom-0 before:left-11 before:top-0 before:min-h-full before:w-0.5 before:bg-[#ffd2bf] before:content-['']",
  "after:absolute after:bottom-0 after:right-24 after:top-0 after:w-0.5 after:bg-[#f3ead6] after:content-['']",
].join(" ");
const PILL = "rounded-full px-2.5 py-[3px] text-[12px] font-black uppercase tracking-[.05em]";
const FONT_Q = "li-title font-ns font-medium";
const SKIP = "min-h-[44px] cursor-pointer border-0 bg-transparent px-1.5 py-0 text-[13px] font-extrabold text-[#4e6667] underline underline-offset-3 disabled:cursor-not-allowed disabled:no-underline disabled:opacity-45";


/** Marks the answers and moves to "marking" (the timer in CheckFlow then shows the result). */
export function submitRun(kind: CheckKind, run: CheckRun, first?: ReadinessResult): CheckRun {
  if (kind === "short") return { ...run, step: "result" };
  return kind === "first"
    ? { ...run, step: "marking", first: scoreFirst(run.ans) }
    : { ...run, step: "marking", first: run.first ?? first, final: scoreFinal(run.ans) };
}

export interface CheckFlowProps {
  kind: CheckKind;
  run: CheckRun;
  setRun: (r: CheckRun) => void;
  stage: Stage;
  /** Not hatched yet: the egg sits beside the questions (first check during the first visit). */
  egg?: boolean;
  /** "later": Do it later, or stopping after a part; "leave": the X on a question (answers saved); "close": Not now. */
  onLeave: (why: "later" | "leave" | "close") => void;
  /** Called once when the report is ready. */
  onScored: (run: CheckRun) => void;
  /** Drawn for step "result". */
  result: ReactNode;
}

export function CheckFlow({ kind, run, setRun, stage, egg, onLeave, onScored, result }: CheckFlowProps) {
  const form = formFor(kind), items = form.items, N = items.length, first = kind === "first", short = kind === "short";
  const name = short ? "Maths check" : first ? "Readiness check" : "Final readiness check";

  const still = useStill();
  const focus = useFocusLook(); /* phase 35: no hornbill beside the questions in Focus */
  const scored = useRef(onScored);
  scored.current = onScored;
  useEffect(() => {
    if (run.step !== "marking") return;
    const t = window.setTimeout(() => { const next = { ...run, step: "result" as const }; setRun(next); scored.current(next); }, still ? 0 : first ? 1300 : 1400);
    return () => window.clearTimeout(t);
  }, [run, setRun, first, still]);
  useEffect(() => { if (run.step === "q") (document.getElementById("rcAns0") as HTMLInputElement | null)?.focus({ preventScroll: true }); }, [run.step, run.n]);

  const side = (first || short) && egg ? "egg" : "bird";
  const compact = useCompact();
  let body: ReactNode;

  if (run.step === "locked") {
    body = (
      <ObCard side="bird" stage={stage}>
        <span className={tw.eye}>Final readiness check</span>
        {/* T3-17: one rule, the one the app uses (locked while progress.maths.island < ISLANDS.length). What unlocks it in
            the beta is still open with William (W43); change this line and the Me > Readiness button together. */}
        <h1 className={tw.h1}>{run.first ? "Opens when you finish every island" : "Take your first readiness check first"}</h1>
        <p className={tw.small}>{run.first ? "The final check opens once you have finished every island in your course, so it shows what all your practice added up to. Your first check is saved for the comparison." : "The final check compares against your first one, so it needs that first."}</p>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={() => onLeave("close")}>OK</button></div>
      </ObCard>
    );
  } else if (run.step === "intro") {
    const go = () => setRun({ ...run, started: true, step: "q" });
    body = first ? (
      <ObCard side={side} stage={stage} say={run.started ? `${run.part ?? 0} of ${CHECK_PARTS} parts done. Your answers are saved.` : "Just try your best. Skip anything you haven't learned yet."}>
        <span className={tw.eye}>Readiness check</span>
        <h1 className={tw.h1}>{run.started ? "Pick up where you left off" : "Find your starting point"}</h1>
        <ul className={tw.rules}>
          <li><b>{CHECK_PARTS} short parts</b>, about {PART_MINUTES} minutes each. Do one a day, or all {N} questions in one go.</li>
          <li><b>No hints and no timer.</b> Skip any question you can&apos;t do yet.</li>
          <li>Your answers <b>save as you go</b>.</li>
          <li>You get a <b>report</b> that shows where to start. It is not a score for the scholarship.</li>
        </ul>
        <p className={tw.small}>English questions join the check later.</p>
        <div className={tw.trow}>
          <button className={tw.kb} type="button" onClick={go}>{run.started ? `Continue part ${partOf(run.n, N)}` : "Start part 1"}</button>
          <button className={tw.ghost} type="button" onClick={() => onLeave("later")}>Do it later</button>
        </div>
      </ObCard>
    ) : (
      <ObCard side="bird" stage={stage} say="You've done so much since October. Let's see it!">
        <span className={tw.eye}>Final readiness check</span>
        <h1 className={tw.h1}>{run.started ? "Welcome back! Pick up where you left off" : "Let's see how far you've come"}</h1>
        <ul className={tw.rules}>
          <li><b>38 new questions</b> on the same topics as your first check. About an hour.</li>
          <li><b>No hints and no timer.</b> Skip anything you can&apos;t do.</li>
          <li>Answers <b>save as you go</b>.</li>
          <li>At the end you see your <b>first and final checks side by side</b>.</li>
        </ul>
        <p className={tw.small}>It&apos;s a check on your progress, not a score for the scholarship.</p>
        <div className={tw.trow}>
          <button className={tw.kb} type="button" onClick={go}>{run.started ? `Resume at question ${run.n + 1}` : "Start the final check"}</button>
          <button className={tw.ghost} type="button" onClick={() => onLeave("close")}>Not now</button>
        </div>
      </ObCard>
    );
  } else if (run.step === "q") {
    const q = items[run.n]!, t = topicLabel(q.group), vals = run.ans[run.n] ?? [], last = run.n === N - 1;
    const setVal = (k: number, v: string) => setRun({ ...run, ans: run.ans.map((a, i) => (i === run.n ? a.map((x, j) => (j === k ? v : x)) : a)) });
    const next = (ans: Answers = run.ans) => {
      if (last) return setRun({ ...run, ans, step: "review", part: first ? CHECK_PARTS : undefined });
      /* the first time a part ends, offer to stop there */
      const ended = first ? partEndedAt(run.n + 1, N) : 0;
      setRun(ended > (run.part ?? 0) ? { ...run, ans, n: run.n + 1, step: "break", part: ended } : { ...run, ans, n: run.n + 1 });
    };
    const skip = () => next(run.ans.map((a, i) => (i === run.n ? a.map(() => "") : a)));
    const label = first ? `Part ${partOf(run.n, N)} of ${CHECK_PARTS} · Q${run.n + 1} of ${N}` : `${short ? "Maths check" : "Final check"} · Q${run.n + 1} of ${N}`;
    const say = first || short
      ? (run.n === 0 ? "Just try your best. Skip anything you haven't learned yet." : "Keep going! Skipping is fine.")
      : (run.n === 0 ? "Same topics as last time, new questions. Take your time." : "Keep going! Skipping is fine.");
    if (compact) body = (
      /* phone and tablet: the question fills the screen and scrolls; Back, Skip and Save sit in a bar at the bottom,
       * so the answer box stays usable above the on-screen keyboard */
      <div className="absolute inset-0 flex flex-col font-ns text-[16px] font-bold leading-[1.45]" role="dialog" aria-modal="true" aria-label={name}>
        <QTop label={label} n={N} cur={run.n} done={run.ans.map(isAnswered)} pill="Saved" onClose={() => onLeave("leave")} />
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden" id="qPaper">
          <div className="mx-auto flex w-full max-w-[680px] flex-col gap-3.5 px-4 pt-3 pb-6">
            <div className="flex items-center gap-2.5" role="status">
              {(first || short) && egg ? <span className="flex-none"><EggBig size={44} /></span> : !focus && <span className="flex-none"><HornbillPortrait stage={stage} size={44} mood="calm" /></span>}
              <span className="text-[15px] text-[#4e6667]">{say}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`${PILL} bg-[#f3ead6] text-[13px]! text-[#4e6667]`}>Level {t.level} · {t.code} · {t.title}</span>
              <span className={`${PILL} text-[13px]! ${q.calc ? "bg-[#e3f2f3] text-ns-ink" : "bg-[#f3ead6] text-[#4e6667]"}`}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
              <span className={`${PILL} bg-[#f3ead6] text-[13px]! text-[#4e6667]`}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
            </div>
            {q.stem.length > 0 && <div className={`${FONT_Q} overflow-x-auto text-[20px] leading-[1.35] [&_img]:h-auto [&_img]:max-w-full [&_svg]:max-w-full`}><Blocks blocks={q.stem} /></div>}
            {q.parts.map((p, k) => (
              <div className="flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pb-2 pt-2.5" key={`${run.n}-${k}`}>
                <div className="flex items-baseline justify-between gap-2 li-title font-ns text-[17px] font-bold text-[#4e6667]">
                  <span>{p.label ? `(${p.label})` : `Question ${run.n + 1}`}</span><span>[{partMax(p)}]</span>
                </div>
                <div className={`${FONT_Q} overflow-x-auto text-[19px] leading-[1.4] [&_p]:m-0 [&_img]:h-auto [&_img]:max-w-full`}><Blocks blocks={p.prompt} /></div>
                <input className="box-border min-h-12 w-full rounded-[14px] border-2 border-b-4 border-solid border-[#e8dcc3] bg-white px-3.5 py-2 li-title font-ns text-[22px] font-bold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink" id={`rcAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} placeholder="Your answer" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint={k === q.parts.length - 1 ? (last ? "done" : "next") : "next"}
                  value={vals[k] ?? ""} onChange={(e) => setVal(k, e.target.value)}
                  onFocus={(e) => { const el = e.currentTarget; window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 250); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const nx = document.getElementById(`rcAns${k + 1}`) as HTMLInputElement | null; if (nx) nx.focus(); else next(); } }} />
                <div className="overflow-x-auto"><MathsKeys size="lg" onKey={(key) => { const el = document.getElementById(`rcAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} /></div>
                {vals[k] ? <div className="min-h-0 text-[15px] text-[#4e6667] empty:hidden" dangerouslySetInnerHTML={{ __html: readsAs(vals[k]!) }} /> : null}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-none items-center gap-2 border-t-2 border-[#f3ead6] bg-[#fffaf0] px-3 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] [&>button]:min-h-12">
          <button className={`${tw.kbG} px-4!`} type="button" disabled={!run.n} onClick={() => setRun({ ...run, n: Math.max(0, run.n - 1) })}>Back</button>
          <button className={`${SKIP} text-[15px]!`} type="button" onClick={skip}>Skip</button>
          <button className={`${tw.kb} flex-1 px-3!`} type="button" onClick={() => next()}>{last ? "Review and submit" : "Save and next"}</button>
        </div>
      </div>
    );
    else body = (
      <div className="relative grid h-full grid-rows-[80px_1fr] font-ns text-[16px] font-bold leading-[1.45]" role="dialog" aria-modal="true" aria-label={name}>
        <QTop label={label} n={N} cur={run.n} done={run.ans.map(isAnswered)} pill="Saved" onClose={() => onLeave("leave")} />
        <div className="grid min-h-0 grid-cols-[230px_1fr] gap-[22px] overflow-hidden px-[34px] pb-0 pt-5">
          <Buddy stage={stage} text={say} egg={(first || short) && egg} />
          <div className={PAPER} id="qPaper">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`${PILL} bg-[#f3ead6] text-[#4e6667]`}>Level {t.level} · {t.code} · {t.title}</span>
              <span className={`${PILL} ${q.calc ? "bg-[#e3f2f3] text-ns-ink" : "bg-[#f3ead6] text-[#4e6667]"}`}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
              <span className={`${PILL} bg-[#f3ead6] text-[#4e6667]`}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
            </div>
            {q.stem.length > 0 && <div className={`${FONT_Q} text-[24px] leading-[1.3]`}><Blocks blocks={q.stem} /></div>}
            {q.parts.map((p, k) => (
              <div className={`relative flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pb-3 pt-2.5`} key={`${run.n}-${k}`}>
                <span className="absolute left-[-46px] top-3 w-[30px] text-center li-title font-ns text-[20px] font-bold text-[#4e6667]">{p.label ? `(${p.label})` : String(run.n + 1)}</span>
                <span className="absolute right-[-104px] top-2.5 w-[88px] text-center li-title font-ns text-[18px] text-[#4e6667]">[{partMax(p)}]</span>
                <div className={`${FONT_Q} text-[22px] leading-[1.35] [&_p]:m-0`}><Blocks blocks={p.prompt} /></div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input className="w-[260px] rounded-[14px] border-2 border-b-4 border-solid border-[#e8dcc3] bg-white px-3.5 py-2 li-title font-ns text-[24px] font-bold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink" id={`rcAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} placeholder="Your answer" autoComplete="off" spellCheck={false}
                    value={vals[k] ?? ""} onChange={(e) => setVal(k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); next(); } }} />
                </div>
                <MathsKeys onKey={(key) => { const el = document.getElementById(`rcAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} />
                {vals[k] ? <div className="min-h-0 text-[14px] text-[#4e6667] empty:hidden" dangerouslySetInnerHTML={{ __html: readsAs(vals[k]!) }} /> : null}
              </div>
            ))}
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <button className={tw.kbG} type="button" disabled={!run.n} onClick={() => setRun({ ...run, n: Math.max(0, run.n - 1) })}>Back</button>
              <button className={SKIP} type="button" onClick={skip}>Skip</button>
              <button className={tw.kb} type="button" onClick={() => next()}>{last ? "Review and submit" : "Save and next"}</button>
            </div>
          </div>
        </div>
      </div>
    );
  } else if (run.step === "break") {
    const p = run.part ?? 1, left = CHECK_PARTS - p, count = (partStarts(N)[p + 1] ?? N) - run.n;
    body = (
      <ObCard side={side} stage={stage} say={left === 1 ? "One more part to go." : "Good work. Take a break if you like."}>
        <span className={tw.eye}>Readiness check</span>
        <h1 className={tw.h1}>Part {p} of {CHECK_PARTS} done</h1>
        <div className="flex gap-1.5" role="img" aria-label={`${p} of ${CHECK_PARTS} parts done`}>{Array.from({ length: CHECK_PARTS }, (_, i) => <i key={i} className={`h-2.5 flex-1 rounded-full ${i < p ? "bg-[#2fb5a5]" : "bg-[#ece9df]"}`} />)}</div>
        <p className="m-0 text-[17px]">Your answers are saved. Part {p + 1} has {count} questions, about {PART_MINUTES} minutes. You get your report after the last part.</p>
        <div className={tw.trow}>
          <button className={tw.kb} type="button" onClick={() => setRun({ ...run, step: "q" })}>Start part {p + 1}</button>
          <button className={tw.ghost} type="button" onClick={() => onLeave("later")}>That&apos;s enough for now</button>
        </div>
      </ObCard>
    );
  } else if (run.step === "review") {
    const answered = run.ans.filter(isAnswered).length;
    body = (
      <ObCard side={side} stage={stage}>
        <span className={tw.eye}>{name}</span>
        <h1 className={tw.h1}>{short ? "Ready to hand in?" : "Ready to submit?"}</h1>
        <p className="m-0 text-[17px]"><b className="li-display text-[40px] tabular-nums">{answered}</b> of {N} answered</p>
        <div className={compact ? "grid grid-cols-6 gap-1.5 @min-[400px]:grid-cols-8 [&>button]:h-11!" : "grid grid-cols-10 gap-1.5"}>
          {run.ans.map((a, k) => {
            const on = isAnswered(a);
            return <button key={k} type="button" className={`h-9 cursor-pointer rounded-[10px] border-2 border-solid text-[14px] font-black ${tw.outline2} ${on ? "border-[#1b7f88] bg-ns-mint-strong text-white" : "border-[#e2d5b8] bg-white text-[#8a928e]"}`} aria-label={`Question ${k + 1}${on ? ", answered" : ", skipped"}`} onClick={() => setRun({ ...run, n: k, step: "q" })}>{k + 1}</button>;
          })}
        </div>
        <p className={tw.small}>{first || short ? "Skipped questions just count as not yet learned." : "Skipped questions count as not yet learned."} You can&apos;t change answers after you {short ? "hand them in" : "submit"}.</p>
        <div className={tw.trow}>
          <button className={tw.kb} type="button" onClick={() => setRun(submitRun(kind, run))}>{short ? "Hand in my answers" : first ? "Submit my answers" : "Submit and compare"}</button>
          <button className={tw.ghost} type="button" onClick={() => setRun({ ...run, n: 0, step: "q" })}>Go back to the questions</button>
        </div>
      </ObCard>
    );
  } else if (run.step === "marking") {
    body = first ? (
      <ObCard side={side} stage={stage} say="Marking your answers. This takes a few seconds.">
        <span className={tw.eye}>Readiness check</span>
        <h1 className={tw.h1}>Working out your starting point</h1>
        <p className={tw.small}>Your answers are marked the same way as in practice, so your starting point is fair.</p>
        {/* V-21: a calm placeholder of a result card instead of a spinning wheel; a slow pulse, still with reduced motion */}
        <div className="mt-1 flex w-full max-w-[420px] flex-col gap-2.5 rounded-[16px] border-2 border-solid border-[#f1e4c6] bg-white p-4 motion-safe:animate-pulse" aria-hidden>
          <div className="h-3 w-1/3 rounded-full bg-[#f1e4c6]" />
          <div className="h-4 w-5/6 rounded-full bg-[#f6ecd6]" />
          <div className="h-4 w-2/3 rounded-full bg-[#f6ecd6]" />
        </div>
      </ObCard>
    ) : (
      <ObCard side="bird" stage={stage} say="Drumroll...">
        <span className={tw.eye}>Final readiness check</span>
        <h1 className={tw.h1}>Putting your two checks side by side</h1>
        <p className={tw.small}>Every answer goes through the same answer checker as before.</p>
        <div className={tw.spin} aria-hidden />
      </ObCard>
    );
  } else body = result;

  return (
    <AssetContext.Provider value={diagnosticAsset}>
      <div className={run.step === "q" ? "absolute inset-0 bg-[#fffaf0]" : tw.screen}>{body}</div>
    </AssetContext.Provider>
  );
}
