"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { GAT_LESSONS, ROUTINE, drillCount, drillPass, labelChoices, labelOf, lessonById, type GatLesson } from "../../lib/gat-curriculum";
import { describe } from "../../lib/gat-describe";
import { GAT_FAMILIES, type Kind, type Question } from "../../lib/gatgen";
import { GatDemo } from "./gat-demos";
import { makeOne } from "./gat-state";
import { TITLE_F, H2, HINT, MUTED, OPT_LETTER, OPT_TICK, P, PUZ_T, SMALL, STEP, WHY, fb, kb, optPic, useGat, word, type OptState } from "./gat-ui";
import { OptionPic, Puzzle } from "./puzzle";
import { GAME_BACK } from "../../components/game-ui";
import { CheckIcon } from "../../components/icons";
import { playSfx } from "../../lib/sfx";

/* 25 Dec look check (LESB-2): on phone the A/B/C/D letter gets its own strip above the figure (no longer laid over it),
 * so it never covers lines or dots. Desktop keeps the corner letter on its larger tiles. */
const stripOpt = (cls: string) => `${cls.replace("aspect-square ", "").replace("items-center justify-center", "flex-col items-center justify-start")} gap-0.5 pt-1 pb-1.5`;
const STRIP_LETTER = "self-start pl-1.5 text-[13px] font-extrabold leading-4 text-[#4e6667]";

/* ------------------------------------------------------------------------------------------------
 * A GAT lesson (study plan of 2 Nov 2026, rebuilt 4 Dec 2026). Same shape for the 3 toolkit lessons and the 5 groups:
 *   1 How it works (how to spot it, the steps, the usual traps, and a small thing to touch: gat-demos), 2 Worked example
 *   (the steps one at a time; 4 Dec 2026: it comes before any try, see design/gat-research-2026-12/01), 3 Spot the difference
 *   (two look-alike puzzles: which rule is each?) or, in the toolkit, Say it (pick the words for the missing picture) /
 *   Check it (test a friend's answer), 4 Finish it (the steps are done for you except the last), 5 and 6 Two alone
 *   (2 hints each), each followed by "which rule was it?", 7 three quick questions.
 * "Speed and test day" has no puzzles of its own: how it works, quick questions, then the speed set of 20.
 * Choices are always visible (decided 2 Nov). Puzzles are new every time, built from the seed. The words are in
 * lib/gat-notes.ts.
 * onDone(id) when the last step is finished; onDrill(id) for the practice set; onHome for "GAT home".
 * ---------------------------------------------------------------------------------------------- */

const L = "ABCDEFGH";
type Step =
  | { t: "intro" }
  | { t: "learn" }
  | { t: "worked"; q: Question }
  | { t: "contrast"; qs: [Question, Question] }
  | { t: "say"; q: Question; words: string[]; right: number }
  | { t: "check"; q: Question; trap: number }
  | { t: "finish"; q: Question }
  | { t: "alone"; q: Question; n: 1 | 2 }
  | { t: "quiz" }
  | { t: "end" };

const TITLE: Record<Step["t"], string> = { intro: "What this lesson is about", learn: "How it works", worked: "Watch it solved", contrast: "Spot the difference", say: "Say it first", check: "Check it", finish: "Finish it", alone: "On your own", quiz: "Quick questions", end: "Lesson done" };

