"use client";

import { useEffect, useState } from "react";

import { HornbillPortrait } from "../../components/hornbills";
import { DISPLAY, PAGE_TITLE } from "../../components/calm/calm";
import { PageFrame } from "../../components/page-frame";
import type { HomeState } from "../../types";
import { h2, MUTED, small, useCard } from "./me/ui";
import { CheckIcon, SnowflakeIcon } from "../../components/icons";
import { CompactPage, useCompact } from "../../components/compact";
import type { PageProps } from "./types";
import { useFocusLook, useLookCopy } from "../../lib/look";
import { useLiveData } from "../../api/live-data";
import { monthOf } from "../../api/calendar";

/* ------------------------------------------------------------------------------------------------
 * The Streak page (prototype v24 streakPage + monthCal + flameSvg; opens from the streak chip in the rail).
 *   the flame and the day count, the hornbill's line, streak freezes (earned from the weekly goal, never sold),
 *   this month's calendar and the milestones at 3, 7, 14, 30 and 60 days.
 * onAction targets:
 *   "celebrate:streak:<days>"  tap a reached milestone to replay its celebration (prototype celebrate("streak")).
 * If onAction returns a line, the hornbill says it in place of its usual line.
 * Keyframes: streak-anim.css (li-streak-flicker).
 * ---------------------------------------------------------------------------------------------- */

// NEW: sample until the API has it (the month shown and today's date; October 2026 starts on a Thursday)
export const STREAK_MONTH = { name: "October", days: 31, lead: 3, today: 23 };
// NEW: sample until the API has it (the day a freeze was used this month)
export const FREEZE_USED_ON = 15;
export const FREEZE_MAX = 2;
// NEW: sample until the API has it (milestone rewards)
export const STREAK_MILESTONES: [number, string][] = [[3, "+20 XP"], [7, "On fire badge"], [14, "+100 XP"], [30, "Flame scarf"], [60, "Legend badge"]];

export type CalDay = "done" | "frz" | "tdy" | "done tdy" | "fut" | "miss";

/** One day of the month calendar (prototype monthCal). `streak` is the current streak, `home` today's state. */
export function calDay(d: number, streak: number, home: HomeState, month = STREAK_MONTH, freezeDay = FREEZE_USED_ON): CalDay {
  const today = month.today;
  if (d > today) return "fut";
  if (d === today) return home === "done" ? "done tdy" : "tdy";
  if (streak && d >= today - streak + (home === "done" ? 1 : 0)) return d === freezeDay ? "frz" : "done";
  if (home === "back" && d >= 19) return "miss";
  return d < 6 ? "done" : "miss";
}

const CAL_CELL: Record<string, string> = {
  done: "bg-[#17796f] border-2 border-[#17796f] text-white",
  frz: "bg-[#d6efe9] border-2 border-[#1b7f88] text-ns-ink",
  tdy: "bg-white border-3 border-ns-dark text-ns-ink",
  "done tdy": "bg-[#17796f] border-3 border-ns-dark text-white",
  fut: "bg-transparent border-2 border-dashed border-[#efe4cc] text-[#a9a395]",
  miss: "bg-white border-2 border-[#efe4cc] text-[#a9a395]",
};

/** The prototype's flameSvg(lit, size). */
function Flame({ lit, size }: { lit: boolean; size: number }) {
  return (
    <svg viewBox="-30 -36 60 72" width={size} height={Math.round(size * 1.2 * 10) / 10} aria-hidden="true" className="flex-none">
      <g className={lit ? "origin-[50%_100%] animate-[li-streak-flicker_1.6s_ease-in-out_infinite] [transform-box:fill-box] motion-reduce:animate-none" : ""}>
        <path d="M0 -32 C 16 -14 22 -2 20 10 C 18 26 8 34 0 34 C -13 34 -22 24 -20 10 C -18 0 -10 -4 -8 -16 C -3 -8 1 -6 3 -4 C 6 -14 3 -24 0 -32Z" fill={lit ? "#f2a93b" : "#e2dccd"} stroke="#0a2a2c" strokeWidth="3.5" strokeLinejoin="round" />
        <path d="M0 2 C 7 10 9 16 8 22 C 6 30 -6 30 -8 22 C -9 16 -4 12 0 2Z" fill={lit ? "#ffd98a" : "#f3efe4"} />
      </g>
    </svg>
  );
}

