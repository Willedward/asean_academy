"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { type Stage } from "../../art/hornbill-art";
import { AssetContext, Blocks } from "../../components/blocks";
import { HornbillPortrait } from "../../components/hornbills";
import { MathsKeys, acceptsExact, insertAtCaret } from "../../components/maths-keys";
import { ISLANDS } from "../../course";
import type { Question, QuestionPart } from "../../content/types";
import { checkAnswer, readsAs, sampleAnswer } from "../../lib/answer-check";
import { playSfx, playSfxLater } from "../../lib/sfx";
import { cx, kb, useCompact, usePaper } from "../learn-ui";
import { sampleProgress } from "../../sample-data";
import {
  RC_PASS, RC_WAIT, RC_XP, RC_XP_RIGHT, emptyLog, lessonsLabel, logRecheck, pickRecheck, recheckOffer, recheckPassed, recheckXp,
  type MathsSpot, type TryAgainLog,
} from "./retry-rules";
import { questionsFor, reserveFor, sampleReviewAsset } from "./review-data";
import { XpLine } from "./ta-dots";
import { CheckIcon, CrossIcon } from "../../components/icons";

/* ------------------------------------------------------------------------------------------------
 * The recheck quiz (prototype rcmod.js openRecheck, rcRender, rcFinish). William's kit rules: 5 questions from
 * lessons that reached proficient about 2 weeks ago, no clues, right or wrong after each one (with the working),
 * pass with 4 of 5 ("It stuck!"; each answer counts on the skill meter as a spaced answer, T3-03), +50 XP. Questions come from the unit's adaptive_reserve pool, so
 * they are not the practice questions; the lesson's own practice questions fill in when the pool is short.
 *   intro    what it is, the rules, "If you pass" (It stuck, closer to Mastered, +50 XP), Start recheck / Not now
 *   q        one question, Check answer, then Right! (+10 XP, "N in a row") or Not this time with the answer and working
 *   result   score ring, passed or not this time (missed ones go to Try again, a new
 *            recheck in 7 days), Read lesson N again, Done, See answers
 *   answers  every question with your answer, the correct answer and the working
 * onFinish is called once, when the student leaves the result (Done, X, Read lesson again).
 * In the app, a recheck session API serves the questions and marks them.
 * ---------------------------------------------------------------------------------------------- */

export interface RecheckFinish {
  passed: boolean;
  got: number;
  total: number;
  /** XP after the recheck (10 per right answer, +50 if passed). */
  xp: number;
  gained: number;
  /** The lessons rechecked (0-based). Feed to recordRecheck(). */
  lessons: number[];
  /** Missed questions (lesson and key); they join the Try again list, back in 2 days. */
  missed: { k: number; key: string }[];
  /** The Try again log with the missed questions added. */
  log: TryAgainLog;
  /** Every answer, as a spaced answer for the skill meter (mastery logSpaced: right = right first try, no clues). */
  answers: { k: number; right: boolean }[];
}

export interface RecheckQuizProps {
  /** Island index (0 to 18). */
  island: number;
  stage: Stage;
  xp: number;
  onClose: () => void;
  onFinish: (r: RecheckFinish) => void;
  /** Lessons to recheck (0-based, at most 2). Default: the ready recheck for `progress`, else lessons 1 and 2. */
  lessons?: number[];
  /** Days since the first lesson reached proficient. Default: from the sample offer. */
  daysAgo?: number;
  /** Earlier tries on these lessons (a retry gets different questions). */
  attempt?: number;
  progress?: MathsSpot;
  log?: TryAgainLog;
  /** Demo menu "Recheck: pass" / "Recheck: not passed": open on the result, already answered. */
  demo?: "pass" | "fail";
  /** "Read lesson N again" on a result that wasn't passed. */
  onReviewLesson?: (k: number) => void;
}

