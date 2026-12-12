import { CalendarCheck, CircleHelp, Map as MapIcon, Target, User, Users } from "lucide-react";
import Link from "next/link";

import { standingHornbillMarkup, type Stage } from "../art/hornbill-art";
import type { Player } from "../types";
import { HELP_HREF, liveTabs, type LiveNav, type RailActive, type RailKey } from "./rail";
import { MusicIcon } from "./icons";

/* ------------------------------------------------------------------------------------------------
 * Phone and tablet app shell (phase 19): the laptop's left rail becomes
 *   - a compact top bar: the logo, the streak chip, the music button and the hornbill chip (its level picture, level
 *     and XP: the one score, critique 8 Nov 2026; rank names and growth stage live on Me only)
 *   - a bottom tab bar: Map, Plan, Practise (with the Review count badge), Group (phase 22) and Me. League (phase 22)
 *     is the rail's League on laptop and Me > League on phone and tablet.
 * Both keep the rail's colours and chunky outlines. Every tap target is at least 44 px. The hornbill chip shows total
 * XP (the same number as Me) and opens Quests. On phone the logo is left out so the chips and the hornbill fit 390 px.
 * ---------------------------------------------------------------------------------------------- */

const TABS: { key: RailKey; label: string; Icon: typeof MapIcon }[] = [
  { key: "map", label: "Map", Icon: MapIcon },
  { key: "plan", label: "Plan", Icon: CalendarCheck },
  { key: "practise", label: "Practise", Icon: Target },
  /* phase 22: study Groups get their own tab (5 tabs still fit 390 px at 44 px or more each) */
  { key: "group", label: "Group", Icon: Users },
  { key: "me", label: "Me", Icon: User },
];

export function TopBar({ player, stage, onChip, onMe, streakLabel, streakDim, music, onMusic, wide, live }: {
  player: Player;
  stage: Stage;
  onChip?: (k: "streak" | "quests") => void;
  /** Kept for callers; the hornbill chip now opens Quests (onChip "quests"), and Me has its own tab. */
  onMe?: () => void;
  streakLabel?: string;
  streakDim?: boolean;
  /** undefined hides the music button (Lite mode, or not on the map). */
  music?: boolean;
  onMusic?: () => void;
  /** Tablet: room for the logo. */
  wide?: boolean;
  /** A real learner: the hornbill's name instead of the level and XP, and the chip opens Me. */
  live?: LiveNav;
}) {
  /* Calm islands (Dec 2026): chips with a hairline instead of the thick dark outline */
  const chip = "inline-flex min-h-[44px] flex-none items-center whitespace-nowrap rounded-full border px-3 text-[14px] font-extrabold tabular-nums hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
  return (
    <header className="flex flex-none items-center gap-2 border-b border-[#e4e1d8] bg-white px-3 py-1.5" aria-label="Your day">
      <svg viewBox="0 0 40 40" width={30} height={30} aria-label="NextScholar" className={`flex-none ${wide ? "" : "hidden"}`}>
        <path d="M8 30 L30 8" stroke="#0f3d40" strokeWidth={6} strokeLinecap="round" />
        <path d="M16 34 L34 16" stroke="#c87a1e" strokeWidth={6} strokeLinecap="round" />
      </svg>
      <button type="button" aria-label={`${streakLabel ?? `${player.streakDays} days`} streak`} onClick={() => onChip?.("streak")} className={`${chip} ${streakDim ? "border-[#e4e1d8] bg-[#f1efe8] text-ns-muted" : "border-[#e0b65c] bg-[#fdf0d5] text-[#6b4a10]"}`}>
        {streakLabel ?? `${player.streakDays} days`}
      </button>
      <span className="flex-1" />
      {live && <Link href={HELP_HREF} aria-label="Help" className="inline-flex size-11 flex-none items-center justify-center rounded-full border border-[#e4e1d8] bg-white text-ns-ink hover:bg-[#f6f4ee] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"><CircleHelp size={22} aria-hidden /></Link>}
      {music !== undefined && (
        <button type="button" aria-pressed={music} aria-label={music ? "Music on" : "Music off"} onClick={onMusic}
          className={`inline-flex size-11 flex-none items-center justify-center rounded-full border text-[18px] font-black text-ns-ink ${music ? "border-[#e0b65c] bg-[#fdf0d5]" : "border-[#e4e1d8] bg-white"}`}>
          <span aria-hidden className={music ? "" : "opacity-45"}><MusicIcon /></span>
        </button>
      )}
      {/* the one score (critique 8 Nov 2026): the hornbill's level is its face, level picture plus XP, in one chip */}
      <button type="button" onClick={() => (live ? onMe?.() : onChip?.("quests"))} aria-label={live ? `${live.hornbillName}, your hornbill. Open Me` : `Level ${player.level}, ${player.xpTotal.toLocaleString("en-US")} XP, your hornbill. See quests`}
        className="inline-flex min-h-[44px] flex-none items-center gap-1.5 rounded-full border border-[#e4e1d8] bg-[#fbfaf7] py-0.5 pr-3 pl-0.5 hover:bg-[#f6f4ee] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink">
        <svg viewBox="40 20 140 140" width={36} height={36} className="rounded-full border-2 border-[#17796f] bg-[#e6f0ef]" aria-hidden>
          <g dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(stage, "happy") }} />
        </svg>
        {live ? <b className="max-w-[120px] truncate text-[14px] font-black text-ns-ink">{live.hornbillName}</b> : <span className="flex flex-col items-start leading-[1.1]">
          <b className="text-[13px] font-black text-ns-ink">Level {player.level}</b>
          <span className="text-[13px] font-extrabold text-ns-ink tabular-nums">{player.xpTotal.toLocaleString("en-US")} XP</span>
        </span>}
      </button>
    </header>
  );
}

export function BottomBar({ active, due, onPick, live }: { active: RailActive; due?: number; onPick?: (k: RailKey) => void; live?: LiveNav }) {
  return (
    <nav aria-label="Main" className="flex flex-none items-stretch justify-around gap-1 border-t border-[#e4e1d8] bg-white px-2 pt-1 pb-[max(6px,env(safe-area-inset-bottom,0px))]">
      {liveTabs(TABS, live).map(({ key, label, Icon }) => {
        const on = key === active || (key === "me" && active === "league");
        return (
          <button key={key} type="button" aria-current={on ? "page" : undefined} onClick={() => onPick?.(key)}
            className={`relative flex min-h-[52px] max-w-[160px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[13px] font-extrabold text-ns-ink focus-visible:outline-3 focus-visible:outline-ns-ink ${on ? "border-[1.5px] border-[#f2a93b] bg-[#fdf0d5]" : "border-[1.5px] border-transparent"}`}>
            <Icon size={22} aria-hidden />
            {label}
            {key === "practise" && !!due && <span aria-label={`${due} to review today`} className="absolute top-0.5 left-[calc(50%+6px)] flex h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-ns-dark bg-[#b5462d] px-0.5 text-[13px] leading-none font-black text-white">{due}</span>}
          </button>
        );
      })}
    </nav>
  );
}