const BUBBLE = "relative max-w-[300px] rounded-[16px] border-2 border-[#e8dcc3] bg-white px-4 py-[10px] text-center text-[16px] font-extrabold text-ns-ink before:absolute before:left-1/2 before:top-[-9px] before:h-[14px] before:w-[14px] before:border-l-2 before:border-t-2 before:border-[#e8dcc3] before:bg-white before:content-[''] before:[transform:translateX(-50%)_rotate(45deg)]";

export function StreakPage(props: PageProps & { home?: HomeState }) {
  const player = props.map.player;
  const home: HomeState = props.home ?? props.map.home ?? "normal";
  const st = player.streakDays, best = player.bestStreakDays, lit = st > 0;
  const freezes = Math.min(player.streakFreezes, FREEZE_MAX);
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => {
    if (!say) return;
    const t = setTimeout(() => setSay(null), 3200);
    return () => clearTimeout(t);
  }, [say]);
  const act = (target: string) => { const r = props.onAction(target); if (typeof r === "string" && r) setSay(r); };

  /* phase 35 (plan 4.6, 4.8): Focus says "study days in a row", drops the hornbill and the flame wording */
  const focus = useFocusLook(), copy = useLookCopy();
  /* port slice 6: in the app this month and the practised days come from the server; freezes and milestones are
     hidden (P4) */
  const live = useLiveData();
  /* slice 11: in the app today's practice comes from the server, and there is no saved best to talk about */
  const doneToday = live ? live.practiceDays.has(live.today) : home === "done";
  const line = say ?? (lit ? (doneToday ? "Done today. See you tomorrow!" : focus ? "Just 1 question today keeps it going." : "Just 1 question today keeps the flame alive.") : live ? "Practise today to start a streak." : `New streak, fresh start. Your best (${best} days) is saved.`);
  const m = live ? monthOf(live.today) : STREAK_MONTH;
  const liveDay = (d: number): CalDay => {
    const iso = `${(m as ReturnType<typeof monthOf>).year}-${String((m as ReturnType<typeof monthOf>).month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const done = !!live?.practiceDays.has(iso);
    return d > m.today ? "fut" : d === m.today ? (done ? "done tdy" : "tdy") : done ? "done" : "miss";
  };
  const reach = Math.max(st, best);
  const card = useCard(), cc = useCompact();

  const intro = focus ? "Study a little every day. One question is enough to count the day." : "Practise a little every day. One question is enough to keep the flame alive.";
  const cards = (
      <>
        <div className={card("left-10 top-[150px] h-[300px] w-[560px] flex-wrap items-center", { dir: "flex-row", gap: "gap-[18px]" })}>
          <Flame lit={lit} size={96} />
          <div>
            <b className={`block ${DISPLAY} text-[72px] font-semibold leading-none tracking-[-0.03em] text-ns-ink`}>{st}</b>
            <span className={small()}>{copy.streakUnit} · longest {best}</span>
          </div>
          <div className="flex w-full items-center gap-[10px]" role="status">
            {focus ? <span className="text-[15px] font-bold text-ns-ink">{line}</span> : <>
              <HornbillPortrait stage={props.stage} size={62} mood={lit ? "happy" : "calm"} />
              <span className={BUBBLE}>{line}</span>
            </>}
          </div>
        </div>

        {!live && <div className={card("left-10 top-[466px] h-[120px] w-[560px] items-center", { dir: "flex-row", gap: "gap-[14px]" })}>
          <span className="flex size-16 flex-none items-center justify-center rounded-full border-3 border-ns-dark bg-[#d6efe9] text-[#1b7f88]" aria-hidden="true"><SnowflakeIcon size={36} /></span>
          <div>
            <h2 className={h2()}>Streak freeze: {freezes} of {FREEZE_MAX}</h2>
            <span className={small()}>Saves your streak on a missed day. Earn one each time you hit your weekly goal. Never sold.</span>
          </div>
        </div>}

        <div className={card("left-[620px] top-[150px] h-[436px] w-[620px]")}>
          <div className="flex items-center justify-between gap-[10px]">
            <h2 className={h2()}>{m.name}</h2>
            {!live && <span className={small()}>Freeze used on the {FREEZE_USED_ON}th</span>}
          </div>
          <div className="grid grid-cols-7 gap-[6px]">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={"h" + i} className="text-center text-[13px] font-black text-[#4e6667]">{d}</span>)}
            {Array.from({ length: m.lead }, (_, i) => <span key={"b" + i} />)}
            {Array.from({ length: m.days }, (_, i) => {
              const d = i + 1, k = live ? liveDay(d) : calDay(d, st, home);
              /* a non-colour cue too (critique 8 Nov 2026): a tick on practised days, a snowflake on the frozen one */
              const done = k === "done" || k === "done tdy", frz = k === "frz";
              const said = done ? "practised" : frz ? "freeze used" : k === "miss" ? "missed" : k === "fut" ? "" : "not yet";
              return (
                <span key={d} className={`box-border flex ${cc ? "aspect-square h-auto min-h-9 flex-col gap-0" : "h-11 gap-1"} items-center justify-center rounded-[12px] text-[14px] font-extrabold leading-none ${CAL_CELL[k]}`} aria-current={d === m.today ? "date" : undefined}
                  aria-label={`${m.name} ${d}${said ? `, ${said}` : ""}`} role="img">
                  <span aria-hidden="true">{d}</span>
                  {done ? <CheckIcon size={cc ? 11 : 13} /> : frz ? <SnowflakeIcon size={cc ? 12 : 14} className="text-[#1b7f88]" /> : null}
                </span>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-[14px] text-[13px] font-extrabold text-[#4e6667]">
            {([["bg-[#17796f] border-[#17796f] text-white", "Practised", <CheckIcon key="c" size={9} />], ["bg-[#d6efe9] border-[#1b7f88]", "Freeze", <SnowflakeIcon key="f" size={10} className="text-[#1b7f88]" />], ["bg-white border-ns-dark", "Today", null]] as const).map(([bg, label, icon]) => (
              <span key={label} className="inline-flex items-center"><i className={`mr-[6px] inline-flex size-4 items-center justify-center rounded-[4px] border-2 text-ns-ink ${bg}`}>{icon}</i>{label}</span>
            ))}
          </div>
        </div>

        {!live && <div className={card("left-10 top-[602px] h-[172px] w-[1200px]")}>
          <h2 className={h2()}>Milestones</h2>
          <ol className={`relative m-0 grid list-none grid-cols-5 p-0 ${cc ? "gap-1" : "gap-[10px]"}`}>
            {STREAK_MILESTONES.map(([days, reward]) => {
              const on = reach >= days;
              const inner = (
                <>
                  <span className={`flex h-[42px] w-[42px] items-center justify-center rounded-full border-3 font-black ${on ? "border-ns-dark bg-[#f2a93b] text-ns-ink" : "border-[#cfc3a6] bg-white text-[#a9a395]"}`}>{days}</span>
                  <b>{days} days</b>
                  <span className={small()}>{reward}</span>
                </>
              );
              return (
                <li key={days} className={`relative flex flex-col items-center gap-[2px] text-center text-ns-ink not-last:after:absolute not-last:after:top-5 not-last:after:left-[calc(50%+24px)] not-last:after:right-[calc(-50%+24px)] not-last:after:h-1 not-last:after:rounded-[4px] not-last:after:content-[''] ${on ? "not-last:after:bg-[#f2a93b]" : "not-last:after:bg-[#efe4cc]"}`}>
                  {on ? (
                    <button type="button" onClick={() => act(`celebrate:streak:${days}`)} aria-label={`${days} days, ${reward}. Replay the celebration`}
                      className="flex cursor-pointer flex-col items-center gap-[2px] border-0 bg-transparent p-0 font-[inherit] text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">{inner}</button>
                  ) : inner}
                </li>
              );
            })}
          </ol>
        </div>}
      </>
  );
  if (cc) return (
    <PageFrame layer="pageL" label="Streak">
      <CompactPage title={focus ? "Study days" : "Your streak"} intro={intro}>{cards}</CompactPage>
    </PageFrame>
  );
  return (
    <PageFrame layer="pageL" label="Streak">
      <div className="absolute inset-0">
        <div className="absolute left-10 top-7 flex w-[700px] flex-col gap-1">
          <h1 className={`${PAGE_TITLE} !text-[36px]`}>{focus ? "Study days" : "Your streak"}</h1>
          <p className={`m-0 max-w-[60ch] text-[16px] ${MUTED}`}>{intro}</p>
        </div>

        {cards}
      </div>
    </PageFrame>
  );
}
