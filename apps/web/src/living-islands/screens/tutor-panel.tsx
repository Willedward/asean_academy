"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";

import { type Stage } from "../art/hornbill-art";
import { Blocks } from "../components/blocks";
import { HornbillPortrait } from "../components/hornbills";
import { Sheet } from "../components/sheet";
import { paceLabel } from "../lib/pacing";
import { ANIM, cx, useCompact, usePaper } from "./learn-ui";
import { useFamily } from "./signup/signup-store";
import { useFocusLook } from "../lib/look";
import type { TutorLine, TutorPlace, TutorSource, TutorText } from "./tutor-source";

/* ------------------------------------------------------------------------------------------------
 * The AI tutor panel (screen 7), decided 3 Nov 2026 from the RevisionDojo research:
 *   a panel about 480px wide on the right of the question;
 *   Teach mode by default: it guides with questions and clues and never gives the answer first;
 *   Explain (the answer with its reasoning) opens only after the student has tried: a real answer on that part, not a
 *   clue alone or a quick guess (T3-07); it shows only the parts already tried;
 *   quick buttons (Give me a hint, Break it down, What is it asking?), suggested follow-ups, thumbs up and down;
 *   honest about thin data, and it checks answer time first: a very quick wrong answer is called a guess, not a
 *   misconception (the guess check, W81).
 * Phase 17: it reads a subject-neutral TutorSource (tutor-source.ts adapters for maths, lesson checks and English),
 * and it needs a `place` that is a practice or lesson place. Checkpoints, checks, mocks and the readiness check have
 * no TutorPlace, so they can't show it (William: protected forms get no hints and no tutoring).
 * This is a scripted mockup built from William's hints, mark schemes and rationales. The real chat is in the AI
 * tutor plan.
 * ---------------------------------------------------------------------------------------------- */

type Ask = "asking" | "hint" | "break" | "stuck" | "why" | "explain" | "similar";
type Turn = { ask: Ask; n: number };
const LABEL: Record<Ask, string> = {
  asking: "What is it asking?", hint: "Give me a hint", break: "Break it down", stuck: "Why is my answer wrong?",
  why: "Why does that step work?", explain: "Explain the answer", similar: "Give me one like this",
};

const Text = ({ t }: { t: TutorText }) => (typeof t === "string" ? <>{t}</> : <Blocks blocks={t} />);
const Line = ({ l }: { l: TutorLine }) => <>{l.label && <b>{l.label}: </b>}<Text t={l.text} /></>;

