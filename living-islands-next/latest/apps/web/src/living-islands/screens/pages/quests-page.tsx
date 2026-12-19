"use client";

import { useEffect, useState } from "react";

import { HornbillPortrait } from "../../components/hornbills";
import { PAGE_TITLE } from "../../components/calm/calm";
import { PageFrame } from "../../components/page-frame";
import type { HomeState } from "../../types";
import { h2, kb, MUTED, pbadge, PHEAD, small, useCard } from "./me/ui";
import { CompactPage, useCompact } from "../../components/compact";
import type { PageProps } from "./types";
import { useFocusLook } from "../../lib/look";
import { CheckIcon } from "../../components/icons";

/* ------------------------------------------------------------------------------------------------
 * The Daily quests page (prototype v24 questsPage; opens from the XP chip in the rail and the Plan card's
 * "See quests (2 of 3 done)" link). Three quests a day at +15 XP each, +30 XP for all three, the weekly goal (5 active days
 * earns a streak freeze) and the monthly challenge.
 * onAction targets (the "Go" button on a quest that isn't done yet; each quest names its own):
 *   "lesson"        continue the current lesson (Answer 5 questions, Finish a lesson section, Get 3 right first try)
 *   "review"        the Try again review (Clear 2 Try again questions)
 *   "gat-daily", "english-lesson:E1:1" are also valid quest targets when the API sends such quests.
 * If onAction returns a line, the hornbill says it in place of "New quests every morning!".
 * ---------------------------------------------------------------------------------------------- */

export interface DailyQuest { title: string; got: number; need: number; target: string }

export const QUEST_XP = 15;
export const QUEST_BONUS_XP = 30;
export const WEEKLY_GOAL_DAYS = 5;
// NEW: sample until the API has it (today's three quests, by how the home screen looks today)
export const SAMPLE_QUESTS: Record<HomeState, DailyQuest[]> = {
  first: [{ title: "Finish a lesson section", got: 0, need: 1, target: "lesson" }, { title: "Answer 5 questions", got: 0, need: 5, target: "lesson" }, { title: "Get 3 right first try", got: 0, need: 3, target: "lesson" }],
  done: [{ title: "Answer 5 questions", got: 5, need: 5, target: "lesson" }, { title: "Clear 2 review questions", got: 2, need: 2, target: "review" }, { title: "Finish a lesson section", got: 1, need: 1, target: "lesson" }],
  normal: [{ title: "Answer 5 questions", got: 4, need: 5, target: "lesson" }, { title: "Clear 2 review questions", got: 2, need: 2, target: "review" }, { title: "Finish a lesson section", got: 0, need: 1, target: "lesson" }],
  back: [{ title: "Answer 5 questions", got: 4, need: 5, target: "lesson" }, { title: "Clear 2 review questions", got: 2, need: 2, target: "review" }, { title: "Finish a lesson section", got: 0, need: 1, target: "lesson" }],
};
/** U-23: no reset countdown, so there is no time pressure. */
export const QUESTS_NEW = "New quests every morning.";
// NEW: sample until the API has it (active days this week, Monday first; today is Friday)
export const SAMPLE_WEEK_DAYS: Record<HomeState, number> = { first: 0, back: 1, done: 5, normal: 4 };
export const WEEK_TODAY_INDEX = 4;
// NEW: sample until the API has it (this month's challenge)
export const MONTH_CHALLENGE = { month: "October", title: "Finish 30 quests", got: 19, need: 30, reward: "the golden batik scarf" };

const BUBBLE = "relative max-w-[300px] rounded-[16px] border-2 border-[#e8dcc3] bg-white px-4 py-[10px] text-center text-[16px] font-extrabold text-ns-ink before:absolute before:left-1/2 before:top-[-9px] before:h-[14px] before:w-[14px] before:border-l-2 before:border-t-2 before:border-[#e8dcc3] before:bg-white before:content-[''] before:[transform:translateX(-50%)_rotate(45deg)]";
const BAR = "block w-full overflow-hidden rounded-full bg-[#f1e4c6]";

