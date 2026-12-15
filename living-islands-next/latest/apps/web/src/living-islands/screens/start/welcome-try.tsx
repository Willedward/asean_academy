"use client";

import { Suspense, lazy, useEffect, useRef, useState, type FormEvent } from "react";

import { Blocks } from "../../components/blocks";
import type { Question } from "../../content/types";
import { checkAnswer } from "../../lib/answer-check";
import { playSfx } from "../../lib/sfx";
import { tw } from "./ob-parts";
import type { Hardest } from "./welcome-rules";
import DATA from "./welcome-try.json";

/* Screen 7, "Try one": one easy real question with the usual feedback. Nothing is scored or saved; it shows how the app
 * teaches. The subject is the one the student finds hardest (maths when they aren't sure, because lesson 1 is maths). */

const MATHS = DATA.maths as unknown as Question;
interface EnglishPart { prompt: string; response: { options: { key: string; text: string }[]; correct_key: string; choice_rationales: Record<string, string> }; correct_explanation: string }
const ENGLISH = DATA.english.parts[0] as unknown as EnglishPart;
const TryPattern = lazy(() => import("./welcome-try-pattern"));

export function TryOne({ subject, onResult, onNext }: { subject: Hardest; onResult: (right: boolean) => void; onNext: () => void }) {
  const kind = subject === "unsure" ? "maths" : subject;
  const [val, setVal] = useState("");
  const [pick, setPick] = useState<{ k: number; right: boolean; why: string } | null>(null);
  const [done, setDone] = useState<boolean | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (done !== null) next.current?.focus(); }, [done]);

  const ready = kind === "maths" ? val.trim() !== "" : pick !== null;
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (done !== null) return onNext();
    if (!ready) return;
    const right = kind === "maths" ? checkAnswer(MATHS.parts[0]!.response, val) : pick!.right;
    setDone(right); onResult(right); playSfx(right ? "right" : "wrong");
  };
  return (
    <form className="contents" onSubmit={check}>
      {kind === "maths" && (
        <>
          <div className="text-[20px] font-bold leading-[1.4]"><Blocks blocks={MATHS.parts[0]!.prompt} /></div>
          <input className="box-border min-h-[52px] w-full rounded-[14px] border border-[#d6d2c6] bg-white px-4 text-[22px] font-bold text-ns-ink read-only:bg-[#f6f4ec] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink" aria-label="Your answer" placeholder="Your answer" inputMode="numeric" autoComplete="off" readOnly={done !== null} value={val} onChange={(e) => setVal(e.target.value)} />
        </>
      )}
      {kind === "english" && (
        <>
          <p className="m-0 text-[18px] font-bold leading-[1.45]">{ENGLISH.prompt}</p>
          <fieldset disabled={done !== null} className="m-0 grid grid-cols-2 gap-2.5 border-0 p-0">
            <legend className="sr-only">Choose the meaning</legend>
            {ENGLISH.response.options.map((o, k) => {
              const right = o.key === ENGLISH.response.correct_key, on = pick?.k === k;
              return (
                <label key={o.key} className={`relative flex min-h-[52px] items-center rounded-[14px] border px-4 text-[17px] font-extrabold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ns-ink ${
                  done !== null && right ? "border-[#17796f] bg-[#e1f5ec] shadow-[inset_0_0_0_1px_#17796f]" : done !== null && on ? "border-[#c0604a] bg-[#fbe9e3]" : on ? "border-[#1b7f88] bg-[#e6f0ef] shadow-[inset_0_0_0_1px_#1b7f88]" : "border-[#d6d2c6] bg-white"}`}>
                  <input type="radio" name="obTry" className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0" checked={on} onChange={() => setPick({ k, right, why: right ? ENGLISH.correct_explanation : `${ENGLISH.response.choice_rationales[o.key]} ${ENGLISH.correct_explanation}` })} />
                  {o.text}
                </label>
              );
            })}
          </fieldset>
        </>
      )}
      {kind === "patterns" && (
        <Suspense fallback={<div className="h-[340px]" />}><TryPattern picked={pick?.k ?? null} done={done !== null} onPick={(k, right, why) => setPick({ k, right, why })} /></Suspense>
      )}
      {done !== null && (
        <div role="status" className={`rounded-[12px] border border-l-[3px] border-[#e4e1d8] bg-white px-4 py-3 text-[16px] leading-[1.45] ${done ? "border-l-[#17796f]" : "border-l-[#c0604a]"}`}>
          <b className={done ? "text-[#17796f]" : "text-[#a5412b]"}>{done ? "Right." : "Not quite."}</b>{" "}
          {kind === "maths" ? <div className="mt-1 [&_.katex-display]:my-1!"><Blocks blocks={MATHS.parts[0]!.solution!.flatMap((s) => s.content)} /></div> : <span>{pick!.why}</span>}
        </div>
      )}
      <div className={tw.trow}><button ref={next} className={tw.kb} type="submit" disabled={!ready}>{done === null ? "Check" : "Next"}</button></div>
    </form>
  );
}
