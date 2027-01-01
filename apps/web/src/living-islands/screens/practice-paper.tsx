"use client";

import { planGate, planStore, usePlan, useSolutionsLeft } from "../billing/plan-store";
import { LockedCard, SolutionsNote, TutorLockLabel, showLock } from "../components/plan-lock";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";

import { type Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { RollingNumber } from "../components/rolling-number";
import { HornbillPortrait } from "../components/hornbills";
import { MathsKeys, acceptsExact, insertAtCaret } from "../components/maths-keys";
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
import type { PracticeLive } from "../api/practice-live";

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
  /** Port slice 3a: a real practice session. The server serves one question at a time and marks every Check (one
   *  attempt covers all parts); hints and the worked solution come from it. `questions` is then ignored. */
  live?: PracticeLive;
  /** The server's schedule for questions on a completed live paper. */
  reviewReturns?: Record<string, string>;
  /** Port slice 9: the real AI tutor for the current live question. It stays mounted while the question is shown, so
   *  closing the panel keeps the chat; it draws nothing while `open` is false. */
  tutor?: (o: { open: boolean; onClose: () => void }) => ReactNode;
  /** The tip that points at the AI tutor button: shown after the first wrong try while `due()`, then `seen()` is called. */
  tutorTip?: { due: () => boolean; seen: () => void };
}

