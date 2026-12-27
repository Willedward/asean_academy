"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

import { GAT_PENALTY_NOTE } from "../../lib/gat-curriculum";
import { describe } from "../../lib/gat-describe";
import { GAT_CHOICES, type Question } from "../../lib/gatgen";
import type { GatState } from "./gat-state";
import { HINT, MUTED, OPT_LETTER, OPT_TICK, PART, PUZ_T, WHY, fb, kb, optPic, useGat, type OptState } from "./gat-ui";
import { OptionPic, Puzzle } from "./puzzle";
import { CheckIcon, CrossIcon } from "../../components/icons";

/* ------------------------------------------------------------------------------------------------
 * The question screen (prototype patmod.js ptQInner, ptEndAsk, ptMapInner, ptHintText).
 * Practice (Today's 5, drills): pick, Check, instant feedback, 3 hints, "Why not B?" for any other choice.
 * Mock: exam-plain, no feedback; Back, Flag, Skip, Next, question map, Finish asks about blanks.
 * Review (after a mock): the answer shown, Show me lights up the rows.
 * Audit fixes (2 Dec 2026, batch 3): F-084 the choices are a radio group (one answer: role radio, aria-checked, one Tab
 * stop, arrow keys move and pick). F-051 after Check, focus moves to Next, so keyboard users do not land on the page.
 * ---------------------------------------------------------------------------------------------- */

export type Act = (a: string, k?: number, f?: string) => void;

const L = "ABCDEFGH";

/* 25 Dec look check (LESB-2): on phone the A/B/C/D letter gets its own strip above the figure (no longer laid over it),
 * so it never covers lines or dots. Desktop keeps the corner letter on its larger tiles. */
const stripOpt = (cls: string) => `${cls.replace("aspect-square ", "").replace("items-center justify-center", "flex-col items-center justify-start")} gap-0.5 pt-1 pb-1.5`;
const STRIP_LETTER = "self-start pl-1.5 text-[13px] font-extrabold leading-4 text-[#4e6667]";

/** Hints 1 and 2 come from the question (maths-bank style: what to look at, then the next step); 3 is the explanation. */
export function hintText(q: Question, lvl: number): string {
  if (lvl === 1) return q.hints[0];
  if (lvl === 2) return q.hints[1];
  return q.explanation;
}
const TITLES: Partial<Record<Question["type"], string>> = { parts: "Which picture fills the gap?", picture: "Which piece completes the picture?", texture: "Which piece completes the picture?", hatch: "Which picture fills the gap?", odd: "Which is the odd one out?", number: "Which number comes next?", series: "Which picture comes next?", mirror: "Which picture fills the gap?" };
const praise = (n: number) => ["Right!", "Nice spotting!", "Exactly!", "Yes, that's it!"][n % 4];

