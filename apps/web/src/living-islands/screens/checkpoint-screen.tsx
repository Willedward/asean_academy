"use client";

import { useEffect, useEffectEvent } from "react";

import { type Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { HornbillPortrait } from "../components/hornbills";
import { MathsKeys, acceptsExact, insertAtCaret } from "../components/maths-keys";
import type { Question, QuestionPart } from "../content/types";
import { checkAnswer, readsAs } from "../lib/answer-check";
import { CompactLayer } from "./compact-layer";
import { cx, kb, useCompact, usePaper } from "./learn-ui";
import { ResultTiles, WeekIslands, pctOf, useWeek } from "../components/calm-app/calm-ui";
import { useStill } from "../lib/viewport";
import type { MathsIsland } from "../types";

/* ------------------------------------------------------------------------------------------------
 * The checkpoint test (prototype v25.28: openCheckpoint, cpRender, cpFinish), in the exam-paper look.
 *   intro    the rules: N questions from the whole island, one try each, no hints, results at the end, pass with 70%
 *   q        one question at a time; "Lock in answer" (can't change it after)
 *   marking  a short "Marking your checkpoint" pause
 *   result   score ring, passed / not passed yet, a row per question with the lesson it came from;
 *            passed: "Celebrate and sail on"; not passed (U-03): one gold "Practise lesson N first", a secondary "Retake the checkpoint"
 *            with its helper line, then the text links "See my answers" and "Back to Island N"
 *   answers  every question with your answer, the correct answer and the worked solution
 * Leaving keeps your answers (the run lives in the parent), so the island card says "Resume checkpoint".
 * T2-03 / T2-04: when marking finishes, onResult reports the score, the missed questions (with their lesson) and the
 * share right per lesson, so the shell can add the misses to Try again (spaced-ladder logMisses) and the result to the
 * skill meter (mastery logCheckpoint). It fires once per attempt, pass or not.
 * T3-03: "mastered" is only the 5-level meter's top level, so a pass says the island is passed and every lesson is
 * at least Learned (mastery.ts: a passed checkpoint puts a lesson at level 3, shown as Learned).
 * Level 2 has no checkpoint questions yet: "Pass it for the demo".
 * Phase 35: study layer (data-ui="study"); in Focus usePaper() hides the hornbill and keeps the coach line. A pass
 * still opens the full "Island mastered" card in both looks (it is one of the big moments).
 * ---------------------------------------------------------------------------------------------- */

/* the run and the marking live in checkpoint-rules.ts (audit F-08), shared with the map's Demo checkpoint */
import { markCheckpoint, needToPass, newRun, type CheckpointRun } from "./checkpoint-rules";
import { checkpointResult, type CheckpointResult } from "./review/session-results";
import { CheckIcon, CrossIcon } from "../components/icons";
export { needToPass, newRun, type CheckpointRun };
const maxOf = (p: QuestionPart) => p.marks ?? (p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0);
const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;

export type { CheckpointResult };

export interface CheckpointScreenProps {
  island: MathsIsland;
  /** null = no questions written yet (Level 2). */
  questions: Question[] | null;
  lessonFor: (q: Question) => number;
  run: CheckpointRun;
  setRun: (r: CheckpointRun) => void;
  stage: Stage;
  onClose: () => void;
  /** Passed: show the celebration, then sail on. */
  onPassed: (score: { got: number; total: number }) => void;
  onRetry: () => void;
  onReviewLesson: (k: number) => void;
  /** Marking finished (pass or not): the score, misses and per-lesson shares. Once per attempt. */
  onResult?: (r: CheckpointResult) => void;
}

export function CheckpointScreen({ island, questions, lessonFor, run, setRun, stage, onClose, onPassed, onRetry, onReviewLesson, onResult }: CheckpointScreenProps) {
  /* phase 19: one column on phone and tablet (learn-ui PC), drawn over the app instead of inside the map stage */
  const P = usePaper(), still = useStill(), compact = useCompact();
  const week = useWeek(true); /* Calm islands: this week's islands on the result */
  const head = <span className={P.pill()}>{island.code} checkpoint · {island.title}</span>;
  const qs = questions ?? [], n = qs.length, need = needToPass(n);

  /* marking takes a moment, then the result */
  const finishMarking = useEffectEvent(() => {
    setRun({ ...run, stage: "result" });
    if (run.result && qs.length) onResult?.(checkpointResult(island, qs, run.result.right, run.attempt, lessonFor));
  });
  useEffect(() => {
    if (run.stage !== "marking") return;
    const t = window.setTimeout(finishMarking, still ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [run, still]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => { if (run.stage === "q") (document.getElementById("cpAns0") as HTMLInputElement | null)?.focus({ preventScroll: true }); }, [run.stage, run.n]);

  /* `dots` false on the result and answers: right/wrong dots there read like a progress bar run backwards
   * (critique 8 Nov 2026), so the score is shown in words and numbers instead */
  const top = (label: string, cur: number, done: boolean[], pill?: string, dots = true) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Save and leave" onClick={onClose}>{XICON}</button>
      <span className={P.topEye}>{label}</span>
      {n && dots ? <div className={P.dots} style={{ gridTemplateColumns: `repeat(${n},1fr)` }} aria-hidden>{qs.map((_, i) => <i key={i} className={P.dot(done[i] ? "on" : i === cur ? "now" : "")} />)}</div> : <div style={{ flex: 1 }} />}
      {n && dots && cur >= 0 ? <span className={P.count} aria-label={`Question ${cur + 1} of ${n}`}>{cur + 1} of {n}</span> : null}
      {pill && <span className={P.tpill}>{pill}</span>}
    </div>
  );
  const buddy = (text: string, happy = false) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood={happy ? "happy" : "calm"} /></div><div className={P.say} role="status">{text}</div></div>
  );
  const shell = (children: React.ReactNode) => (
    <CompactLayer><div className={P.root} data-ui="study"><div className={P.q3} role="dialog" aria-modal="true" aria-label="Checkpoint">{children}</div></div></CompactLayer>
  );

  if (!questions) {
    return shell(<>
      {top("Checkpoint", -1, [])}
      <div className={P.body()}>
        {buddy("Level 2 is still being written.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <h2 className={P.bigIntro}>Level 2 checkpoints are coming</h2>
          <p>The repo has no Level 2 checkpoint questions yet, so this island can&apos;t be tested. In the prototype you can pass it to keep sailing.</p>
          <div className={P.trow}><button className={kb()} type="button" onClick={() => onPassed({ got: 8, total: 8 })}>Pass it for the demo</button><button className={P.ghost} type="button" onClick={onClose}>Not now</button></div>
        </div>
      </div>
    </>);
  }

  if (run.stage === "intro") {
    const again = run.attempt > 0;
    return shell(<>
      {top("Checkpoint", -1, [])}
      <div className={P.body()}>
        {buddy(again ? "New questions this time. You've got this." : "The last step on this island. Take your time.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <h2 className={P.bigIntro}>{again ? "Ready to retake the checkpoint?" : "Ready for the checkpoint?"}</h2>
          <ul className={P.rules}>
            <li><b>{n} questions</b> from all {island.lessons.length} lessons on this island{again ? ", different from last time" : ""}</li>
            <li><b>One try</b> per question. No hints.</li>
            <li><b>Results at the end</b>, not after each question.</li>
            <li><b>Pass with {need} of {n}</b>. Every lesson on the island is then at least Learned, and you sail on.</li>
            <li>Not this time? Your skill meters stay where they are, and you can retake it with new questions.</li>
            <li>No timer. You can leave and come back; your answers are saved.</li>
          </ul>
          <div className={P.trow}><button className={kb()} type="button" onClick={() => setRun({ ...run, stage: "q", n: 0 })}>{again ? "Start again" : "Start checkpoint"}</button><button className={P.ghost} type="button" onClick={onClose}>Not now</button></div>
        </div>
      </div>
    </>);
  }

  if (run.stage === "q") {
    const q = qs[run.n]!, vals = run.ans[run.n]!, last = run.n === n - 1;
    const setVal = (k: number, v: string) => setRun({ ...run, msg: undefined, ans: run.ans.map((a, i) => (i === run.n ? a.map((x, j) => (j === k ? v : x)) : a)) });
    const lock = () => {
      if (vals.some((v) => !v.trim())) return setRun({ ...run, msg: "Type an answer first. If you're not sure, give it your best try." });
      const locked = run.locked.map((l, i) => l || i === run.n);
      if (!last) return setRun({ ...run, locked, n: run.n + 1, msg: undefined });
      setRun({ ...run, locked, msg: undefined, stage: "marking", result: markCheckpoint(qs, run.ans) });
    };
    return shell(<>
      {top(`Checkpoint · Q${run.n + 1} of ${n}`, run.n, run.locked, "No hints in a checkpoint")}
      <div className={P.body()}>
        {buddy(last ? "Last one! Check it before you lock it in." : "One try each. Check your working, then lock it in.")}
        <div className={P.paper()}>
          <div className={P.meta}>
            {head}
            <span className={P.pill(q.calc)}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
            <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
          </div>
          {q.stem.length > 0 && <div className={P.stem}><Blocks blocks={q.stem} /></div>}
          {q.parts.map((p, k) => (
            <div className={P.part} key={`${run.n}-${k}`}>
              <span className={P.lab}>{p.label ? `(${p.label})` : String(run.n + 1)}</span>
              <span className={P.mk}>[{maxOf(p)}]</span>
              <div className={P.ptext}><Blocks blocks={p.prompt} /></div>
              <div className={P.arow}>
                <input className={P.ans()} id={`cpAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} placeholder="Your answer" autoComplete="off" spellCheck={false}
                  value={vals[k] ?? ""} onChange={(e) => setVal(k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); lock(); } }} />
              </div>
              <MathsKeys exact={acceptsExact(p.response)} onKey={(key) => { const el = document.getElementById(`cpAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} />
              {vals[k] && readsAs(vals[k]!) !== vals[k] && <div className={P.reads} dangerouslySetInnerHTML={{ __html: readsAs(vals[k]!) }} />}
            </div>
          ))}
          {run.msg && <div className={P.msg("no")}>{run.msg}</div>}
          <div className={cx(P.trow, "mt-1", P.bar)}><button className={kb()} type="button" onClick={lock}>{last ? "Lock in and finish" : "Lock in answer"}</button><span>You can&apos;t change it after this.</span></div>
        </div>
      </div>
    </>);
  }

  if (run.stage === "marking") {
    return shell(<>
      {top("Checkpoint", -1, run.locked)}
      <div className={P.body()}>
        {buddy("Marking...")}
        <div className={P.paper("center")}><h2 className={P.bigIntro}>Marking your checkpoint</h2><p>Every answer goes through the same answer checker as practice.</p><div className={P.spin} aria-hidden /></div>
      </div>
    </>);
  }

  const r = run.result!;
  if (run.stage === "answers") {
    return shell(<>
      {top("Checkpoint answers", -1, [], undefined, false)}
      <div className={P.body()}>
        {buddy("Read the working for the ones you missed. They come back in your Review list.")}
        <div className={P.paper()}>
          <div className={P.meta}>{head}</div>
          {qs.map((q, k) => {
            const vals = run.ans[k]!, ok = r.right[k];
            return (
              <div className={P.arev} key={q.key}>
                <div className={P.arhead}><span className={P.rn}>{k + 1}</span><b className={P.arTitle}>{q.title}</b><span className={P.rmk(!!ok)}>{ok ? "Right" : "Not right"}</span></div>
                {q.stem.length > 0 && <div className={P.ptext}><Blocks blocks={q.stem} /></div>}
                {q.parts.map((p, j) => (
                  <div key={j} className="flex flex-col gap-2">
                    <div className={P.ptext}>{p.label && <b>({p.label}) </b>}<Blocks blocks={p.prompt} /></div>
                    <div className={P.arline}>
                      <span>Your answer</span>
                      <b className={P.arAns(checkAnswer(p.response, vals[j] ?? ""))} dangerouslySetInnerHTML={{ __html: vals[j] ? readsAs(vals[j]!) : "No answer" }} />
                      <span>Correct answer</span>
                      <b className={P.arAns(true)}><Blocks blocks={[{ type: "inline_math", latex: String(p.response.canonical_latex ?? p.response.canonical_answer ?? p.response.canonical_expression ?? "") }]} /></b>
                    </div>
                    {(p.solution ?? []).length > 0 && (
                      <div className={P.work}><span>Worked solution</span>
                        {p.solution!.map((s, w) => <div className={P.line} key={w}><div><Blocks blocks={s.content} /></div>{s.mark_type && <span className={P.lmk}>{s.mark_type}{s.mark_value}</span>}</div>)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
          <div className={P.trow}><button className={kb()} type="button" onClick={() => (r.pass && island.state === "done" ? onClose() : setRun({ ...run, stage: "result" }))}>{r.pass && island.state === "done" ? "Back to the island" : "Back to results"}</button></div>
        </div>
      </div>
    </>);
  }

  /* result */
  let weak = -1;
  qs.forEach((q, k) => { if (!r.right[k] && weak < 0) weak = lessonFor(q); });
  return shell(<>
    {top(r.pass ? "Checkpoint passed" : "Checkpoint result", -1, [], undefined, false)}
    <div className={P.body()}>
      {buddy(r.pass ? `You did it! ${island.title} is passed.` : "So close. Let's look at what to practise, then retake it.", r.pass)}
      <div className={P.paper("score")}>
        <div className={P.meta}>{head}</div>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className={r.pass ? P.big : P.bigSoft}>{r.pass ? "Passed" : "Not passed yet"}</h2>
            <p>{r.pass
              ? `You needed ${need} of ${n}. Island passed: every lesson here is now at least Learned on the skill meter.${r.got < n ? " The ones you missed go into your Review list." : ""}`
              : `You need ${need} of ${n}. Your skill meters stay where they are. The ones you missed go into your Review list, and the next try uses new questions.`}</p>
          </div>
          {/* Calm islands: result tiles and the week row in place of the big score circle */}
          <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
            { label: "Right", value: `${r.got} / ${n}` },
            { label: "Accuracy", value: pctOf(r.got, n) },
            { label: "Pass mark", value: `${need} / ${n}` },
          ]} />
          <WeekIslands days={week} compact={compact} />
        </div>
        <div className={P.trow}>
          {r.pass
            ? <button className={kb()} type="button" onClick={() => onPassed({ got: r.got, total: n })}>Celebrate and sail on</button>
            : <>
                {weak > -1 && <button className={kb()} type="button" onClick={() => onReviewLesson(weak)}>Practise lesson {weak + 1} first</button>}
                <span className="flex flex-col items-start gap-1">
                  <button className={kb(weak > -1 ? "g" : "")} type="button" onClick={onRetry} aria-describedby="cpRetakeNote">Retake the checkpoint</button>
                  <span id="cpRetakeNote" className="text-[13px] font-bold text-[#4e6667]">New questions. You need {need} of {n}.</span>
                </span>
              </>}
          {r.pass && <button className={kb("g")} type="button" onClick={() => setRun({ ...run, stage: "answers" })}>See answers</button>}
          {!r.pass && <>
            <button className={P.ghost} type="button" onClick={() => setRun({ ...run, stage: "answers" })}>See my answers</button>
            <button className={P.ghost} type="button" onClick={onClose}>Back to Island {island.n}</button>
          </>}
        </div>
        <ol className={P.rlist}>
          {qs.map((q, k) => {
            const ok = r.right[k], lk = lessonFor(q);
            return (
              <li key={q.key} className={P.rli}>
                <span className={P.rn}>{k + 1}</span>
                <span className={P.rt}>{q.title}{lk > -1 && <em> · Lesson {lk + 1}: {island.lessons[lk]}</em>}</span>
                <span className={P.rmk(!!ok)}>{ok ? <CheckIcon /> : <CrossIcon />}<span className="sr-only">{ok ? "Right" : "Wrong"}</span></span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  </>);
}
