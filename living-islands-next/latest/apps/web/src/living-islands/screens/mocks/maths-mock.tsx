"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { AssetContext, Blocks } from "../../components/blocks";
import { HornbillPortrait } from "../../components/hornbills";
import { MathsKeys, insertAtCaret } from "../../components/maths-keys";
import { sampleAsset } from "../../content/sample-course";
import type { Question } from "../../content/types";
import { checkAnswer, readsAs, sampleAnswer } from "../../lib/answer-check";
import { isGuess, paceSummary, took } from "../../lib/pacing";
import { clock } from "../gat/gat-state";
import { useStill } from "../../lib/viewport";
import { useCountdown } from "../../lib/countdown";
import { cx, kb, useCompact, usePaper } from "../learn-ui";
import { QuizProgress } from "../../components/calm-app/calm-ui";
import { MATHS_MOCKS, MOCK_DEVICE_NOTE, MOCK_FORMAT_NOTE, MOCK_RESULTS_NOTE, shortStem, topicWithLevel, markMathsMock, mockPace, partMarks, pickMathsMock, questionMarks, sampleMathsRun, type MathsMockVersion, type MockQuestion } from "./maths-mock-rules";
import { mathsRun } from "../after-mock/after-mock-rules";
import { afterMockStore } from "../after-mock/after-mock-store";
import { MistakeTap } from "../review/mistake-tap";
import { LeaveAsk } from "../../preview/layer-shell";
import { mockResume, resumeLine } from "./mock-resume";

/* ------------------------------------------------------------------------------------------------
 * The maths mock (phase 18): a full paper shaped like the real test (maths-mock-rules.ts).
 *   intro    length, rules, what to bring (paper and pencil), the "skip and come back" tip
 *   q        one question at a time with a question strip (answered, flagged, now) to jump around; Flag for later;
 *            a visible countdown (amber in the last 10 minutes). Finish early or run out of time: both mark it.
 *   confirm  "N questions are blank" before finishing early
 *   marking  a short pause
 *   results  marks total, marks by topic, time per question against exam pace with up to 3 pacing tips, and every
 *            question with your answer, the right answer and the worked solution
 * Exam conditions: no clues, no Give up, no hornbill hints, no tutor. NEVER show the AI tutor or clues inside a mock
 * (tutor-source.ts: "maths-mock" is a NoTutorPlace).
 * In the app the paper and the marking come from a mock session API (// NEW); here the preview picks and marks it.
 * ---------------------------------------------------------------------------------------------- */

type View = "intro" | "q" | "confirm" | "marking" | "results";

export interface MathsMockProps {
  version: MathsMockVersion;
  seed?: number;
  /** Demo: open on the results of a sample run. */
  sample?: boolean;
  stage: Stage;
  onClose: () => void;
  /** phase 43: the results open "After your mock" */
  onAction?: (target: string) => string | void;
}

const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;
const FLAG = <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></svg>;
const check = (q: Question, j: number, v: string) => checkAnswer(q.parts[j]!.response, v);
/** What "Save and leave" keeps (mock-resume.ts). */
type Saved = { seed: number; ans: string[][]; flags: boolean[]; times: number[]; n: number; left: number };
const rightTex = (q: Question, j: number) => { const r = q.parts[j]!.response; return String(r.canonical_latex ?? r.canonical_answer ?? r.canonical_expression ?? ""); };

