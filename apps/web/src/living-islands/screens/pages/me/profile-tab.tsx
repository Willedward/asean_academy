/* Me > Profile (prototype profileTab, with v25.19 profProgBox: "Your progress" by subject).
 * Phase 35 (1 Dec 2026, grown-up look plan 4.5 and 5, Me row): Explorer shows the wardrobe and ranks as before.
 * Focus shows the profile and ranks; the wardrobe sits behind a "Hornbill outfits" disclosure (closed by default)
 * with a switch "Show outfits on my hornbill" (profile.focusOutfits, A115 provisional). Unlocks still count either way.
 * The streak reads "study days in a row" in Focus (copy.streakUnit). */
import { useState, type CSSProperties, type ReactNode } from "react";

import { STAGE_INFO, type Stage } from "../../../art/hornbill-art";
import { HornbillPortrait } from "../../../components/hornbills";
import { SUBJECTS } from "../../../sample-data";
import type { MapProgress, Player, Subject } from "../../../types";
import { studentStore, useHornbillName, useProfile } from "../../../student-store";
import { useFocusLook, useLookCopy } from "../../../lib/look";
import { RANKS, WARDROBE, enCounts, mathsCounts, mathsData, ptCounts, wardrobeOpen } from "./data";
import { useLiveData } from "../../../api/live-data";
import { HornbillHead, ProgRing } from "./icons";
import { FOCUS, PHEAD, eye, h2, kb, small, useCard } from "./ui";
import { useCompact } from "../../../components/compact";

const TILE = "rounded-[12px] border-2 border-[#efe4cc] bg-white";

export interface ProfileTabProps {
  player: Player;
  progress: MapProgress;
  stage: Stage;
  outfit: string;
  onWear: (key: string) => void;
  onOpenProgress: (s: Subject | "all") => void;
}