export function PracticePaper({ questions, mode, pill, stage, xp: xp0, onClose, onFinish, onReport, from, live, reviewReturns, tutor, tutorTip }: PracticePaperProps) {
  /* phase 19: phone and tablet get the one-column paper (learn-ui PC) and a sticky Check bar */
  const P = usePaper(), compact = useCompact();
  /* phase 21: the free plan counts worked solutions (5 a week) and locks the AI tutor; the full plan changes nothing */
  const free = usePlan().kind === "free", solLeft = useSolutionsLeft();
  const [n, setN] = useState(0);
  const [partStates, setPs] = useState<PartState[]>(() => fresh((live ? live.question : questions[0]) ?? { parts: [] } as unknown as Question));
  const [roll, setRoll] = useState(0);
  /* phone: the part whose answer box was last focused; the docked Check row and keypad act on it */
  const [active, setActive] = useState(0);
  const [xp, setXp] = useState(xp0);
  /* G30: the hornbill dance only while Celebrations is on (and motion isn't reduced) */
  const party = useCelebrations();
  const focus = useFocusLook();
  const [say, setSay] = useState<{ text: string; happy: boolean; anim?: "hop" | "dance" }>({ text: "Read the question twice. What is it really asking for?", happy: false });
  const [sitting, setScores] = useState<Score[]>([]);
  const [result, setResult] = useState(false);
  const [chat, setChat] = useState<{ open: boolean; log: number[] }>({ open: false, log: [] });
  const [shake, setShake] = useState<number | null>(null);
  const [tip, setTip] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  /* pacing (W81): when this question appeared, and whether its first wrong answer was too quick to be a real try */
  const t0 = useRef(Date.now());
  const quick = useRef(false);
  const q = (live ? live.question : questions[n]) ?? ({ key: "", title: "", difficulty: 1, calc: false, marks: 0, stem: [], parts: [] } as Question);
  /* live: the paper's length and where we are come from the session; one question is loaded at a time */
  const count = live ? live.total : questions.length, at = live ? Math.max(0, live.position - 1) : n;
  const liveKey = live?.question ? `${live.question.key}:${live.question.revision ?? 0}:${live.position}` : "";
  /* a new live question: fresh parts (hints already opened before a reload come back with the question) */
  useEffect(() => {
    if (!live?.question) return;
    setPs(fresh(live.question)); setActive(0); t0.current = Date.now(); quick.current = false;
    paperRef.current?.scrollTo({ top: 0 });
  }, [liveKey]); // eslint-disable-line react-hooks/exhaustive-deps
  /* the reset above lands one render after a new question arrives, so until then use fresh parts of the right length
     (a two-part question after a one-part one would otherwise read a part that does not exist yet) */
  const ps = partStates.length === q.parts.length ? partStates : fresh(q);
  const doneQ = ps.length > 0 && ps.every((s) => s.st === "right" || s.st === "shown");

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

  /* the tutor is for lesson practice and reviews; a checkpoint is a test */
  const tutorPaper = live?.mode === "guided_practice" || live?.mode === "retry_review";
  /* live: one Check marks every part on the server; parts already right are sent again unchanged */
  const liveCheck = async () => {
    if (!live || live.busy) return;
    const open = ps.map((s, k) => ({ s, k })).filter(({ s }) => s.st !== "right" && s.st !== "shown");
    const blank = open.find(({ s }) => !s.val.trim());
    if (blank) return setPart(blank.k, (s) => ({ ...s, msg: ["no", "Type your answer first."] }));
    const r = await live.check(ps.map((s) => s.val));
    if (!r) return;
    if (r.formatError) {
      setPs((all) => all.map((s, k) => (r.parts[k]?.error ? { ...s, msg: ["no", r.parts[k]!.error!] } : s)));
      return;
    }
    const wrongNow = r.parts.some((x) => !x.right);
    const next = ps.map((s, k): PartState => {
      if (s.st === "right" || s.st === "shown") return s;
      if (r.parts[k]?.right) return { ...s, st: "right", fresh: true, msg: null };
      const wrong = s.wrong + 1;
      return { ...s, wrong, st: "wrong", msg: ["no", `Not quite. ${live.attempts + 1 >= 2 ? "Try again or take a hint (hints never cost marks), or tap Show me how to see the working." : "Check your working and try again. Hints never cost marks."}`] };
    });
    setPs(next);
    if (wrongNow && tutor && tutorPaper && tutorTip?.due()) { setTip(true); tutorTip.seen(); }
    if (wrongNow) { setRoll(0); playSfx("wrong"); setSay((v) => ({ ...v, happy: false, anim: undefined })); return; }
    playSfx("right"); setRoll((x) => x + 1);
    setSay({ text: next.every((x) => !x.wrong && !x.clues) ? "Yes! Right first try." : "Yes! You got there.", happy: true, anim: "hop" });
    finishQ(next);
  };
  const liveHint = async () => {
    if (!live) return;
    const before = live.hintStage;
    await live.hint();
    if (live.hintStage === before && before >= 2) return;
    setPs((all) => all.map((s) => ({ ...s, clues: s.clues + 1 }))); /* a hint makes this question not "clean" */
    playSfx("hint");
    setSay({ text: live.hintStage + 1 >= 2 ? "Last hint. You're close." : "Here's a hint. Hints never cost marks.", happy: false, anim: "hop" });
  };
  const liveGiveUp = async () => {
    if (!live || !live.solutionAvailable) return;
    const outcome = await live.showSolution();
    if (!outcome) return;
    const skipped = outcome === "skipped";
    if (!skipped) planStore.useSolution(); /* the free plan's count on screen; the server keeps the real one */
    const next = ps.map((s): PartState => (s.st === "right" ? s : { ...s, st: "shown", work: skipped ? 0 : 1, noSol: skipped, msg: null }));
    setPs(next); setRoll(0);
    playSfx("showMe");
    setSay({ text: skipped ? "Skipped. This week's 5 worked solutions are used up, so read the hints again. More on Monday." : "No problem. Let's walk through it one line at a time.", happy: false });
    finishQ(next);
  };

  const check = (k: number) => {
    if (live) { void liveCheck(); return; }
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
    if (live) { void live.next(); setTip(false); setChat({ open: false, log: [] }); setSay({ text: "Read the question twice. What is it really asking for?", happy: false }); return; }
    if (n + 1 < questions.length) {
      setN(n + 1); setPs(fresh(questions[n + 1]!)); setActive(0); setChat({ open: chat.open, log: [] });
      setSay({ text: "Read the question twice. What is it really asking for?", happy: false });
      paperRef.current?.scrollTo({ top: 0 });
    } else {
      setResult(true);
      const got = sitting.reduce((a, s) => a + s.got, 0), max = sitting.reduce((a, s) => a + s.max, 0);
      setSay({ text: got === max ? "Full marks on the whole paper!" : "Every mark here is one you earned yourself.", happy: true, anim: "dance" });
    }
  };

  const showResult = result || Boolean(live?.completed);
  /* Calm islands: the week row on the result (today counts: they just practised) */
  const week = useWeek(true);

  const tutorShown = Boolean(tutor && live && !showResult && tutorPaper && (chat.open || (live.attempts > 0 && !live.attempt?.right)));

  /* the first wrong try: the hornbill points at the tutor button. Laptop: under the button, one
     line high so it stays above the question. Phone and tablet, where the
     button can sit anywhere in a wrapped bar: a strip under the bar. Never takes the focus from the answer box. */
  const tipCard = tip && tutorShown && !chat.open && (
    <div role="status" className={cx("flex items-center gap-3 border-2 border-[#f2a93b] bg-[#fdf0d5] p-3 text-left text-[15px] leading-[1.4] font-bold text-[#0f3d40]", ANIM.rise,
      compact ? "mx-2 mt-2 flex-none rounded-[16px]" : "absolute top-full right-0 z-[50] mt-2.5 w-[500px] rounded-[16px] py-1! shadow-[0_12px_32px_rgb(15_61_64/0.16)]")}>
      {!compact && <span aria-hidden className="absolute -top-[9px] right-8 size-4 rotate-45 border-t-2 border-l-2 border-[#f2a93b] bg-[#fdf0d5]" />}
      <span aria-hidden className="flex-none"><HornbillPortrait stage={stage} size={48} mood="happy" /></span>
      <span className="min-w-0 flex-1">Stuck? Ask the AI tutor. It helps you step by step.</span>
      <button type="button" onClick={() => setTip(false)} className="min-h-11 flex-none cursor-pointer rounded-[8px] px-2 font-extrabold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-[#0f3d40]">Got it</button>
    </div>
  );

  const top = (labelText: string) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Leave practice" onClick={onClose}>{XICON}</button>
      <h1 className={P.topEye}>{labelText}</h1>
      <div className={P.dots} style={{ gridTemplateColumns: `repeat(${Math.max(1, count)},1fr)` }} aria-hidden>
        {Array.from({ length: count }, (_, i) => <i key={i} className={P.dot(i < at || (i === at && doneQ) || showResult ? "on" : i === at ? "now" : "")} />)}
      </div>
      <span className={P.count} aria-label={`Question ${Math.min(at + 1, count)} of ${count}`}>{showResult ? count : at + 1} of {count}</span>
      <div className={P.roll(roll >= 3)} title="Answers right in a row">{roll >= 3 ? "On a roll!" : "In a row"}{[0, 1, 2, 3, 4].map((i) => <b key={i} className={P.rollDot(i < Math.min(roll, 5))} />)}</div>
      {/* live: XP comes from the engagement API (slice 11) */}
      {!live && <span className={P.xp} title="XP"><RollingNumber value={xp} /> XP</span>}
      {!showResult && !live && <button className={P.ask} type="button" aria-pressed={chat.open} onClick={() => { if (planGate("tutor")) return; setChat((c) => ({ ...c, open: !c.open })); }}>{free ? <TutorLockLabel /> : "AI tutor"}</button>}
      {/* live: the tutor opens after a first wrong try, on lesson practice and reviews only (the server checks this too) */}
      {tutorShown && <span className="relative flex-none">
        <button className={P.ask} type="button" aria-pressed={chat.open} onClick={() => { setTip(false); setChat((c) => ({ ...c, open: !c.open })); }}>AI tutor</button>
        {!compact && tipCard}
      </span>}
    </div>
  );
  const buddy = (
    <div className={P.buddy}>
      <div key={`${n}-${say.text}`} className={cx(P.bird, say.anim && (say.anim !== "dance" || party) && ANIM[say.anim])}><HornbillPortrait stage={stage} size={170} mood={say.happy || result ? "happy" : "calm"} /></div>
      <div className={P.say} role="status">{say.text}</div>
    </div>
  );

  if (live && !live.question && !live.completed) {
    if (!live.error) return <p role="status" className="p-8 text-center">Loading</p>;
    /* a paper that could not be opened (an old or someone else's link): say so and offer a way back (glitch maths #11) */
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center" role="alert">
        <p className="m-0">{live.error}</p>
        <button className={kb()} type="button" onClick={onClose}>Back to the map</button>
      </div>
    );
  }
  if (showResult) {
    /* live: the server's record of every question in the session, so a reload or a later visit shows the whole paper
       (glitch maths #3); this sitting's own rows are the fallback, and keep their "maybe a guess" flag */
    const server = live?.summary?.questions ?? [];
    const whole = live ? server.length > 0 : false;
    const here = (key: string) => sitting.find((s) => s.key === key);
    const scores: Score[] = whole ? server.map((r) => ({
      key: r.stable_key, title: r.title, got: r.marks_awarded, max: r.marks_available, gave: r.status === "gave_up",
      clean: r.status !== "incorrect" && r.status !== "gave_up" && r.incorrect_attempts === 0 && r.highest_hint_stage === 0,
      /* the server's time runs from when the question was first shown, breaks included; this sitting's own is closer */
      secs: here(r.stable_key)?.secs ?? r.seconds, pace: mathsPace(r.marks_available), guess: here(r.stable_key)?.guess ?? false,
    })) : sitting;
    const total = scores.reduce((a, s) => a + s.got, 0), max = scores.reduce((a, s) => a + s.max, 0);
    const first = scores.filter((s) => s.clean).length, gave = scores.filter((s) => s.gave).length;
    const inSitting = whole ? "" : " this sitting";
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
              {/* live: the whole paper's result comes from the session (a reload loses this sitting's per-question rows) */}
              <h2 className={P.big}>{live?.summary ? `${live.summary.correct_count} of ${live.summary.question_count} right` : <><RollingNumber value={total} from={0} delay={400} /> / {max} marks</>}</h2>
              {/* Calm islands: three result tiles (questions, accuracy, time) and this week's islands */}
              <ResultTiles compact={compact} className="max-w-[560px]" tiles={[
                { label: "Questions", value: String(count), note: live?.summary ? `${live.summary.correct_count} right, ${live.summary.gave_up_count} shown` : `${first} right first try` },
                live?.summary
                  ? { label: "Accuracy", value: pctOf(live.summary.correct_count, live.summary.question_count), note: `${total} of ${max} marks${inSitting}` }
                  : { label: "Accuracy", value: pctOf(total, max), note: `${total} of ${max} marks` },
                { label: "Time", ...clockOf(scores.reduce((a, s) => a + s.secs, 0)) },
              ]} />
              {/* live: the week row needs the practice-days API (slice 6); the sample week is not shown */}
              {!live && <WeekIslands days={week} compact={compact} />}
              {live
                ? <p>{first} right first try{inSitting}.{back ? ` ${back} come${back === 1 ? "s" : ""} back in Review${gave ? ` (${gave} with the answer shown)` : ""}.` : ""}</p>
                : <p>{first} of {questions.length} right first try.{back ? ` ${back} come${back === 1 ? "s" : ""} back tomorrow in Review${gave ? ` (${gave} with the answer shown)` : ""}.` : ""}</p>}
              <ol className={P.rlist}>
                {scores.map((s, k) => (
                  <li key={k} className={P.rli}><span className={P.rn}>{k + 1}</span><span className={P.rt}>{s.title}{from?.[k] ? <em> · {from[k]}</em> : null}</span><em>{s.gave || !s.clean ? (live ? reviewReturns?.[s.key] ? `Review · ${reviewReturns[s.key]}` : "back in Review" : "back tomorrow") : "right first try"}{s.guess ? " · quick, maybe a guess" : ""} · {took(s.secs)}</em><span className={P.rm(!s.got)}>{s.got} / {s.max}</span></li>
                ))}
              </ol>
              {pacing.tips.length > 0 && (
                <div className="rounded-[12px] border-2 border-ns-dark bg-[#fff6dc] px-3 py-2 text-[14px]" role="note" aria-label="Pacing">
                  <b>Pacing.</b> {pacing.tips.join(" ")}
                </div>
              )}
              {/* live: the server never counts a paper with Show me how towards Learned (progress_repository: gave_up_count == 0),
                  so say so instead of a bare "the map shows what opens next" (glitch maths #9) */}
              {live?.mode === "guided_practice" && gave > 0 && <p role="note"><b>Show me how was used on {gave} question{gave === 1 ? "" : "s"}, so this paper doesn&apos;t count towards Learned.</b> To reach Learned and open the next lesson, finish a paper without Show me how.</p>}
              <p>{live ? "Your progress is saved. The map shows what opens next." : mode === "again" ? null : <>Finishing the paper opens the next lesson. {level === "Solid" ? <>Your skill meter for this lesson is now at least <b>Learned</b>.</> : level === "Familiar" ? "Your skill meter moved up a step. Score 80% on a paper to reach Learned." : "Score 80% on a paper to reach Learned on the skill meter."} </>}{live ? null : "Practise again any time for fresh questions from the full bank."}</p>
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
        {top(`${live?.mode === "retry_review" ? "Review" : "Practice"} · Q${at + 1} of ${count}`)}
        {compact && tipCard}
        <div className={P.body(chat.open)}>
          {!chat.open && buddy}
          <div className={P.paper("", doneQ)} ref={paperRef}>
            <div className={P.meta}>
              {/* audit F-080: a long syllabus line gets a 12px box instead of a pill that wraps to three lines.
                  No topic or difficulty while answering (William, 7 Dec 2026): a mixed paper says only that it is mixed;
                  a lesson's own paper keeps the lesson the student opened. The results list names each question's lesson. */}
              {(() => { const t = from ? "Mixed practice" : pill; return <span className={cx(P.pill(), t.length > 32 && "rounded-[0.75rem]! normal-case leading-[1.3]")}>{t}</span>; })()}
              <span className={P.pill(q.calc)}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
              <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
              <span className={P.pill()} title="Exam pace: about 1.5 minutes a mark. Take longer while you're learning.">Exam pace {paceLabel(pace)}</span>
            </div>
            {q.stem.length > 0 && <div className={P.stem}><Blocks blocks={q.stem} /></div>}
            {q.parts.map((p, k) => {
              const st = ps[k]!, done = st.st === "right" || st.st === "shown", hs = p.hints ?? [], sol = p.solution ?? [], showN = st.full ? sol.length : st.work;
              const id = `qAns${k}`;
              const setVal = (val: string) => setPart(k, (s) => ({ ...s, val, st: s.st === "wrong" ? "open" : s.st }));
              const keys = <MathsKeys exact={acceptsExact(p.response)} onKey={(key) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) setVal(insertAtCaret(el, key)); }} />;
              /* "reads as" only while typing and only when it differs from what was typed (not repeated after Check) */
              const shown = st.val && st.st !== "wrong" ? readsAs(st.val) : "";
              const reads = <div id={`${id}-reads`} className={P.reads} dangerouslySetInnerHTML={{ __html: shown && shown !== st.val ? shown : "" }} />;
              /* live: one Check, one hint ladder (2 stages) and one Show me how for the whole question, on its first open part */
              const liveBtns = live && k === (compact ? dockK : firstOpen) ? (
                <>
                  <button className={kb("", true)} type="button" disabled={live.busy} onClick={() => void liveCheck()}>{live.busy ? "Checking…" : q.parts.length > 1 ? "Check all parts" : "Check"}</button>
                  {live.mode !== "checkpoint" && <button className={P.clue} type="button" disabled={live.busy || live.hintStage >= 2} onClick={() => void liveHint()}>{live.hintStage >= 2 ? "No more hints" : `Hint (${live.hintStage + 1} of 2)`}</button>}
                  {live.mode !== "checkpoint" && <span className="inline-flex flex-col items-start">
                    <button className={P.ghost} type="button" disabled={live.busy || !live.solutionAvailable} aria-describedby={!live.solutionAvailable ? `qGive${k}` : undefined} onClick={() => void liveGiveUp()}>{!live.solutionAvailable && <Lock size={14} aria-hidden className="mr-1 inline-block align-[-2px]" />}Show me how</button>
                    {!live.solutionAvailable && <span id={`qGive${k}`} className="px-1.5 text-[13px] font-bold text-[#5f716f]">{live.attempts >= 1 ? "Opens after 1 more wrong try" : "Opens after 2 wrong tries"}</span>}
                    {free && <SolutionsNote left={solLeft} className="px-1.5" />}
                  </span>}
                </>
              ) : null;
              const btns = live ? liveBtns : (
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
                <div className={cx(P.bar, "mt-auto")}>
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
                          onFocus={() => setActive(k)} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); check(k); } }} />}
                    {!done && !compact && btns}
                  </div>
                  {!done && !compact && keys}
                  {!done && reads}
                  {(live ? hs : hs.slice(0, st.clues)).map((h, c) => <div key={c} className={cx(P.clueCard, ANIM.rise)}><b>Hint {c + 1}</b><div><Blocks blocks={h.content} /></div></div>)}
                  <div id={`${id}-msg`} role="status" className="contents">{st.msg && <div className={P.msg(st.msg[0])}>{st.msg[1]}</div>}</div>
                  {free && !live && !done && st.wrong >= 2 && <SolutionsNote left={solLeft} />}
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
                  {st.st === "right" && <div className={P.stamp}>{(live && !marksOf(p).length ? [`${maxOf(p)}/${maxOf(p)}`] : marksOf(p)).map((m, i) => <span key={i} className={P.stampMark(false, st.fresh, i)}>{m}</span>)}{st.clues > 0 && <small className={P.stampNote}>hint used, full marks</small>}</div>}
                  {st.st === "shown" && <div className={P.stamp}><span className={P.stampMark(true, false)}>0</span><small className={P.stampNote}>shown</small></div>}
                </div>
              );
            })}
          {dock}
          {live?.error && <div role="alert" className={P.msg("no")}>{live.error}</div>}
          {/* live: a question can be reported before it is finished, when it looks wrong */}
          {live && onReport && !doneQ && <button className={cx(P.ghost, "self-start")} type="button" onClick={() => onReport(q.key)}>Report a problem</button>}
          </div>
          {live && tutor?.({ open: chat.open && tutorShown, onClose: () => setChat((c) => ({ ...c, open: false })) })}
          {!live && chat.open && (
            <TutorPanel key={q.key} place="maths-practice" stage={stage} onClose={() => setChat((c) => ({ ...c, open: false }))}
              src={mathsTutorSource(q, { wrong: ps.reduce((a, x) => a + x.wrong, 0), clues: ps.reduce((a, x) => a + x.clues, 0), done: doneQ, quick: quick.current, pace, parts: ps.map((x) => ({ wrong: x.wrong, guess: x.guess, done: x.st === "right" || x.st === "shown" })) })} />
          )}
        </div>
        {doneQ && (
          /* the bar stops short of an open tutor panel on a computer, so the panel's own box stays usable */
          <div className={cx(P.total, ANIM.rise, !compact && (live ? chat.open && tutorShown : chat.open) && "right-[520px]")}>
            <div className={cx(P.totalIn, !compact && (live ? chat.open && tutorShown : chat.open) && "w-auto px-10")}>
              <div>
                <h3 className={cx(P.totalH, "flex items-center gap-2 [&_svg]:h-5 [&_svg]:w-5", gaveQ && "text-[#9a3a24]")}>{gaveQ ? <CrossIcon /> : <CheckIcon />}{cleanQ ? "Right first try" : gaveQ ? "Shown" : "Got there"} · {thisGot} / {q.marks} mark{q.marks === 1 ? "" : "s"}</h3>
                <p>{live ? (gaveQ ? "It comes back in Review on the server's schedule." : cleanQ ? "Right first try, so it doesn't need to come back for review." : "Full marks. It comes back in Review to check it stuck.") : gaveQ ? (ps.some((x) => x.noSol) ? "A new version comes back tomorrow in Review." : "The working is saved in your notes. A new version comes back tomorrow in Review.") : cleanQ ? "Right first try, so it doesn't need to come back for review." : "Full marks. A new version comes back tomorrow to check it stuck."}</p>
              </div>
              <div className={P.trow}>
                {onReport && <button className={P.ghost} type="button" onClick={() => onReport(q.key)}>Report a problem</button>}
                <button className={kb()} type="button" disabled={live?.busy} onClick={nextQ}>{(live ? live.position < live.total : n + 1 < questions.length) ? "Next question" : "See your paper score"}</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div></CompactLayer>
  );
}
