"use client";

/* The patterns half of "Try one": one easy real puzzle from the practice generator. Loaded only when it shows, so the
 * first visit doesn't carry the whole generator. */
import { describe } from "../../lib/gat-describe";
import { OptionPic, Puzzle } from "../gat/puzzle";
import { makeOne } from "../gat/gat-state";

const [Q] = makeOne(3, "1rule");
export const PATTERN_RIGHT = Q.answerIndex;

export default function TryPattern({ picked, done, onPick }: { picked: number | null; done: boolean; onPick: (k: number, right: boolean, why: string) => void }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div style={{ zoom: 0.62 }} className="w-max"><Puzzle q={Q} reveal={done} /></div>
      <fieldset disabled={done} className="m-0 grid w-full grid-cols-4 gap-2 border-0 p-0">
        <legend className="sr-only">Which picture fills the gap?</legend>
        {Q.options.map((o, k) => (
          <label key={k} className={`relative flex min-w-0 items-center justify-center rounded-[14px] border p-1.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ns-ink ${
            done && k === Q.answerIndex ? "border-[#17796f] bg-[#e1f5ec] shadow-[inset_0_0_0_1px_#17796f]" : done && k === picked ? "border-[#c0604a] bg-[#fbe9e3]" : picked === k ? "border-[#1b7f88] bg-[#e6f0ef] shadow-[inset_0_0_0_1px_#1b7f88]" : "border-[#d6d2c6] bg-white"}`}>
            <input type="radio" name="obTry" className="absolute inset-0 m-0 cursor-pointer appearance-none opacity-0" checked={picked === k} onChange={() => onPick(k, k === Q.answerIndex, Q.explanation)} aria-label={`Choice ${"ABCD"[k]}: ${describe(o, Q.colour)}${done && k === Q.answerIndex ? ", correct answer" : ""}`} />
            <OptionPic q={Q} o={o} size={74} />
          </label>
        ))}
      </fieldset>
    </div>
  );
}