export function TutorPanel({ src, place, stage, onClose, className }: {
  src: TutorSource;
  /** Only practice and lesson places exist (see tutorAllowed in tutor-source.ts). */
  place: TutorPlace;
  stage: Stage;
  onClose: () => void;
  /** e.g. a fixed height when it slides over a lesson */
  className?: string;
}) {
  /* phase 19: on phone and tablet the tutor is a bottom sheet over the question (tap the shade or × to close) */
  const P = usePaper(), compact = useCompact(), focus = useFocusLook();
  const [mode, setMode] = useState<"teach" | "explain">("teach");
  const [log, setLog] = useState<Turn[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, "up" | "down">>({});
  const logRef = useRef<HTMLDivElement>(null);
  const { tried, hints, explain: sol, markScheme: marks } = src;
  const maths = src.subject === "maths";
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" }); }, [log.length]);
  useEffect(() => { if (!tried) setMode("teach"); }, [tried]);

  const hintsSoFar = log.filter((t) => t.ask === "hint").length;
  const many = src.parts > 1 ? `There are ${src.parts} ${src.partWord}s; ` : "";

  const reply = (t: Turn): ReactNode => {
    switch (t.ask) {
      case "asking":
        return maths
          ? <>Read the last sentence again: that&apos;s what they want. {src.parts > 1 ? `There are ${src.parts} parts; do them in order, each one helps the next.` : ""} {src.marks !== null ? <>It&apos;s worth {src.marks} mark{src.marks === 1 ? "" : "s"}, so expect about {Math.max(1, src.marks)} step{src.marks === 1 ? "" : "s"}. </> : null}What do you already know from the question?</>
          : <>Read the task line once more and say it in your own words. {many}{src.parts > 1 ? "take them one at a time. " : ""}Then read the words around each {src.partWord}: they hold the clues. What do you think it wants?</>;
      case "hint": {
        const i = Math.min(t.n, hints.length - 1), h = hints[i];
        return h ? <>Try this{hints.length > 1 ? ` (${src.clueWord} ${i + 1} of ${hints.length})` : ""}: <Line l={h} /> {maths ? "What would you write first?" : "Which answer fits now?"}</>
          : maths ? <>Start with the first step from the worked example in the notes. What does it do first?</> : <>Read the sentence aloud with each choice in it. Which one sounds right and keeps the meaning?</>;
      }
      case "break":
        return maths
          ? <>Here&apos;s the shape of a full answer, without the answer: {marks.length ? <b>{marks.join(" ")}</b> : "a few steps"}. {marks.includes("M1") ? "M marks are for the method, so show your working; A marks are for the right answer." : "Each step earns its mark."} Which step can you do now?</>
          : <>Three steps: 1. Find the words around it that give clues. 2. Say what kind of word or idea fits (a noun, a verb, a linking word, the writer&apos;s point). 3. Test each choice and rule out the ones that break the sentence. Which can you rule out?</>;
      case "stuck":
        if (src.quick) return <>That answer came very fast{src.pace !== null ? ` (exam pace here is ${paceLabel(src.pace)})` : ""}, so I won&apos;t treat it as a mistake. It was probably a guess. Read it once more and try it slowly.</>;
        if (!src.wrong) return <>You haven&apos;t sent a wrong answer yet. Have a go first, even a rough one, and I&apos;ll help from there.</>;
        if (src.whyNot.length) return <>Here&apos;s why your answer doesn&apos;t fit{src.whyNot.length > 3 ? ` (the first 3 of ${src.whyNot.length})` : ""}:{src.whyNot.slice(0, 3).map((w, i) => <span key={i} className="mt-1 block rounded-[10px] bg-white px-2.5 py-1.5"><Line l={w} /></span>)}<span className="mt-1 block">{src.partWord === "gap" ? "What word fits better? I won't tell you yet." : "Which choice fits better? I won't tell you yet."}</span></>;
        return maths
          ? <>I can only see your answers on this one question, so I can&apos;t be sure what slipped. Check the first step: is the number you started with the one the question gives? Then check each line.</>
          : <>I can only see your answers on this one question. Read the sentence again with your answer in it. Does it sound right, and does it match the clue words around it?</>;
      case "why":
        return maths
          ? <>Each step either uses a fact you were given or a rule from the notes. Say the rule out loud for the step you&apos;re unsure of. If you can&apos;t name it, that&apos;s the bit to look back at in the lesson.</>
          : <>Every right answer has a reason in the text: a clue word, the grammar of the sentence, or the writer&apos;s point. Point to the words that prove it. If you can&apos;t, look back at the Learn it part of the lesson.</>;
      case "explain":
        return sol.length ? <>Here&apos;s the {maths ? "full working" : "answer"} with the reasons:<div className="mt-1.5 flex flex-col gap-1 rounded-[10px] bg-white px-2.5 py-2">{sol.map((s, i) => <div key={i} className="flex items-center gap-2 text-[15px]"><div className="min-w-0 flex-1"><Line l={s} /></div>{s.mark && <span className={P.lmk}>{s.mark}</span>}</div>)}</div>{maths ? "Cover it up and try writing it yourself once." : "Read the sentence again with the right answer in it."}</> : <>This one has no worked explanation yet.</>;
      case "similar":
        return <>{src.similar}</>;
    }
  };
  const follow = (last: Ask | undefined): Ask[] => {
    if (!last) return ["asking", "hint", "break"];
    const base: Ask[] = last === "explain" ? ["why", "similar"] : last === "hint" ? (hintsSoFar < hints.length ? ["hint", "break"] : ["break", "why"]) : last === "break" ? ["hint", "why"] : last === "asking" ? ["hint", "break"] : ["hint", "why"];
    if (src.wrong > 0 && !log.some((t) => t.ask === "stuck")) base.unshift("stuck");
    if (mode === "explain" && !log.some((t) => t.ask === "explain")) base.unshift("explain");
    return [...new Set(base)].slice(0, 3);
  };
  const ask = (a: Ask) => setLog((l) => [...l, { ask: a, n: a === "hint" ? hintsSoFar : 0 }]);
  const last = log.at(-1)?.ask;

  /* QA T3-14: the AI tutor is one of the parent's consent switches (off to start). With it off, nothing is sent. */
  const tutorOn = useFamily().choices.aiTutor;
  /* phase 35: Focus has no hornbill inside lessons and papers, so the tutor's face is a plain "AI" badge */
  const face = focus
    ? <div className={cx(P.chatFace, "flex items-center justify-center bg-[#e3f2f3] text-[13px] font-black text-[#1b7f88]")} aria-hidden>AI</div>
    : <div className={P.chatFace}><HornbillPortrait stage={stage} size={40} /></div>;
  const panel = !tutorOn ? (
    <aside className={cx(P.chat, ANIM.rise, compact ? "w-full" : "w-[480px]", compact ? undefined : className)} aria-label="AI tutor" data-place={place}>
      <div className={P.chatHead}>
        {face}
        <div className="min-w-0 flex-1"><b>AI tutor</b></div>
        <button type="button" aria-label="Close the tutor" className={cx("ml-1 cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white font-black", compact ? "h-11 w-11 flex-none text-[20px]" : "px-2 py-0.5 text-[14px]")} onClick={onClose}>×</button>
      </div>
      <div className={P.chatLog}><div className={P.bub("t")}>Your parent hasn&apos;t turned on the AI tutor yet. They can turn it on from their dashboard. Until then, use the {src.clueWord}s on the question.</div></div>
    </aside>
  ) : (
    <aside className={cx(P.chat, ANIM.rise, compact ? "w-full" : "w-[480px]", compact ? undefined : className)} aria-label="AI tutor" data-place={place}>
      <div className={P.chatHead}>
        {face}
        <div className="min-w-0 flex-1"><b>AI tutor</b><div className={cx("text-[12px] text-[#4e6667]", compact && "text-[13px] @max-[480px]:hidden")}>Sees this question, your answers and {src.clueWord}s. Not your other work.</div></div>
        <div className={cx("flex rounded-full border-2 border-[#1b7f88] p-0.5 text-[12px] font-black", compact && "[&>button]:min-h-10")} role="radiogroup" aria-label="Tutor mode">
          <button type="button" role="radio" aria-checked={mode === "teach"} className={cx("rounded-full px-2.5 py-1", mode === "teach" ? "bg-[#1b7f88] text-white" : "text-[#0f3d40]")} onClick={() => setMode("teach")}>Teach</button>
          <button type="button" role="radio" aria-checked={mode === "explain"} disabled={!tried} title={tried ? "The answer with its reasoning" : "Explain opens after you've had a go"}
            className={cx("rounded-full px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-45", mode === "explain" ? "bg-[#1b7f88] text-white" : "text-[#0f3d40]")} onClick={() => { setMode("explain"); if (!log.some((t) => t.ask === "explain")) ask("explain"); }}>Explain</button>
        </div>
        <button type="button" aria-label="Close the tutor" className={cx("ml-1 cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white font-black", compact ? "h-11 w-11 flex-none text-[20px]" : "px-2 py-0.5 text-[14px]")} onClick={onClose}>×</button>
      </div>
      <div className={P.chatLog} ref={logRef} aria-live="polite">
        <div className={P.bub("t")}>Hi! I&apos;m in <b>Teach</b> mode: I&apos;ll ask you questions and give {src.clueWord}s, not the answer. {tried ? "You've had a go, so Explain is open too." : "Have a go first and Explain opens."}</div>
        {log.map((t, i) => (
          <div key={i} className="flex flex-col gap-1">
            <div className={P.bub("s")}>{LABEL[t.ask]}</div>
            <div className={cx(P.bub("t"), ANIM.rise)}>{reply(t)}</div>
            <div className="flex gap-1 self-start pl-1" aria-label="Was this helpful?">
              {(["up", "down"] as const).map((d) => (
                <button key={d} type="button" aria-pressed={thumbs[i] === d} aria-label={d === "up" ? "Helpful" : "Not helpful"}
                  className={cx("inline-flex cursor-pointer items-center justify-center rounded-full border-2 px-1.5 py-0.5", compact && "min-h-9 min-w-11", thumbs[i] === d ? "border-[#1b7f88] bg-[#e3f2f3] text-[#1b7f88]" : "border-[#efe4cc] bg-white text-[#8a928e]")}
                  onClick={() => setThumbs((x) => ({ ...x, [i]: d }))}>{d === "up" ? <ThumbsUp size={14} strokeWidth={2.5} aria-hidden /> : <ThumbsDown size={14} strokeWidth={2.5} aria-hidden />}</button>
              ))}
              {thumbs[i] === "down" && <span className="text-[12px] text-[#4e6667]">Thanks. A teacher reads these.</span>}
            </div>
          </div>
        ))}
      </div>
      <div className={P.chips}>
        <span className="w-full text-[11px] font-black tracking-[.06em] text-[#4e6667] uppercase">{last ? "Ask next" : "Quick start"}</span>
        {follow(last).map((a) => <button key={a} type="button" className={P.chipBtn} onClick={() => ask(a)}>{LABEL[a]}</button>)}
      </div>
      <div className={P.typer}>Typing is off in this mockup. In the app you can type your own question too.</div>
    </aside>
  );
  if (!compact) return panel;
  return (
    <Sheet label="AI tutor" onClose={onClose} backdropClassName="absolute inset-0 z-[60] flex flex-col justify-end bg-[rgba(10,42,44,.35)]"
      className="mx-auto h-[80%] w-full max-w-[760px] shadow-[0_-8px_24px_rgba(10,42,44,.2)]">{panel}</Sheet>
  );
}