export function ProfileTab({ player, progress, stage, outfit, onWear, onOpenProgress }: ProfileTabProps) {
  const now = STAGE_INFO[stage], next = STAGE_INFO[stage + 1];
  const unlockNext = WARDROBE.find((w) => w.unlockLevel === player.level + 1);
  /* port slice 6: the learner's own maths numbers in the app; outfits and unlocks are hidden there (P4) */
  const live = useLiveData();
  const mc = mathsCounts(live?.maths ?? mathsData(progress, player)), ec = enCounts(progress), pc = ptCounts(progress);
  const card = useCard(), cc = useCompact();
  const HORNBILL_NAME = useHornbillName();
  const focus = useFocusLook(), copy = useLookCopy();
  const outfitsOn = true; /* standardized 1 Dec: the map hornbill always wears its outfit (Explorer world) */
  void useProfile;
  const [outfitsOpen, setOutfitsOpen] = useState(false);
  const barPct = player.xpForLevel ? Math.round((player.xpIntoLevel / player.xpForLevel) * 100) : 0;

  const subj = (k: Subject, big: number, of: number, line: string) => (
    <button type="button" style={{ "--acc": SUBJECTS[k].accent } as CSSProperties} onClick={() => onOpenProgress(k)}
      className="flex min-w-0 cursor-pointer items-center gap-2 rounded-[16px] border-2 border-l-[6px] border-[#efe4cc] border-l-[var(--acc)] bg-white p-2 text-left text-ns-ink [transition:transform_.15s_ease,border-color_.2s_ease] hover:border-[var(--acc)] hover:[transform:translateY(-2px)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#f2a93b]">
      <ProgRing pct={of ? big / of : 0} col={SUBJECTS[k].accent} className={cc ? "h-14 w-14 flex-none" : "h-[46px] w-[46px] flex-none"} />
      <span className="flex min-w-0 flex-col">
        <span className={eye(`${cc ? "text-[13px]" : "text-[13px]"} text-[var(--acc)]`)}>{SUBJECTS[k].label}</span>
        <b className="li-title font-ns text-[22px] font-bold leading-[1.1]">{big}<small className="text-[13px] text-[#4e6667]"> of {of}</small></b>
        <span className={small("text-[13px]", "leading-[1.25]")}>{line}</span>
      </span>
    </button>
  );
  const stat = (n: ReactNode, label: string) => (
    <span className={`flex flex-1 items-baseline gap-[6px] whitespace-nowrap px-[10px] py-[5px] text-[13px] font-extrabold text-[#4e6667] ${TILE}`}>
      <b className="li-title font-ns text-[20px] font-bold leading-[1.1] text-ns-ink">{n}</b> {label}
    </span>
  );

  const wardrobeGrid = (
    <div className={cc ? "grid grid-cols-2 gap-[10px] @min-[560px]:grid-cols-3" : "grid grid-cols-3 gap-[10px]"}>
      {WARDROBE.map((w) => {
        const on = outfit === w.key, open = wardrobeOpen(w, player.level);
        return (
          <button key={w.key} type="button" aria-disabled={open ? undefined : true} onClick={() => { if (open) onWear(w.key); }}
            className={`flex flex-col items-center gap-0 rounded-[16px] border-2 px-2 pb-[10px] pt-[6px] text-ns-ink ${FOCUS} ${on ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#efe4cc] bg-white"} ${open ? "cursor-pointer" : "cursor-not-allowed"}`}>
            {/* TODO: outfit art on the hornbill (the prototype draws each outfit over the bird) */}
            <span className={`flex h-[66px] items-end ${open ? "" : "opacity-45 grayscale"}`}><HornbillPortrait stage={stage} size={64} mood="happy" /></span>
            <b className="text-[14px]">{w.name}</b>
            <span className={small("text-[13px]")}>{on ? "Wearing" : open ? "Tap to wear" : w.unlockLevel !== undefined ? `Unlocks at ${w.unlock}` : `To unlock: ${w.unlock.toLowerCase()}`}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div className={card("left-10 top-[156px] h-[236px] w-[560px]", { dir: "flex-row items-center", gap: cc ? "gap-3" : "gap-[18px]" })}>
        <div className={cc ? "flex w-[96px] flex-none justify-center" : "flex w-[170px] flex-none justify-center"}><HornbillPortrait stage={stage} size={focus ? (cc ? 72 : 120) : cc ? 96 : 170} mood="happy" /></div>
        <div className="flex min-w-0 flex-col gap-[6px]">
          <h2 className={h2("!text-[30px]")}>{HORNBILL_NAME}</h2>
          <div className="text-[15px] text-ns-ink"><b>Level {player.level}</b> · {player.rankTitle}</div>
          <span className={small("text-[13px]", "[&_b]:text-ns-ink")}><b>{now.name}</b>{next ? ` · grows into a ${next.name} at Level ${next.lv}` : " · fully grown"}</span>
          <div className="h-3 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${barPct}%` }} /></div>
          <span className={small()}>{player.xpIntoLevel.toLocaleString("en-US")} of {player.xpForLevel.toLocaleString("en-US")} XP to Level {player.level + 1}.{unlockNext && (!focus || outfitsOn) ? ` ${unlockNext.name} unlock then.` : ""}</span>
          <span className={small("text-[13px]", "!mt-[6px] font-extrabold")}>{player.displayName} · {player.intake}</span>
        </div>
      </div>

      <div className={card("left-[620px] top-[156px] h-[236px] w-[620px]", { gap: "gap-2" })}>
        <div className={PHEAD}><h2 className={h2()}>Your progress</h2><button className={kb("g", "sm", cc ? "min-h-11" : "")} type="button" onClick={() => onOpenProgress("all")}>See all progress</button></div>
        <div className={cc ? "flex flex-wrap gap-[6px]" : "flex gap-[6px]"}>
          {stat(player.streakDays, focus ? (cc ? "study days in a row" : "days in a row") : copy.streakUnit)}
          {stat(player.bestStreakDays, "best streak")}
          {stat(player.xpTotal.toLocaleString("en-US"), "total XP")}
        </div>
        <div className={cc ? "grid gap-2 @min-[560px]:grid-cols-3" : "grid min-h-0 flex-1 grid-cols-3 gap-2"}>
          {subj("maths", mc.prof, mc.total, `lessons · ${mc.mastered} islands`)}
          {subj("english", ec.pf, ec.tot, `lessons · ${progress.english.wordsMet} words`)}
          {subj("patterns", pc.done, pc.tot, "lessons learned")}
        </div>
      </div>

      {false ? (
        /* parked (switchable version): the wardrobe is behind a disclosure, with the switch that puts outfits on the hornbill */
        <div className={card(outfitsOpen ? "left-10 top-[408px] h-[366px] w-[820px]" : "left-10 top-[408px] w-[820px]")}>
          <div className={PHEAD}>
            <button type="button" className={`flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left ${FOCUS}`} aria-expanded={outfitsOpen} aria-controls="me-outfits" onClick={() => setOutfitsOpen((v) => !v)}>
              <h2 className={h2()}>Hornbill outfits</h2>
              <span aria-hidden="true" className={`text-[16px] text-[#4e6667] transition-transform motion-reduce:transition-none ${outfitsOpen ? "rotate-90" : ""}`}>›</span>
              <span className={small("text-[13px]", "font-bold")}>{outfitsOpen ? "Hide" : "Show"}</span>
            </button>
            <label className={`flex cursor-pointer items-center gap-2 text-[14px] font-bold text-ns-ink ${cc ? "min-h-11" : ""}`}>
              <span>Show outfits on my hornbill</span>
              <button type="button" role="switch" aria-checked={outfitsOn} onClick={() => studentStore.setFocusOutfits(!outfitsOn)}
                className={`relative h-6 w-11 flex-none cursor-pointer rounded-full border-0 p-0 ${FOCUS} ${outfitsOn ? "bg-[#17796f]" : "bg-[#cfd6d4]"}`}>
                <i className={`absolute top-0.5 block size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${outfitsOn ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </label>
          </div>
          <p className={small("text-[13px]")}>{outfitsOn ? "Outfits show on your hornbill." : "Outfits are hidden. Anything you unlock still counts."}</p>
          {outfitsOpen ? <div id="me-outfits" className={cc ? "" : "min-h-0 flex-1 overflow-y-auto"}>
            {live ? null : wardrobeGrid}
          </div> : null}
        </div>
      ) : (
        <div className={card("left-10 top-[408px] h-[366px] w-[820px]")}>
          <h2 className={h2()}>Wardrobe</h2>
          {live ? null : wardrobeGrid}
        </div>
      )}

      <div className={card("left-[880px] top-[408px] h-[366px] w-[360px]")}>
        <h2 className={h2()}>Ranks</h2>
        <ol className="flex flex-col gap-[6px]">
          {RANKS.map((r, ri) => {
            const on = r.rank === player.rankTitle;
            return (
              <li key={r.rank} className={`flex items-center justify-start gap-[10px] rounded-[12px] border-2 px-3 py-[7px] text-[14px] text-ns-ink ${on ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#efe4cc] bg-white"}`}>
                <span className={`flex h-8 w-8 flex-none overflow-hidden rounded-full border-2 border-ns-dark bg-[#e9f6f3] ${on ? "" : "opacity-80"}`}><HornbillHead stage={Math.min(ri, 4) as Stage} className="block h-full w-full" /></span>
                <b>{r.rank}</b>
                <span className={small("text-[13px]", "ml-auto")}>Levels {r.levels}{on ? " · you are here" : ""}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