export function QuestsPage(props: PageProps & { home?: HomeState; quests?: DailyQuest[]; weekDays?: number }) {
  const home: HomeState = props.home ?? props.map.home ?? "normal";
  const qs = props.quests ?? SAMPLE_QUESTS[home];
  const wk = props.weekDays ?? SAMPLE_WEEK_DAYS[home];
  const done = qs.filter((q) => q.got >= q.need).length;
  const ch = MONTH_CHALLENGE;
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => {
    if (!say) return;
    const t = setTimeout(() => setSay(null), 3200);
    return () => clearTimeout(t);
  }, [say]);
  const act = (target: string) => { const r = props.onAction(target); if (typeof r === "string" && r) setSay(r); };
  const card = useCard(), cc = useCompact();
  /* phase 35 (plan 4.8): in Focus the quests read as a short "This week" checklist, with no hornbill */
  const focus = useFocusLook();
  const title = focus ? "This week" : "Today's quests";
  const intro = focus ? `A short checklist: today's three jobs and your weekly goal. ${QUESTS_NEW}` : `Three small jobs a day. Easy ones first, then a stretch. ${QUESTS_NEW}`;

  const cards = (
      <>
        <div className={card("left-10 top-[150px] h-[330px] w-[640px]")}>
          <div className={PHEAD}>
            <h2 className={h2()}>{focus ? `Today: ${done} of ${qs.length} done` : `${done} of ${qs.length} done`}</h2>
            {done === qs.length ? <span className={pbadge("ok")}>+{QUEST_BONUS_XP} XP bonus earned</span> : <span className={pbadge("soft")}>All 3: +{QUEST_BONUS_XP} XP bonus</span>}
          </div>
          {qs.map((q) => {
            const ok = q.got >= q.need;
            return (
              <div key={q.title} className={`flex ${cc ? "flex-wrap" : ""} items-center gap-3 rounded-[16px] border-2 px-3 py-[10px] ${ok ? "border-[#bfe8d8] bg-[#effaf6]" : "border-[#efe4cc] bg-white"}`}>
                <span className={`flex h-[46px] w-[46px] flex-none items-center justify-center rounded-[16px] font-black ${ok ? "bg-[#1b7f88] text-[20px] text-white" : "bg-[#f2e6c9] text-[14px] text-ns-ink"}`} role="img" aria-label={ok ? "Done" : `${q.got} of ${q.need}`}>{ok ? <CheckIcon /> : `${q.got}/${q.need}`}</span>
                <div className={cc ? "flex min-w-[140px] flex-1 flex-col gap-[6px]" : "flex flex-1 flex-col gap-[6px]"}>
                  <b className="text-[15px] text-ns-ink">{q.title}</b>
                  <span className={`${BAR} h-[10px]`}><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${Math.round((Math.min(q.got, q.need) / q.need) * 100)}%` }} /></span>
                </div>
                {!ok && <button type="button" className={kb("g", "xs", "text-[13px]!")} onClick={() => act(q.target)} aria-label={`Go: ${q.title}`}>Go</button>}
                <span className="rounded-[10px] border-2 border-ns-dark bg-[#f2a93b] px-2 py-[2px] text-[13px] font-black text-ns-ink">+{QUEST_XP} XP</span>
              </div>
            );
          })}
        </div>

        <div className={card("left-[700px] top-[150px] h-[160px] w-[540px]")}>
          <div className={PHEAD}>
            <h2 className={h2()}>Weekly goal</h2>
            <span className={pbadge(wk >= WEEKLY_GOAL_DAYS ? "ok" : "soft")}>{wk} of {WEEKLY_GOAL_DAYS} days</span>
          </div>
          <div className={cc ? "flex justify-between gap-1" : "flex gap-2"}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => {
              const on = i < wk, now = !on && i === WEEK_TODAY_INDEX;
              return (
                <span key={i} className="flex flex-col items-center gap-[2px] text-[13px] font-black text-[#4e6667]">
                  <i className={`h-[34px] w-[34px] rounded-full border-3 ${on ? "border-ns-dark bg-[#2fb5a5]" : now ? "border-dashed border-ns-dark bg-white" : "border-[#cfc3a6] bg-white"}`} />{d}
                </span>
              );
            })}
          </div>
          <span className={small()}>Hit {WEEKLY_GOAL_DAYS} days and you earn a streak freeze.</span>
        </div>

        <div className={card("left-[700px] top-[326px] h-[154px] w-[540px]")}>
          <h2 className={h2()}>{ch.title}</h2>
          <span className={`${BAR} h-[14px]`}><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${Math.round((ch.got / ch.need) * 100)}%` }} /></span>
          <span className={small()}>{ch.month} challenge · {ch.got} of {ch.need} · Reward: {ch.reward}.</span>
        </div>

        <div className={cc ? "order-first flex items-center gap-3" : "absolute left-[60px] top-[500px] flex items-center gap-3"} role="status">
          {focus ? <span className="text-[15px] font-bold text-ns-ink">{say ?? QUESTS_NEW}</span> : <>
            <HornbillPortrait stage={props.stage} size={cc ? 72 : 110} />
            <span className={BUBBLE}>{say ?? "New quests every morning!"}</span>
          </>}
        </div>
      </>
  );
  if (cc) return (
    <PageFrame layer="pageL" label="Daily quests">
      <CompactPage title={title} intro={intro}>{cards}</CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Daily quests">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-7 flex w-[700px] flex-col gap-1">
          <h1 className={`${PAGE_TITLE} !text-[36px]`}>{title}</h1>
          <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>{intro}</p>
        </div>

        {cards}
      </div>
    </PageFrame>
  );
}
