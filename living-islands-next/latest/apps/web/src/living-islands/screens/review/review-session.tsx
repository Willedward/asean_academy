"use client";

import { planGate, planStore, usePlan, useSolutionsLeft } from "../../billing/plan-store";
import { LockedCard, SolutionsNote, TutorLockLabel, showLock } from "../../components/plan-lock";
import { useCelebrations } from "../misc/celebrate-store";
import { TutorPanel } from "../tutor-panel";
import { mathsTutorSource } from "../tutor-source";
import { isGuess, mathsPace } from "../../lib/pacing";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { type Stage } from "../../art/hornbill-art";
import { AssetContext, Blocks } from "../../components/blocks";
import { HornbillPortrait } from "../../components/hornbills";
import { MathsKeys, insertAtCaret } from "../../components/maths-keys";
import { lessonAt } from "../../content/sample-course";
import type { Question, QuestionPart } from "../../content/types";
import { checkAnswer, readsAs } from "../../lib/answer-check";
import { playSfx, playSfxLater } from "../../lib/sfx";
import { ANIM, cx, kb, useCompact, usePaper } from "../learn-ui";
import { ISLANDS } from "../../course";
import { sampleProgress } from "../../sample-data";
import {
  PRACTICE_XP_PER_MARK, REVIEW_XP_PER_MARK, emptyLog,
  type MathsSpot, type Outcome, type ReviewItem, type TryAgainLog,
} from "./retry-rules";
import { codeOf, dailyMixed, lessonTitle, sampleReviewAsset, samplePool, siblingFor } from "./review-data";
import { nextBackLine, useTryAgainCounts } from "../../student-store";
import { LADDER_STEPS, SAMPLE_TEST_DAY, SAMPLE_TODAY, ladderLeft, ladderOutcome, ladderSummary, ladderToday, logLadder, logMisses, type LadderItem } from "./spaced-ladder";
import { RvSim, TaDots, XpLine } from "./ta-dots";
import { RetryIcon } from "../../components/icons";
import { MistakeTap } from "./mistake-tap";

/* ------------------------------------------------------------------------------------------------
 * The question layer for Try again (prototype tamod.js startReview, rvWhy, rvLine, rvResult, on the practice
 * runtime renderQ / qTotal) and for the mixed review on the Practise page.
 *   review  today's Try again questions (up to 5). Each has a "Why it's back" box with its ladder dots; after each
 *           question the bottom bar says where it goes next. Double XP. Phase 18: the spaced ladder (spaced-ladder.ts,
 *           // NEW for William; his rules are retryOutcome in retry-rules.ts): steps 1 to 5 at 1, 3, 7, 16, 35 days,
 *           each comeback a new version of the question.
 *           The result lists every question with its new place on the ladder: Done, or See the whole list.
 *   mixed   phase 18 mixed practice (mixed-practice.ts): 3 from your last finished lesson and 6 from earlier lessons
 *           across the islands, weighted to weak or due ones (Practise page, Mixed review card). Practice rules:
 *           normal XP; given up or right with help joins Try again on step 1 (back tomorrow).
 * Hints never cost marks; Show me how opens after 2 wrong tries and shows the worked solution line by line.
 * In the app, the review queue API serves the questions and submitAttempt / revealHint / giveUp mark them.
 * ---------------------------------------------------------------------------------------------- */

type PartState = { st: "open" | "wrong" | "right" | "shown"; val: string; wrong: number; clues: number; msg: ["ok" | "no", string] | null; work: number; full: boolean; fresh: boolean; guess: boolean; /** phase 21: given up on the free plan with no worked solutions left this week */ noSol?: boolean };
type Score = { title: string; got: number; max: number; gave: boolean; clean: boolean };

/** What a finished session reports. `cleared` and `later` are question keys; `xp` is the new XP total. */
export interface ReviewFinish {
  cleared: string[];
  later: string[];
  xp: number;
  /** XP earned in this session. */
  gained: number;
  /** The Try again log with this session added: review mode moves each question on the ladder; mixed mode adds its
   *  misses on step 1, back tomorrow (T2-03). Pass it back to TryAgainPage. */
  log: TryAgainLog;
  /** Review mode: each answer as a spaced answer for the skill meter (mastery logSpaced). Empty for mixed. */
  spaced: { i: number; k: number; clean: boolean }[];
}

