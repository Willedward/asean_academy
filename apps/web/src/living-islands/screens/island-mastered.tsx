"use client";

/* ------------------------------------------------------------------------------------------------
 * "Island mastered" after a passed checkpoint: the prototype's own celebration card (v24 celeInner, CELE.unit),
 * in Tailwind (parts in screens/celebrate/cele-parts.tsx). Both buttons and Escape sail on, as in the prototype.
 * The island number comes from `n`, or else from ISLANDS (matched by code, title and lesson count).
 * Phase 35: one of the big moments, so it stays a full card in both looks (Focus: no confetti or rays). The card is
 * short and skippable (Skip, Escape, a click outside it; celebrate/cele-parts.tsx).
 * ---------------------------------------------------------------------------------------------- */
import { ISLANDS } from "../course";
import { studentStore } from "../student-store";
import { familyStore } from "./signup/signup-store";
import { useLiveData } from "../api/live-data";
import { CeleButton, CeleEye, CeleHero, CeleLayer, CeleMedal, CeleNote, CeleRow, CeleStats, CeleSub, CeleTitle } from "./celebrate/cele-parts";

// NEW: sample until the API has it (prototype line)
const BADGE_RARITY = "Only 4 of 18 beta students have this badge so far.";

export function IslandMastered({ code, title, lessons, score, xp, onSail, n, live: liveProp }: {
  code: string;
  title: string;
  lessons: number;
  score: { got: number; total: number };
  xp: number;
  onSail: () => void;
  /** Island number on the map ("Island 1 mastered"). Optional. */
  n?: number;
  /** On real data (port slice 6): no sample badge line, XP or parent share, which have no backend yet (P4). */
  live?: boolean;
}) {
  const liveData = useLiveData();
  const live = !!liveProp || !!liveData;
  const num = n ?? ISLANDS.find((i) => i.code === code && i.title === title && i.lessons.length === lessons)?.n;
  return (
    <CeleLayer kind="unit" z="z-[35]" onClose={onSail}>
      <CeleEye>Island mastered</CeleEye>
      <CeleHero medal><CeleMedal icon="trophy" tier="gold" /></CeleHero>
      <CeleTitle>{num !== undefined ? `Island ${num} mastered` : `${title} mastered`}</CeleTitle>
      <CeleSub>{title} · checkpoint {score.got} of {score.total}</CeleSub>
      <CeleStats items={live ? [[String(lessons), "lessons mastered"], [`${score.got} of ${score.total}`, "checkpoint"]] : [[String(lessons), "lessons mastered"], [`+${xp.toLocaleString("en-US")}`, "XP"], ["Gold", `${code} master badge`]]} />
      {!live && <CeleNote>{BADGE_RARITY}</CeleNote>}
      <CeleRow>
        <CeleButton onClick={onSail}>Sail on</CeleButton>
        {/* QA T2-13: tell the parent, then sail on */}
        {!live && <CeleButton ghost onClick={() => { studentStore.toast(`Sent to ${familyStore.get().parent?.name ?? "your parent"}: ${num !== undefined ? `Island ${num}` : code} mastered.`); onSail(); }}>Share with my parent</CeleButton>}
      </CeleRow>
    </CeleLayer>
  );
}