type Stg = "intro" | "q" | "result" | "answers";
const maxOf = (p: QuestionPart) => p.marks ?? (p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0);
const qRight = (q: Question, vals: string[]) => q.parts.every((p, j) => checkAnswer(p.response, vals[j] ?? ""));
const ansTex = (p: QuestionPart) => String(p.response.canonical_latex ?? p.response.canonical_answer ?? p.response.canonical_expression ?? "");
const PGPILL = "justify-self-start whitespace-nowrap rounded-full border-2 px-[9px] py-[3px] text-[11px] font-black";
const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;

export function RecheckQuiz({ island, stage, xp, onClose, onFinish, lessons, daysAgo, attempt = 0, progress, log, demo, onReviewLesson }: RecheckQuizProps) {
  /* phase 19: the one-column paper on phone and tablet (learn-ui PC) with a sticky Check bar */
  const P = usePaper(), compact = useCompact();
  const isl = ISLANDS[island];
  const spot = progress ?? sampleProgress.maths;
  const plan = useMemo(() => {
    const offer = recheckOffer(spot, isl?.lessons.length ?? 0, reserveFor(island, 0).length + questionsFor(island, 0).length > 0, {});
    const fromOffer = offer.ready && offer.ready.i === island ? offer.ready : null;
    const ks = (lessons ?? fromOffer?.ks ?? [0, 1]).filter((k) => k < (isl?.lessons.length ?? 0)).slice(0, 2);
    const ago = daysAgo ?? fromOffer?.ago ?? 18;
    const qs = pickRecheck(ks, attempt, (k) => reserveFor(island, k), (k) => questionsFor(island, k));
    return { ks, ago, qs };
  }, [spot, isl, island, lessons, daysAgo, attempt]);
  const { ks, ago, qs } = plan;
  const n = qs.length;

  /* demo: pass = all right but Q3, not passed = only Q1 and Q4 right (prototype demo menu) */
  const demoAns = () => qs.map((x, k) => x.q.parts.map((p) => ((demo === "pass" ? k !== 2 : k === 0 || k === 3) ? sampleAnswer(p.response) : "0")));
  const [stg, setStg] = useState<Stg>(demo ? "result" : "intro");
  const [cur, setCur] = useState(demo ? n - 1 : 0);
  const [ans, setAns] = useState<string[][]>(() => (demo ? demoAns() : qs.map((x) => x.q.parts.map(() => ""))));
  const [res, setRes] = useState<(boolean | null)[]>(() => (demo ? demoAns().map((v, k) => qRight(qs[k]!.q, v)) : qs.map(() => null)));
  const [msg, setMsg] = useState("");
  const [combo, setCombo] = useState(0);
  const reported = useRef(false);

  const got = res.filter(Boolean).length, pass = recheckPassed(got);
  const lab = lessonsLabel(ks), one = ks.length === 1;

  /* leaving: before the result it is a plain close; from the result it reports the outcome once */
  const leave = (then?: () => void) => {
    if ((stg === "result" || stg === "answers") && !reported.current) {
      reported.current = true;
      const missed = qs.flatMap((x, k) => (res[k] ? [] : [{ k: x.k, key: x.q.key }]));
      const gained = recheckXp(got);
      onFinish({ passed: pass, got, total: n, xp: xp + gained, gained, lessons: ks, missed, log: logRecheck(log ?? emptyLog(), island, qs.filter((_, k) => !res[k])), answers: qs.map((x, k) => ({ k: x.k, right: !!res[k] })) });
    } else if (!reported.current) onClose();
    then?.();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") leave(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (stg !== "q") return;
    const f = document.getElementById("qAns0") as HTMLInputElement | null;
    if (f) f.focus({ preventScroll: true }); else document.getElementById("rcNext")?.focus({ preventScroll: true });
  }, [stg, cur, res]);

  if (!isl) return null;
  const head = <span className={P.pill()}>{isl.code} recheck · {isl.title}</span>;
  const top = (label: string) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Save and leave" onClick={() => leave()}>{XICON}</button>
      <h1 className={P.topEye}>{label}</h1>
      {n ? <div className={P.dots} style={{ gridTemplateColumns: `repeat(${n},1fr)` }} aria-hidden>{qs.map((_, i) => <i key={i} className={P.dot(res[i] !== null ? "on" : stg === "q" && i === cur ? "now" : "")} />)}</div> : <div style={{ flex: 1 }} />}
      {stg === "q" && <span className={P.tpill}>Recheck · no hints</span>}
    </div>
  );
  const buddy = (mood: "calm" | "happy", text: string) => (
    <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood={mood} /></div><div className={P.say} role="status">{text}</div></div>
  );
  const shell = (children: React.ReactNode) => (
    <AssetContext.Provider value={sampleReviewAsset}>
      <div className={P.root} data-ui="study" data-li-learn={compact || undefined}><div className={P.q3} role="dialog" aria-modal="true" aria-label="Recheck">{children}</div></div>
    </AssetContext.Provider>
  );

  /* ---------------- intro ---------------- */
  if (stg === "intro") {
    const wk = Math.round(ago / 7) || 2;
    return shell(<>
      {top("Recheck")}
      <div className={P.body()}>
        {buddy("calm", "Remember these? Let's see if they stuck.")}
        <div className={P.paper("intro")}>
          <div className={P.meta}>{head}</div>
          <h2 className={P.bigIntro}>{n} quick questions on {lab}</h2>
          <p className="m-0 text-[16px]">You finished {one ? "this lesson" : "these lessons"} {wk} weeks ago. Getting them right again now shows the idea has stuck.</p>
          <ul className={P.rules}>
            <li><b>{n} questions</b> from {lab}, new ones you haven&apos;t practised</li>
            <li><b>No hints.</b> You see right or wrong after each one, with the working</li>
            <li>About {n * 2} minutes. <b>No timer.</b></li>
            <li><b>Get {RC_PASS} of {n} right</b> to pass. Each answer counts on the skill meter, like a review question</li>
          </ul>
          <div className="flex flex-col gap-2 rounded-[16px] border-2 border-[#efe4cc] bg-[#fbf4e4] px-4 py-3">
            <b className="text-[13px] font-black uppercase tracking-[.06em] text-[#4e6667]">If you pass</b>
            {ks.map((k) => (
              <span className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2.5 text-[15px]" key={k}>
                <span className="truncate font-extrabold text-ns-ink">{k + 1}. {isl.lessons[k]}</span>
                <span className={`${PGPILL} border-[#2fb5a5] bg-[#e1f5ec] text-[#0e6b47]`}>It stuck</span>
                <span className="font-black text-[#4e6667]" aria-hidden>→</span>
                <span className="sr-only">and</span>
                <span className={`${PGPILL} border-[#f2a93b] bg-[#fdebc8] text-[#0f3d40]`}>Closer to Mastered</span>
              </span>
            ))}
            <span className="self-start rounded-[10px] border-2 border-ns-dark bg-[#f2a93b] px-[9px] py-0.5 text-[13px] font-black text-ns-ink">+{RC_XP} XP</span>
          </div>
          <p>Not passing is fine. The questions you miss go to your Review list.</p>
          <div className={P.trow}>
            <button className={kb()} type="button" onClick={() => { setStg("q"); setCur(0); }}>Start recheck · +{RC_XP} XP</button>
            <button className={P.ghost} type="button" onClick={() => leave()}>Not now</button>
          </div>
        </div>
      </div>
    </>);
  }

  /* ---------------- a question ---------------- */
  if (stg === "q") {
    const x = qs[cur]!, q = x.q, vals = ans[cur]!, r = res[cur]!, checked = r !== null, last = cur === n - 1;
    const setVal = (k: number, v: string) => { setMsg(""); setAns((a) => a.map((row, i) => (i === cur ? row.map((y, j) => (j === k ? v : y)) : row))); };
    const check = () => {
      if (vals.some((v) => !v.trim())) return setMsg("Type an answer first. If you're not sure, give it your best try.");
      const ok = qRight(q, vals);
      playSfx(ok ? "right" : "wrong");
      setMsg(""); setRes((rs) => rs.map((y, i) => (i === cur ? ok : y))); setCombo((c) => (ok ? c + 1 : 0));
    };
    const next = () => { if (!last) setCur(cur + 1); else { setStg("result"); if (pass) playSfxLater("mastered", 250); /* recheck passed */ } };
    const say = checked ? (r ? "Still there. Nice!" : "That's what the recheck is for. It comes back later.") : cur === 0 ? "No hints this time. Show me what stuck!" : "Take your time. No timer.";
    return shell(<>
      {top(`Recheck · Q${cur + 1} of ${n}`)}
      <div className={P.body()}>
        {buddy(checked && r ? "happy" : "calm", say)}
        <div className={P.paper()}>
          <div className={P.meta}>
            {head}
            <span className={P.pill()}>Lesson {x.k + 1}</span>
            <span className={P.pill(q.calc)}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
            <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
          </div>
          {q.stem.length > 0 && <div className={P.stem}><Blocks blocks={q.stem} /></div>}
          {q.parts.map((p, k) => (
            <div className={P.part} key={`${cur}-${k}`}>
              <span className={P.lab}>{p.label ? `(${p.label})` : String(cur + 1)}</span>
              <span className={P.mk}>[{maxOf(p)}]</span>
              <div className={P.ptext}><Blocks blocks={p.prompt} /></div>
              <div className={P.arow}>
                {checked
                  ? <div className={P.ans("shown", true)} dangerouslySetInnerHTML={{ __html: vals[k] ? readsAs(vals[k]!) : "&nbsp;" }} />
                  : <input className={P.ans()} id={`qAns${k}`} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} aria-describedby={`qAns${k}-reads`} placeholder="Your answer" autoComplete="off" spellCheck={false}
                      value={vals[k] ?? ""} onChange={(e) => setVal(k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); check(); } }} />}
              </div>
              {!checked && (
                <>
                  <MathsKeys exact={acceptsExact(p.response)} onKey={(key) => { const el = document.getElementById(`qAns${k}`) as HTMLInputElement | null; if (el) setVal(k, insertAtCaret(el, key)); }} />
                  <div id={`qAns${k}-reads`} className={P.reads} dangerouslySetInnerHTML={{ __html: vals[k] ? readsAs(vals[k]!) : "" }} />
                </>
              )}
            </div>
          ))}
          {msg && <div className={P.msg("no")}>{msg}</div>}
          {checked && (
            <div className={`flex flex-col gap-2 rounded-[16px] border-2 px-4 py-3 ${r ? "border-[#2fb5a5] bg-[#e1f5ec]" : "border-[#ff9f7a] bg-[#fff1ea]"}`} role="status">
              <div className="flex flex-wrap items-center gap-2.5">
                <b className={`li-title font-ns text-[22px] font-bold ${r ? "text-ns-ink" : "text-[#8a3418]"}`}>{r ? "Right!" : "Not this time."}</b>
                {r ? <><span className="rounded-[10px] bg-[#f2a93b] px-[9px] py-0.5 text-[13px] font-black text-ns-ink">+{RC_XP_RIGHT} XP</span>{combo >= 2 && <span className="rounded-full bg-ns-ink px-2.5 py-[3px] text-[12px] font-black uppercase tracking-[.05em] text-[#fffaf0]">{combo} in a row</span>}</> : <span>It goes to your Review list.</span>}
              </div>
              {q.parts.map((p, j) => (
                <div key={j} className="flex flex-col gap-2">
                  {!r && <div className={P.arline}><span>Correct answer{p.label ? ` (${p.label})` : ""}</span><b className={P.arAns(true)}><Blocks blocks={[{ type: "inline_math", latex: ansTex(p) }]} /></b></div>}
                  {(p.solution ?? []).length > 0 && (
                    <div className={cx(P.work, "bg-white/70!")}><span>Working</span>{p.solution!.map((s, w) => <div className={P.line} key={w}><div><Blocks blocks={s.content} /></div></div>)}</div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className={cx(P.trow, "mt-1", P.bar)}>
            {checked
              ? <button className={kb()} id="rcNext" type="button" onClick={next}>{last ? "See my result" : "Next question"}</button>
              : <button className={kb()} type="button" onClick={check}>Check answer</button>}
          </div>
        </div>
      </div>
    </>);
  }

  /* ---------------- answers ---------------- */
  if (stg === "answers") {
    return shell(<>
      {top("Recheck answers")}
      <div className={P.body()}>
        {buddy("calm", "Read the working for the ones you missed.")}
        <div className={P.paper()}>
          <div className={P.meta}>{head}</div>
          {qs.map((x, k) => {
            const q = x.q, vals = ans[k]!, ok = qRight(q, vals);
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
                      <b className={P.arAns(true)}><Blocks blocks={[{ type: "inline_math", latex: ansTex(p) }]} /></b>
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
          <div className={P.trow}><button className={kb()} type="button" onClick={() => setStg("result")}>Back to results</button></div>
        </div>
      </div>
    </>);
  }

  /* ---------------- result ---------------- */
  const miss = qs.flatMap((_, k) => (res[k] ? [] : [k]));
  const weak = miss.length ? qs[miss[0]!]!.k : -1;
  return shell(<>
    {top(pass ? "Recheck passed" : "Recheck result")}
    <div className={P.body()}>
      {buddy(pass ? "happy" : "calm", pass ? `It stuck! ${lab} passed the recheck.` : "Close. Nothing is lost. Let's look at the ones you missed.")}
      <div className={P.paper("score")}>
        <div className={P.meta}>{head}</div>
        <div className={P.cpres}>
          <div className={P.cpbig(pass)}><b className={P.cpbigNum}>{got} / {n}</b><span className={P.cpbigSub}>{pass ? "Passed" : "Not yet"}</span></div>
          <div>
            {pass ? (
              <>
                <h2 className={P.big}>It stuck!</h2>
                <XpLine items={[["Recheck passed", `+${RC_XP} XP`], [`${got} right answers`, `+${got * RC_XP_RIGHT}`]]} />
                {miss.length > 0 && <p>The one you missed goes to your Review list.</p>}
              </>
            ) : (
              <>
                <h2 className={P.bigSoft}>Not this time</h2>
                <p>You needed {RC_PASS} of {n}. The {miss.length} you missed go to your Review list, and a new recheck with different questions opens in {RC_WAIT} days.</p>
                {got > 0 && <XpLine items={[[`${got} right answers`, `+${got * RC_XP_RIGHT} XP`]]} />}
              </>
            )}
          </div>
        </div>
        <ol className={P.rlist}>
          {qs.map((x, k) => {
            const ok = !!res[k];
            return (
              <li key={x.q.key} className={P.rli}>
                <span className={P.rn}>{k + 1}</span>
                <span className={P.rt}>{x.q.title}<em className="block">Lesson {x.k + 1}: {isl.lessons[x.k]}</em></span>
                <span className={P.rmk(!!ok)}>{ok ? <CheckIcon /> : <CrossIcon />}</span>
              </li>
            );
          })}
        </ol>
        <div className={P.trow}>
          {!pass && weak > -1 && onReviewLesson && <button className={kb("s")} type="button" onClick={() => leave(() => onReviewLesson(weak))}>Read lesson {weak + 1} again</button>}
          <button className={kb()} type="button" onClick={() => leave()}>Done</button>
          <button className={kb("g")} type="button" onClick={() => setStg("answers")}>See answers</button>
        </div>
      </div>
    </div>
  </>);
}
