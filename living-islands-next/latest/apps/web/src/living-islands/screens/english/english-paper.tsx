"use client";

import { planGate, usePlan } from "../../billing/plan-store";
import { TutorLockLabel } from "../../components/plan-lock";
import { useEffect, useMemo, useState } from "react";

import { type Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { englishQuestion, passageOf, QUESTION_TYPE_NAME, type EnglishQuestion } from "../../lib/english-course";
import { useDevice, useStill } from "../../lib/viewport";
import { cx, kb, useCompact, usePaper } from "../learn-ui";
import { ResultTiles, WeekIslands, useWeek } from "../../components/calm-app/calm-ui";
import { ChestWordsContext, previewChestWords } from "./chest-text";
import { EnglishQuestionView, type EnglishQuestionMode } from "./english-question";
import { E, XICON } from "./english-ui";
import { TutorPanel } from "../tutor-panel";
import { englishTutorSource, tutorAllowed } from "../tutor-source";
import {
  allAnswered, answeredCount, emptyQState, isDone, learnScore, markQuestion, needToPass, scoreByType,
  type EnglishQState, type QuestionScore, type TypeScore,
} from "./english-marking";

/* ------------------------------------------------------------------------------------------------
 * An English question paper, in the maths exam-paper look (screens/learn-ui.ts P), coral for English.
 *   practice    learn mode, one question at a time, Back / Next; Next opens once the question is checked.
 *               End card: score per question type, then Done.
 *   checkpoint  a protected form (William: after_form, no hints, no tutoring). Intro, then the questions with a
 *   check       question map to move around; Finish, a short marking pause, then the results: score, passed or
 *               not (checkpoint only; pass mark 80%, our assumption), score per type, and a review of every
 *               question with the right answers, explanations and rationales.
 * The paper keeps every answer, so Back and the map show what you gave.
 * In the app these runs come from William's English practice and assessment-form APIs.
 * ---------------------------------------------------------------------------------------------- */

export type EnglishPaperMode = "practice" | "checkpoint" | "check";

export interface EnglishPaperResult {
  mode: EnglishPaperMode;
  right: number;
  total: number;
  /** checkpoint: right >= 80% of total; null for practice and check */
  passed: boolean | null;
  byType: TypeScore[];
  questions: QuestionScore[];
}

export interface EnglishPaperProps {
  title: string;
  questionKeys: string[];
  mode: EnglishPaperMode;
  stage: Stage;
  onClose: () => void;
  /** From the last screen's Done button. */
  onFinish: (result: EnglishPaperResult) => void;
  onReport?: (questionKey: string) => void;
}

type View = "intro" | "q" | "confirm" | "marking" | "result" | "review" | "end";

export function EnglishPaper({ title, questionKeys, mode, stage, onClose, onFinish, onReport }: EnglishPaperProps) {
  const questions = useMemo(() => questionKeys.map(englishQuestion).filter((q): q is EnglishQuestion => !!q), [questionKeys]);
  const exam = mode !== "practice";
  const [view, setView] = useState<View>(exam ? "intro" : "q");
  /* phase 19: one column on phone and tablet (learn-ui PC): the question map scrolls sideways, a passage question
   * fills the width (tabs on a phone, side by side on a tablet), the footer stays at the bottom */
  const P = usePaper(), compact = useCompact(), device = useDevice(), still = useStill();
  const week = useWeek(true); /* Calm islands: the week row on the end card */
  const [n, setN] = useState(0);
  const [st, setSt] = useState<Record<string, EnglishQState>>({});
  const [tutorOpen, setTutorOpen] = useState(false);
  const free = usePlan().kind === "free"; /* phase 21: the AI tutor is locked on the free plan */
  /* the AI tutor only in skill practice: a checkpoint or check is a protected form (no hints, no tutoring) */
  const place = mode === "practice" ? "english-practice" as const : mode === "checkpoint" ? "english-checkpoint" as const : "english-check" as const;
  const tutorOk = tutorAllowed(place);
  const N = questions.length;
  const q = questions[n];
  const stOf = (x: EnglishQuestion) => st[x.stable_key] ?? emptyQState();
  const totalParts = questions.reduce((a, x) => a + x.parts.length, 0);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => {
    if (view !== "marking") return;
    const t = window.setTimeout(() => setView("result"), still ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [view]);

  const scores: QuestionScore[] = questions.map((x) => (exam ? markQuestion(x, stOf(x).answers) : learnScore(x, stOf(x))));
  const right = scores.reduce((a, s) => a + s.right, 0), total = scores.reduce((a, s) => a + s.total, 0);
  const need = needToPass(total);
  const passed = mode === "checkpoint" ? right >= need : null;
  const result: EnglishPaperResult = { mode, right, total, passed, byType: scoreByType(scores), questions: scores };
  const pct = total ? Math.round((right / total) * 100) : 0;
  const blanks = questions.reduce((a, x) => a + x.parts.length - answeredCount(x, stOf(x).answers), 0);
  const label = mode === "checkpoint" ? "Checkpoint" : mode === "check" ? "Check" : "Skill practice";

  /* ---------- pieces ---------- */
  const qState = (i: number): "on" | "part" | "" => {
    const x = questions[i]!;
    if (view === "review" || view === "result") return scores[i]!.right === scores[i]!.total ? "on" : "part";
    if (!exam) return isDone(x, st[x.stable_key]) ? "on" : "";
    return allAnswered(x, stOf(x).answers) ? "on" : answeredCount(x, stOf(x).answers) ? "part" : "";
  };
  const mapCls = (i: number) => {
    const s = qState(i), now = i === n && (view === "q" || view === "review");
    const review = view === "review" || view === "result";
    return cx(compact ? "flex h-11 min-w-11 flex-none" : "flex h-9 min-w-9", "cursor-pointer items-center justify-center rounded-[10px] border-2 px-1.5 text-[13px] font-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
      review ? (s === "on" ? "border-[#1f9d6b] bg-[#e1f5ec] text-[#0e6b47]" : "border-[#e8a08c] bg-[#fff1ea] text-[#8a3418]")
        : s === "on" ? "border-[#b5462d] bg-[#b5462d] text-white" : s === "part" ? "border-[#e07a5f] bg-[#fdeee9] text-[#8f3b23]" : "border-[#e2d5b8] bg-white text-[#4e6667]",
      now && "shadow-[0_0_0_3px_#0f3d40]");
  };
  const top = (eye: string, map: boolean) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label={exam ? "Save and leave" : "Leave practice"} onClick={onClose}>{XICON}</button>
      <h1 className={P.topEye}>{eye}</h1>
      {map && N > 0 ? (
        <nav className={compact ? "order-last flex w-full basis-full items-center gap-1.5 overflow-x-auto px-1 py-1" : "flex min-w-0 flex-1 flex-wrap items-center gap-1.5"} aria-label="Question map">
          {questions.map((x, i) => (
            <button key={x.stable_key} type="button" className={mapCls(i)} aria-current={i === n || undefined} aria-label={`Question ${i + 1}`}
              disabled={!exam && view === "q" && i > n && !isDone(questions[i - 1]!, st[questions[i - 1]!.stable_key])}
              onClick={() => setN(i)}>{i + 1}</button>
          ))}
        </nav>
      ) : (
        <div className={P.dots} style={{ gridTemplateColumns: `repeat(${Math.max(N, 1)},1fr)` }} aria-hidden>
          {questions.map((_, i) => <i key={i} className={P.dot(qState(i) === "on" ? "on" : i === n ? "now" : "")} />)}
        </div>
      )}
      {!map && N > 0 && view === "q" && <span className={P.count} aria-label={`Question ${n + 1} of ${N}`}>{n + 1} of {N}</span>}
      {!compact && <span className={E.pill()}>English</span>}
      {exam && <span className={P.tpill}>Exam-style · no hints in a {label.toLowerCase()}</span>}
      {!exam && <span className={P.tpill}>Hints on · a second go if you miss</span>}
      {tutorOk && view === "q" && <button className={P.ask} type="button" aria-pressed={tutorOpen} onClick={() => { if (planGate("tutor")) return; setTutorOpen((o) => !o); }}>{free ? <TutorLockLabel /> : "AI tutor"}</button>}
    </div>
  );
  const buddy = (text: string, happy = false) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood={happy ? "happy" : "calm"} /></div><div className={P.say} role="status">{text}</div></div>
  );
  const shell = (children: React.ReactNode, rows = "grid-rows-[80px_1fr]") => (
    <div className={P.root} data-ui="study" data-li-learn={compact || undefined}><div className={cx(P.q3, !compact && rows)} role="dialog" aria-modal="true" aria-label={title}>{children}</div></div>
  );
  /** one question, in a sheet beside the hornbill, or full width when it has a passage */
  const questionArea = (x: EnglishQuestion, i: number, qmode: EnglishQuestionMode, say: string, happy = false) => {
    const el = (
      <ChestWordsContext.Provider value={mode === "practice" ? previewChestWords() : null}>
        <EnglishQuestionView key={`${x.stable_key}-${qmode}`} question={x} mode={qmode} number={exam ? i + 1 : undefined} fit="fill" onReport={onReport}
          value={stOf(x)} onChange={(v) => setSt((all) => ({ ...all, [x.stable_key]: v }))} retry={mode === "practice"} />
      </ChestWordsContext.Provider>
    );
    const tutor = tutorOk && tutorAllowed(place) && tutorOpen && qmode === "learn"
      ? <TutorPanel key={x.stable_key} place={place} stage={stage} src={englishTutorSource(x, stOf(x))} onClose={() => setTutorOpen(false)} />
      : null;
    if (compact) {
      /* phone and tablet: the tutor is a bottom sheet over the paper (TutorPanel), so it just follows the question */
      /* 25 Dec look check (LESA-12): the sticky answer tray (Check, Hint) sits at the bottom of the scroll area on phone;
       * scroll padding the height of the tray keeps a focused gap or answer row from hiding under it */
      if (passageOf(x)) return <>{<div className={cx("min-h-0 flex-1 px-3 pb-3 pt-3 scroll-pb-[96px]", device === "phone" ? "overflow-y-auto" : "overflow-hidden")}><div className="mx-auto h-full max-w-[760px]">{el}</div></div>}{tutor}</>;
      return <div className={P.body()}>{buddy(say, happy)}<div className={cx(P.paper(), "scroll-pb-[96px]")}>{el}</div>{tutor}</div>;
    }
    if (passageOf(x)) {
      return tutor
        ? <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_480px] gap-[22px] overflow-hidden px-[34px] pb-3 pt-4"><div className="min-h-0 overflow-hidden">{el}</div>{tutor}</div>
        : <div className="min-h-0 overflow-hidden px-[34px] pb-3 pt-4">{el}</div>;
    }
    return tutor
      ? <div className={cx(P.body(true), "pb-2")}><div className={cx(P.paper(), "pr-10 after:hidden")}>{el}</div>{tutor}</div>
      : <div className={cx(P.body(), "pb-2")}>{buddy(say, happy)}<div className={cx(P.paper(), "pr-16 after:hidden")}>{el}</div></div>;
  };
  const foot = (left: React.ReactNode, mid: React.ReactNode, right: React.ReactNode) => (
    <div className={compact ? "flex flex-none items-center gap-2 border-t-2 border-[#f3ead6] bg-[#fffaf0] px-3 py-2" : "flex items-center gap-3 border-t-2 border-[#f3ead6] bg-[#fffaf0] px-9 py-3"}>
      {left}<span className={compact ? "min-w-0 flex-1 text-[13px] leading-tight text-[#4e6667]" : "flex-1 text-[14px] text-[#4e6667]"}>{mid}</span>{right}
    </div>
  );
  const typeTable = (
    <table className="w-full max-w-[640px] border-collapse text-[15px]">
      <thead><tr className="text-left text-[12px] uppercase tracking-[.06em] text-[#4e6667]"><th className="py-1.5 font-black">Question type</th><th className="py-1.5 text-right font-black">Right</th><th className={cx(compact ? "w-[30%]" : "w-[160px]", "py-1.5 pl-4 font-black")}><span className="sr-only">Bar</span></th></tr></thead>
      <tbody>
        {result.byType.map((t) => (
          <tr key={t.type} className="border-t-2 border-dashed border-[#f3ead6]">
            <td className="py-1">{QUESTION_TYPE_NAME[t.type]}</td>
            <td className="py-1 text-right font-black">{t.right} / {t.total}</td>
            <td className="py-1 pl-4"><div className="h-2.5 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#e07a5f]" style={{ width: `${t.total ? (t.right / t.total) * 100 : 0}%` }} /></div></td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (!N) {
    return shell(<>
      {top(label, false)}
      <div className={P.body()}>{buddy("Nothing here yet.")}<div className={P.paper("intro")}><h2 className={P.bigIntro}>No questions yet</h2><p>This {label.toLowerCase()} has no questions in the course content yet.</p><div className={P.trow}><button className={kb()} type="button" onClick={onClose}>Back to the harbour</button></div></div></div>
    </>);
  }

  /* ---------- exam intro ---------- */
  if (view === "intro") {
    return shell(<>
      {top(label, false)}
      <div className={P.body()}>
        {buddy(mode === "checkpoint" ? "The last step in this module. Take your time." : "This shows where you are. Do your best on your own.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}><span className={E.pill()}>{title}</span></div>
          <h2 className={P.bigIntro}>{mode === "checkpoint" ? "Ready for the checkpoint?" : "Ready for the check?"}</h2>
          <ul className={P.rules}>
            <li><b>{N} question{N === 1 ? "" : "s"}</b>, {totalParts} answer{totalParts === 1 ? "" : "s"} in all{questions.some((x) => passageOf(x)) ? ", some with a passage to read first" : ""}.</li>
            <li><b>No hints</b> and no help. Answer on your own.</li>
            <li><b>Results at the end</b>, not after each answer. You can change answers until you finish.</li>
            {mode === "checkpoint" && <li><b>Pass with {need} of {totalParts}</b> (80%).</li>}
            <li>No timer. You can leave and come back.</li>
          </ul>
          {/* the 80% pass mark is our assumption, to confirm with William (QA T4-05: listed in the Demo menu's reviewer notes) */}
          <div className={P.trow}><button className={kb()} type="button" onClick={() => { setN(0); setView("q"); }}>Start</button><button className={P.ghost} type="button" onClick={onClose}>Not now</button></div>
        </div>
      </div>
    </>);
  }

  /* ---------- answering ---------- */
  if (view === "q" && q) {
    const done = isDone(q, st[q.stable_key]), last = n === N - 1;
    const say = exam ? (last ? "Last one. Check your answers, then finish." : "Read it all first. You can come back to any question.")
      : done ? (learnScore(q, stOf(q)).right === q.parts.length ? "All right! On to the next one." : "Read the feedback, then carry on.") : "Read the whole thing before you answer.";
    return shell(<>
      {top(`${label} · Q${n + 1} of ${N}`, exam)}
      {questionArea(q, n, exam ? "exam" : "learn", say, !exam && done)}
      {foot(
        <button className={kb("g", true)} type="button" disabled={n === 0} onClick={() => setN(n - 1)}>Back</button>,
        exam ? `${answeredCount(q, stOf(q).answers)} of ${q.parts.length} answered here · ${totalParts - blanks} of ${totalParts} in all` : done ? "Checked." : "Check your answer to go on.",
        exam
          ? last ? <button className={kb("", true)} type="button" onClick={() => setView(blanks ? "confirm" : "marking")}>Finish</button>
            : <button className={kb("", true)} type="button" onClick={() => setN(n + 1)}>Next</button>
          : <button className={kb("", true)} type="button" disabled={!done} onClick={() => (last ? setView("end") : setN(n + 1))}>{last ? "See your score" : "Next question"}</button>,
      )}
    </>, "grid-rows-[80px_1fr_auto]");
  }

  if (view === "confirm") {
    return shell(<>
      {top(label, true)}
      <div className={P.body()}>
        {buddy("Some answers are still blank.")}
        <div className={P.paper("intro")}>
          <h2 className={P.bigIntro}>{blanks} answer{blanks === 1 ? " is" : "s are"} blank</h2>
          <p>A blank answer gets no mark. Go back with the map at the top, or finish now.</p>
          <div className={P.trow}><button className={kb("g")} type="button" onClick={() => setView("q")}>Go back</button><button className={kb()} type="button" onClick={() => setView("marking")}>Finish anyway</button></div>
        </div>
      </div>
    </>);
  }

  if (view === "marking") {
    return shell(<>
      {top(label, false)}
      <div className={P.body()}>{buddy("Marking...")}<div className={P.paper("center")}><h2 className={P.bigIntro}>Marking your {label.toLowerCase()}</h2><p>Every answer is checked the same way as in practice.</p><div className={P.spin} aria-hidden /></div></div>
    </>);
  }

  /* ---------- practice end card ---------- */
  if (view === "end") {
    return shell(<>
      {top("Paper score", false)}
      <div className={P.body()}>
        {buddy(right === total ? "Full marks on the whole paper!" : "Every mark here is one you earned yourself.", true)}
        <div className={P.paper("score")}>
          <div className={P.meta}><span className={E.pill()}>{title}</span></div>
          <h2 className={P.big}>{right} / {total} right</h2>
          <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
            { label: "Questions", value: String(N), note: `${right} of ${total} parts right` },
            { label: "Accuracy", value: `${pct}%` },
            { label: "Parts", value: String(total) },
          ]} />
          <WeekIslands days={week} compact={compact} />
          <p>Marked the first time you checked each answer. The ones you missed come back in your review.</p>
          {typeTable}
          <ol className={P.rlist}>
            {questions.map((x, i) => <li key={x.stable_key} className={P.rli}><span className={P.rn}>{i + 1}</span><span className={P.rt}>{x.title} <em>· {QUESTION_TYPE_NAME[x.question_type]}</em></span><span className={P.rm(!scores[i]!.right)}>{scores[i]!.right} / {scores[i]!.total}</span></li>)}
          </ol>
          <div className={P.trow}><button className={kb()} type="button" onClick={() => onFinish(result)}>Done</button><button className={kb("g")} type="button" onClick={() => { setN(0); setView("q"); }}>Look back</button></div>
        </div>
      </div>
    </>);
  }

  /* ---------- exam review ---------- */
  if (view === "review" && q) {
    const sc = scores[n]!;
    return shell(<>
      {top(`Answers · Q${n + 1} of ${N}`, true)}
      {questionArea(q, n, "review", sc.right === sc.total ? "All right on this one." : "Tap any option to see why it fits or not.", sc.right === sc.total)}
      {foot(
        <button className={kb("g", true)} type="button" onClick={() => (n === 0 ? setView("result") : setN(n - 1))}>{n === 0 ? "Results" : "Back"}</button>,
        `${sc.right} of ${sc.total} right on this question`,
        n < N - 1 ? <button className={kb("", true)} type="button" onClick={() => setN(n + 1)}>Next</button> : <button className={kb("", true)} type="button" onClick={() => setView("result")}>Back to results</button>,
      )}
    </>, "grid-rows-[80px_1fr_auto]");
  }

  /* ---------- exam result ---------- */
  const ok = passed !== false;
  return shell(<>
    {top(mode === "checkpoint" ? (passed ? "Checkpoint passed" : "Checkpoint result") : "Check result", false)}
    <div className={P.body()}>
      {buddy(passed ? "You did it! This module is done." : passed === false ? "So close. Read the answers, then try the other form." : "Now you know where to start.", ok)}
      <div className={P.paper("score")}>
        <div className={P.meta}><span className={E.pill()}>{title}</span></div>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className={passed ? P.big : P.bigSoft}>{passed ? "Passed" : passed === false ? "Not passed yet" : "Your result"}</h2>
            <p>{mode === "checkpoint"
              ? passed ? `You needed ${need} of ${total}.${right < total ? " The ones you missed come back in your review." : ""}` : `You need ${need} of ${total}. The next try uses the other form, with new questions.`
              : "This shows which kinds of question to work on first."}</p>
            {mode === "checkpoint" && <p className={E.small}>Pass mark: 80%.</p>}
          </div>
          {/* Calm islands: result tiles in place of the big score circle */}
          <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
            { label: "Right", value: String(right), unit: `of ${total}` },
            { label: "Accuracy", value: `${pct}%` },
            mode === "checkpoint" ? { label: "Pass mark", value: String(need), unit: `of ${total}` } : { label: "Questions", value: String(N) },
          ]} />
          <WeekIslands days={week} compact={compact} />
        </div>
        {typeTable}
        <ol className={P.rlist}>
          {questions.map((x, i) => (
            <li key={x.stable_key} className={P.rli}>
              <span className={P.rn}>{i + 1}</span>
              <span className={P.rt}>{x.title} <em>· {QUESTION_TYPE_NAME[x.question_type]}</em></span>
              <button className={P.ghost} type="button" aria-label={`See answers for question ${i + 1}, ${x.title}`} onClick={() => { setN(i); setView("review"); }}>See answers</button>
              <span className={P.rmk(scores[i]!.right === scores[i]!.total)}>{scores[i]!.right}/{scores[i]!.total}</span>
            </li>
          ))}
        </ol>
        <div className={P.trow}>
          <button className={kb()} type="button" onClick={() => onFinish(result)}>{passed ? "Celebrate and sail on" : "Done"}</button>
          <button className={kb("g")} type="button" onClick={() => { setN(0); setView("review"); }}>Review every answer</button>
        </div>
      </div>
    </div>
  </>);
}