export function QuestionScreen({ st, act }: { st: GatState; act: Act }) {
  const { SPLIT, PUZ, SIDE, ACT, opts, opt, compact } = useGat();
  const q = st.qs[st.n]!, mock = st.mode === "mock", review = st.mode === "review", done = !!st.checked[st.n], p = st.picked[st.n] ?? -1;
  const hints = st.hints[st.n] ?? 0;
  const shown = (done && !mock) || review;
  const hl = (hints >= 2 && !done && !review) || st.show;
  const n = q.cells ? q.cells.length : 3, rows = st.show ? [0, 1, 2] : hl ? (n === 2 ? [0] : [0, 1]) : [];
  const title = q.type === "series" && q.gap ? "Which picture goes in the middle?" : TITLES[q.type] ?? (n === 2 ? "Which picture completes the pair?" : "Which picture fills the gap?");
  const last = st.n === st.qs.length - 1;
  const ok = p === q.answerIndex, why = st.why > -1 && st.why !== q.answerIndex ? st.why : !ok && p > -1 ? p : -1;
  const no = q.options.length;
  /* F-051: Check is removed once pressed; move focus to Next */
  const nextRef = useRef<HTMLButtonElement>(null);
  const practiceDone = done && !mock && !review;
  useEffect(() => { if (practiceDone) nextRef.current?.focus(); }, [practiceDone, st.n]);
  /* F-084: arrow keys move between choices and pick (the radio group pattern) */
  const choiceRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onChoiceKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = choiceRefs.current.findIndex((b) => b === document.activeElement);
    if (from < 0) return;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (from + 1) % no : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (from - 1 + no) % no : -1;
    if (to < 0) return;
    e.preventDefault();
    choiceRefs.current[to]?.focus();
    act("pick", to);
  };
  const tabStop = p > -1 ? p : 0;
  return (
    <>
      <div className={SPLIT}>
        <div className={PUZ}>
          <span className={PUZ_T}>{title}{mock && q.block ? <> <span className={PART}>Part {q.block}</span></> : null}</span>
          <Puzzle q={q} hlRows={rows} hl={hl} reveal={shown} />
        </div>
        <div className={SIDE}>
          <div className={opts(no)} role="radiogroup" aria-label="Choices" onKeyDown={onChoiceKey}>
            {q.options.map((o, k) => {
              let s: OptState = "";
              if (shown) { if (k === q.answerIndex) s = "right"; else if (k === p) s = "wrong"; else if (k === st.why) s = "why"; }
              else if (k === p) s = "sel";
              const state = shown ? (k === q.answerIndex ? (k === p ? ", your answer, correct" : ", correct answer") : k === p ? ", your answer, wrong" : "") : "";
              return (
                <button key={k} type="button" className={compact ? stripOpt(opt(no, s)) : opt(no, s)} aria-label={`Choice ${L[k]}: ${describe(o, q.colour)}${state}`} role="radio" aria-checked={k === p} tabIndex={k === tabStop ? 0 : -1} ref={(el) => { choiceRefs.current[k] = el; }} onClick={() => act("pick", k)}>
                  <b className={compact ? STRIP_LETTER : OPT_LETTER}>{L[k]}</b><OptionPic q={q} o={o} size={optPic(no)} />
                  {shown ? (k === q.answerIndex ? <span className={`${OPT_TICK} text-[#0e9f6e]`}><CheckIcon /></span> : k === p ? <span className={`${OPT_TICK} text-[#c0391b]`}><CrossIcon /></span> : null) : null}
                </button>
              );
            })}
          </div>
          {!mock && !done && !review && hints ? <div className={HINT}><b>Hint {hints}:</b> {hintText(q, hints)}</div> : null}
          {shown ? (
            <div className={fb(ok)} role="status">
              <h3>{p < 0 ? `Not answered. It's ${L[q.answerIndex]}.` : ok ? praise(st.n) : `Not quite. It's ${L[q.answerIndex]}.`}</h3>
              <p>{q.explanation}</p>
              {why > -1 ? <p className={WHY}><b>Why not {L[why]}?</b> {q.feedback[why]}</p> : <p className={WHY}>Tap any other choice to see why it is wrong.</p>}
            </div>
          ) : null}
          <div className={ACT}>
            {mock ? (
              <>
                <button className={kb("g")} type="button" disabled={!st.n} onClick={() => act("prev")}>‹ Back</button>
                <button className={kb("g")} type="button" aria-pressed={!!st.flags[st.n]} onClick={() => act("flag")}>{st.flags[st.n] ? "Flagged" : "Flag"}</button>
                <span className="flex-1" />
                {!last ? <><button className={kb("g")} type="button" onClick={() => act("skip")}>Skip</button><button className={kb()} type="button" onClick={() => act("next")}>Next ›</button></>
                  : <button className={kb()} type="button" onClick={() => act("end")}>Finish</button>}
              </>
            ) : review ? (
              <>
                <button className={kb("g")} type="button" disabled={!st.n} onClick={() => act("rprev")}>‹ Previous</button>
                <button className={kb("g")} type="button" onClick={() => act("showme")}>Show me</button>
                <span className="flex-1" />
                <button className={kb("g")} type="button" onClick={() => act("results")}>Back to results</button>
                {!last ? <button className={kb()} type="button" onClick={() => act("rnext")}>Next ›</button> : null}
              </>
            ) : !done ? (
              <>
                <button className={kb("g", "md", "disabled:opacity-45")} type="button" disabled={hints >= 3} onClick={() => act("hint")}>
                  Hint<span className="ml-1 inline-flex gap-[3px]">{[1, 2, 3].map((i) => <i key={i} className={`h-[7px] w-[7px] rounded-full border border-ns-dark ${hints >= i ? "bg-[#f2a93b]" : "bg-[#e8dcc3]"}`} />)}</span>
                </button>
                <span className="flex-1" />
                {!compact && <span className={`text-[13px] ${MUTED}`}>Keys: A to {L[no - 1]}, Enter</span>}
                <button className={kb("p", "md", "disabled:opacity-45")} type="button" disabled={p < 0} onClick={() => act("check")}>Check</button>
              </>
            ) : (
              <>
                <button className={kb("g")} type="button" onClick={() => act("showme")}>Show me</button>
                <span className={`text-[13px] ${MUTED}`}>{Math.round(st.times[st.n] ?? 0)} s</span>
                {st.lastXp ? <span className="text-[16px] font-black text-[#8a4a08] tabular-nums">+{st.lastXp.toLocaleString("en-US")} XP</span> : null}
                <span className="flex-1" />
                <button ref={nextRef} className={kb()} type="button" onClick={() => act("next")}>{!last ? "Next ›" : "See how you did"}</button>
              </>
            )}
          </div>
          {mock && st.endAsk ? <EndAsk st={st} act={act} /> : null}
        </div>
      </div>
      {mock && st.map ? <QuestionMap st={st} act={act} /> : null}
    </>
  );
}

