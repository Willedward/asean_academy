"use client";

import { planGate, planStore, usePlan, useSolutionsLeft } from "../billing/plan-store";
import { LockedCard, SolutionsNote, TutorLockLabel, showLock } from "../components/plan-lock";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";

import { type Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { HornbillPortrait } from "../components/hornbills";
import { MathsKeys, insertAtCaret } from "../components/maths-keys";
import type { Question, QuestionPart } from "../content/types";
import { checkAnswer, readsAs } from "../lib/answer-check";
import { playSfx } from "../lib/sfx";
import { useCelebrations } from "./misc/celebrate-store";
import { TutorPanel } from "./tutor-panel";
import { mathsTutorSource } from "./tutor-source";
import { isGuess, mathsPace, paceLabel, paceSummary, took } from "../lib/pacing";
import { CompactLayer } from "./compact-layer";
import { ANIM, cx, kb, useCompact, usePaper } from "./learn-ui";
import { FAMILIAR_AT, SOLID_AT } from "./review/mastery";
import { useFocusLook } from "../lib/look";
import { studentStore } from "../student-store";
import { ResultTiles, WeekIslands, clockOf, pctOf, useWeek } from "../components/calm-app/calm-ui";
import { CheckIcon, CrossIcon } from "../components/icons";

/* ------------------------------------------------------------------------------------------------
 * The practice paper (prototype v25.28: renderQ, partHtml, qResult; the exam-paper look from the v3 mockup).
 * Real questions; clues never cost marks; Give up opens after 2 wrong tries and shows the worked solution one line
 * at a time; right answers get the mark-scheme stamp (M1 A1...). The hornbill on the left reacts. After the last
 * question: the paper score, then back to the island. // NEW (phase 18): the spaced ladder (review/spaced-ladder.ts):
 * a given-up or helped question joins Try again on step 1, back tomorrow; right first try doesn't come back.
 * T2-03: onFinish reports every question (PaperResult.items), so the shell can add the misses to Try again
 * (spaced-ladder logMisses) and the score to the skill meter (mastery logPaper).
 * In the app, marking and clues come from the practice session API (submitAttempt, revealHint, giveUp).
 * Phase 35: study layer (data-ui="study"). In Focus there is no hornbill (usePaper hides the bird, so no hop or
 * dance); a right answer gets the mark stamp and one sound, and finishing a lesson's paper gets a quiet toast.
 * ---------------------------------------------------------------------------------------------- */

/** `guess`: this part's first wrong answer came too fast to be a real try (the guess check, W81). */
type PartState = { st: "open" | "wrong" | "right" | "shown"; val: string; wrong: number; clues: number; msg: ["ok" | "no", string] | null; work: number; full: boolean; fresh: boolean; guess: boolean; /** phase 21: given up on the free plan with no worked solutions left this week */ noSol?: boolean };
type Score = { key: string; title: string; got: number; max: number; gave: boolean; clean: boolean; secs: number; pace: number; guess: boolean };

/** One question on a finished paper (T2-03). `clean` = right first try, no wrong tries, no clues. */
export interface PaperItem { key: string; title: string; got: number; max: number; clean: boolean; gaveUp: boolean; guess: boolean; secs: number }
/**
 * What a finished paper reports.
 *   first      questions right first try
 *   gave       questions given up
 *   back       questions that come back tomorrow in Try again (given up, or right after a wrong try or a clue)
 *   proficient William's rule (70%+ and no give-ups). The preview opens the next lesson either way (T2-12: Alvaro to
 *              decide whether a give-up blocks it); the copy doesn't promise either.
 *   guesses    questions whose first wrong answer came too fast to be a real try (the guess check, W81)
 *   items      every question in paper order (for a mixed paper, the same order as its `from` list)
 */
export interface PaperResult { got: number; max: number; first: number; gave: number; back: number; proficient: boolean; guesses?: number; items: PaperItem[] }

/** The skill level a paper score reaches on its own (review/mastery.ts levels: 60% Familiar, 80% Solid). */
export const paperLevel = (got: number, max: number) => (max > 0 && got / max >= SOLID_AT ? "Solid" : max > 0 && got / max >= FAMILIAR_AT ? "Familiar" : "Tried");

const marksOf = (p: QuestionPart) => (p.solution ?? []).filter((s) => s.mark_type).map((s) => `${s.mark_type}${s.mark_value}`);
const maxOf = (p: QuestionPart) => p.marks ?? (p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0);
const fresh = (q: Question): PartState[] => q.parts.map(() => ({ st: "open", val: "", wrong: 0, clues: 0, msg: null, work: 0, full: false, fresh: false, guess: false }));
const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;

export interface PracticePaperProps {
  questions: Question[];
  /** "Practice" after a lesson, "Practise" when you practise a finished lesson again. */
  mode: "lesson" | "again";
  pill: string;
  stage: Stage;
  xp: number;
  onClose: () => void;
  onFinish: (r: PaperResult) => void;
  onReport?: (questionKey: string) => void;
  /** // NEW (phase 18) mixed practice: where each question comes from (e.g. "N1 · Lesson 2: Factors"), or null for
   *  this lesson's own. Shown as the question's pill. */
  from?: (string | null)[];
}

export function PracticePaper({ questions, mode, pill, stage, xp: xp0, onClose, onFinish, onReport, from }: PracticePaperProps) {
  /* phase 19: phone and tablet get the one-column paper (learn-ui PC) and a sticky Check bar */
  const P = usePaper(), compact = useCompact();
  /* phase 21: the free plan counts worked solutions (5 a week) and locks the AI tutor; the full plan changes nothing */
  const free = usePlan().kind === "free", solLeft = useSolutionsLeft();
  const [n, setN] = useState(0);
  const [ps, setPs] = useState<PartState[]>(() => fresh(questions[0]!));
  const [roll, setRoll] = useState(0);
  /* phone: the part whose answer box was last focused; the docked Check row and keypad act on it */
  const [active, setActive] = useState(0);
  const [xp, setXp] = useState(xp0);
  /* G30: the hornbill dance only while Celebrations is on (and motion isn't reduced) */
  const party = useCelebrations();
  const focus = useFocusLook();
  const [say, setSay] = useState<{ text: string; happy: boolean; anim?: "hop" | "dance" }>({ text: "Read the question twice. What is it really asking for?", happy: false });
  const [scores, setScores] = useState<Score[]>([]);
  const [result, setResult] = useState(false);
  const [chat, setChat] = useState<{ open: boolean; log: number[] }>({ open: false, log: [] });
  const [shake, setShake] = useState<number | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  /* 25 Dec look check (LESA-12): on phone the Check tray (Check, Hint, keypad) is sticky at the bottom of the paper. The
   * paper's scroll padding follows the tray's height, so a focused answer box or a scrolled-to part is never hidden
   * under it. */
  const dockRO = useRef<ResizeObserver | null>(null);
  const dockRef = useCallback((el: HTMLDivElement | null) => {
    dockRO.current?.disconnect();
    dockRO.current = null;
    const set = (px: string) => { if (paperRef.current) paperRef.current.style.scrollPaddingBottom = px; };
    if (!el) { set(""); return; }
    const fit = () => set(`${el.offsetHeight + 12}px`);
    fit();
    if (typeof ResizeObserver === "undefined") return;
    dockRO.current = new ResizeObserver(fit);
    dockRO.current.observe(el);
  }, []);
  /* pacing (W81): when this question appeared, and whether its first wrong answer was too quick to be a real try */
  const t0 = useRef(Date.now());
  const quick = useRef(false);
  const q = questions[n]!;
  const doneQ = ps.every((s) => s.st === "right" || s.st === "shown");

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => { (document.getElementById("qAns0") as HTMLInputElement | null)?.focus(); t0.current = Date.now(); quick.current = false; }, [n]);
  const pace = mathsPace(q.marks);

  const setPart = (k: number, f: (s: PartState) => PartState) => setPs((all) => all.map((s, i) => (i === k ? f(s) : s)));

  /* record the question once every part is answered or shown */
  const finishQ = (next: PartState[]) => {
    if (!next.every((s) => s.st === "right" || s.st === "shown")) return;
    let got = 0;
    q.parts.forEach((p, k) => { if (next[k]!.st === "right") got += maxOf(p); });
    setScores((s) => [...s, { key: q.key, title: q.title, got, max: q.marks, gave: next.some((x) => x.st === "shown"), clean: next.every((x) => x.st === "right" && !x.wrong && !x.clues), secs: (Date.now() - t0.current) / 1000, pace, guess: quick.current }]);
  };

  const check = (k: number) => {
    const p = q.parts[k]!, st = ps[k]!;
    if (!st.val.trim()) return setPart(k, (s) => ({ ...s, msg: ["no", "Type your answer first."] }));
    if (checkAnswer(p.response, st.val)) {
      const next = ps.map((s, i) => (i === k ? { ...s, st: "right" as const, fresh: true, msg: null } : s));
      setPs(next);
      playSfx("right");
      setRoll((r) => r + 1);
      setXp((x) => x + 10 * maxOf(p));
      const all = next.every((s) => s.st === "right" || s.st === "shown");
      setSay({ text: all ? (next.every((s) => s.st === "right") ? "Full marks! Ready for the next one?" : "Nice work getting through it. Read the working once more.") : st.wrong || st.clues ? "Yes! You got there." : "Yes! Right first try.", happy: true, anim: all ? "dance" : "hop" });
      finishQ(next);
    } else {
      const wrong = st.wrong + 1;
      /* the guess check: a first wrong answer much faster than exam pace is treated as a guess, not a mistake */
      const fast = wrong === 1 && !quick.current && ps.every((x) => !x.wrong) && isGuess((Date.now() - t0.current) / 1000, pace, false);
      if (fast) quick.current = true;
      setPart(k, (s) => ({ ...s, wrong, guess: s.guess || (fast && wrong === 1), st: "wrong", msg: ["no", `Not quite. ${wrong >= 2 ? "Try again or take a hint (hints never cost marks), or tap Show me how to see the working." : fast ? `You answered very fast. Read the question again, then try. Exam pace here is ${paceLabel(pace)}.` /* audit F-012: no "!" inside an error */ : "Check your working and try again."}`] }));
      setRoll(0);
      playSfx("wrong");
      /* one feedback message (critique 8 Nov 2026): the banner under the answer says it; the bubble stays as it was */
      setSay((v) => ({ ...v, happy: false, anim: undefined }));
      setShake(k); window.setTimeout(() => setShake(null), 300);
    }
  };
  const clue = (k: number) => {
    const hs = q.parts[k]!.hints ?? [];
    const c = Math.min(hs.length, ps[k]!.clues + 1);
    setPart(k, (s) => ({ ...s, clues: c }));
    playSfx("hint");
    setSay({ text: c >= hs.length ? "Last hint. You're close." : "Here's a hint. Hints never cost marks.", happy: false, anim: "hop" });
  };
  const giveUp = (k: number) => {
    if (ps[k]!.wrong < 2) return;
    const sol = planStore.useSolution();
    const next = ps.map((s, i) => (i === k ? { ...s, st: "shown" as const, work: sol ? 1 : 0, noSol: !sol, msg: null } : s));
    setPs(next); setRoll(0);
    playSfx("showMe");
    setSay({ text: sol ? "No problem. Let's walk through it one line at a time." : "No problem. Read the hints again, then try the next one.", happy: false });
    finishQ(next);
  };
  const nextQ = () => {
    if (n + 1 < questions.length) {
      setN(n + 1); setPs(fresh(questions[n + 1]!)); setActive(0); setChat({ open: chat.open, log: [] });
      setSay({ text: "Read the question twice. What is it really asking for?", happy: false });
      paperRef.current?.scrollTo({ top: 0 });
    } else {
      setResult(true);
      const got = scores.reduce((a, s) => a + s.got, 0), max = scores.reduce((a, s) => a + s.max, 0);
      setSay({ text: got === max ? "Full marks on the whole paper!" : "Every mark here is one you earned yourself.", happy: true, anim: "dance" });
    }
  };

  const total = scores.reduce((a, s) => a + s.got, 0), max = scores.reduce((a, s) => a + s.max, 0);
  const first = scores.filter((s) => s.clean).length, gave = scores.filter((s) => s.gave).length;
  /* Calm islands: the week row on the result (today counts: they just practised) */
  const week = useWeek(true);

  const top = (labelText: string) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Leave practice" onClick={onClose}>{XICON}</button>
      <h1 className={P.topEye}>{labelText}</h1>
      <div className={P.dots} style={{ gridTemplateColumns: `repeat(${questions.length},1fr)` }} aria-hidden>
        {questions.map((_, i) => <i key={i} className={P.dot(i < n || (i === n && doneQ) || result ? "on" : i === n ? "now" : "")} />)}
      </div>
      <span className={P.count} aria-label={`Question ${Math.min(n + 1, questions.length)} of ${questions.length}`}>{result ? questions.length : n + 1} of {questions.length}</span>
      <div className={P.roll(roll >= 3)} title="Answers right in a row">{roll >= 3 ? "On a roll!" : "In a row"}{[0, 1, 2, 3, 4].map((i) => <b key={i} className={P.rollDot(i < Math.min(roll, 5))} />)}</div>
      <span className={P.xp} title="XP"><span>{xp.toLocaleString("en-US")}</span> XP</span>
      {!result && <button className={P.ask} type="button" aria-pressed={chat.open} onClick={() => { if (planGate("tutor")) return; setChat((c) => ({ ...c, open: !c.open })); }}>{free ? <TutorLockLabel /> : "AI tutor"}</button>}
    </div>
  );
  const buddy = (
    <div className={P.buddy}>
      <div key={`${n}-${say.text}`} className={cx(P.bird, say.anim && (say.anim !== "dance" || party) && ANIM[say.anim])}><HornbillPortrait stage={stage} size={170} mood={say.happy || result ? "happy" : "calm"} /></div>
      <div className={P.say} role="status">{say.text}</div>
    </div>
  );

  if (result) {
    const proficient = max > 0 && total / max >= 0.7 && gave === 0;
    const back = scores.filter((s) => s.gave || !s.clean).length, level = paperLevel(total, max);
    const items: PaperItem[] = scores.map((s) => ({ key: s.key, title: s.title, got: s.got, max: s.max, clean: s.clean, gaveUp: s.gave, guess: s.guess, secs: s.secs }));
    const pacing = paceSummary(scores.map((s) => ({ seconds: s.secs, pace: s.pace, right: s.got === s.max, guess: s.guess })));
    return (
      <CompactLayer><div className={P.root} data-ui="study">
        <div className={P.q3} role="dialog" aria-modal="true" aria-label="Practice result">
          {top("Paper score")}
          <div className={P.body()}>
            {buddy}
            <div className={P.paper("score")}>
              <div className={P.meta}><span className={P.pill()}>{pill}</span></div>
              <h2 className={P.big}>{total} / {max} marks</h2>
              {/* Calm islands: three result tiles (questions, accuracy, time) and this week's islands */}
              <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
                { label: "Questions", value: String(questions.length), note: `${first} right first try` },
                { label: "Accuracy", value: pctOf(total, max), note: `${total} of ${max} marks` },
                { label: "Time", ...clockOf(scores.reduce((a, s) => a + s.secs, 0)) },
              ]} />
              <WeekIslands days={week} compact={compact} />
              <p>{first} of {questions.length} right first try.{back ? ` ${back} come${back === 1 ? "s" : ""} back tomorrow in Review${gave ? ` (${gave} with the answer shown)` : ""}.` : ""}</p>
              <ol className={P.rlist}>
                {scores.map((s, k) => (
                  <li key={k} className={P.rli}><span className={P.rn}>{k + 1}</span><span className={P.rt}>{s.title}{from?.[k] ? <em> · {from[k]}</em> : null}</span><em>{s.gave ? "back tomorrow" : s.clean ? "right first try" : "back tomorrow"}{s.guess ? " · quick, maybe a guess" : ""} · {took(s.secs)}</em><span className={P.rm(!s.got)}>{s.got} / {s.max}</span></li>
                ))}
              </ol>
              {pacing.tips.length > 0 && (
                <div className="rounded-[12px] border-2 border-ns-dark bg-[#fff6dc] px-3 py-2 text-[14px]" role="note" aria-label="Pacing">
                  <b>Pacing.</b> {pacing.tips.join(" ")}
                </div>
              )}
              <p>{mode === "again" ? null : <>Finishing the paper opens the next lesson. {level === "Solid" ? <>Your skill meter for this lesson is now at least <b>Learned</b>.</> : level === "Familiar" ? "Your skill meter moved up a step. Score 80% on a paper to reach Learned." : "Score 80% on a paper to reach Learned on the skill meter."} </>}Practise again any time for fresh questions from the full bank.</p>
              <div className={P.trow}><button className={kb()} type="button" onClick={() => {
                /* phase 35: Focus marks "lesson done" with a quiet toast, not a show */
                if (false && focus && mode === "lesson") studentStore.toast(`Lesson done: ${total} of ${max} marks. The next lesson is open.`);
                onFinish({ got: total, max, first, gave, back, proficient, guesses: pacing.guesses.length, items });
              }}>{mode === "again" ? "Done" : "Back to the island"}</button></div>
            </div>
          </div>
        </div>
      </div></CompactLayer>
    );
  }

  /* phone and tablet: one Check row and keypad, docked at the bottom, for the part being answered */
  const firstOpen = ps.findIndex((s) => s.st !== "right" && s.st !== "shown");
  const thisGot = q.parts.reduce((a, p, k) => a + (ps[k]!.st === "right" ? maxOf(p) : 0), 0);
  const gaveQ = ps.some((s) => s.st === "shown"), cleanQ = ps.every((s) => s.st === "right" && !s.wrong && !s.clues);
  let dock: ReactNode = null;
  const dockK = ps[active] && ps[active]!.st !== "right" && ps[active]!.st !== "shown" ? active : firstOpen;

  return (
    <CompactLayer><div className={P.root} data-ui="study">
      <div className={P.q3} role="dialog" aria-modal="true" aria-label="Practice question">
        {top(`Practice · Q${n + 1} of ${questions.length}`)}
        <div className={P.body(chat.open)}>
          {!chat.open && buddy}
          <div className={P.paper("", doneQ)} ref={paperRef}>
            <div className={P.meta}>
              {/* audit F-080: a long syllabus line gets a 12px box instead of a pill that wraps to three lines */}
              {(() => { const t = from?.[n] ? `Earlier lesson · ${from[n]}` : pill; return <span className={cx(P.pill(), t.length > 32 && "rounded-[0.75rem]! normal-case leading-[1.3]")}>{t}</span>; })()}
              <span className={P.pill(q.calc)}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
              <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
              <span className={P.pill()} title="Exam pace: about 1.5 minutes a mark. Take longer while you're learning.">Exam pace {paceLabel(pace)}</span>
              <span className={P.diff} aria-label={`Difficulty ${q.difficulty} of 5`}>{[1, 2, 3, 4, 5].map((d) => <i key={d} className={P.diffDot(d <= q.difficulty)} />)}</span>
            </div>
            {q.stem.length > 0 && <div className={P.stem}><Blocks blocks={q.stem} /></div>}
            {q.parts.map((p, k) => {
              const st = ps[k]!, done = st.st === "right" || st.st === "shown", hs = p.hints ?? [], sol = p.solution ?? [], showN = st.full ? sol.length : st.work;
              const id = `qAns${k}`;
              const setVal = (val: string) => setPart(k, (s) => ({ ...s, val, st: s.st === "wrong" ? "open" : s.st }));
              const keys = <MathsKeys onKey={(key) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) setVal(insertAtCaret(el, key)); }} />;
              /* "reads as" only while typing and only when it differs from what was typed (not repeated after Check) */
              const shown = st.val && st.st !== "wrong" ? readsAs(st.val) : "";
              const reads = <div id={`${id}-reads`} className={P.reads} dangerouslySetInnerHTML={{ __html: shown && shown !== st.val ? shown : "" }} />;
              const btns = (
                <>
                  <button className={kb("", true)} type="button" onClick={() => check(k)}>Check{compact && q.parts.length > 1 && p.label ? ` (${p.label})` : ""}</button>
                  {hs.length > 0 && <button className={P.clue} type="button" disabled={st.clues >= hs.length} onClick={() => clue(k)}>{st.clues >= hs.length ? "No more hints" : `Hint (${st.clues + 1} of ${hs.length})` /* audit F-108 */}</button>}
                  <span className="inline-flex flex-col items-start">
                    <button className={P.ghost} type="button" disabled={st.wrong < 2} aria-describedby={st.wrong < 2 ? `qGive${k}` : undefined} onClick={() => giveUp(k)}>{st.wrong < 2 && <Lock size={14} aria-hidden className="mr-1 inline-block align-[-2px]" />}Show me how</button>
                    {st.wrong < 2 && <span id={`qGive${k}`} className="px-1.5 text-[13px] font-bold text-[#5f716f]">Opens after 2 tries</span>}
                  </span>
                </>
              );
              /* phone and tablet (critique 8 Nov 2026): the first open part's Check row and keypad dock at the bottom of the
               * paper, in thumb reach, with the keypad under Check */
              if (!done && compact && k === dockK) dock = (
                <div className={cx(P.bar, "mt-auto")} ref={dockRef}>
                  <div className="flex w-full flex-wrap items-center gap-2">{btns}</div>
                  <div className="w-full [&>*]:w-full">{keys}</div>
                </div>
              );
              return (
                <div className={P.part} key={k}>
                  <span className={P.lab}>{p.label ? `(${p.label})` : String(n + 1)}</span>
                  <span className={P.mk}>[{maxOf(p)}]</span>
                  <div className={P.ptext}><Blocks blocks={p.prompt} /></div>
                  <div className={P.arow}>
                    {done
                      ? <div className={P.ans(st.st === "right" ? "ok" : "shown", true)} id={id} aria-label="Your answer" dangerouslySetInnerHTML={{ __html: st.val ? readsAs(st.val) : "&nbsp;" }} />
                      : <input className={cx(P.ans(st.st === "wrong" ? "no" : ""), shake === k && ANIM.shake)} id={id} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} aria-invalid={st.st === "wrong" || undefined} aria-describedby={`${id}-reads ${id}-msg`} placeholder="Your answer" value={st.val} autoComplete="off" spellCheck={false}
                          onFocus={(e) => { setActive(k); if (compact) e.currentTarget.scrollIntoView({ block: "nearest" }); }} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); check(k); } }} />}
                    {!done && !compact && btns}
                  </div>
                  {!done && !compact && keys}
                  {!done && reads}
                  {hs.slice(0, st.clues).map((h, c) => <div key={c} className={cx(P.clueCard, ANIM.rise)}><b>Hint {c + 1}</b><div><Blocks blocks={h.content} /></div></div>)}
                  <div id={`${id}-msg`} role="status" className="contents">{st.msg && <div className={P.msg(st.msg[0])}>{st.msg[1]}</div>}</div>
                  {free && !done && st.wrong >= 2 && <SolutionsNote left={solLeft} />}
                  {st.st === "shown" && st.noSol && <LockedCard reason="solutions" small />}
                  {showN > 0 ? (
                    <div className={P.work}>
                      <span>Worked solution</span>
                      {sol.slice(0, showN).map((line, w) => (
                        <div key={w} className={cx(P.line, w === showN - 1 && ANIM.rise)}><div><Blocks blocks={line.content} /></div>{line.mark_type && <span className={P.lmk}>{line.mark_type}{line.mark_value}</span>}</div>
                      ))}
                      {showN < sol.length && (
                        <div className={P.arow}><span>What do you think the next line is?</span><button className={kb("s", true)} type="button" onClick={() => setPart(k, (s) => ({ ...s, work: s.work + 1 }))}>Show next line</button></div>
                      )}
                    </div>
                  ) : st.st === "right" && sol.length > 0 ? (
                    <><button className={P.ghostLeft} type="button" onClick={() => { if (!planStore.useSolution()) { showLock("solutions"); return; } setPart(k, (s) => ({ ...s, full: true })); }}>See the worked solution</button>{free && <SolutionsNote left={solLeft} className="ml-1" />}</>
                  ) : null}
                  {st.st === "right" && <div className={P.stamp}>{marksOf(p).map((m, i) => <span key={i} className={P.stampMark(false, st.fresh, i)}>{m}</span>)}{st.clues > 0 && <small className={P.stampNote}>hint used, full marks</small>}</div>}
                  {st.st === "shown" && <div className={P.stamp}><span className={P.stampMark(true, false)}>0</span><small className={P.stampNote}>shown</small></div>}
                </div>
              );
            })}
          {dock}
          </div>
          {chat.open && (
            <TutorPanel key={q.key} place="maths-practice" stage={stage} onClose={() => setChat((c) => ({ ...c, open: false }))}
              src={mathsTutorSource(q, { wrong: ps.reduce((a, x) => a + x.wrong, 0), clues: ps.reduce((a, x) => a + x.clues, 0), done: doneQ, quick: quick.current, pace, parts: ps.map((x) => ({ wrong: x.wrong, guess: x.guess, done: x.st === "right" || x.st === "shown" })) })} />
          )}
        </div>
        {doneQ && (
          <div className={cx(P.total, ANIM.rise)}>
            <div className={P.totalIn}>
              <div>
                <h3 className={cx(P.totalH, "flex items-center gap-2 [&_svg]:h-5 [&_svg]:w-5", gaveQ && "text-[#9a3a24]")}>{gaveQ ? <CrossIcon /> : <CheckIcon />}{cleanQ ? "Right first try" : gaveQ ? "Shown" : "Got there"} · {thisGot} / {q.marks} mark{q.marks === 1 ? "" : "s"}</h3>
                <p>{gaveQ ? (ps.some((x) => x.noSol) ? "A new version comes back tomorrow in Review." : "The working is saved in your notes. A new version comes back tomorrow in Review.") : cleanQ ? "Right first try, so it doesn't need to come back for review." : "Full marks. A new version comes back tomorrow to check it stuck."}</p>
              </div>
              <div className={P.trow}>
                {onReport && <button className={P.ghost} type="button" onClick={() => onReport(q.key)}>Report a problem</button>}
                <button className={kb()} type="button" onClick={nextQ}>{n + 1 < questions.length ? "Next question" : "See your paper score"}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div></CompactLayer>
  );
}