export function MathsMock({ version, seed: seed0 = 1, sample = false, stage, onClose, onAction }: MathsMockProps) {
  /* phase 19: one column on phone and tablet (learn-ui PC): the timer sits in the top bar, the question strip
   * scrolls sideways, Back / Flag / Next stick to the bottom; results stack and the chart scrolls inside its box */
  const P = usePaper(), compact = useCompact(), still = useStill();
  const spec = MATHS_MOCKS[version];
  const KEY = `maths:${version}`;
  const [saved, setSaved] = useState(() => (sample ? undefined : mockResume.get<Saved>(KEY)));
  const [seed, setSeed] = useState(saved?.seed ?? seed0);
  const qs: MockQuestion[] = useMemo(() => pickMathsMock(version, seed), [version, seed]);
  const total = useMemo(() => qs.reduce((a, q) => a + questionMarks(q), 0), [qs]);
  const limit = spec.minutes * 60;
  const start = () => {
    if (saved) return { view: "intro" as View, ans: saved.ans, times: saved.times, left: saved.left };
    if (!sample) return { view: "intro" as View, ans: qs.map((q) => q.parts.map(() => "")), times: qs.map(() => 0), left: limit };
    const run = sampleMathsRun(qs, (q, j) => sampleAnswer(q.parts[j]!.response));
    return { view: "results" as View, ans: run.answers, times: run.times, left: limit - run.times.reduce((a, x) => a + x, 0) };
  };
  const [init] = useState(start);
  const [view, setView] = useState<View>(init.view);
  const [n, setN] = useState(saved?.n ?? 0);
  const [ans, setAns] = useState<string[][]>(init.ans);
  const [flags, setFlags] = useState<boolean[]>(() => saved?.flags ?? qs.map(() => false));
  const [times, setTimes] = useState<number[]>(init.times);
  const [left, setLeft] = useState(init.left);
  const [timeUp, setTimeUp] = useState(false);
  const t0 = useRef(Date.now());

  /* seconds on the question on screen go to that question */
  const stampNow = () => {
    const now = Date.now(), s = (now - t0.current) / 1000; t0.current = now;
    setTimes((ts) => ts.map((x, i) => (i === n ? x + s : x)));
  };
  /* glitch check 25 Dec: the X asks first while the paper is open, and Save and leave keeps the answers */
  const [ask, setAsk] = useState(false);
  const running = view === "q" || view === "confirm";
  const leave = () => (running ? setAsk(true) : onClose());
  const saveAndLeave = () => {
    const s = view === "q" ? (Date.now() - t0.current) / 1000 : 0;
    mockResume.save(KEY, { seed, ans, flags, times: times.map((x, i) => (i === n ? x + s : x)), n, left: Math.max(0, left) } satisfies Saved);
    onClose();
  };
  useEffect(() => {
    if (!running || ask) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setAsk(true); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [running, ask]);
  const go = (i: number) => { stampNow(); setN(Math.max(0, Math.min(qs.length - 1, i))); };

  /* audit F-14: the time left comes from a deadline (lib/countdown), and time up is handled by the tick that reaches 0 */
  useCountdown({ running: view === "q", left, onTick: setLeft, onEnd: () => { stampNow(); setTimeUp(true); setView("marking"); } });
  useEffect(() => {
    if (view !== "marking") return;
    mockResume.clear(KEY);
    const t = window.setTimeout(() => setView("results"), still ? 0 : 1000);
    return () => window.clearTimeout(t);
  }, [view]);
  useEffect(() => { if (view === "q") (document.getElementById("mmAns0") as HTMLInputElement | null)?.focus({ preventScroll: true }); }, [view, n]);

  const answered = (i: number) => (ans[i] ?? []).some((v) => v.trim());
  const blanks = qs.filter((_, i) => !answered(i)).length;
  const shell = (children: React.ReactNode, rows = "grid-rows-[80px_1fr]") => (
    <AssetContext.Provider value={sampleAsset}>
      <div className={P.root} data-ui="study" data-li-learn={compact || undefined}><div className={cx(P.q3, !compact && rows)} role="dialog" aria-modal="true" aria-label={spec.title}>{children}</div>
        {ask && <LeaveAsk text="Your answers are saved and the clock stops. Open this mock again to carry on." leave="Save and leave" onStay={() => setAsk(false)} onLeave={saveAndLeave} />}</div>
    </AssetContext.Provider>
  );
  /* Calm islands: while answering, a thin bar (questions answered) with "4 of 30" sits where the spacer was */
  const top = (eye: string, extra?: React.ReactNode, prog?: { at: number; total: number; done: number }) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Leave the mock" onClick={leave}>{XICON}</button>
      <h1 className={P.topEye}>{eye}</h1>
      {prog ? <QuizProgress at={prog.at} total={prog.total} value={prog.done / Math.max(1, prog.total)} label={`Question ${prog.at} of ${prog.total}, ${prog.done} answered`} compact={compact} className={compact ? "order-last basis-full px-1" : "max-w-[420px] flex-1"} /> : !compact && <span className="flex-1" />}
      {prog && !compact && <span className="flex-1" />}
      <span className={P.tpill}>Exam conditions · no hints, no calculator</span>
      {extra}
    </div>
  );
  const buddy = (text: string, happy = false) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood={happy ? "happy" : "calm"} /></div><div className={P.say} role="status">{text}</div></div>
  );

  /* ---------- intro ---------- */
  if (view === "intro") {
    return shell(<>
      {top(spec.title)}
      <div className={P.body()}>
        {buddy("Two hours. Pace yourself, and keep going.")}
        <div className={P.paper("intro")}>
          <h2 className={P.bigIntro}>Ready for the maths mock?</h2>
          <div className={P.meta}><span className={P.pill()}>Full mock</span><span className={P.pill()}>{version === "sec1" ? "Sec 1 entry" : "Sec 3 entry"}</span><span className={P.pill()}>No calculator</span></div>
          {/* 8 Nov 2026: two hours of reading is easier on a bigger screen (a calm note, not a block) */}
          {compact && <p className="m-0 text-[15px] font-extrabold text-[#1b5f63]">{MOCK_DEVICE_NOTE}</p>}
          <ul className={P.rules}>
            <li><b>{qs.length} questions, {total} marks, {spec.minutes / 60} hours.</b> They start easy and get harder; the last ones are the hardest.</li>
            <li><b>No calculator, no hints, no tutor.</b> Just like the test.</li>
            <li><b>Bring paper and a pencil</b> and write your working for every question. In the real test working earns marks; here only the final answer is marked.</li>
            <li><b>Skip and come back.</b> Most candidates don&apos;t finish. Stuck for more than 3 minutes? Flag it, move on, and come back at the end.</li>
            <li><b>Marked at the end.</b> Finish early, or the paper is marked when the time is up.</li>
          </ul>
          <p className="m-0 text-[14px] text-[#4e6667]">Questions are {version === "sec1" ? "mostly Secondary 1 topics, some Secondary 2" : "mostly Secondary 2 topics, some Secondary 1"}. {MOCK_FORMAT_NOTE}</p>
          {saved && <p className="m-0 text-[15px] font-bold">{resumeLine(n, qs.length, clock(left))}</p>}
          <div className={P.trow}>
            <button className={kb()} type="button" onClick={() => { t0.current = Date.now(); setView("q"); }}>{saved ? "Resume the mock" : "Start the timer"}</button>
            <button className={P.ghost} type="button" onClick={onClose}>Not now</button>
          </div>
        </div>
      </div>
    </>);
  }

  /* ---------- answering ---------- */
  if (view === "q" || view === "confirm") {
    const q = qs[n]!, vals = ans[n]!;
    const setVal = (k: number, v: string) => setAns((all) => all.map((a, i) => (i === n ? a.map((x, j) => (j === k ? v : x)) : a)));
    const finish = () => { stampNow(); setView(blanks ? "confirm" : "marking"); };
    const low = left <= 600;
    const timer = <b className={cx("flex-none tabular-nums rounded-full border px-3 py-1.5 text-[18px] font-extrabold leading-none", low ? "border-[#e0b65c] bg-[#fdf0d5] text-[#6b4a10]" : "border-[#e4e1d8] bg-white")} aria-label="Time left" role="timer">{clock(left)}</b>;
    const stripC = (
      <nav className="-mx-2 flex flex-none items-center gap-1.5 overflow-x-auto px-2 py-1" aria-label="Question strip">
        {qs.map((x, i) => (
          <button key={x.key} type="button" aria-label={`Question ${i + 1}${answered(i) ? ", answered" : ""}${flags[i] ? ", flagged" : ""}`} aria-current={i === n || undefined}
            onClick={() => go(i)}
            className={cx("relative flex h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-[10px] border-2 text-[14px] font-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
              answered(i) ? "border-[#17796f] bg-[#17796f] text-white" : "border-[#e2d5b8] bg-white text-[#4e6667]",
              i === n && "shadow-[0_0_0_3px_#0f3d40]")}>
            {i + 1}
            {flags[i] && <span className="absolute -right-1 -top-1.5 rounded-full bg-[#f2a93b] p-[2px] text-[#0f3d40]">{FLAG}</span>}
          </button>
        ))}
        <button className={kb("g", true, "flex-none whitespace-nowrap")} type="button" onClick={finish}>Finish and mark</button>
      </nav>
    );
    const strip = compact ? stripC : (
      <nav className="flex min-h-0 flex-col gap-2 overflow-y-auto pb-3" aria-label="Question strip">
        <div className={cx("rounded-[16px] border-2 px-3 py-2 text-center", low ? "border-[#c87a1e] bg-[#fdebc8]" : "border-[#efe4cc] bg-white")}>
          <span className="block text-[12px] font-black uppercase tracking-[.06em] text-[#4e6667]">Time left</span>
          <b className="li-title font-ns text-[34px] leading-none tabular-nums" aria-label="Time left" role="timer">{clock(left)}</b>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {qs.map((x, i) => (
            <button key={x.key} type="button" aria-label={`Question ${i + 1}${answered(i) ? ", answered" : ""}${flags[i] ? ", flagged" : ""}`} aria-current={i === n || undefined}
              onClick={() => go(i)}
              className={cx("relative flex h-9 cursor-pointer items-center justify-center rounded-[10px] border-2 text-[13px] font-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
                answered(i) ? "border-[#17796f] bg-[#17796f] text-white" : "border-[#e2d5b8] bg-white text-[#4e6667]",
                i === n && "shadow-[0_0_0_3px_#0f3d40]")}>
              {i + 1}
              {flags[i] && <span className="absolute -right-1 -top-1.5 rounded-full bg-[#f2a93b] p-[2px] text-[#0f3d40]">{FLAG}</span>}
            </button>
          ))}
        </div>
        <p className="m-0 text-[13px] leading-snug text-[#4e6667]"><b className="text-[#0f3d40]">{qs.length - blanks}</b> of {qs.length} answered{flags.some(Boolean) ? <> · <b className="text-[#0f3d40]">{flags.filter(Boolean).length}</b> flagged</> : null}. Teal = answered, orange flag = come back.</p>
        <button className={kb("g", true)} type="button" onClick={finish}>Finish and mark</button>
      </nav>
    );
    if (view === "confirm") {
      return shell(<>
        {top(spec.title)}
        <div className={P.body()}>
          {buddy("Some are still blank.")}
          <div className={P.paper("intro")}>
            <h2 className={P.bigIntro}>{blanks} question{blanks === 1 ? " is" : "s are"} blank</h2>
            <p>{clock(left)} left. A blank gets no marks, and a try might. Go back, or finish now and see your marks.</p>
            <div className={P.trow}><button className={kb("g")} type="button" onClick={() => { t0.current = Date.now(); const i = qs.findIndex((_, k) => !answered(k)); setN(i < 0 ? n : i); setView("q"); }}>Go to the first blank</button><button className={kb()} type="button" onClick={() => setView("marking")}>Finish anyway</button></div>
          </div>
        </div>
      </>);
    }
    return shell(<>
      {top(compact ? `Q${n + 1} of ${qs.length}` : `${spec.title} · Q${n + 1} of ${qs.length}`, compact ? timer : undefined, { at: n + 1, total: qs.length, done: qs.length - blanks })}
      <div className={cx(P.body(), "pb-0")}>
        {strip}
        <div className={P.paper()}>
          <div className={P.meta}>
            <span className={P.pill()}>Question {n + 1}</span>
            <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
            <span className={P.pill()}>About {Math.max(1, Math.round(mockPace(q.marks, total, spec.minutes) / 60))} min</span>
            <span className={P.diff} aria-label={`Difficulty ${q.difficulty} of 5`}>{[1, 2, 3, 4, 5].map((d) => <i key={d} className={P.diffDot(d <= q.difficulty)} />)}</span>
          </div>
          {q.stem.length > 0 && <div className={P.stem}><Blocks blocks={q.stem} /></div>}
          {q.parts.map((p, k) => (
            <div className={P.part} key={`${n}-${k}`}>
              <span className={P.lab}>{p.label ? `(${p.label})` : String(n + 1)}</span>
              <span className={P.mk}>[{partMarks(q, k)}]</span>
              <div className={P.ptext}><Blocks blocks={p.prompt} /></div>
              <div className={P.arow}>
                <input className={P.ans()} id={`mmAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} aria-describedby={`mmAns${k}-reads`} placeholder="Your answer" autoComplete="off" spellCheck={false}
                  value={vals[k] ?? ""} onChange={(e) => setVal(k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (n < qs.length - 1) go(n + 1); } }} />
              </div>
              <MathsKeys onKey={(key) => { const el = document.getElementById(`mmAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} />
              {vals[k] && <div id={`mmAns${k}-reads`} className={P.reads} dangerouslySetInnerHTML={{ __html: readsAs(vals[k]!) }} />}
            </div>
          ))}
          <div className={compact ? cx(P.bar, "mt-auto") : cx(P.trow, "mt-auto pb-2")}>
            <button className={kb("g", true)} type="button" disabled={n === 0} onClick={() => go(n - 1)}>Back</button>
            <button className={kb("g", true, flags[n] ? "!border-[#c87a1e] !bg-[#fdebc8]" : "")} type="button" aria-pressed={flags[n]} onClick={() => setFlags((f) => f.map((x, i) => (i === n ? !x : x)))}>{flags[n] ? "Flagged" : compact ? "Flag" : "Flag for later"}</button>
            <span className="flex-1" />
            {n < qs.length - 1
              ? <button className={kb("", true)} type="button" onClick={() => go(n + 1)}>{vals.some((v) => v.trim()) ? "Next" : compact ? "Skip" : "Skip for now"}</button>
              : <button className={kb("", true)} type="button" onClick={finish}>Finish</button>}
          </div>
        </div>
      </div>
    </>);
  }

  if (view === "marking") {
    return shell(<>
      {top(spec.title)}
      <div className={P.body()}>{buddy(timeUp ? "Time's up! Pencils down." : "Marking...")}<div className={P.paper("center")}><h2 className={P.bigIntro}>{timeUp ? "Time's up. Marking your paper" : "Marking your paper"}</h2><p>Every answer goes through the same answer checker as practice.</p><div className={P.spin} aria-hidden /></div></div>
    </>);
  }

  /* ---------- results ---------- */
  return shell(<>
    {top(`${spec.title} · results`, <button className={kb("g", true)} type="button" onClick={onClose}>Done</button>)}
    <Results compact={compact} qs={qs} ans={ans} times={times} used={limit - Math.max(0, left)} limit={limit} total={total} minutes={spec.minutes} sample={sample} title={spec.title} onAction={onAction}
      onAnother={() => { setSaved(undefined); setSeed((s) => s + 1); setAns(qs.map((q) => q.parts.map(() => ""))); setFlags(qs.map(() => false)); setTimes(qs.map(() => 0)); setLeft(limit); setTimeUp(false); setN(0); setView("intro"); }} />
  </>);
}

