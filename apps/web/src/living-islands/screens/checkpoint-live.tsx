"use client";
/* ------------------------------------------------------------------------------------------------
 * The island checkpoint on a real session (port slice 4, 3 Dec 2026), in the same exam-paper look as
 * checkpoint-screen.tsx (the preview's version, which marks the bundled questions in the browser).
 *   intro    the rules, with the server's question count and pass mark
 *   q        one question at a time from the server; "Lock in answer" sends it (final, the server marks it)
 *   marking  a short pause, then the server's outcome from GET /progress (never a client pass rule)
 *   result   passed / not passed yet, the score and a row per question answered in this visit
 * No "See my answers": checkpoint answers and working are not released (missed questions return in Review with full
 * help). No hints, no tutor, no XP lines. Types only from the app side, so the preview tooling can check this file.
 * docs/plan/platform/LIVING_ISLANDS_WIRING_SLICES_2_TO_6.md, slice 4.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useState } from "react";

import { type Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { HornbillPortrait } from "../components/hornbills";
import { MathsKeys, acceptsExact, insertAtCaret } from "../components/maths-keys";
import { ResultTiles, pctOf } from "../components/calm-app/calm-ui";
import { CheckIcon, CrossIcon } from "../components/icons";
import type { Question, QuestionPart } from "../content/types";
import { readsAs } from "../lib/answer-check";
import { useStill } from "../lib/viewport";
import { CompactLayer } from "./compact-layer";
import { cx, kb, useCompact, usePaper } from "./learn-ui";

const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;
const maxOf = (p: QuestionPart) => p.marks ?? 0;

/** The island, as the checkpoint describes it. */
export interface LiveCheckpointIsland {
  n: number;
  code: string;
  title: string;
  lessons: { key: string; title: string; outcomes: string[] }[];
  passingPct: number;
  questionCount: number;
}

/** What the screen needs from a live checkpoint (api/use-checkpoint.ts builds it). */
export interface LiveCheckpointView {
  practice: {
    loading: boolean;
    question: Question | null;
    position: number;
    total: number;
    busy: boolean;
    error: string | null;
    completed: boolean;
    summary: { question_count: number; correct_count: number } | null;
  };
  rows: { position: number; key: string; title: string; outcome?: string; right: boolean }[];
  outcome: { state: "locked" | "available" | "in_progress" | "passed"; lastPct: number | null; passingPct: number; sessionPassed: boolean } | null;
  outcomeError: string | null;
  message: string | null;
  lock: (values: string[]) => Promise<boolean>;
}