export interface ReviewSessionProps {
  mode: "review" | "mixed";
  stage: Stage;
  /** XP before the session (shown top right, counts up). */
  xp: number;
  onClose: () => void;
  /** "Save and leave" (the X or Escape) part way through: the questions answered so far, as a ReviewFinish whose log
   *  is not done yet, so the next session starts at the first question not answered. Without it, leaving saves nothing. */
  onSave?: (r: ReviewFinish) => void;
  /** `next` is "list" when the student pressed "See the whole list" on the result. */
  onFinish: (r: ReviewFinish, next?: "list") => void;
  /** Where the student is on the maths map. Defaults to the sample progress. */
  progress?: MathsSpot;
  /** What earlier sessions changed (from a previous onFinish). A finished review has nothing left today. */
  log?: TryAgainLog;
  onReport?: (questionKey: string) => void;
  /** The test day (spaced-ladder day number) the ladder squeezes to. Defaults to the sample's. */
  testDay?: number;
  /** Phase 43: a set made from a mock's mistakes (mode "mixed"). No XP, and its misses don't go into Try again. */
  set?: { title: string; items: LadderItem[] };
}

const marksOf = (p: QuestionPart) => (p.solution ?? []).filter((s) => s.mark_type).map((s) => `${s.mark_type}${s.mark_value}`);
const maxOf = (p: QuestionPart) => p.marks ?? (p.solution ?? []).reduce((a, s) => a + (s.mark_value ?? 0), 0);
const fresh = (q: Question): PartState[] => q.parts.map(() => ({ st: "open", val: "", wrong: 0, clues: 0, msg: null, work: 0, full: false, fresh: false, guess: false }));
const XICON = <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg>;
const START_SAY = "Read the question twice. What is it really asking for?";
/** Text colour for where a question goes next (prototype .rv-clear, .rv-up, .rv-help, .rv-gave). */
const KIND_TEXT: Record<Outcome["kind"], string> = { clear: "text-[#8a5a10]", up: "text-[#0e6b47]", help: "text-ns-ink", gave: "text-[#8a3418]" };

/** Mixed review (phase 18): 3 from the last finished lesson, 6 from earlier ones (review-data dailyMixed). */
export function mixedItems(m: MathsSpot): LadderItem[] {
  return dailyMixed(m).map(({ i, k, q }) => ({ i, k, q, orig: q, why: { w: "rev", st: 0, iv: 1, txt: "", short: "" }, st: 0, iv: 1, sim: false, txt: "", step: 1, gap: 1 }));
}

/** Practice rules for the mixed review (same lines as the practice paper): a miss joins Try again on step 1. */
const mixedOutcome = (gave: boolean, clean: boolean): Outcome =>
  gave ? { days: 1, st: 1, kind: "gave", txt: "Back tomorrow", sub: "The working is saved in your notes" }
    : clean ? { days: 0, st: 0, kind: "up", txt: "Right first try", sub: "It doesn't need to come back" }
    : { days: 1, st: 1, kind: "help", txt: "Back tomorrow", sub: "Full marks. A new version comes back to check it stuck" };