function Results({ compact = false, qs, ans, times, used, limit, total, minutes, sample, title, onAction, onAnother }: {
  compact?: boolean;
  qs: MockQuestion[]; ans: string[][]; times: number[]; used: number; limit: number; total: number; minutes: number; sample: boolean; title: string; onAction?: (target: string) => string | void; onAnother: () => void;
}) {
  const P = usePaper();
  const m = markMathsMock(qs, ans, check, topicWithLevel);
  const pct = m.max ? Math.round((m.got / m.max) * 100) : 0;
  const items = qs.map((q, i) => {
    const right = m.perQ[i] === m.maxQ[i], pace = mockPace(questionMarks(q), total, minutes);
    return { seconds: times[i] ?? 0, pace, right, guess: !!(ans[i] ?? []).some((v) => v.trim()) && isGuess(times[i] ?? 0, pace, right) };
  });
  /* pacing on the questions you reached (time spent or an answer); blanks you never opened don't count */
  const seen = items.flatMap((x, i) => (x.seconds > 0 || (ans[i] ?? []).some((v) => v.trim()) ? [i] : []));
  const pc0 = paceSummary(seen.map((i) => items[i]!));
  /* a mock is about reaching the end: when well over pace, say so in mock terms rather than "fine while learning" */
  const tips = pc0.ratio > 1.1
    ? pc0.tips.map((t) => (t.startsWith("You took") ? `You spent ${took(pc0.used)} on ${seen.length} question${seen.length === 1 ? "" : "s"}; exam pace for ${seen.length === 1 ? "it" : "them"} is ${took(pc0.pace)}. In a mock, flag a slow one and move on, so you reach the marks further on.` : t))
    : pc0.tips;
  const pc = { ...pc0, tips, guesses: pc0.guesses.map((k) => seen[k]!) };
  const H2 = "m-0 li-title font-ns text-[24px] font-bold text-[#0f3d40]";
  return (
    <div className={compact ? "min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-3" : "min-h-0 overflow-y-auto px-[34px] pb-8 pt-5"}>
      <div className={compact ? "mx-auto flex max-w-[760px] flex-col gap-3" : "mx-auto flex max-w-[1080px] flex-col gap-5"}>
        <div className={compact ? "flex flex-wrap items-center gap-4 rounded-[20px] border-2 border-[#efe4cc] bg-white px-4 py-3" : "flex items-center gap-6 rounded-[20px] border-2 border-[#efe4cc] bg-white px-6 py-4"}>
          <div className={P.cpbig(pct >= 60)}><b className={P.cpbigNum}>{m.got}</b><span className={P.cpbigSub}>of {m.max} marks</span></div>
          <div className={compact ? "flex min-w-[220px] flex-1 flex-col gap-1" : "flex flex-1 flex-col gap-1"}>
            <h2 className={P.bigSoft}>{pct}% on the mock</h2>
            <p className="m-0 text-[16px]">You answered {m.answered} of {qs.length} questions in {took(Math.min(used, limit))} (of {minutes / 60} hours).{m.answered < qs.length ? " Most candidates don't finish, so getting through more of the paper is worth practising too." : " You reached the end of the paper. Well paced."}</p>
            <p className="m-0 text-[13px] text-[#4e6667]">Only final answers are marked here. In the test your working can earn method marks, so always write it down.{sample ? " Demo: a sample run, not your answers." : ""}</p>
            <p className="m-0 text-[13px] font-bold text-[#4e6667]" role="note">{MOCK_RESULTS_NOTE}</p>
          </div>
          <button className={kb(onAction && m.got < m.max ? "g" : "s", true)} type="button" onClick={onAnother}>Another paper</button>
          {onAction && m.got < m.max && <button className={kb("", true)} type="button" onClick={() => { afterMockStore.finished(mathsRun(title, qs, m, ans, sample)); onAction("after-mock:maths"); }}>Work on my mistakes</button>}
        </div>

        <div className={compact ? "flex flex-col gap-3" : "grid grid-cols-2 gap-5"}>
          <section className="flex flex-col gap-2 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="Marks by topic">
            <h2 className={H2}>Marks by topic</h2>
            <p className="m-0 text-[13px] text-[#4e6667]">Weakest first. To work on one, practise its lessons on the map.</p>
            <table className="w-full border-collapse text-[15px]">
              <tbody>
                {m.byTopic.map((t) => (
                  <tr key={t.topic} className="border-t-2 border-dashed border-[#f3ead6]">
                    <td className="py-1.5 pr-2">{t.topic} <span className="text-[12px] text-[#4e6667]">· {t.questions} q</span></td>
                    <td className="whitespace-nowrap py-1.5 text-right font-black">{t.got} / {t.max}</td>
                    <td className={cx(compact ? "w-[25%]" : "w-[120px]", "py-1.5 pl-3")}><div className="h-2.5 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${t.max ? (t.got / t.max) * 100 : 0}%` }} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="flex flex-col gap-2 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="Time per question">
            <h2 className={H2}>Time per question</h2>
            <p className="m-0 text-[13px] text-[#4e6667]">Bars: your time (solid green full marks, striped red not, dotted outline blank). Ticks: exam pace for that question ({minutes} minutes shared by marks, about {Math.round((minutes * 60) / Math.max(1, total))} s a mark).</p>
            {compact
              ? <div className="-mx-1 overflow-x-auto px-1 pb-1" role="group" aria-label="Chart, scroll sideways"><div className="min-w-[480px]"><TimeChart big qs={qs} times={times} items={items} perQ={m.perQ} maxQ={m.maxQ} ans={ans} /></div></div>
              : <TimeChart qs={qs} times={times} items={items} perQ={m.perQ} maxQ={m.maxQ} ans={ans} />}
            {pc.tips.length > 0 && <ul className="m-0 flex flex-col gap-1 rounded-[12px] bg-[#fff6dc] py-2 pl-7 pr-3 text-[14px]">{pc.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
            {pc.guesses.length > 0 && <p className="m-0 text-[13px] text-[#4e6667]">Very quick wrong answers: Q{pc.guesses.map((i) => i + 1).join(", Q")}.</p>}
          </section>
        </div>

        <section className="flex flex-col gap-1 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="Every question">
          <h2 className={H2}>Every question</h2>
          <p className="m-0 mb-1 text-[13px] text-[#4e6667]">Open one to see your answer, the right answer and the worked solution.</p>
          {qs.map((q, i) => {
            const got = m.perQ[i]!, max = m.maxQ[i]!, blank = !(ans[i] ?? []).some((v) => v.trim());
            return (
              <details key={q.key} className="group border-t-2 border-dashed border-[#f3ead6] py-1.5">
                <summary className={cx("flex cursor-pointer list-none items-center gap-3 py-1 [&::-webkit-details-marker]:hidden", compact && "min-h-[44px] gap-2")}>
                  <span className="w-7 text-center li-title font-ns text-[18px] text-[#4e6667]">{i + 1}</span>
                  <span className={cx("flex-1 text-[16px]", compact && "min-w-0 text-[15px]")}>{q.topicName}: {shortStem(q)} <em className="text-[13px] not-italic text-[#4e6667]">· Level {q.level} · {took(times[i] ?? 0)}</em></span>
                  <span className={P.rmk(got === max)}>{blank ? "Blank" : `${got} / ${max}`}</span>
                  <span aria-hidden className="text-[#4e6667] group-open:rotate-90">›</span>
                </summary>
                <div className={compact ? "flex flex-col gap-2 pb-2 pl-1 pr-1" : "flex flex-col gap-2 pb-2 pl-10 pr-2"}>
                  {got < max && <MistakeTap miss={{ key: q.key, title: shortStem(q), subject: "maths", topic: topicWithLevel(q), where: "Maths mock" }} />}
                  {q.stem.length > 0 && <div className="text-[17px]"><Blocks blocks={q.stem} /></div>}
                  {q.parts.map((p, j) => (
                    <div key={j} className="flex flex-col gap-2">
                      <div className="text-[17px]">{p.label && <b>({p.label}) </b>}<Blocks blocks={p.prompt} /></div>
                      <div className={P.arline}>
                        <span>Your answer</span>
                        <b className={P.arAns(m.parts[i]![j]!)} dangerouslySetInnerHTML={{ __html: ans[i]?.[j] ? readsAs(ans[i]![j]!) : "No answer" }} />
                        <span>Right answer</span>
                        <b className={P.arAns(true)}><Blocks blocks={[{ type: "inline_math", latex: rightTex(q, j) }]} /></b>
                      </div>
                      {(p.solution ?? []).length > 0 && (
                        <div className={P.work}><span>Worked solution</span>
                          {p.solution!.map((s, w) => <div className={cx(P.line, "text-[17px]")} key={w}><div><Blocks blocks={s.content} /></div>{s.mark_type && <span className={P.lmk}>{s.mark_type}{s.mark_value}</span>}</div>)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </section>
      </div>
    </div>
  );
}

function TimeChart({ qs, times, items, perQ, maxQ, ans, big }: { qs: Question[]; times: number[]; items: { pace: number }[]; perQ: number[]; maxQ: number[]; ans: string[][]; big?: boolean }) {
  const n = qs.length, W = 480, H = 170, pad = 4, bw = (W - pad) / n;
  const max = Math.max(...items.map((x) => x.pace * 2), ...times, 60) * 1.05;
  const y = (v: number) => H - 18 - ((H - 28) * Math.min(v, max)) / max;
  const label = { fontSize: big ? 14 : 11, fontFamily: "Figtree, sans-serif", fontWeight: 700 } as const;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Seconds per question against exam pace">
      <line x1={pad} x2={W} y1={H - 18} y2={H - 18} stroke="#0a2a2c" strokeWidth={1.5} />
      {/* T4-28: not colour alone. Bars short of full marks are striped, blank bars are an outline, each bar has a text label */}
      <defs><pattern id="mmWrongHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#e07a5f" /><rect width="2.4" height="6" fill="#fffaf0" opacity=".75" /></pattern></defs>
      {qs.map((q, i) => {
        const blank = !(ans[i] ?? []).some((v) => v.trim()), k = blank ? "blank" : perQ[i] === maxQ[i] ? "full marks" : "not full marks";
        const v = Math.max(1, times[i] ?? 0), x = pad + i * bw;
        return (
          <g key={q.key}>
            <rect x={(x + 1).toFixed(1)} y={y(v).toFixed(1)} width={Math.max(2, bw - 2).toFixed(1)} height={(H - 18 - y(v)).toFixed(1)}
              fill={blank ? "#f1efe8" : k === "full marks" ? "#2fb5a5" : "url(#mmWrongHatch)"} stroke={blank ? "#8a9a97" : undefined} strokeWidth={blank ? 1 : undefined} strokeDasharray={blank ? "2 2" : undefined}>
              <title>{`Q${i + 1}: ${k}, ${Math.round(times[i] ?? 0)} s`}</title>
            </rect>
            <line x1={x} x2={x + bw} y1={y(items[i]!.pace)} y2={y(items[i]!.pace)} stroke="#c87a1e" strokeWidth={2.5} />
          </g>
        );
      })}
      <text x={pad} y={H - 3} fill="#4e6667" style={label}>Q1 (easy)</text>
      <text x={W} y={H - 3} textAnchor="end" fill="#4e6667" style={label}>Q{n} (hard)</text>
    </svg>
  );
}