export function LiveCheckpointScreen({ island, live, stage, onClose, onPassed, onRetake, onReviewLesson, onReport }: {
  island: LiveCheckpointIsland;
  live: LiveCheckpointView;
  stage: Stage;
  onClose: () => void;
  /** Passed: the score, for the celebration. */
  onPassed: (score: { got: number; total: number }) => void;
  onRetake: () => void;
  /** Open lesson `k` (0-based) of the island. */
  onReviewLesson: (k: number) => void;
  /** Report the current question (port slice 9). There is never a tutor here. */
  onReport?: () => void;
}) {
  const P = usePaper(), still = useStill(), compact = useCompact();
  const { practice } = live;
  const n = practice.total || island.questionCount;
  const need = Math.ceil((n * (live.outcome?.passingPct ?? island.passingPct)) / 100);
  /* a session that already has answers (a reload) skips the intro */
  const [started, setStarted] = useState(false);
  const [vals, setVals] = useState<string[]>([]);
  const [marking, setMarking] = useState(true);
  const questionKey = practice.question?.key;
  useEffect(() => { setVals([]); }, [questionKey]);
  useEffect(() => {
    if (!practice.completed) return;
    const t = window.setTimeout(() => setMarking(false), still ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [practice.completed, still]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const head = <span className={P.pill()}>{island.code} checkpoint · {island.title}</span>;
  const answered = live.rows.map((r) => r.position);
  const top = (label: string, cur: number, dots = true) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Save and leave" onClick={onClose}>{XICON}</button>
      <span className={P.topEye}>{label}</span>
      {n && dots ? <div className={P.dots} style={{ gridTemplateColumns: `repeat(${n},1fr)` }} aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} className={P.dot(i < cur || answered.includes(i + 1) ? "on" : i === cur ? "now" : "")} />)}</div> : <div style={{ flex: 1 }} />}
      {n && dots && cur >= 0 ? <span className={P.count} aria-label={`Question ${cur + 1} of ${n}`}>{cur + 1} of {n}</span> : null}
    </div>
  );
  const buddy = (text: string, happy = false) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood={happy ? "happy" : "calm"} /></div><div className={P.say} role="status">{text}</div></div>
  );
  const shell = (children: React.ReactNode) => (
    <CompactLayer><div className={P.root} data-ui="study"><div className={P.q3} role="dialog" aria-modal="true" aria-label="Checkpoint">{children}</div></div></CompactLayer>
  );

  if (practice.loading) return shell(<div className={P.body()}>{buddy("Getting your checkpoint ready.")}</div>);

  if (!practice.completed && practice.error && !practice.question) {
    return shell(<>
      {top("Checkpoint", -1, false)}
      <div className={P.body()}>
        {buddy("Something went wrong. Your answers are saved.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <p role="alert">{practice.error}</p>
          <div className={P.trow}><button className={P.ghost} type="button" onClick={onClose}>Back to the map</button></div>
        </div>
      </div>
    </>);
  }

  const fresh = practice.position <= 1 && live.rows.length === 0;
  if (!practice.completed && fresh && !started) {
    return shell(<>
      {top("Checkpoint", -1, false)}
      <div className={P.body()}>
        {buddy("The last step on this island. Take your time.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <h2 className={P.bigIntro}>Ready for the checkpoint?</h2>
          <ul className={P.rules}>
            <li><b>{n} questions</b> from all {island.lessons.length} lessons on this island</li>
            <li><b>One try</b> per question. No hints.</li>
            <li><b>Results at the end</b>, not after each question.</li>
            <li><b>Pass with {need} of {n}</b>. Every lesson on the island is then at least Learned, and you sail on.</li>
            <li>Not this time? Your skill meters stay where they are, and you can retake it.</li>
            <li>No timer. You can leave and come back; your answers are saved.</li>
          </ul>
          <div className={P.trow}><button className={kb()} type="button" onClick={() => setStarted(true)}>Start checkpoint</button><button className={P.ghost} type="button" onClick={onClose}>Not now</button></div>
        </div>
      </div>
    </>);
  }

  if (!practice.completed && practice.question) {
    const q = practice.question, at = practice.position - 1, last = practice.position >= n;
    const values = q.parts.map((_, k) => vals[k] ?? "");
    const setVal = (k: number, v: string) => setVals(q.parts.map((_, j) => (j === k ? v : values[j] ?? "")));
    const lock = () => { if (!practice.busy) void live.lock(values); };
    const msg = live.message ?? practice.error;
    return shell(<>
      {top(`Checkpoint · Q${practice.position} of ${n}`, at)}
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
            <div className={P.part} key={`${q.key}-${k}`}>
              <span className={P.lab}>{p.label ? `(${p.label})` : String(practice.position)}</span>
              <span className={P.mk}>[{maxOf(p)}]</span>
              <div className={P.ptext}><Blocks blocks={p.prompt} /></div>
              <div className={P.arow}>
                <input className={P.ans()} id={`cpAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} placeholder={p.placeholder || "Your answer"} autoComplete="off" spellCheck={false}
                  value={values[k] ?? ""} disabled={practice.busy} onChange={(e) => setVal(k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); lock(); } }} />
              </div>
              <MathsKeys exact={acceptsExact(p.response)} onKey={(key) => { const el = document.getElementById(`cpAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} />
              {values[k] && readsAs(values[k]!) !== values[k] && <div className={P.reads} dangerouslySetInnerHTML={{ __html: readsAs(values[k]!) }} />}
            </div>
          ))}
          {msg && <div className={P.msg("no")} role="alert">{msg}</div>}
          <div className={cx(P.trow, "mt-1", P.bar)}><button className={kb()} type="button" onClick={lock} disabled={practice.busy}>{practice.busy ? "Saving..." : last ? "Lock in and finish" : "Lock in answer"}</button><span>You can&apos;t change it after this.</span></div>
          {onReport && <button className={cx(P.ghost, "self-start")} type="button" onClick={onReport}>Report a problem</button>}
        </div>
      </div>
    </>);
  }

  if (!practice.completed || marking || (!live.outcome && !live.outcomeError)) {
    return shell(<>
      {top("Checkpoint", -1, false)}
      <div className={P.body()}>
        {buddy("Marking...")}
        <div className={P.paper("center")}><h2 className={P.bigIntro}>Marking your checkpoint</h2><p>Every answer is checked by the same marker as practice.</p><div className={P.spin} aria-hidden /></div>
      </div>
    </>);
  }

  const total = practice.summary?.question_count ?? n;
  const got = practice.summary?.correct_count ?? live.rows.filter((r) => r.right).length;
  /* this try's own result; the island may have been passed on a later try (glitch maths #6) */
  const pass = Boolean(live.outcome?.sessionPassed), passedLater = !pass && live.outcome?.state === "passed";
  if (!live.outcome) {
    return shell(<>
      {top("Checkpoint result", -1, false)}
      <div className={P.body()}>
        {buddy("Your answers are saved.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <p role="alert">{live.outcomeError}</p>
          <div className={P.trow}><button className={P.ghost} type="button" onClick={onClose}>Back to the map</button></div>
        </div>
      </div>
    </>);
  }
  const lessonOf = (outcome?: string) => (outcome ? island.lessons.findIndex((l) => l.outcomes.includes(outcome)) : -1);
  const weak = live.rows.filter((r) => !r.right).map((r) => lessonOf(r.outcome)).find((k) => k > -1) ?? -1;
  const unseen = total - live.rows.length;
  return shell(<>
    {top(pass ? "Checkpoint passed" : "Checkpoint result", -1, false)}
    <div className={P.body()}>
      {buddy(pass ? `You did it! ${island.title} is passed.` : "So close. Let's look at what to practise, then retake it.", pass)}
      <div className={P.paper("score")}>
        <div className={P.meta}>{head}</div>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className={pass ? P.big : P.bigSoft}>{pass ? "Passed" : "Not passed yet"}</h2>
            <p>{pass
              ? `You needed ${need} of ${total}. Island passed: every lesson here is now at least Learned on the skill meter.${got < total ? " The ones you missed go into your Review list." : ""}`
              : passedLater
                ? `You needed ${need} of ${total} on this try. You passed on a later try, so the island is passed.`
                : `You need ${need} of ${total}. Your skill meters stay where they are. The ones you missed go into your Review list.`}</p>
          </div>
          <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
            { label: "Right", value: `${got} / ${total}` },
            { label: "Accuracy", value: pctOf(got, total) },
            { label: "Pass mark", value: `${need} / ${total}` },
          ]} />
        </div>
        {live.message && <div className={P.msg("no")} role="alert">{live.message}</div>}
        <div className={P.trow}>
          {pass
            ? <button className={kb()} type="button" onClick={() => onPassed({ got, total })}>Celebrate and sail on</button>
            : passedLater
              ? <button className={kb()} type="button" onClick={onClose}>{island.code === "MIXED" ? "Back to Mixed problems" : `Back to Island ${island.n}`}</button>
              : <>
                {weak > -1 && <button className={kb()} type="button" onClick={() => onReviewLesson(weak)}>Practise lesson {weak + 1} first</button>}
                <button className={kb(weak > -1 ? "g" : "")} type="button" onClick={onRetake}>Retake the checkpoint</button>
                <button className={P.ghost} type="button" onClick={onClose}>{island.code === "MIXED" ? "Back to Mixed problems" : `Back to Island ${island.n}`}</button>
              </>}
        </div>
        {live.rows.length > 0 && (
          <ol className={P.rlist}>
            {[...live.rows].sort((a, b) => a.position - b.position).map((r) => {
              const lk = lessonOf(r.outcome);
              return (
                <li key={r.key} className={P.rli}>
                  <span className={P.rn}>{r.position}</span>
                  <span className={P.rt}>{r.title}{lk > -1 && <em> · Lesson {lk + 1}: {island.lessons[lk]!.title}</em>}</span>
                  <span className={P.rmk(r.right)}>{r.right ? <CheckIcon /> : <CrossIcon />}<span className="sr-only">{r.right ? "Right" : "Wrong"}</span></span>
                </li>
              );
            })}
          </ol>
        )}
        {unseen > 0 && live.rows.length > 0 && <p className="text-[13px] font-bold text-[#4e6667]">{unseen} question{unseen === 1 ? "" : "s"} answered before you came back {unseen === 1 ? "is" : "are"} counted in the score.</p>}
      </div>
    </div>
  </>);
}
