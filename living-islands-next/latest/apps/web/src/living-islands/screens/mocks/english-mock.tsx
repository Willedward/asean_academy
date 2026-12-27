"use client";

import { useEffect, useMemo, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import raw from "../../content/english-course.json";
import { passageOf, QUESTION_TYPE_NAME, type EnglishQuestion } from "../../lib/english-course";
import { clock } from "../gat/gat-state";
import { useDevice, useStill } from "../../lib/viewport";
import { cx, kb, useCompact, usePaper } from "../learn-ui";
import { QuizProgress } from "../../components/calm-app/calm-ui";
import { EnglishQuestionView } from "../english/english-question";
import { E, XICON } from "../english/english-ui";
import { answeredCount, emptyQState, markQuestion, scoreByType, type EnglishQState } from "../english/english-marking";
import { ENGLISH_MOCK_MINUTES, pickEnglishMock, scoreBySection } from "./english-mock-rules";
import { MOCK_FORMAT_NOTE, MOCK_RESULTS_NOTE } from "./mock-cards";
import { englishRun, sampleEnglishAnswer } from "../after-mock/after-mock-rules";
import { afterMockStore } from "../after-mock/after-mock-store";
import { MistakeTap } from "../review/mistake-tap";
import { LeaveAsk } from "../../preview/layer-shell";
import { mockResume, resumeLine } from "./mock-resume";

/* ------------------------------------------------------------------------------------------------
 * English Paper 1 mock (phase 18): 90 minutes, about 50 marks in sections A to E (english-mock-rules.ts).
 *   intro    sections, length, rules
 *   q        section tabs and a question map at the top, a countdown, one question (passage beside its parts);
 *            answers can change until you finish. Finish early or run out of time: both mark it.
 *   results  total, marks by section and by question type, every question to review (William's review mode:
 *            right answers and why each option fits or not)
 * Exam-style: no hints, no second go, no tutor, no chest-word links, marked at the end.
 * NEVER show the AI tutor or hints inside a mock (tutor-source.ts: "english-mock" is a NoTutorPlace).
 * ---------------------------------------------------------------------------------------------- */

type View = "intro" | "q" | "confirm" | "marking" | "results" | "review";

export interface EnglishMockProps {
  /** Demo: open on the results of a sample run. */
  sample?: boolean;
  stage: Stage;
  onClose: () => void;
  /** phase 43: the results open "After your mock" */
  onAction?: (target: string) => string | void;
}

const ALL = Object.values((raw as unknown as { questions: Record<string, EnglishQuestion> }).questions);
/** What "Save and leave" keeps (mock-resume.ts). */
type Saved = { st: Record<string, EnglishQState>; n: number; left: number };
const KEY = "english";

export function EnglishMock({ sample = false, stage, onClose, onAction }: EnglishMockProps) {
  /* phase 19: one column on phone and tablet (learn-ui PC): sections and the question map scroll sideways, the timer
   * stays in the top bar, Back / Next stay at the bottom, and the results stack */
  const P = usePaper(), compact = useCompact(), phone = useDevice() === "phone", still = useStill();
  const sections = useMemo(() => pickEnglishMock(ALL), []);
  const qs = useMemo(() => sections.flatMap((s) => s.questions), [sections]);
  const secOf = (i: number) => { let k = 0; for (const s of sections) { if (i < k + s.questions.length) return s; k += s.questions.length; } return sections.at(-1)!; };
  const firstOf = (key: string) => { let k = 0; for (const s of sections) { if (s.key === key) return k; k += s.questions.length; } return 0; };
  const totalParts = qs.reduce((a, q) => a + q.parts.length, 0);
  const limit = ENGLISH_MOCK_MINUTES * 60;
  const [init] = useState(() => {
    const saved = sample ? undefined : mockResume.get<Saved>(KEY);
    if (saved) return { view: "intro" as View, st: saved.st, left: saved.left, n: saved.n, resumed: true };
    if (!sample) return { view: "intro" as View, st: {} as Record<string, EnglishQState>, left: limit, n: 0, resumed: false };
    let c = 0;
    const st: Record<string, EnglishQState> = {};
    qs.forEach((q) => { st[q.stable_key] = { ...emptyQState(), answers: Object.fromEntries(q.parts.map((p) => [p.position, sampleEnglishAnswer(p, c++)])) }; });
    return { view: "results" as View, st, left: 7 * 60 + 12, n: 0, resumed: false };
  });
  const [view, setView] = useState<View>(init.view);
  const [n, setN] = useState(init.n);
  const [st, setSt] = useState<Record<string, EnglishQState>>(init.st);
  const [left, setLeft] = useState(init.left);
  const [timeUp, setTimeUp] = useState(false);
  /* glitch check 25 Dec: the X asks first while the paper is open, and Save and leave keeps the answers */
  const [ask, setAsk] = useState(false);
  const running = view === "q" || view === "confirm";
  const leave = () => (running ? setAsk(true) : onClose());
  const saveAndLeave = () => { mockResume.save(KEY, { st, n, left: Math.max(0, left) } satisfies Saved); onClose(); };
  useEffect(() => {
    if (!running || ask) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setAsk(true); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [running, ask]);
  const stOf = (q: EnglishQuestion) => st[q.stable_key] ?? emptyQState();
  const blanks = qs.reduce((a, q) => a + q.parts.length - answeredCount(q, stOf(q).answers), 0);
  const scores = qs.map((q) => markQuestion(q, stOf(q).answers));
  const right = scores.reduce((a, s) => a + s.right, 0);

  useEffect(() => {
    if (view !== "q") return;
    const id = window.setInterval(() => setLeft((l) => l - 1), 1000);
    return () => window.clearInterval(id);
  }, [view]);
  useEffect(() => { if (view === "q" && left <= 0) { setTimeUp(true); setView("marking"); } }, [left, view]);
  useEffect(() => {
    if (view !== "marking") return;
    mockResume.clear(KEY);
    const t = window.setTimeout(() => setView("results"), still ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [view]);

  const shell = (children: React.ReactNode, rows = "grid-rows-[80px_1fr]") => (
    <div className={P.root} data-ui="study" data-li-learn={compact || undefined}><div className={cx(P.q3, !compact && rows)} role="dialog" aria-modal="true" aria-label="English Paper 1 mock">{children}</div>
      {ask && <LeaveAsk text="Your answers are saved and the clock stops. Open English Paper 1 again to carry on." leave="Save and leave" onStay={() => setAsk(false)} onLeave={saveAndLeave} />}</div>
  );
  const buddy = (text: string) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood="calm" /></div><div className={P.say} role="status">{text}</div></div>
  );
  /* Calm islands: while answering, a thin bar (questions answered) with "4 of 11" */
  const topBar = (eye: string, extra?: React.ReactNode, prog?: { at: number; total: number; done: number }) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Leave the mock" onClick={leave}>{XICON}</button>
      <h1 className={P.topEye}>{eye}</h1>
      {prog ? <QuizProgress at={prog.at} total={prog.total} value={prog.done / Math.max(1, prog.total)} label={`Question ${prog.at} of ${prog.total}`} compact={compact} className={compact ? "order-last basis-full px-1" : "max-w-[360px] flex-1"} /> : !compact && <span className="flex-1" />}
      {prog && !compact && <span className="flex-1" />}
      {!compact && <span className={E.pill()}>English</span>}
      <span className={P.tpill}>Exam conditions · no hints</span>
      {extra}
    </div>
  );

  if (view === "intro") {
    return shell(<>
      {topBar("English Paper 1 mock")}
      <div className={P.body()}>
        {buddy("Ninety minutes. Read each passage before the questions.")}
        <div className={P.paper("intro")}>
          <h2 className={P.bigIntro}>Ready for English Paper 1?</h2>
          <div className={P.meta}><span className={E.pill()}>Full mock</span><span className={P.pill()}>Paper 1</span></div>
          <ul className={P.rules}>
            <li><b>{totalParts} marks in {sections.length} sections, {ENGLISH_MOCK_MINUTES} minutes.</b></li>
            {sections.map((s) => <li key={s.key}><b>Section {s.letter}: {s.title}</b> · {s.got} marks</li>)}
            <li><b>No hints and no second go.</b> Change any answer until you finish.</li>
            <li><b>Marked at the end.</b> Finish early, or it is marked when the time is up. That is about {Math.round(limit / totalParts)} seconds a mark; keep a good 25 minutes for the two reading passages.</li>
          </ul>
          <p className="m-0 text-[14px] text-[#4e6667]">The essay is a separate 30-minute checkpoint. {MOCK_FORMAT_NOTE}</p>
          {init.resumed && <p className="m-0 text-[15px] font-bold">{resumeLine(n, qs.length, clock(left))}</p>}
          <div className={P.trow}><button className={kb()} type="button" onClick={() => setView("q")}>{init.resumed ? "Resume the mock" : "Start the timer"}</button><button className={P.ghost} type="button" onClick={onClose}>Not now</button></div>
        </div>
      </div>
    </>);
  }

  if (view === "marking") {
    return shell(<>
      {topBar("English Paper 1 mock")}
      <div className={P.body()}>{buddy(timeUp ? "Time's up! Pens down." : "Marking...")}<div className={P.paper("center")}><h2 className={P.bigIntro}>{timeUp ? "Time's up. Marking your paper" : "Marking your paper"}</h2><div className={P.spin} aria-hidden /></div></div>
    </>);
  }

  if (view === "confirm") {
    return shell(<>
      {topBar("English Paper 1 mock")}
      <div className={P.body()}>
        {buddy("Some answers are still blank.")}
        <div className={P.paper("intro")}>
          <h2 className={P.bigIntro}>{blanks} answer{blanks === 1 ? " is" : "s are"} blank</h2>
          <p>{clock(left)} left. A blank gets no mark. Go back, or finish now.</p>
          <div className={P.trow}><button className={kb("g")} type="button" onClick={() => { const i = qs.findIndex((q) => answeredCount(q, stOf(q).answers) < q.parts.length); setN(i < 0 ? 0 : i); setView("q"); }}>Go to the first blank</button><button className={kb()} type="button" onClick={() => setView("marking")}>Finish anyway</button></div>
        </div>
      </div>
    </>);
  }

  const review = view === "review";
  if (view === "q" || review) {
    const q = qs[n]!, sec = secOf(n);
    const map = (
      <div className={compact ? "flex flex-none flex-col gap-1.5 border-b border-[#e4e1d8] bg-[#fffaf0] px-2 py-1.5" : "flex items-center gap-3 border-b border-[#e4e1d8] bg-[#fffaf0] px-9 py-2"}>
        <nav className={compact ? "flex gap-1.5 overflow-x-auto pb-0.5" : "flex gap-1.5"} aria-label="Sections">
          {sections.map((s) => (
            <button key={s.key} type="button" aria-current={s.key === sec.key || undefined} onClick={() => setN(firstOf(s.key))}
              className={cx("cursor-pointer rounded-full border px-3 py-1 text-[13px] font-extrabold", compact && "min-h-[44px] flex-none whitespace-nowrap", s.key === sec.key ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#e4e1d8] bg-white text-[#0f3d40] hover:border-[#1b7f88]")}>
              {s.letter} · {s.title}
            </button>
          ))}
        </nav>
        {!compact && <span className="flex-1" />}
        <nav className={compact ? "flex gap-1 overflow-x-auto px-1 py-1" : "flex gap-1"} aria-label="Question map">
          {qs.map((x, i) => {
            const a = answeredCount(x, stOf(x).answers), done = a === x.parts.length, sc = scores[i]!;
            return (
              <button key={x.stable_key} type="button" aria-label={`Question ${i + 1}`} aria-current={i === n || undefined} onClick={() => setN(i)}
                className={cx(compact ? "flex h-11 min-w-11 flex-none cursor-pointer items-center justify-center rounded-[0.625rem] border px-1 text-[14px] font-extrabold" : "flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-[0.5rem] border px-1 text-[12px] font-extrabold",
                  review ? (sc.right === sc.total ? "border-[#17796f] bg-[#e5f2ee] text-[#17796f]" : "border-[#e3a593] bg-[#fbeee9] text-[#9a3a24]")
                    : done ? "border-[#1b7f88] bg-[#e6f0ef] text-[#0f3d40]" : a ? "border-[#9cc7c9] bg-[#f3f8f7] text-[#0f3d40]" : "border-[#e4e1d8] bg-white text-[#4e6667]",
                  i === n && "[box-shadow:0_0_0_2px_#0f3d40]")}>{i + 1}</button>
            );
          })}
        </nav>
      </div>
    );
    const el = (
      <EnglishQuestionView key={`${q.stable_key}-${view}`} question={q} mode={review ? "review" : "exam"} number={n + 1} fit="fill"
        value={stOf(q)} onChange={(v) => setSt((all) => ({ ...all, [q.stable_key]: v }))} />
    );
    const area = compact
      ? passageOf(q)
        ? <div className={cx("min-h-0 flex-1 px-3 pb-3 pt-3", phone ? "overflow-y-auto" : "overflow-hidden")}><div className="mx-auto h-full max-w-[760px]">{el}</div></div>
        : <div className={P.body()}>{buddy(review ? "Tap any option to see why it fits or not." : `Section ${sec.letter}. Answer every part, then move on.`)}<div className={P.paper()}>{el}</div></div>
      : passageOf(q)
      ? <div className="min-h-0 overflow-hidden px-[34px] pb-3 pt-3">{el}</div>
      : <div className={cx(P.body(), "pb-2 pt-3")}>{buddy(review ? "Tap any option to see why it fits or not." : `Section ${sec.letter}. Answer every part, then move on.`)}<div className={cx(P.paper(), "pr-16 after:hidden")}>{el}</div></div>;
    return shell(<>
      {topBar(review ? `Answers · Q${n + 1} of ${qs.length}` : compact ? `Section ${sec.letter} · Q${n + 1} of ${qs.length}` : `English Paper 1 · Section ${sec.letter} · Q${n + 1} of ${qs.length}`,
        review ? null : <span role="timer" aria-label="Time left" className={cx("min-w-[80px] flex-none tabular-nums rounded-full border px-3 py-1.5 text-center text-[18px] font-extrabold", left <= 600 ? "border-[#e0b65c] bg-[#fdf0d5] text-[#6b4a10]" : "border-[#e4e1d8] bg-white")}>{clock(left)}</span>,
        review ? undefined : { at: n + 1, total: qs.length, done: ((totalParts - blanks) / Math.max(1, totalParts)) * qs.length })}
      {compact ? <>{map}{area}</> : <div className="grid min-h-0 grid-rows-[auto_1fr]">{map}{area}</div>}
      <div className={compact ? "flex flex-none flex-wrap items-center gap-2 border-t-2 border-[#f3ead6] bg-[#fffaf0] px-3 py-2" : "flex flex-wrap items-center gap-3 border-t-2 border-[#f3ead6] bg-[#fffaf0] px-9 py-3"}>
        {review && scores[n]!.right < scores[n]!.total && <MistakeTap key={q.stable_key} className="order-first basis-full" miss={{ key: q.stable_key, title: q.title, subject: "english", topic: QUESTION_TYPE_NAME[q.question_type], where: "English mock" }} />}
        <button className={kb("g", true)} type="button" disabled={n === 0} onClick={() => setN(n - 1)}>Back</button>
        <span className={compact ? "order-first min-w-0 basis-full text-[13px] leading-tight text-[#4e6667]" : "flex-1 text-[14px] text-[#4e6667]"}>{review ? `${scores[n]!.right} of ${scores[n]!.total} right on this question` : `${totalParts - blanks} of ${totalParts} answered · ${QUESTION_TYPE_NAME[q.question_type]}`}</span>
        {review
          ? <button className={kb("g", true)} type="button" onClick={() => setView("results")}>Back to results</button>
          : <button className={kb("g", true, compact ? "ml-auto" : undefined)} type="button" onClick={() => setView(blanks ? "confirm" : "marking")}>{compact ? "Finish" : "Finish and mark"}</button>}
        {n < qs.length - 1 && <button className={kb("", true)} type="button" onClick={() => setN(n + 1)}>Next</button>}
      </div>
    </>, "grid-rows-[80px_1fr_auto]");
  }

  /* ---------- results ---------- */
  const bySec = scoreBySection(sections, (q) => scores[qs.indexOf(q)]!.right);
  const byType = scoreByType(scores);
  const pct = totalParts ? Math.round((right / totalParts) * 100) : 0;
  const bar = (r: number, t: number) => <div className="h-1.5 overflow-hidden rounded-full bg-[#e4e1d8]"><i className="block h-full rounded-full bg-[#17796f]" style={{ width: `${t ? (r / t) * 100 : 0}%` }} /></div>;
  const H2 = "m-0 li-title font-ns text-[24px] font-bold";
  return shell(<>
    {topBar("English Paper 1 mock · results", <button className={kb("g", true)} type="button" onClick={onClose}>Done</button>)}
    <div className={compact ? "min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-3" : "min-h-0 overflow-y-auto px-[34px] pb-8 pt-5"}>
      <div className={compact ? "mx-auto flex max-w-[760px] flex-col gap-3" : "mx-auto flex max-w-[1080px] flex-col gap-5"}>
        <div className={compact ? "flex flex-wrap items-center gap-4 rounded-[20px] border-2 border-[#efe4cc] bg-white px-4 py-3" : "flex items-center gap-6 rounded-[20px] border-2 border-[#efe4cc] bg-white px-6 py-4"}>
          <div className={P.cpbig(pct >= 60)}><b className={P.cpbigNum}>{right}</b><span className={P.cpbigSub}>of {totalParts}</span></div>
          <div className={compact ? "flex min-w-[220px] flex-1 flex-col gap-1" : "flex flex-1 flex-col gap-1"}>
            <h2 className={P.bigSoft}>{pct}% on Paper 1</h2>
            <p className="m-0 text-[16px]">Time used {clock(limit - Math.max(0, left))} of {ENGLISH_MOCK_MINUTES} minutes. {blanks ? `${blanks} answer${blanks === 1 ? " was" : "s were"} blank.` : "Every answer filled in."}</p>
            {sample && <p className="m-0 text-[13px] text-[#4e6667]">Demo: a sample run, not your answers.</p>}
            <p className="m-0 text-[13px] font-bold text-[#4e6667]" role="note">{MOCK_RESULTS_NOTE}</p>
          </div>
          {/* audit F-010: the one main step on the results is gold */}
          <button className={kb(onAction && right < totalParts ? "g" : "", true)} type="button" onClick={() => { setN(0); setView("review"); }}>Review every answer</button>
          {onAction && right < totalParts && <button className={kb("", true)} type="button" onClick={() => { afterMockStore.finished(englishRun("English Paper 1", qs, (q) => stOf(q).answers, sample)); onAction("after-mock:english"); }}>Work on my mistakes</button>}
        </div>
        <div className={compact ? "flex flex-col gap-3" : "grid grid-cols-2 gap-5"}>
          <section className="flex flex-col gap-2 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="By section">
            <h2 className={H2}>By section</h2>
            <table className="w-full border-collapse text-[15px]"><tbody>
              {bySec.map((s) => (
                <tr key={s.key} className="border-t-2 border-dashed border-[#f3ead6]">
                  <td className="py-1.5">{s.letter} · {s.title}</td><td className="whitespace-nowrap py-1.5 text-right font-black">{s.right}/{s.total}</td>
                  <td className={cx(compact ? "w-[22%]" : "w-[130px]", "py-1.5 pl-3")}>{bar(s.right, s.total)}</td>
                  <td className="py-1.5 pl-2"><button className={P.ghost} type="button" aria-label={`See answers for section ${s.letter}, ${s.title}`} onClick={() => { setN(firstOf(s.key)); setView("review"); }}>See answers</button></td>
                </tr>
              ))}
            </tbody></table>
          </section>
          <section className="flex flex-col gap-2 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="By question type">
            <h2 className={H2}>By question type</h2>
            <p className="m-0 text-[13px] text-[#4e6667]">The lowest bar is the one to practise first.</p>
            <table className="w-full border-collapse text-[15px]"><tbody>
              {byType.map((t) => (
                <tr key={t.type} className="border-t-2 border-dashed border-[#f3ead6]">
                  <td className="py-1.5">{QUESTION_TYPE_NAME[t.type]}</td><td className="whitespace-nowrap py-1.5 text-right font-black">{t.right}/{t.total}</td>
                  <td className={cx(compact ? "w-[25%]" : "w-[150px]", "py-1.5 pl-3")}>{bar(t.right, t.total)}</td>
                </tr>
              ))}
            </tbody></table>
          </section>
        </div>
        <section className="flex flex-col gap-1 rounded-[20px] border-2 border-[#efe4cc] bg-white px-5 py-4" aria-label="Every question">
          <h2 className={H2}>Every question</h2>
          <ol className={P.rlist}>
            {qs.map((x, i) => (
              <li key={x.stable_key} className={compact ? "flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t-2 border-dashed border-[#f3ead6] py-2" : "flex items-center gap-3.5 border-t-2 border-dashed border-[#f3ead6] py-2"}>
                <span className="w-7 text-center li-title font-ns text-[18px] text-[#4e6667]">{i + 1}</span>
                <span className={compact ? "min-w-0 flex-1 basis-[60%] text-[15px]" : "flex-1 text-[16px]"}>{x.title} <em>· Section {secOf(i).letter} · {QUESTION_TYPE_NAME[x.question_type]}</em></span>
                <button className={P.ghost} type="button" aria-label={`See answers for question ${i + 1}, ${x.title}`} onClick={() => { setN(i); setView("review"); }}>See answers</button>
                <span className={P.rmk(scores[i]!.right === scores[i]!.total)}>{scores[i]!.right}/{scores[i]!.total}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  </>);
}
