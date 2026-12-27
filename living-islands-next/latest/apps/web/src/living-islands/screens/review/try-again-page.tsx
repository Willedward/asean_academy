"use client";

import { nextBack } from "../../student-store";
import { useMemo, useState } from "react";

import { PageFrame } from "../../components/page-frame";
import { CompactPage, SCROLL_HINT, cBtn, useCompact } from "../../components/compact";
import { medalMarkup } from "../pages/me/icons";
import type { PageProps } from "../pages/types";
import {
  BADGE_TARGET, REVIEW_XP_PER_MARK, clearedSample, emptyLog,
  type ListRow, type TryAgainLog,
} from "./retry-rules";
import { codeOf, samplePool, siblingFor } from "./review-data";
import { LADDER_DAYS, LADDER_STEPS, SAMPLE_TEST_DAY, SAMPLE_TODAY, isLadderRow, ladderLaterSample, ladderLeft, ladderToday, type LadderItem } from "./spaced-ladder";
import { TaDots } from "./ta-dots";
import { CheckIcon } from "../../components/icons";
import { useLookCopy } from "../../lib/look";
import { GAME_BACK, GOLD_BTN } from "../../components/game-ui";

/* ------------------------------------------------------------------------------------------------
 * The Try again list page (prototype tamod.js taPage, taRow, wireTa), opened from "See the whole list" on the
 * Practise page and from the review result. Three tabs:
 *   Ready now           today's questions (up to 5 a day, oldest first) and Start review
 *   Coming back later   questions waiting for their next comeback, with when and why
 *   Cleared             questions right first try on all 5 steps (phase 18; William: three times without help)
 * On the right: the Review master badge (clear 10) and "How this list works" with the ladder.
 * Phase 18: the spaced ladder (spaced-ladder.ts, // NEW for William): every row shows its step ("Step 3 of 5, back in
 * 7 days") and that it comes back as a new version (a sibling question with new numbers) when the bank has one.
 * Buttons: Start review calls onAction("review") (open ReviewSession mode "review");
 *          "‹ Back to Practise" calls onNavigate("practise", { subject: "maths" }).
 * ---------------------------------------------------------------------------------------------- */

export type TryAgainTab = "ready" | "later" | "cleared";

export interface TryAgainPageProps extends PageProps {
  /** What finished reviews and rechecks changed (from ReviewSession / RecheckQuiz onFinish). */
  log?: TryAgainLog;
  /** Tab to open on (prototype: always "ready" when opened from a button). */
  tab?: TryAgainTab;
  /** Demo: pretend the test is this many days away, so long steps squeeze to fit before it. */
  testInDays?: number;
}

const html = (s: string) => ({ __html: s });

/* Tailwind class bundles (the prototype's pcard, kb, small, eye ... from pages.css). The `!` marks beat the global
 * `.li-page h1` / `.li-page h2` rules while pages.css is still loaded. */
const HEAD_FONT = "li-title font-ns font-bold";
const CARD_BOX = "box-border flex flex-col rounded-[20px] border-3 border-b-[6px] border-ns-dark bg-[#fffaf0] px-5 py-4";
const H2 = `m-0 ${HEAD_FONT} text-[22px] text-ns-ink`;
const SMALL = "m-0 text-[13px] text-[#4e6667]";
const HEAD = "flex items-center justify-between gap-2.5";
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const ROWS = "m-0 flex min-h-0 flex-1 list-none flex-col gap-[7px] overflow-y-auto p-0 pb-1 animate-[li-rvrise_.25s_ease-out] motion-reduce:animate-none";

/** "How this list works" ladder: label, gap. Teal steps, the last step gold (red is kept for mistakes). */
const LADDER: [string, string][] = LADDER_DAYS.map((d, k) => [`Step ${k + 1}`, d === 1 ? "1 day" : `${d} days`]);

/** One row, at most four things (critique 8 Nov 2026): the question, when it comes back, its ladder step, and Go
 *  (today's rows only). The lesson, the reason and the version moved out: the review screen shows them per question. */
