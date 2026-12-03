"use client";
/* ------------------------------------------------------------------------------------------------
 * GAT practice on one question type (4 Dec 2026): no clock, one question at a time, marked by the server. The right answer and
 * the explanation arrive only after the learner has answered.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import { kb } from "../learn-ui";
import { CARD, GatQuestionBody, H1, Screen, SMALL } from "./gat-live-parts";
import type { GatPracticeState } from "./gat-live-view";

export function GatPracticeLive({ s, onLeave }: { s: GatPracticeState; onLeave: () => void }) {
  /* null: the first question without an answer, so a reload carries on where it stopped */
  const [at, setAt] = useState<number | null>(null);
  const [pick, setPick] = useState<{ position: number; choice: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /* a new question or the end: the keyboard and screen reader go there, not to a button that has gone */
  const moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); moved.current = false; }, [at]);

  if (!s.title) return (
    <Screen title="GAT practice" onBack={onLeave} backLabel="Back to GAT">
      {s.error
        ? <><p role="alert" className="m-0">{s.error}</p><div><button type="button" className={kb()} disabled={s.busy} onClick={s.reload}>Try again</button></div></>
        : <p role="status" className={SMALL}>Loading the questions</p>}
    </Screen>
  );

  const { items } = s, open = items.findIndex((i) => !i.marked);
  const index = at ?? (open < 0 ? items.length : open), q = items[index];
  if (!q) return (
    <Screen title={s.title} onBack={onLeave} backLabel="Back to GAT">
      <section className={CARD} aria-label="Your practice">
        <h2 ref={heading} tabIndex={-1} className={`${H1} outline-none`}>{items.filter((i) => i.marked?.correct).length} of {items.length} right</h2>
        <p className={SMALL}>Practise this type again for other questions, or the ones you saw longest ago.</p>
      </section>
      <div><button type="button" className={kb()} onClick={onLeave}>Back to GAT</button></div>
    </Screen>
  );

  const m = q.marked, picked = m?.choice ?? (pick?.position === q.position ? pick.choice : null);
  return (
    <Screen title={s.title} onBack={onLeave} backLabel="Back to GAT">
      <fieldset key={q.position} className="m-0 flex min-w-0 flex-col gap-3 rounded-[1.25rem] border border-[#e4e1d8] bg-white px-4 pb-5 pt-4">
        <legend className="sr-only">Question {index + 1} of {items.length}</legend>
        <h2 ref={heading} tabIndex={-1} className={`${SMALL} outline-none`}>Question {index + 1} of {items.length}</h2>
        <GatQuestionBody q={q} picked={picked} locked={s.busy || !!m} onPick={(choice) => setPick({ position: q.position, choice })}
          mark={(c) => (!m ? null : c === m.right ? { word: "Right answer", good: true } : c === m.choice ? { word: "Your answer", good: false } : null)} />
      </fieldset>
      <div role="status" className="empty:hidden">
        {m && (
          <div className={CARD}>
            <p className="m-0 text-[19px] font-extrabold">{m.correct ? "Right" : `Not this time. The right answer is ${m.right}.`}</p>
            <p className="m-0 whitespace-pre-line">{m.explanation}</p>
          </div>
        )}
      </div>
      {s.error && <p role="alert" className="m-0 font-bold text-[#9a3a24]">{s.error}</p>}
      <div>
        {m
          ? <button type="button" className={kb()} onClick={() => { moved.current = true; setAt(index + 1); }}>{index + 1 < items.length ? "Next question" : "See how I did"}</button>
          : <button type="button" className={kb()} disabled={!picked} onClick={() => { setAt(index); if (picked) s.answer(q.position, picked); }}>{s.busy ? "Checking" : "Check"}</button>}
      </div>
    </Screen>
  );
}
