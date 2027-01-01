import { CircleHelp } from "lucide-react";
import Link from "next/link";

import { standingHornbillMarkup, type Stage } from "../art/hornbill-art";
import type { Player } from "../types";
import { NsMark } from "./ns-logo";
import { DuoIcon, NAV_DUO_BACK } from "./phosphor/duo-icon";
import type { PhosphorName } from "./phosphor/duotone";
import { RollingNumber } from "./rolling-number";

export type RailKey = "map" | "plan" | "practise" | "group" | "league" | "me";
/** What can be shown as current: a tab, or the Help page (a real learner's "How to use NextScholar"). */
export type RailActive = RailKey | "help";
export const HELP_HREF = "/home/help";
/** The streak chip's spoken name: "3 days streak", and "Streak" (not "Streak streak") when the count is unknown. */
export const streakAria = (label: string) => (/streak/i.test(label) ? label : `${label} streak`);

/** What the rail and bars show a real learner: the hornbill's name (no XP or levels yet), and only tabs that open. */
export interface LiveNav { hornbillName: string; league: boolean }
export const liveTabs = <T extends { key: RailKey }>(tabs: T[], live?: LiveNav) => (live ? tabs.filter((t) => t.key !== "group" && (t.key !== "league" || live.league)) : tabs);

const ITEMS: { key: RailKey; label: string; icon: PhosphorName; tbc?: boolean }[] = [
  { key: "map", label: "Map", icon: "map-trifold" },
  { key: "plan", label: "Plan", icon: "calendar-check" },
  { key: "practise", label: "Practise", icon: "target" },
  { key: "group", label: "Group", icon: "users-three" },
  { key: "league", label: "League", icon: "shield-star" },
  { key: "me", label: "Me", icon: "user" },
];

/** The left rail on laptop: main sections, then the streak chip and the hornbill chip (level picture, level and XP:
 *  the one score). onChip: the streak chip opens "streak", the hornbill chip opens "quests". */
export function Rail({ active, player, stage, due, onPick, onChip, streakLabel, streakDim, live }: { active: RailActive; player: Player; stage: Stage; due?: number; onPick?: (k: RailKey) => void; onChip?: (k: "streak" | "quests") => void; streakLabel?: string; streakDim?: boolean; live?: LiveNav }) {
  return (
    <nav aria-label="Main" className="flex w-[92px] flex-none flex-col items-center gap-1 border-r border-[#e4e1d8] bg-white py-4">
      <NsMark size={44} className="mb-3" />
      {liveTabs(ITEMS, live).map(({ key, label, icon, tbc }) => {
        const on = key === active;
        return (
          <button
            key={key}
            type="button"
            aria-current={on ? "page" : undefined}
            onClick={() => onPick?.(key)}
            className={`relative flex w-[72px] flex-col items-center gap-0.5 rounded-2xl py-2 text-[13px] font-extrabold text-ns-ink ${on ? "border-[1.5px] border-[#f2a93b] bg-[#fdf0d5]" : "border-[1.5px] border-transparent hover:bg-[#f6f4ee]"}`}
          >
            <DuoIcon name={icon} size={22} back={NAV_DUO_BACK} />
            {label}
            {tbc && <span className="absolute right-1 top-0.5 rounded-md bg-[#f3ead6] px-1 text-[12px] font-black text-ns-muted">tbc</span>}
            {key === "practise" && !!due && <span aria-label={`${due} to review today`} className="absolute right-2 top-0 flex h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-ns-dark bg-[#b5462d] text-[12px] font-black text-white">{due}</span>}
          </button>
        );
      })}
      <div className="mt-auto flex flex-col items-center gap-2">
        {live && <Link href={HELP_HREF} aria-current={active === "help" ? "page" : undefined}
          className={`flex w-[72px] flex-col items-center gap-0.5 rounded-2xl border-[1.5px] py-1.5 text-[13px] font-extrabold text-ns-ink no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${active === "help" ? "border-[#f2a93b] bg-[#fdf0d5]" : "border-transparent hover:bg-[#f6f4ee]"}`}>
          <CircleHelp size={22} aria-hidden />Help
        </Link>}
        <button type="button" aria-label={streakAria(streakLabel ?? `${player.streakDays} days`)} onClick={() => onChip?.("streak")} className={`cursor-pointer rounded-full border px-2.5 py-1 text-[13px] font-extrabold tabular-nums hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${streakDim ? "border-[#e4e1d8] bg-[#f1efe8] text-ns-muted" : "border-[#e0b65c] bg-[#fdf0d5] text-[#6b4a10]"}`}>{streakLabel ?? <><RollingNumber value={player.streakDays} /> days</>}</button>
        {/* the one score (critique 8 Nov 2026): the hornbill's level is its face, level picture plus XP */}
        <button type="button" aria-label={live ? `${live.hornbillName}, your hornbill. Open Me` : `Level ${player.level}, ${player.xpTotal.toLocaleString("en-US")} XP, your hornbill. See quests`} onClick={() => (live ? onPick?.("me") : onChip?.("quests"))}
          className="flex w-[80px] cursor-pointer flex-col items-center gap-0.5 rounded-[1rem] border border-[#e4e1d8] bg-[#fbfaf7] pt-1.5 pb-1.5 hover:bg-[#f6f4ee] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">
          <svg viewBox="40 20 140 140" width={56} height={56} className="rounded-full border-2 border-[#17796f] bg-[#e6f0ef]" aria-hidden>
            <g dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(stage, "happy") }} />
          </svg>
          {live ? <b className="w-full truncate px-1 text-center text-[13px] font-black leading-tight text-ns-ink">{live.hornbillName}</b> : <>
            <b className="text-[13px] font-black leading-tight text-ns-ink">Level {player.level}</b>
            <span className="text-[13px] font-extrabold leading-tight text-ns-ink tabular-nums"><RollingNumber value={player.xpTotal} /> XP</span>
          </>}
        </button>
      </div>
    </nav>
  );
}