function EndAsk({ st, act }: { st: GatState; act: Act }) {
  const blanks: number[] = [];
  st.picked.forEach((p, i) => { if (p < 0) blanks.push(i + 1); });
  const n = st.qs[st.n]?.options.length ?? GAT_CHOICES;
  return (
    <div className="rounded-[16px] border-2 border-[#c87a1e] bg-[#fffaf0] px-[14px] py-[10px] text-[15px] leading-[1.4]">
      <b className="text-[#8a4a08]">{blanks.length ? `${blanks.length} not answered` : "All answered"}.</b>{" "}
      {blanks.length ? `Question${blanks.length === 1 ? "" : "s"} ${blanks.slice(0, 14).join(", ")}${blanks.length > 14 ? "…" : ""}. A guess has a 1 in ${n} chance; a blank has none. Cross out any choice you know is wrong first, then pick. ` : ""}
      {blanks.length ? <span className="block text-[13px] text-[#4e6667]">{GAT_PENALTY_NOTE}</span> : null}
      <div className="mt-2 flex flex-wrap items-center gap-[10px]">
        {blanks.length ? <button className={kb("g")} type="button" onClick={() => act("goblank")}>Go to the first one</button> : null}
        <button className={kb()} type="button" onClick={() => act("finish")}>Finish and see results</button>
      </div>
    </div>
  );
}

function QuestionMap({ st, act }: { st: GatState; act: Act }) {
  const { compact } = useGat();
  return (
    <div className={compact ? "absolute inset-x-2 top-2 z-[4] rounded-[20px] border-[3px] border-ns-dark bg-[#fffaf0] p-3 shadow-[0_10px_0_rgba(10,42,44,.15)]" : "absolute top-2 right-5 z-[3] w-[440px] rounded-[20px] border-[3px] border-ns-dark bg-[#fffaf0] p-[14px] shadow-[0_10px_0_rgba(10,42,44,.15)]"} role="dialog" aria-label="Question map">
      <h3 className="m-0 mb-2 li-title font-ns text-[20px] font-bold">Question map</h3>
      <div className={compact ? "grid grid-cols-[repeat(6,1fr)] gap-1.5 @min-[600px]:grid-cols-[repeat(10,1fr)] [&>button]:min-h-[44px] [&>button]:text-[14px]" : "grid grid-cols-[repeat(10,1fr)] gap-[5px]"}>
        {st.qs.map((_, i) => {
          const a = (st.picked[i] ?? -1) > -1, f = !!st.flags[i];
          return <button key={i} type="button" onClick={() => act("jump", i)} className={`cursor-pointer rounded-lg border-2 border-ns-dark py-[5px] text-[13px] font-black ${f ? "bg-[#fdebc8] shadow-[inset_0_0_0_2px_#c87a1e]" : a ? "bg-[#bfe8d8]" : "bg-white"} ${i === st.n ? "outline-3 outline-[#f2a93b]" : ""}`}>{i + 1}</button>;
        })}
      </div>
      <div className={`mt-2 flex flex-wrap gap-3 text-[13px] ${MUTED}`}><span>Green: answered</span><span>Amber: flagged</span><span>White: not yet</span></div>
    </div>
  );
}
