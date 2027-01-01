"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): the essay states that were missing once feedback became AI only
 * (design/essay-ai-only-and-backend-gaps-2026-12-16/README.md). No person reads an essay, so every state says
 * plainly what happened, that the writing is saved, and what to do next.
 *   mine      My essays: every essay, where it is now, and how many are left this month
 *   limit     this month's feedback is used up
 *   paused    feedback is switched off for everyone (a stop, the spending cap, or not open yet)
 *   slow      it took too long or the connection dropped
 * API: limit, left and reset date come from GET /english/essay-feedback-allowance (15 a month on 16 Dec 2026).
 * Its "provider_not_released" means paused here (there is no parent yes step any more).
 * Targets: "english-essay:E6:mine" (and :limit, :paused, :slow). The "ask your parent first" state was removed on 24 Dec 2026:
 * AI marks every essay and there is no parent switch, so essays simply open (copy in _archive/essay-parent-switch-2026-12-24/).
 * ---------------------------------------------------------------------------------------------- */
import type { ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { cx, kb } from "../learn-ui";
import { essayLabel, useEssays } from "./essay-store";
import { E, TITLE_FONT } from "./english-ui";

const SOFT = "rounded-[16px] border-2 border-[#efe4cc] bg-white px-4 py-3";

/** SAMPLE numbers; the app reads them from the allowance API. */
export const MONTH_LIMIT = 15;
const SAMPLE_LEFT = 13;
const SAMPLE_RESET = "1 January";

/** "13 of 15 left this month" */
export const leftLabel = (left: number, limit = MONTH_LIMIT) => `${Math.max(0, left)} of ${limit} left this month`;

function Message({ focus, stage, title, children, extra, buttons }: { focus: boolean; stage: Stage; title: string; children: ReactNode; extra?: ReactNode; buttons: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 pt-8 text-center">
      {!focus && <HornbillPortrait stage={stage} size={100} />}
      <h1 className="m-0 li-display text-[30px] leading-tight">{title}</h1>
      <p className="m-0 max-w-[46ch] text-[16px] leading-[1.5] text-[#2c4a48]" role="status">{children}</p>
      {extra}
      <div className="flex flex-wrap justify-center gap-2">{buttons}</div>
    </div>
  );
}

function SelfCheck() {
  return (
    <div className={cx(SOFT, "w-full text-left")}>
      <b className={`${TITLE_FONT} text-[17px]`}>Check it yourself for now</b>
      <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">
        <li>Does every paragraph answer the prompt?</li><li>Does each paragraph have one main idea?</li><li>Read it aloud. Where do you stumble?</li>
      </ul>
    </div>
  );
}

interface P { focus: boolean; stage: Stage; onMine: () => void }

export function LimitView({ focus, stage, onMine, onErrors }: P & { onErrors: () => void }) {
  return (
    <Message focus={focus} stage={stage} title="You've used this month's feedback" extra={<SelfCheck />}
      buttons={<><button type="button" className={kb("", true)} onClick={onErrors}>Practise from my error log</button><button type="button" className={kb("g", true)} onClick={onMine}>Back to my essays</button></>}>
      You&apos;ve had feedback on {MONTH_LIMIT} essays. You get {MONTH_LIMIT} more on {SAMPLE_RESET}. This essay is saved, and you can ask for its feedback then.
    </Message>
  );
}

export function PausedView({ focus, stage, onMine }: P) {
  return (
    <Message focus={focus} stage={stage} title="Essay feedback is paused" extra={<SelfCheck />}
      buttons={<button type="button" className={kb("", true)} onClick={onMine}>Back to my essays</button>}>
      We&apos;ve switched it off for everyone for now. It isn&apos;t about your essay. Your writing is saved, and you can ask for feedback when it&apos;s back.
    </Message>
  );
}

export function SlowView({ focus, stage, onMine, onRetry }: P & { onRetry: () => void }) {
  return (
    <Message focus={focus} stage={stage} title="Your feedback didn't arrive"
      buttons={<><button type="button" className={kb("", true)} onClick={onRetry}>Try again</button><button type="button" className={kb("g", true)} onClick={onMine}>Back to my essays</button></>}>
      It took too long, so we stopped. Your essay is saved, and this try doesn&apos;t use one of your essays for the month.
    </Message>
  );
}

type RowState = "ready" | "writing" | "retry" | "draft";
const ROW: Record<RowState, { label: string; button: string; className: string }> = {
  ready: { label: "Feedback ready", button: "Read it", className: "bg-[#d9f2e4] text-[#145c3d]" },
  writing: { label: "Being written", button: "See where it is", className: "bg-[#fdecc4] text-[#7a5208]" },
  retry: { label: "Feedback didn't arrive", button: "Try again", className: "bg-[#fbe0d8] text-[#8a2f1a]" },
  draft: { label: "Not handed in", button: "Keep writing", className: "bg-[#eee7d7] text-[#5f5a4d]" },
};
/** SAMPLE essays, newest first. */
const SAMPLE_ROWS: { id: string; title: string; sub: string; state: RowState }[] = [
  { id: "a", title: "A habit from school", sub: "Draft 2 · 14 December · 262 words", state: "ready" },
  { id: "b", title: "A habit from school", sub: "Draft 1 · 11 December · 238 words", state: "ready" },
  { id: "c", title: "A time you changed your mind", sub: "Draft 1 · 9 December · 251 words", state: "retry" },
  { id: "d", title: "A place that matters to you", sub: "Saved 7 December · 96 words", state: "draft" },
];

export function MyEssaysView({ head, empty, onEmpty, onOpen, onWrite }: { head: ReactNode; empty: boolean; onEmpty: () => void; onOpen: (s: RowState) => void; onWrite: () => void }) {
  const handed = useEssays();
  const rows = [...handed.map((e) => ({ id: `h${e.id}`, title: essayLabel(e), sub: e.photo ? "Just now · photo" : `Just now · ${e.words} words`, state: "writing" as RowState })).reverse(), ...SAMPLE_ROWS];
  return (
    <>
      {head}
      <div className="flex w-full max-w-[760px] flex-col gap-3">
        <div className={cx(SOFT, "flex flex-wrap items-center justify-between gap-2")}>
          <span className="flex flex-col"><b className="text-[16px]">{empty ? leftLabel(MONTH_LIMIT) : leftLabel(SAMPLE_LEFT)}</b><span className={E.small}>One is used each time you get feedback. You get {MONTH_LIMIT} again on {SAMPLE_RESET}.</span></span>
          <button type="button" className={kb("", true)} onClick={onWrite}>Write an essay</button>
        </div>
        {empty ? (
          <div className={cx(SOFT, "flex flex-col gap-1 py-6 text-center")}>
            <b className={`${TITLE_FONT} text-[20px]`}>No essays yet</b>
            <span className="text-[15px] text-[#2c4a48]">Your first one can be short. Hand in a draft and you get comments in about a minute.</span>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="My essays">
            {rows.map((r) => (
              <li key={r.id} className={cx(SOFT, "flex flex-wrap items-center gap-3")}>
                <span className="flex min-w-[180px] flex-1 flex-col"><b className="text-[16px]">{r.title}</b><span className="text-[13px] text-[#4e6667]">{r.sub}</span></span>
                <span className={cx("rounded-full px-2.5 py-[3px] text-[13px] font-black", ROW[r.state].className)}>{ROW[r.state].label}</span>
                <button type="button" className={kb("g", true)} aria-label={`${ROW[r.state].button}: ${r.title}, ${r.sub}`} onClick={() => onOpen(r.state)}>{ROW[r.state].button}</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className={kb("s", true, "self-start")} onClick={onEmpty}>{empty ? "Show sample essays (demo)" : "Show it with no essays (demo)"}</button>
      </div>
    </>
  );
}