function buildSteps(lesson: GatLesson, seed0: number): Step[] {
  let seed = seed0;
  const one = (k: Kind) => { const [q, s] = makeOne(seed, k); seed = s; return q; };
  const k = (i: number) => lesson.kinds[i % lesson.kinds.length]!;
  if (lesson.part === "test") return [{ t: "intro" }, { t: "learn" }, { t: "quiz" }, { t: "end" }];
  const steps: Step[] = [{ t: "intro" }, { t: "learn" }, { t: "worked", q: one(k(0)) }];
  if (lesson.id === "say") {
    const q = one(k(2)), wrong = q.options.map((_, i) => i).filter((i) => i !== q.answerIndex).slice(0, 2);
    const words = [q.answerIndex, ...wrong].map((i) => describe(q.options[i]!, q.colour));
    const order = [0, 1, 2].sort((a, b) => ((a * 5 + seed) % 3) - ((b * 5 + seed) % 3));
    steps.push({ t: "say", q, words: order.map((i) => words[i]!), right: order.indexOf(0) });
  } else if (lesson.id === "check") {
    /* a friend's answer that follows one rule and breaks the other: the mistake this lesson is about */
    const q = one("2rule"), trap = q.feedback.findIndex((f, i) => i !== q.answerIndex && /^Close/.test(f));
    steps.push({ t: "check", q, trap: trap > -1 ? trap : (q.answerIndex + 1) % q.options.length });
  } else {
    // two puzzles that look alike but follow different rules
    const [ka, kb2] = lesson.contrast ?? [k(0), k(1)], a = one(ka);
    let b = one(kb2), t = 0;
    while (labelOf(b, lesson.labelBy) === labelOf(a, lesson.labelBy) && t++ < 20) b = one(kb2);
    steps.push({ t: "contrast", qs: (seed0 & 1) ? [b, a] : [a, b] });
  }
  steps.push({ t: "finish", q: one(k(1)) }, { t: "alone", q: one(k(2)), n: 1 }, { t: "alone", q: one(k(3)), n: 2 }, { t: "quiz" }, { t: "end" });
  return steps;
}