function Row({ title, when, st, onGo }: { title: string; when: string; st: number; onGo?: () => void }) {
  const cleared = st >= LADDER_STEPS + 1;
  const step = <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-extrabold text-[#4e6667]"><TaDots st={st} all={cleared} of={LADDER_STEPS} /><span aria-hidden="true">{cleared ? "All 5" : `Step ${Math.min(st, LADDER_STEPS)}`}</span></span>;
  const whenEl = <span className="whitespace-nowrap rounded-[10px] bg-[#f3ead6] px-[9px] py-[3px] text-[14px] font-black text-ns-ink">{when}</span>;
  const go = onGo ? <button type="button" onClick={onGo} aria-label={`Go: ${title}`} className={`min-h-11 cursor-pointer rounded-full border border-[#7f9292] bg-white px-5 text-[14px] font-semibold text-ns-ink hover:border-[#1b7f88] hover:bg-[#e6f0ef] ${FOCUS}`}>Go</button> : null;
  if (useCompact()) return (
    <li className="flex flex-none flex-col gap-2 rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2.5">
      <b className="text-[16px] leading-tight text-ns-ink">{title}</b>
      <div className="flex flex-wrap items-center gap-2">{step}{whenEl}{go && <span className="ml-auto">{go}</span>}</div>
    </li>
  );
  return (
    <li className={`grid flex-none ${onGo ? "grid-cols-[minmax(0,1fr)_auto_auto_auto]" : "grid-cols-[minmax(0,1fr)_auto_auto]"} items-center gap-4 rounded-[16px] border-2 border-[#efe4cc] bg-white px-3.5 py-2`}>
      <b className="truncate text-[15px] text-ns-ink" title={title}>{title}</b>
      {step}
      <span className="justify-self-end">{whenEl}</span>
      {go}
    </li>
  );
}

export function TryAgainPage(props: TryAgainPageProps) {
  const { progress, onAction, onNavigate } = props;
  const log = props.log ?? emptyLog();
  const [tab, setTab] = useState<TryAgainTab>(props.tab ?? "ready");
  const m = progress.maths;
  const first = m.island === 0 && m.lessonsDone === 0;

  const today = SAMPLE_TODAY, testDay = props.testInDays ? today + props.testInDays : SAMPLE_TEST_DAY;
  const ready: LadderItem[] = useMemo(() => ladderLeft(ladderToday(m, samplePool, codeOf, siblingFor), log), [log, m]);
  const later: ListRow[] = useMemo(() => [...log.later, ...ladderLaterSample(m, samplePool, today, testDay)], [log.later, m, today, testDay]);
  const testLeft = testDay - today;
  const cleared: ListRow[] = useMemo(() => [...log.cleared, ...clearedSample(m, samplePool)], [log.cleared, m]);
  const xpUp = ready.reduce((a, it) => a + it.q.marks * REVIEW_XP_PER_MARK, 0);
  const cl = cleared.length, tg = BADGE_TARGET;

  const tabs: [TryAgainTab, string, number][] = [["ready", "Ready now", ready.length], ["later", "Coming back later", later.length], ["cleared", "Cleared", cleared.length]];
  const compact = useCompact();
  /* phase 35 (plan 4.6): the count line comes from the look's copy table ("5 questions due today" in Focus) */
  const copy = useLookCopy();
  const P = (cls: string) => (compact ? "" : cls);
  const CARD = compact ? `relative ${CARD_BOX}` : `absolute ${CARD_BOX}`;

  const parts = (
      <>
        <div className={compact ? `-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] ${SCROLL_HINT}` : "absolute left-10 top-[150px] flex gap-2"} role="tablist" aria-label="Review list">
          {tabs.map(([k, label, n]) => (
            <button key={k} type="button" role="tab" aria-selected={k === tab} onClick={() => setTab(k)}
              className={`${compact ? "flex-none text-[15px]!" : ""} inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-b-4 px-3.5 py-1.5 text-[14px] font-extrabold text-ns-ink ${FOCUS} transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${k === tab ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`}>
              {label}<span className={`rounded-full px-2 py-px text-[13px] font-black ${k === tab ? "bg-[#f2a93b]" : "bg-[#f3ead6]"}`}>{n}</span>
            </button>
          ))}
        </div>

        <div className={`${CARD} ${P("left-10 top-[204px] h-[572px] w-[760px]")} gap-2.5 ${compact ? "px-3!" : ""}`}>
          {tab === "ready" ? (
            ready.length ? (
              <>
                <div className={HEAD}>
                  <h2 className={H2}>{copy.dueLine(ready.length)}</h2>
                  {!compact && <button className={`cursor-pointer rounded-[16px] ${GOLD_BTN.md} px-4 py-[9px] text-[14px] font-black uppercase tracking-[.04em] text-ns-ink enabled:active:translate-y-[3px] enabled:active:border-b-2 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-ns-ink`} type="button" onClick={() => onAction("review")}>Start review · up to +{xpUp} XP</button>}
                </div>
                <ul className={ROWS}>
                  {ready.map((it) => <Row key={it.q.key} title={it.q.title} when="Today" st={it.step} onGo={() => onAction("review")} />)}
                </ul>
                <p className={`${SMALL} flex-none border-t-2 border-dashed border-[#efe4cc] pt-2`}>Oldest first, up to 5 a day.</p>
              </>
            ) : (
              <>
                <div className={HEAD}>
                  <h2 className={H2}>{log.done ? "All done for today" : "Nothing to review today"}</h2>
                  <span className="whitespace-nowrap rounded-[10px] border-2 border-ns-dark bg-[#bfe8d8] px-[9px] py-0.5 text-[13px] font-black text-ns-ink">All caught up</span>
                </div>
                <p className={SMALL}>{first ? "Questions you get wrong or need help with come back here a few days later." : `The next question comes back ${nextBack(later.map((r) => (isLadderRow(r) ? r.days : 1))) ?? "when you finish more lessons"}. Coming back later shows what's next.`}</p>
              </>
            )
          ) : tab === "later" ? (
            <>
              <div className={HEAD}><h2 className={H2}>Coming back later</h2><span className={SMALL}>{later.length} question{later.length === 1 ? "" : "s"}</span></div>
              {later.length
                ? <ul className={ROWS}>{later.map((x, k) => {
                    const lr = isLadderRow(x);
                    return <Row key={`${x.q.key}-${k}`} title={x.q.title} when={x.right} st={lr ? x.step : 1} />;
                  })}</ul>
                : <p className={SMALL}>Nothing scheduled yet.</p>}
            </>
          ) : (
            <>
              <div className={HEAD}><h2 className={H2}>Cleared</h2><span className={SMALL}>Right first try on all 5 steps</span></div>
              {cleared.length
                ? <ul className={ROWS}>{cleared.map((x, k) => <Row key={`${x.q.key}-${k}`} title={x.q.title} when={x.right} st={LADDER_STEPS + 1} />)}</ul>
                : <p className={SMALL}>Nothing cleared yet.</p>}
            </>
          )}
        </div>

        <div className={`${CARD} ${P("left-[820px] top-[150px] h-[196px] w-[420px]")} gap-2.5`}>
          <div className="flex items-center gap-3.5">
            <span className="[&_svg]:block [&_svg]:size-[58px]" dangerouslySetInnerHTML={html(medalMarkup("target", "silver", cl >= tg))} />
            <div><h2 className={`m-0 ${HEAD_FONT} text-[20px]! text-ns-ink`}>Review master badge</h2><span className={SMALL}>{cl >= tg ? "Earned!" : `Clear ${tg - cl} more to earn it.`}</span></div>
          </div>
          <div className="flex items-baseline justify-between"><span className="m-0 text-[13px] text-[#4e6667]">Reviews cleared</span><b className="text-[14px] text-ns-ink">{Math.min(cl, tg)} of {tg}</b></div>
          <span className="block h-2.5 w-full overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${Math.round((Math.min(cl, tg) / tg) * 100)}%` }} /></span>
        </div>

        <div className={`${CARD} ${P("left-[820px] top-[362px] h-[414px] w-[420px]")} gap-3`}>
          <h2 className={H2}>How this list works</h2>
          <ul className="m-0 flex list-none flex-col gap-[9px] p-0">
            {["A question lands here when you use Show me how, need a hint, or miss it in a checkpoint or recheck.",
              "Right first try moves it up a step and the wait gets longer. A miss sends it back to step 1.",
              "Each comeback is a new version with new numbers, so you can't just remember the answer.",
              testLeft > 0 && testLeft <= LADDER_DAYS[LADDER_STEPS - 1]! ? `Your test is in ${testLeft} days, so long waits are shortened to fit before it.` : "Close to your test, long waits get shorter so everything fits before it."].map((t) => (
              <li key={t} className="relative pl-[26px] text-[14px] text-ns-ink"><span className="absolute left-0 top-px flex size-[18px] items-center justify-center rounded-full bg-ns-mint-strong text-[11px] text-white"><CheckIcon /></span>{t}</li>
            ))}
          </ul>
          <ol className={`m-0 mt-auto grid list-none gap-1.5 p-0 ${compact ? "grid-cols-3 @min-[480px]:grid-cols-5" : "grid-cols-5"}`} aria-label="The review steps">
            {LADDER.map(([b, gap], k) => {
              const end = k === LADDER.length - 1;
              return (
                <li key={k} className={`flex flex-col gap-0.5 rounded-xl border-2 px-1.5 py-[7px] text-center ${end ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#efe4cc] bg-white"}`}>
                  <b className="text-[13px] leading-[1.2] text-ns-ink">{b}</b>
                  <span className={`text-[13px] font-black ${end ? "text-[#8a5a10]" : "text-[#1b7f88]"}`}>{gap}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </>
  );
  if (compact) return (
    <PageFrame layer="pageL" label="Review">
      <CompactPage title="Review" onBack={() => onNavigate("practise", { subject: "maths" })} backLabel="Back to Practise"
        intro="Questions worth another go. Each one comes back a few days later, which is what makes it stick. Review is double XP."
        footer={tab === "ready" && ready.length ? <button className={cBtn("")} type="button" onClick={() => onAction("review")}>Start review · up to +{xpUp} XP</button> : undefined}>
        {parts}
        <button className={cBtn("g", true)} type="button" onClick={() => onAction("mistakes")}>Why I miss questions</button>
      </CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Review">
      <div className="absolute inset-0 font-ns font-bold text-ns-ink">
        <div className="absolute left-10 top-7 flex w-[700px] flex-col gap-1">
          <h1 className="m-0! li-display text-[36px]! leading-[1.1]! text-balance text-ns-ink">Review</h1>
          <p className="m-0 max-w-[60ch] text-[16px] text-[#4e6667]">Questions worth another go. Each one comes back a few days later, which is what makes it stick. Review is double XP.</p>
        </div>
        <div className="absolute right-10 top-9 flex gap-2">
          {/* phase 43: the reasons tapped after a miss */}
          <button className={GAME_BACK} type="button" onClick={() => onAction("mistakes")}>Why I miss questions</button>
          <button className={GAME_BACK} type="button" onClick={() => onNavigate("practise", { subject: "maths" })}>‹ Back to Practise</button>
        </div>

        {parts}
      </div>
    </PageFrame>
  );
}