export function ReviewSession({ mode, stage, xp: xp0, onClose, onSave, onFinish, progress, log, onReport, testDay = SAMPLE_TEST_DAY, set }: ReviewSessionProps) {
  const tryAgainNow = useTryAgainCounts();
  const spot = progress ?? sampleProgress.maths;
  const review = mode === "review";
  const items = useMemo(() => (set ? set.items : review ? ladderLeft(ladderToday(spot, samplePool, codeOf, siblingFor), log) : mixedItems(spot)), [set, review, log, spot]);
  const questions = items.map((x) => x.q);
  const perMark = review ? REVIEW_XP_PER_MARK : PRACTICE_XP_PER_MARK;
  /* phase 19: the one-column paper on phone and tablet (learn-ui PC), sticky Check bar, tutor as a bottom sheet */
  const P = usePaper(), compact = useCompact();
  /* phase 21: the free plan counts worked solutions (5 a week) and locks the AI tutor; the full plan changes nothing */
  const free = usePlan().kind === "free", solLeft = useSolutionsLeft();

  const [n, setN] = useState(0);
  const [ps, setPs] = useState<PartState[]>(() => (items[0] ? fresh(items[0].q) : []));
  const [roll, setRoll] = useState(0);
  /* phone: the part whose answer box was last focused; the docked Check row and keypad act on it */
  const [active, setActive] = useState(0);
  const [xp, setXp] = useState(xp0);
  /* G30: the hornbill dance only while Celebrations is on (and motion isn't reduced) */
  const party = useCelebrations();
  const [say, setSay] = useState<{ text: string; happy: boolean; anim?: "hop" | "dance" }>({ text: START_SAY, happy: false });
  const [scores, setScores] = useState<Score[]>([]);
  const [res, setRes] = useState<Outcome[]>([]);
  const [result, setResult] = useState(false);
  const [chat, setChat] = useState<{ open: boolean; log: number[] }>({ open: false, log: [] });
  const [shake, setShake] = useState<number | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);

  /* the X and Escape: "Save and leave" keeps what was answered (leave is set below, once the session's state is known) */
  const leaveRef = useRef<() => void>(onClose);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") leaveRef.current(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  /* pacing (W81, T3-26): when this question appeared, and whether its first wrong answer was too quick to be a real try */
  const t0 = useRef(Date.now());
  const quick = useRef(false);
  useEffect(() => { (document.getElementById("qAns0") as HTMLInputElement | null)?.focus(); t0.current = Date.now(); quick.current = false; }, [n]);

  const shell = (label: string, children: ReactNode) => (
    <AssetContext.Provider value={sampleReviewAsset}>
      <div className={P.root} data-ui="study" data-li-learn={compact || undefined}>
        <div className={P.q3} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
      </div>
    </AssetContext.Provider>
  );
  const top = (labelText: string, doneQ: boolean) => (
    <div className={P.top}>
      <button className={P.xbtn} type="button" aria-label="Save and leave" onClick={() => leaveRef.current()}>{XICON}</button>
      <h1 className={P.topEye}>{labelText}</h1>
      <div className={P.dots} style={{ gridTemplateColumns: `repeat(${Math.max(1, questions.length)},1fr)` }} aria-hidden>
        {questions.map((_, i) => <i key={i} className={P.dot(i < n || (i === n && doneQ) || result ? "on" : i === n ? "now" : "")} />)}
      </div>
      <div className={P.roll(roll >= 3)} title="Answers right in a row">{roll >= 3 ? "On a roll!" : "In a row"}{[0, 1, 2, 3, 4].map((i) => <b key={i} className={P.rollDot(i < Math.min(roll, 5))} />)}</div>
      {!set && <span className={P.xp} title="XP"><span>{xp.toLocaleString("en-US")}</span> XP</span>}
      {!result && questions.length > 0 && <button className={P.ask} type="button" aria-pressed={chat.open} onClick={() => { if (planGate("tutor")) return; setChat((c) => ({ ...c, open: !c.open })); }}>{free ? <TutorLockLabel /> : "AI tutor"}</button>}
    </div>
  );
  const buddy = (
    <div className={P.buddy}>
      <div key={`${n}-${say.text}`} className={cx(P.bird, say.anim && (say.anim !== "dance" || party) && ANIM[say.anim])}><HornbillPortrait stage={stage} size={170} mood={say.happy || result ? "happy" : "calm"} /></div>
      <div className={P.say} role="status">{say.text}</div>
    </div>
  );

  /* nothing due (or today's review already done) */
  if (!items.length) {
    leaveRef.current = onClose;
    return shell("Review", <>
      {top(review ? "Review" : "Mixed review", false)}
      <div className={P.body()}>
        <div className={P.buddy}><div className={P.bird}><HornbillPortrait stage={stage} size={170} mood="happy" /></div><div className={P.say} role="status">All caught up!</div></div>
        <div className={P.paper("intro")}>
          <div className={P.meta}><span className={P.pill()}>{review ? "Review · today" : "Mixed review"}</span></div>
          <h2 className={P.bigIntro}>{review && log?.done ? "All done for today" : "Nothing to review today"}</h2>
          <p>{review ? nextBackLine(tryAgainNow) : "Finish some lessons first, and they show up here."}</p>
          <div className={P.trow}><button className={kb()} type="button" onClick={onClose}>Done</button></div>
        </div>
      </div>
    </>);
  }

  const item = items[n]!, q = item.q;
  const doneQ = ps.every((s) => s.st === "right" || s.st === "shown");
  const setPart = (k: number, f: (s: PartState) => PartState) => setPs((all) => all.map((s, i) => (i === k ? f(s) : s)));

  /* record the question once every part is answered or shown (prototype qAfter + taRecord) */
  const finishQ = (next: PartState[]) => {
    if (!next.every((s) => s.st === "right" || s.st === "shown")) return;
    let got = 0;
    q.parts.forEach((p, k) => { if (next[k]!.st === "right") got += maxOf(p); });
    const gave = next.some((x) => x.st === "shown"), clean = next.every((x) => x.st === "right" && !x.wrong && !x.clues);
    setScores((s) => [...s, { title: q.title, got, max: q.marks, gave, clean }]);
    const out = review ? ladderOutcome(item, gave, clean, SAMPLE_TODAY, testDay) : mixedOutcome(gave, clean);
    setRes((r) => [...r, out]);
    if (out.kind === "clear") playSfxLater("mastered", 250); /* a Try again question cleared (prototype taRecord hook) */
  };

  const check = (k: number) => {
    const p = q.parts[k]!, st = ps[k]!;
    if (!st.val.trim()) return setPart(k, (s) => ({ ...s, msg: ["no", "Type your answer first."] }));
    if (checkAnswer(p.response, st.val)) {
      const next = ps.map((s, i) => (i === k ? { ...s, st: "right" as const, fresh: true, msg: null } : s));
      setPs(next);
      playSfx("right");
      setRoll((r) => r + 1);
      setXp((x) => x + perMark * maxOf(p));
      const all = next.every((s) => s.st === "right" || s.st === "shown");
      setSay({ text: all ? (next.every((s) => s.st === "right") ? "Full marks! Ready for the next one?" : "Nice work getting through it. Read the working once more.") : st.wrong || st.clues ? "Yes! You got there." : "Yes! Right first try.", happy: true, anim: all ? "dance" : "hop" });
      finishQ(next);
    } else {
      const wrong = st.wrong + 1;
      /* the guess check, as on the practice paper: a first wrong answer much faster than exam pace is a guess */
      const fast = wrong === 1 && !quick.current && ps.every((x) => !x.wrong) && isGuess((Date.now() - t0.current) / 1000, mathsPace(q.marks), false);
      if (fast) quick.current = true;
      setPart(k, (s) => ({ ...s, wrong, guess: s.guess || fast, st: "wrong", msg: ["no", `Not quite. ${wrong >= 2 ? "Try again or take a hint (hints never cost marks), or tap Show me how to see the working." : fast ? "You answered very fast. Read the question again, then try." /* audit F-012 */ : "Check your working and try again."}`] }));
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
    if (n + 1 < items.length) {
      setN(n + 1); setPs(fresh(items[n + 1]!.q)); setActive(0); setChat({ open: chat.open, log: [] });
      setSay({ text: START_SAY, happy: false });
      paperRef.current?.scrollTo({ top: 0 });
    } else {
      setResult(true);
      const gv = res.filter((x) => x.kind === "gave").length;
      setSay({ text: review ? (gv ? "Good work. The tricky ones come back soon, and that's the point." : "Every one of these is sticking!") : set ? "Done. These were the topics that cost you the most." : "Mixed review done. Older topics stay fresh this way.", happy: true, anim: "dance" });
    }
  };
  const report = (finished: boolean): ReviewFinish => {
    const cleared = items.filter((_, k) => res[k]?.kind === "clear").map((x) => x.q.key);
    const later = items.filter((_, k) => res[k] && res[k]!.days > 0).map((x) => x.q.key);
    const done = items.flatMap((it, k) => (res[k] ? [{ it, out: res[k]! }] : []));
    const nextLog = review ? logLadder(log ?? emptyLog(), items, res, finished)
      : logMisses(log ?? emptyLog(), done.map(({ it, out }) => ({ i: it.i, k: it.k, q: it.q, gaveUp: out.kind === "gave", clean: out.kind === "up" })), "practice", SAMPLE_TODAY, testDay);
    const spaced = review ? done.map(({ it, out }) => ({ i: it.i, k: it.k, clean: out.kind === "up" || out.kind === "clear" })) : [];
    /* leaving part way: XP from a question not finished yet is left out, as it starts again next time */
    const open = finished || res[n] ? 0 : q.parts.reduce((a, p, k) => a + (ps[k]?.st === "right" ? perMark * maxOf(p) : 0), 0);
    return { cleared, later, xp: xp - open, gained: xp - open - xp0, log: nextLog, spaced };
  };
  const finish = (next?: "list") => onFinish(report(true), next);
  /* Save and leave: on the result it is the same as Done; part way through, the answered questions are kept */
  leaveRef.current = () => {
    if (result) return finish();
    if (onSave && res.length) onSave(report(false));
    onClose();
  };

  const pill = (it: ReviewItem) => set ? `${codeOf(it.i)} · ${ISLANDS[it.i]?.title ?? ""}` : `${codeOf(it.i)} · ${lessonAt(it.i, it.k)?.title ?? lessonTitle(it.i, it.k)}`;

  /* ---------------- result (prototype rvResult) ---------------- */
  if (result) {
    const gain = xp - xp0;
    if (!review) {
      const total = scores.reduce((a, s) => a + s.got, 0), max = scores.reduce((a, s) => a + s.max, 0);
      const first = scores.filter((s) => s.clean).length, gave = scores.filter((s) => s.gave).length;
      return shell(set ? `${set.title}: result` : "Mixed review result", <>
        {top(set ? `${set.title} done` : "Mixed review done", true)}
        <div className={P.body()}>
          {buddy}
          <div className={P.paper("score")}>
            <div className={P.meta}><span className={P.pill()}>{set ? set.title : <>Mixed review · {new Set(items.map((x) => x.i)).size} islands</>}</span></div>
            <h2 className={P.big}>{total} / {max} marks</h2>
            <p>{first} of {items.length} right first try.{set ? (items.length - first ? " Read the working of the others once more before you stop." : "") : items.length - first ? ` ${items.length - first} come${items.length - first === 1 ? "s" : ""} back tomorrow in Review${gave ? ` (${gave} with the answer shown)` : ""}.` : ""}</p>
            <ol className={P.rlist}>
              {scores.map((s, k) => (
                <li key={k} className={P.rli}><span className={P.rn}>{k + 1}</span><span className={P.rt}>{s.title} <em>· {set ? pill(items[k]!) : <>{codeOf(items[k]!.i)} Lesson {items[k]!.k + 1}</>}</em></span><em>{s.gave || !s.clean ? (set ? (s.gave ? "answer shown" : "with help") : "back tomorrow") : "right first try"}</em><span className={P.rm(!s.got)}>{s.got} / {s.max}</span></li>
              ))}
            </ol>
            {!set && <XpLine items={[["Mixed review", `+${gain.toLocaleString("en-US")} XP`], ["Counts for today's streak"]]} />}
            <div className={P.trow}><button className={kb()} type="button" onClick={() => finish()}>Done</button></div>
          </div>
        </div>
      </>);
    }
    return shell("Review result", <>
      {top("Review done", true)}
      <div className={P.body()}>
        {buddy}
        <div className={P.paper("score")}>
          <div className={P.meta}><span className={P.pill()}>Review · today</span></div>
          <h2 className={P.big}>Review done</h2>
          <p>{ladderSummary(res)}.</p>
          <XpLine items={[["Review is double XP", `+${gain.toLocaleString("en-US")} XP`], ["Counts for today's streak"]]} />
          <ol className={P.rlist}>
            {items.map((it, k) => {
              const x = res[k]!;
              return (
                <li key={it.q.key} className={cx(P.rli, "gap-3!", KIND_TEXT[x.kind])}>
                  <span className={P.rn}>{k + 1}</span>
                  <span className={cx(P.rt, "flex min-w-0 flex-col")}>{it.q.title}<em className="text-[13px] not-italic text-[#4e6667]">{codeOf(it.i)} · Lesson {it.k + 1}{it.sim ? " · new version" : ""}</em></span>
                  <span className={compact ? "flex w-full flex-col pl-9" : "flex w-[270px] flex-none flex-col"}><b className={`text-[15px] ${KIND_TEXT[x.kind]}`}>{x.txt}</b><span className="text-[13px] text-[#4e6667]">{x.sub}</span></span>
                  <TaDots st={x.st} all={x.kind === "clear"} pop={k} of={LADDER_STEPS} />
                </li>
              );
            })}
          </ol>
          <p>Each step up means it stuck for longer: it comes back after 1, 3, 7, 16, then 35 days. A question leaves the list when you get it right first try on all 5 steps.</p>
          <div className={P.trow}><button className={kb()} type="button" onClick={() => finish()}>Done</button><button className={kb("g")} type="button" onClick={() => finish("list")}>See the whole list</button></div>
        </div>
      </div>
    </>);
  }

  /* ---------------- a question ---------------- */
  const thisGot = q.parts.reduce((a, p, k) => a + (ps[k]!.st === "right" ? maxOf(p) : 0), 0);
  const out = res[n];
  const firstOpen = ps.findIndex((s) => s.st !== "right" && s.st !== "shown");
  let dock: ReactNode = null;
  const dockK = ps[active] && ps[active]!.st !== "right" && ps[active]!.st !== "shown" ? active : firstOpen;

  return shell("Practice question", <>
    {top(`${set ? set.title : review ? "Review" : "Mixed review"} · Q${n + 1} of ${items.length}`, doneQ)}
    <div className={P.body(chat.open)}>
      {!chat.open && buddy}
      <div className={P.paper("", doneQ)} ref={paperRef}>
        {review && (
          <div className={cx("flex flex-none items-center gap-3 rounded-[16px] border-2 border-[#efe4cc] bg-[#fbf4e4] px-3 py-2", compact && "flex-wrap")}>
            <span className="flex size-8 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#ff9f7a] font-black text-[#4a1b08]" aria-hidden><RetryIcon /></span>
            <div className={cx("flex min-w-0 flex-1 flex-col", compact && "basis-[60%]")}><b className="text-[13px] font-black text-[#4e6667]">Why it&apos;s back</b><span className="text-[14px] text-ns-ink">{item.txt}</span></div>
            <RvSim>{item.sim ? `Step ${item.step} of ${LADDER_STEPS} · new version` : `Step ${item.step} of ${LADDER_STEPS}`}</RvSim>
            <TaDots st={item.step} of={LADDER_STEPS} />
          </div>
        )}
        <div className={P.meta}>
          <span className={P.pill()}>{pill(item)}</span>
          <span className={P.pill(q.calc)}>{q.calc ? "Calculator allowed" : "No calculator"}</span>
          <span className={P.pill()}>{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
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
              {hs.length > 0 && <button className={P.clue} type="button" disabled={st.clues >= hs.length} onClick={() => clue(k)}>{st.clues >= hs.length ? "No more hints" : `Hint ${st.clues + 1}`}</button>}
              <span className="inline-flex flex-col items-start">
                    <button className={P.ghost} type="button" disabled={st.wrong < 2} aria-describedby={st.wrong < 2 ? `rsGive${k}` : undefined} onClick={() => giveUp(k)}>Show me how</button>
                    {st.wrong < 2 && <span id={`rsGive${k}`} className="px-1.5 text-[13px] font-bold text-[#5f716f]">Opens after 2 tries</span>}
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
            <div className={P.part} key={`${n}-${k}`}>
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
      {doneQ && out && (out.kind === "gave" || out.kind === "help") && ps.some((x) => x.wrong > 0 || x.st === "shown") && (
        <MistakeTap key={q.key} className="border-t-2 border-dashed border-[#f3ead6] pt-3" miss={{ key: q.key, title: q.title, subject: "maths", topic: pill(item), where: set ? set.title : "Review" }} />
      )}
      </div>
      {chat.open && (
        <TutorPanel key={q.key} place="maths-try-again" stage={stage} onClose={() => setChat((c) => ({ ...c, open: false }))}
          src={mathsTutorSource(q, { wrong: ps.reduce((a, x) => a + x.wrong, 0), clues: ps.reduce((a, x) => a + x.clues, 0), done: doneQ, quick: quick.current, pace: mathsPace(q.marks), parts: ps.map((x) => ({ wrong: x.wrong, guess: x.guess, done: x.st === "right" || x.st === "shown" })) })} />
      )}
    </div>
    {doneQ && out && (
      <div className={cx(P.total, ANIM.rise)}>
        <div className={P.totalIn}>
          <div>
            <h3 className={P.totalH}>{thisGot} / {q.marks} mark{q.marks === 1 ? "" : "s"}</h3>
            {review
              ? <p><b className={`font-black ${KIND_TEXT[out.kind]}`}>{out.txt}</b> {out.sub}.</p>
              : set ? <p>{out.kind === "up" ? "Right first try." : out.kind === "gave" ? "Read the working again before you go on." : "Full marks in the end."}</p>
              : <p>{out.kind === "gave" ? (ps.some((x) => x.noSol) ? "A new version comes back tomorrow." : "The working is saved in your notes. A new version comes back tomorrow.") : out.kind === "up" ? "Right first try, so it doesn't need to come back for review." : "Full marks. A new version comes back tomorrow to check it stuck."}</p>}
          </div>
          <div className={P.trow}>
            {onReport && <button className={P.ghost} type="button" onClick={() => onReport(q.key)}>Report a problem</button>}
            <button className={kb()} type="button" onClick={nextQ}>{n + 1 < items.length ? "Next question" : review ? "See my review" : set ? "See how it went" : "See your paper score"}</button>
          </div>
        </div>
      </div>
    )}
  </>);
}
