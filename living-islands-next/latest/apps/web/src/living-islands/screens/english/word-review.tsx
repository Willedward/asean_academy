"use client";

import { useEffect, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { useFocusLook } from "../../lib/look";
import { ratingPreview, reviewSummary, stepWords, splitAtWord, wordOutcome, wordOutcomeRated, type ChestWord, type WordOutcome, type WordRating } from "../../lib/words";
import { cx, kb, useCompact } from "../learn-ui";
import { TaDots } from "../review/ta-dots";
import { E, EC, TITLE_FONT, XICON } from "./english-ui";
import { WordInSentence } from "./word-chest";
import { CheckIcon, CrossIcon } from "../../components/icons";
import { playSfx } from "../../lib/sfx";

/* ------------------------------------------------------------------------------------------------
 * Word review: a short run through today's words ready to review (up to 8, lib/words.ts pickReview). Each word is one quick
 * meaning-in-context check: the sentence it came in with the word marked, William's four options, one pick.
 * Then the sentence again with the meaning in place of the word, why the pick fits or not, and where the word
 * goes on the ladder (T3-13, the Try again ladder: right first try goes up a step, 1, 3, 7, 16, 35 days, then
 * Learned; wrong: back to step 1, back tomorrow).
 * Keys: 1 to 4 or A to D pick, Enter goes on. Mount it absolute inset-0 in the stage.
 *
 * No onAction targets: it ends with onFinish (all done) or onClose (left early, with the words answered so far).
 * The parent applies the results with lib/words.ts applyOutcome and goes back to the chest.
 * ---------------------------------------------------------------------------------------------- */

export interface WordReviewResult { word: string; right: boolean; outcome: WordOutcome }

export interface WordReviewProps {
  /** Today's words, already picked (pickReview). */
  words: ChestWord[];
  stage: Stage;
  /** Left before the end: the words answered so far still count. */
  onClose: (done: WordReviewResult[]) => void;
  onFinish: (results: WordReviewResult[]) => void;
  /** The last button: "Back to the chest" (default) or "Back to the board" when the review was opened from it. */
  backLabel?: string;
}

/** The sentence with the meaning swapped in for the word, the meaning marked green. */
function MeaningInSentence({ w }: { w: ChestWord }) {
  const s = splitAtWord(w.sentence, w.word);
  if (!s) return <p className="m-0 text-[17px] leading-[1.6]">{w.sentence}</p>;
  return <p className="m-0 text-[17px] leading-[1.6] text-[#1d3a39]">{s[0]}<mark className="rounded-[6px] bg-[#cdeedd] px-1 font-black text-[#0b4f35]">{w.meaning}</mark>{s[2]}</p>;
}

export function WordReview({ words, stage, onClose, onFinish, backLabel = "Back to the chest" }: WordReviewProps) {
  /* phase 19: phone and tablet: the card fills the width (up to 760 px), choices in one column, the rating buttons in
   * a 2 by 2 grid and the Next button stuck to the bottom */
  const compact = useCompact(), focus = useFocusLook(); /* phase 35: study layer; no hornbill in Focus */
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [res, setRes] = useState<WordReviewResult[]>([]);
  const w = words[i];
  const finished = i >= words.length;
  const last = res[res.length - 1];

  const choose = (key: string) => {
    if (!w || pick) return;
    const right = key === w.correctKey;
    setPick(key);
    playSfx(right ? "right" : "wrong");
    if (!right) setRes((r) => [...r, { word: w.word, right, outcome: wordOutcome(w.st, false) }]);
  };
  /** after a right pick: how sure did it feel? (Again is automatic for a wrong pick) */
  const rate = (g: WordRating) => {
    if (!w || pick !== w.correctKey || res.length > i) return;
    setRes((r) => [...r, { word: w.word, right: true, outcome: wordOutcomeRated(w.st, g) }]);
  };
  const next = () => { setPick(null); setI((n) => n + 1); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("button") && e.key === "Enter") return;
      if (!w) return;
      if (!pick) {
        const n = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
        const o = n >= 0 ? w.options[n] : undefined;
        if (o) { e.preventDefault(); choose(o.key); }
      } else if (res.length <= i) {
        const g = ({ "1": "hard", "2": "good", "3": "easy", Enter: "good" } as Record<string, WordRating>)[e.key];
        if (g) { e.preventDefault(); rate(g); }
      } else if (e.key === "Enter") { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const top = (
    <div className={compact ? "flex flex-wrap items-center gap-x-3 gap-y-2" : "flex items-center gap-4"}>
      <button type="button" aria-label="Leave Word review" onClick={() => onClose(res)}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#e2d5b8] bg-white [&_svg]:h-5 [&_svg]:w-5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">{XICON}</button>
      <span className={E.pill()}>Word review</span>
      <div className={compact ? "order-last flex w-full basis-full gap-1" : "flex flex-1 gap-1.5"} role="img" aria-label={`${res.length} of ${words.length} words done`}>
        {words.map((x, n) => {
          const r = res[n];
          return <i key={x.word} className={cx("h-3 flex-1 rounded-full border-2", r ? (r.right ? "border-[#1f9d6b] bg-[#2fb5a5]" : "border-[#c2412d] bg-[#f3a08c]") : n === i ? "border-[#e07a5f] bg-[#fde4dc]" : "border-[#e2d5b8] bg-[#f6efe0]")} />;
        })}
      </div>
      <span className={cx("text-[14px] font-black text-[#4e6667]", compact && "ml-auto")}>{finished ? `${words.length} of ${words.length}` : `Word ${i + 1} of ${words.length}`}</span>
    </div>
  );

  if (finished) {
    const right = res.filter((r) => r.right).length;
    return (
      <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label="Word review done" data-li-learn={compact || undefined} data-ui="study">
        <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3 pb-6" : "absolute inset-0 box-border flex flex-col gap-4 px-8 pt-5 pb-6"}>
          {top}
          <div className={cx(compact ? "w-full px-4 py-4" : "mx-auto min-h-0 w-[760px] flex-1 px-7 py-5", "flex flex-col gap-3 rounded-[24px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0]")}>
            <div className="flex items-center gap-4">
              {!focus && <HornbillPortrait stage={stage} size={compact ? 64 : 92} mood="happy" />}
              <div className="flex flex-col gap-1">
                <h1 className={`m-0 li-display text-[30px] leading-tight`}>{right} of {words.length} right</h1>
                <p className="m-0 text-[16px] text-[#2c4a48]">{reviewSummary(res.map((r) => r.outcome))}.</p>
              </div>
            </div>
            <ul className="m-0 flex min-h-0 list-none flex-col gap-1.5 overflow-y-auto p-0 pr-1">
              {res.map((r, n) => {
                const x = words.find((y) => y.word === r.word);
                return (
                  <li key={r.word} className={cx(compact ? "grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5" : "grid grid-cols-[150px_1fr_auto_120px] gap-3", "items-center rounded-[16px]")+"  border-2 border-[#efe4cc] bg-white px-3 py-2"}>
                    <b className={`${TITLE_FONT} text-[18px]`}>{r.word}</b>
                    <span className="truncate text-[14px] text-[#4e6667]">{x?.meaning}</span>
                    <TaDots st={r.outcome.st} all={r.outcome.kind === "known"} pop={n} />
                    <span className={cx("text-right text-[13px] font-black", r.outcome.kind === "again" ? "text-[#c2412d]" : r.outcome.kind === "known" ? "text-[#b9750f]" : "text-[#1b7f88]")}>{r.outcome.txt}</span>
                  </li>
                );
              })}
            </ul>
            <div className={compact ? "flex flex-col items-start gap-2" : "mt-auto flex items-center gap-3"}>
              <p className={E.small}>Missed words come back tomorrow, in the same sentence, so the clue is fresh.</p>
              <button type="button" className={kb("", false, compact ? undefined : "ml-auto")} autoFocus onClick={() => onFinish(res)}>{backLabel}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (!w) return null;

  const right = pick === w.correctKey;
  const rated = res.length > i;
  const prev = ratingPreview(w.st);
  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label="Word review" data-li-learn={compact || undefined} data-ui="study">
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3 pb-6" : "absolute inset-0 box-border flex flex-col gap-4 px-8 pt-5 pb-6"}>
        {top}
        <div key={w.word} className={cx(compact ? "w-full px-4 py-4" : "mx-auto max-h-full min-h-0 w-[860px] overflow-y-auto px-7 py-5", "flex flex-col gap-3 rounded-[24px] border-[3px] border-b-[6px] border-ns-dark border-t-[8px] border-t-[#e07a5f] bg-white animate-[li-q3rise_.3s_ease-out_both] motion-reduce:animate-none")}>
          <div className="flex items-center gap-3">
            <span className={E.eye}>What does it mean here?</span>
            <span className="ml-auto flex items-center gap-2 text-[13px] text-[#4e6667]">{stepWords(w.st)} <TaDots st={w.st} /></span>
          </div>
          <h1 className={`m-0 li-display ${compact ? "text-[32px]" : "text-[40px]"} leading-none`}>{w.word}</h1>
          <div className="rounded-[16px] bg-[#fffaf0] px-4 py-3"><WordInSentence w={w} big /></div>

          <div className={compact ? "grid grid-cols-1 gap-2 @min-[600px]:grid-cols-2" : "grid grid-cols-2 gap-2"} role="radiogroup" aria-label={`Meaning of ${w.word}`}>
            {w.options.map((o, n) => {
              const look = !pick ? "" : o.key === w.correctKey ? "right" : o.key === pick ? "wrong" : "";
              return (
                <button key={o.key} type="button" role="radio" aria-checked={pick === o.key} disabled={!!pick && look === ""}
                  className={cx(E.opt(look, !!pick), "items-center disabled:opacity-55", compact && "min-h-[48px]")} onClick={() => choose(o.key)}>
                  <span className={E.optKey(look, false)}>{n + 1}</span>
                  <span>{o.text}</span>
                  {look ? <span className={E.mark(look === "right")} aria-hidden>{look === "right" ? <CheckIcon /> : <CrossIcon />}</span> : null}
                </button>
              );
            })}
          </div>

          {pick && right && !rated ? (
            <div className={E.fb(true)} role="status">
              <b className={E.fbHead}>Nice! How sure were you?</b>
              <div className="mt-1 rounded-[12px] bg-white/70 px-3 py-2">
                <span className={E.eye}>See it in the sentence</span>
                <MeaningInSentence w={w} />
              </div>
              <div className={compact ? "mt-1 grid grid-cols-2 gap-2 @min-[600px]:grid-cols-4" : "mt-1 grid grid-cols-4 gap-2"} role="group" aria-label="How sure were you?">
                <span className="flex flex-col justify-center rounded-[12px] border-2 border-dashed border-[#e8dcc3] px-2 py-1.5 text-center text-[13px] text-[#8a928e]">Again<br /><small>only when wrong</small></span>
                {([["hard", "Hard", "border-[#f1d38c] bg-[#fff7df]"], ["good", "Good", "border-[#b9d8f2] bg-[#eef6fd]"], ["easy", "Easy", "border-[#a9dcd6] bg-[#eefaf8]"]] as const).map(([g, name, look], n) => (
                  <button key={g} type="button" autoFocus={g === "good"} onClick={() => rate(g)}
                    className={cx("flex cursor-pointer flex-col items-center rounded-[12px] border-2 border-b-4 px-2 py-1.5", compact && "min-h-[52px]", " text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0", look)}>
                    <b className="text-[15px]">{name}</b><span className="text-[12px] text-[#4e6667]">{prev[g]} · key {n + 1}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : pick && last ? (
            <div className={E.fb(right)} role="status">
              <b className={E.fbHead}>{right ? "Nice!" : `Not quite. It means “${w.meaning}”.`}</b>
              <p>{w.why[pick] ?? w.explanation}</p>
              <div className="mt-1 rounded-[12px] bg-white/70 px-3 py-2">
                <span className={E.eye}>See it in the sentence</span>
                <MeaningInSentence w={w} />
              </div>
              <div className={compact ? "sticky bottom-0 -mx-3 mt-1 flex flex-wrap items-center gap-2 rounded-b-[12px] bg-inherit px-3 py-2" : "mt-1 flex items-center gap-2.5"}>
                <TaDots st={last.outcome.st} all={last.outcome.kind === "known"} />
                <b>{last.outcome.kind === "again" ? "Again · " : ""}{last.outcome.txt}</b>
                <span className="text-[14px] opacity-80">{last.outcome.sub}</span>
                <button type="button" className={kb(right ? "s" : "", true, "ml-auto")} autoFocus onClick={next}>{i + 1 < words.length ? "Next word" : "See how you did"}</button>
              </div>
            </div>
          ) : (
            <p className={E.tapNote}>Find the clue in the sentence, then pick. Press 1 to 4 on a keyboard. From {w.from}.</p>
          )}
        </div>
      </div>
    </div>
  );
}