export function GatLessonView({ id, seed, learned, onDone, onDrill, onHome, onXp }: {
  id: string; seed: number; learned: string[];
  onDone: (id: string) => void; onDrill: (id: string) => void; onHome: () => void; onXp: (xp: number) => void;
}) {
  const { SPLIT, PUZ, SIDE, ACT, CARD, opts, opt, compact } = useGat();
  const lesson = lessonById(id);
  const steps = useMemo(() => buildSteps(lesson, seed), [lesson, seed]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [checked, setChecked] = useState(false);
  const [why, setWhy] = useState(-1);
  const [hints, setHints] = useState(0);
  const [reveal, setReveal] = useState(0); // worked: steps shown; contrast: which puzzle
  const [label, setLabel] = useState(""); // which rule was it? / contrast answer
  const [labels, setLabels] = useState<string[]>([]); // contrast answers so far
  const [say, setSay] = useState(-1);
  const [verdict, setVerdict] = useState<"" | "yes" | "no">("");
  const [score, setScore] = useState(0);
  const [qz, setQz] = useState<number[]>([]); // quick questions: the answer tapped for each
  const [qn, setQn] = useState(0); // which quick question is showing
  /* audit F-051: Check is removed once pressed, so focus moves to Next (or the step's first control) instead of the page */
  const afterCheck = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!checked) return;
    const b = afterCheck.current;
    if (b && !b.disabled) b.focus();
    else b?.closest("[data-gat-side]")?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
  }, [checked]);
  const step = steps[i]!;
  const next = () => { setI(i + 1); setPicked(-1); setChecked(false); setWhy(-1); setHints(0); setReveal(0); setLabel(""); setLabels([]); setSay(-1); setVerdict(""); if (steps[i + 1]?.t === "end") onDone(lesson.id); };
  const answerStep = step.t === "finish" || step.t === "alone" || (step.t === "say" && say > -1) || (step.t === "check" && verdict !== "");
  const q: Question | null = "q" in step ? step.q : step.t === "contrast" ? step.qs[Math.min(reveal, 1)]! : null;
  const check = () => {
    if (!q || picked < 0 || checked) return;
    setChecked(true);
    playSfx(picked === q.answerIndex ? "right" : "wrong");
    if (picked === q.answerIndex) { setScore(score + 1); onXp(5); }
  };
  const ok = !!q && picked === q.answerIndex;
  const stepNo = step.t === "intro" || step.t === "end" ? 0 : i, total = steps.length - 2;
  const needLabel = step.t === "alone" && checked && !label;

  /* ---------------- left: the puzzle (or what the lesson covers) ---------------- */
  let left;
  if (step.t === "learn") {
    left = <div className={PUZ}><span className={PUZ_T}>Tap and see</span><GatDemo id={lesson.id} /></div>;
  } else if (step.t === "quiz") {
    left = <div className={PUZ}><span className={PUZ_T}>Remember</span><p className={`m-0 w-full py-2 ${TITLE_F} ${compact ? "text-[20px]" : "text-[28px]"} leading-snug`}>{lesson.note.hook}</p></div>;
  } else if (step.t === "intro" || step.t === "end") {
    /* QA T4-12/T4-13: the card starts at the top on laptop; on phone it comes after the lesson's own intro, folded */
    const inner = (
      <>
        <h2 className={H2}>{lesson.part === "group" ? "In this group" : "The routine"}</h2>
        {lesson.part !== "group" ? (
          <div className={compact ? "grid grid-cols-1 gap-2 @min-[480px]:grid-cols-2" : "grid grid-cols-2 gap-2"}>{ROUTINE.map((r, n) => <div key={r[0]} className="rounded-xl border-2 border-ns-dark bg-white px-3 py-2 text-[14px] leading-snug"><b className={`block ${TITLE_F} text-[18px]`}>{n + 1}. {r[0]}</b>{r[1]}</div>)}</div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {lesson.families.map((f) => { const fam = GAT_FAMILIES.find((x) => x.id === f)!; return <li key={f} className="rounded-xl border-2 border-ns-dark bg-white px-3 py-2 text-[14px]"><b className="block text-[15px]">{fam.name}</b><span className={MUTED}>{fam.short}</span></li>; })}
          </ul>
        )}
      </>
    );
    left = compact ? (
      <details className={`${CARD} order-2 [&[open]>summary]:mb-1`}>
        <summary className="flex min-h-[44px] cursor-pointer items-center text-[15px] font-extrabold">{lesson.part === "group" ? "Reminder: what's in this group" : "Reminder: the routine"}</summary>
        {inner}
      </details>
    ) : <div className={CARD}>{inner}</div>;
  } else {
    const shown = (step.t === "worked" && reveal > (q?.solution.length ?? 0) - 1) || (answerStep && checked);
    const title = step.t === "contrast" ? `Puzzle ${Math.min(reveal, 1) + 1} of 2` : step.t === "worked" ? "Example" : "Your turn";
    left = (
      <div className={PUZ}>
        <span className={PUZ_T}>{title}</span>
        {q ? <Puzzle q={q} hl={step.t === "worked" && reveal > 0} hlRows={step.t === "worked" && reveal > 0 ? [0, 1] : []} reveal={shown} /> : null}
      </div>
    );
  }

  /* ---------------- right: the step ---------------- */
  /* worked and "finish it" also show the steps, so their 4 choices sit in one row (the 8-choice size) to stay on one screen */
  const nSize = q ? (!compact && (step.t === "worked" || step.t === "finish") ? 8 : q.options.length) : 4;
  const choices = q && (answerStep || step.t === "worked") ? (
    <div className={opts(nSize)} role="group" aria-label="Choices">
      {q.options.map((o, k) => {
        const workedDone = step.t === "worked" && reveal >= q.solution.length;
        let s: OptState = "";
        if (checked || workedDone) { if (k === q.answerIndex) s = "right"; else if (k === picked) s = "wrong"; else if (k === why) s = "why"; }
        else if (k === picked) s = "sel";
        const state = checked || workedDone ? (k === q.answerIndex ? (k === picked ? ", your answer, correct" : ", correct answer") : k === picked ? ", your answer, wrong" : "") : "";
        return (
          <button key={k} type="button" className={compact ? stripOpt(opt(nSize, s)) : opt(nSize, s)} aria-label={`Choice ${L[k]}: ${describe(o, q.colour)}${state}`} aria-pressed={k === picked} disabled={step.t === "worked"}
            onClick={() => { if (checked) setWhy(k); else setPicked(k); }}>
            <b className={compact ? STRIP_LETTER : OPT_LETTER}>{L[k]}</b><OptionPic q={q} o={o} size={optPic(nSize)} />
            {checked && k === q.answerIndex ? <span className={`${OPT_TICK} text-[#0e9f6e]`}><CheckIcon /></span> : null}
          </button>
        );
      })}
    </div>
  ) : null;

  let side;
  if (step.t === "intro") {
    side = (
      <>
        <p className={`${P} !text-[18px] font-extrabold`}>{lesson.note.idea}</p>
        <p className={P}><b>Like real life:</b> {lesson.note.life}</p>
        <div className={STEP}>{lesson.part === "test" ? `Read the plan, answer ${lesson.note.quiz.length} quick questions, then do ${drillCount(lesson.id)} mixed puzzles against the clock. About 15 minutes.`
          : `${total} short steps: see how it works, watch one solved, ${lesson.id === "say" ? "say one" : lesson.id === "check" ? "check one" : "spot the difference"}, finish one, do two on your own, then ${lesson.note.quiz.length} quick questions. About 10 minutes.`}</div>
        <div className={ACT}><button className={GAME_BACK} type="button" onClick={onHome}>‹ Back to GAT home</button><span className="flex-1" /><button className={kb()} type="button" onClick={next}>Start</button></div>
      </>
    );
  } else if (step.t === "learn") {
    const n = lesson.note;
    side = (
      <>
        <div className={HINT}><b>{lesson.part === "group" ? "How to spot it:" : "When to use it:"}</b> {n.spot}</div>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">{n.steps.map((x, k) => <li key={k} className="flex gap-2.5 text-[15px] leading-[1.4]"><b className="inline-flex size-6 flex-none items-center justify-center rounded-full bg-[#0f3d40] text-[13px] text-white">{k + 1}</b><span>{x}</span></li>)}</ol>
        <div className="flex flex-col gap-1.5 rounded-[0.75rem] border border-[#e4e1d8] bg-white px-4 py-3 text-[14px] leading-[1.4]"><b className="text-[15px]">Watch out</b>{n.traps.map(([a, b]) => <span key={a}><b>{a}.</b> {b}</span>)}</div>
        <div className={ACT}><span className="flex-1" /><button className={kb()} type="button" onClick={next}>{lesson.part === "test" ? "Quick questions" : "See one solved"}</button></div>
      </>
    );
  } else if (step.t === "quiz") {
    const list = lesson.note.quiz, cur = list[qn]!, got = qz[qn] ?? -1, right = got === cur.right;
    side = (
      <>
        <b className="text-[17px] leading-snug">{qn + 1} of {list.length}. {cur.q}</b>
        <div className="flex flex-col gap-2" role="group" aria-label="Answers">{cur.a.map((x, k) => <button key={k} type="button" aria-pressed={got === k} className={word(got > -1 && k === cur.right ? "right" : got === k ? "wrong" : "")} onClick={() => { if (got > -1) return; const z = qz.slice(); z[qn] = k; setQz(z); playSfx(k === cur.right ? "right" : "wrong"); }}>{x}</button>)}</div>
        {got > -1 ? <div className={fb(right)} role="status"><h3>{right ? "Yes." : `It's "${cur.a[cur.right]}".`}</h3><p>{cur.why}</p></div> : null}
        <div className={ACT}><span className="flex-1" /><button className={kb("p", "md", "disabled:opacity-45")} type="button" disabled={got < 0} onClick={() => (qn < list.length - 1 ? setQn(qn + 1) : next())}>{qn < list.length - 1 ? "Next question" : "Finish"}</button></div>
      </>
    );
  } else if (step.t === "end") {
    const puzzles = steps.filter((s) => s.t === "finish" || s.t === "alone" || s.t === "say" || s.t === "check").length, quizRight = lesson.note.quiz.filter((x, k) => qz[k] === x.right).length;
    const nextLesson = GAT_LESSONS.find((l) => l.id !== lesson.id && !learned.includes(l.id));
    side = (
      <>
        <p className={P}>{puzzles ? `You got ${score} of ${puzzles} puzzles and ` : "You got "}{quizRight} of {lesson.note.quiz.length} quick questions right. {lesson.part === "group" ? "These puzzle types now join Today's 5, mixed with the ones you know." : "Use this in every puzzle from now on."}</p>
        <p className={`${P} !text-[18px] font-extrabold`}>Remember: {lesson.note.hook}</p>
        <div className={STEP}><b>Next:</b> {lesson.part === "test" ? `the speed set, ${drillCount(lesson.id)} mixed puzzles at about 36 seconds each.` : `practise ${drillCount(lesson.id)} mixed puzzles from this lesson.`} Get {drillPass(drillCount(lesson.id))} of {drillCount(lesson.id)} right and it counts as learned.</div>
        <div className={ACT}>
          <button className={kb("g")} type="button" onClick={onHome}>GAT home</button>
          <span className="flex-1" />
          {lesson.part === "test" ? null : nextLesson ? <span className={SMALL}>Then: {nextLesson.name}</span> : null}
          <button className={kb()} type="button" onClick={() => onDrill(lesson.id)}>{lesson.part === "test" ? "Start the speed set" : `Practise ${drillCount(lesson.id)}`}</button>
        </div>
      </>
    );
  } else if (step.t === "worked") {
    const sol = step.q.solution, n = Math.min(reveal, sol.length);
    side = (
      <>
        <p className={P}>Here is the routine on a real puzzle. Tap Next step to see each move.</p>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          <li className={STEP}><b>Look:</b> {step.q.hints[0]}</li>
          {sol.slice(0, n).map((x, k) => <li key={k} className={`${STEP} animate-[li-ptin_.3s_ease-out]`}><b>{k === sol.length - 1 ? "Match:" : k === 0 ? "Say:" : "Then:"}</b> {x}</li>)}
        </ol>
        {n >= sol.length ? choices : null}
        <div className={ACT}><span className="flex-1" />{n < sol.length ? <button className={kb()} type="button" onClick={() => setReveal(reveal + 1)}>Next step</button> : <button className={kb()} type="button" onClick={next}>Now you</button>}</div>
      </>
    );
  } else if (step.t === "contrast") {
    const cq = step.qs[Math.min(reveal, 1)]!, opts3 = labelChoices(cq, lesson, seed + reveal), right = labelOf(cq, lesson.labelBy);
    const both = labels.length === 2;
    side = (
      <>
        <p className={P}>These two puzzles look alike but follow different rules. Don't solve them: just say which rule each one uses.</p>
        {!both ? (
          <>
            <b className="text-[16px]">Puzzle {reveal + 1}: which rule is it?</b>
            <div className="flex flex-wrap gap-2">{opts3.map((o) => <button key={o} type="button" aria-pressed={label === o} className={word(label && o === right ? "right" : label === o ? "wrong" : "")} onClick={() => !label && setLabel(o)}>{o}</button>)}</div>
            {label ? <div className={fb(label === right)} role="status"><h3>{label === right ? "Yes." : `It's ${right}.`}</h3><p>{cq.explanation}</p></div> : null}
          </>
        ) : (
          <div className={fb(true)}><h3>Same look, different rules</h3><p>Puzzle 1 was {labels[0]}; puzzle 2 was {labels[1]}. That is why you check the features one at a time instead of guessing from the look.</p></div>
        )}
        <div className={ACT}><span className="flex-1" />
          {both ? <button className={kb()} type="button" onClick={next}>Next</button>
            : label ? <button className={kb()} type="button" onClick={() => { setLabels([...labels, right]); setLabel(""); setReveal(Math.min(reveal + 1, 1)); }}>{labels.length === 0 ? "Puzzle 2" : "See both"}</button> : null}
        </div>
      </>
    );
  } else {
    // try, say, check, finish, alone: answering a puzzle
    const aq = step.q;
    let pre = null;
    if (step.t === "finish") pre = (
      <>
        <p className={P}>The first steps are done for you. Finish it.</p>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">{aq.solution.slice(0, -1).map((x, k) => <li key={k} className={STEP}>{x}</li>)}</ol>
      </>
    );
    if (step.t === "alone") pre = <p className={P}>On your own ({step.n} of 2). Look, say, match, check. Hints are there if you need them.</p>;
    if (step.t === "say") pre = (
      <>
        <p className={P}>Before you look at the choices, which words describe the missing picture?</p>
        <div className="flex flex-col gap-2">{step.words.map((w, k) => <button key={k} type="button" aria-pressed={say === k} className={word(say > -1 && k === step.right ? "right" : say === k ? "wrong" : "")} onClick={() => say < 0 && setSay(k)}>{w}</button>)}</div>
        {say > -1 ? <div className={HINT} role="status"><b>{say === step.right ? "Yes." : "Not quite."}</b> {say === step.right ? "Now find it in the choices." : `It's "${step.words[step.right]}". Now find it in the choices.`}</div> : null}
      </>
    );
    if (step.t === "check") pre = (
      <>
        <p className={P}>A friend picked <b>{L[step.trap]}</b>. This grid has two rules. Does this choice follow both?</p>
        <div className="flex gap-2">{(["yes", "no"] as const).map((v) => <button key={v} type="button" aria-pressed={verdict === v} className={word(verdict && v === "no" ? "right" : verdict === v ? "wrong" : "")} onClick={() => !verdict && setVerdict(v)}>{v === "yes" ? "It follows both" : "It breaks one"}</button>)}</div>
        {verdict ? <div className={HINT} role="status"><b>{verdict === "no" ? "Right, it breaks one." : "Look again, it breaks one."}</b> {aq.feedback[step.trap]} Now find the one that follows both.</div> : null}
      </>
    );
    const canAnswer = answerStep;
    side = (
      <>
        {pre}
        {canAnswer ? choices : null}
        {canAnswer && !checked && step.t === "alone" && hints ? <div className={HINT}><b>Hint {hints}:</b> {aq.hints[hints - 1]}</div> : null}
        {checked ? (
          <div className={fb(ok)} role="status">
            <h3>{ok ? "Right!" : `Not quite. It's ${L[aq.answerIndex]}.`}</h3>
            <p>{aq.explanation}</p>
            {why > -1 && why !== aq.answerIndex ? <p className={WHY}><b>Why not {L[why]}?</b> {aq.feedback[why]}</p> : !ok && picked > -1 ? <p className={WHY}><b>Why not {L[picked]}?</b> {aq.feedback[picked]}</p> : null}
          </div>
        ) : null}
        {step.t === "alone" && checked ? (
          <div className="flex flex-col gap-2">
            <b className="text-[15px]">Which rule was it?</b>
            <div className="flex flex-wrap gap-2">{labelChoices(aq, lesson, seed + i).map((o) => { const right = labelOf(aq, lesson.labelBy); return <button key={o} type="button" aria-pressed={label === o} className={word(label && o === right ? "right" : label === o ? "wrong" : "", "!py-1.5 !text-[14px]")} onClick={() => !label && setLabel(o)}>{o}</button>; })}</div>
          </div>
        ) : null}
        <div className={ACT}>
          {canAnswer && !checked && step.t === "alone" ? <button className={kb("g", "md", "disabled:opacity-45")} type="button" disabled={hints >= 2} onClick={() => { playSfx("hint"); setHints(hints + 1); }}>Hint</button> : null}
          <span className="flex-1" />
          {!checked ? (canAnswer ? <button className={kb("p", "md", "disabled:opacity-45")} type="button" disabled={picked < 0} onClick={check}>Check</button> : null)
            : <button ref={afterCheck} className={kb("p", "md", "disabled:opacity-45")} type="button" disabled={needLabel} onClick={next}>{needLabel ? "Pick the rule" : "Next"}</button>}
        </div>
      </>
    );
  }

  return (
    <div className={SPLIT}>
      {left}
      <div data-gat-side className={compact && (step.t === "intro" || step.t === "end") ? `${SIDE} order-1` : SIDE}>
        <div className={compact ? "flex flex-wrap items-center gap-x-3 gap-y-1" : "flex items-center gap-3"}>
          <div className="flex flex-col">
            <h2 className={H2}>{TITLE[step.t]}</h2>
            <span className={`text-[13px] font-bold ${MUTED}`}>{lesson.name}{stepNo > 0 ? ` · step ${stepNo} of ${total}` : ""}</span>
          </div>
          <span className="flex-1" />
          <span className="flex gap-1" aria-hidden>{steps.slice(1, -1).map((_, k) => <i key={k} className={`h-2 w-5 rounded ${k + 1 < i ? "bg-[#2fb5a5]" : k + 1 === i ? "bg-[#f2a93b]" : "bg-[#e8dcc3]"}`} />)}</span>
        </div>
        {side}
      </div>
    </div>
  );
}
