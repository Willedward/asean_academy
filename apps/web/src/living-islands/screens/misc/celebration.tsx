"use client";

/* ------------------------------------------------------------------------------------------------
 * Celebrations (prototype celeInner / celebrate in v24): level up, 7-day streak, new badge. The prototype's own card,
 * in Tailwind (parts in screens/celebrate/cele-parts.tsx). Island mastered is screens/island-mastered.tsx.
 * Put it inside the 1280 x 800 stage. Escape also finishes.
 *
 * onAction targets (optional, called before onDone): "wear:<outfit>" (Wear headphones), "share-parent"
 * (Share with my parent). The prototype has no "Next milestone" or "See all badges" buttons, so "streak" and
 * "badges" are not sent any more.
 * ---------------------------------------------------------------------------------------------- */
import { STAGE_INFO, stageForLevel } from "../../art/hornbill-art";
import { WARDROBE } from "../pages/me/data";
import { useHornbillName } from "../../student-store";
import { samplePlayer } from "../../sample-player";
import {
  CeleBar, CeleBird, CeleButton, CeleEye, CeleFlame, CeleHero, CeleLayer, CeleMedal, CeleNote, CeleRow, CeleSub, CeleTitle,
  CeleUnlock, CeleWeek,
} from "../celebrate/cele-parts";
import { useCompact } from "../../components/compact";
import { RollingNumber } from "../../components/rolling-number";

/** Phone and tablet: the card fits the screen (narrower, shorter picture, buttons wrap) and scrolls if it must.
 *  Done from here so the shared celebration parts stay as they are on desktop. */
const CELE_COMPACT = "absolute inset-0 [&_[role=dialog]]:max-h-[calc(100%-24px)] [&_[role=dialog]]:min-h-0! [&_[role=dialog]]:w-[calc(100%-24px)]! [&_[role=dialog]]:max-w-[520px] [&_[role=dialog]]:overflow-y-auto! [&_[role=dialog]]:px-5! [&_[role=dialog]]:py-6! [&_[role=dialog]>div:first-of-type]:h-[150px]! [&_[role=dialog]>div:first-of-type_svg]:max-h-[140px] [&_[role=dialog]>div:first-of-type_svg]:w-auto [&_[role=dialog]_h1]:text-[34px]! [&_[role=dialog]>div:last-of-type]:flex-wrap [&_[role=dialog]_button]:min-h-12 [&_[role=dialog]>button]:self-stretch";

// NEW: sample until the API has it (prototype numbers)
/* the sample student (1,240 XP, 80 of 160 into Level 7) just reached Level 8, 5 XP in (QA T4-18: same numbers as Me) */
const LEVEL_XP = { xpTotal: samplePlayer.xpTotal + samplePlayer.xpForLevel - samplePlayer.xpIntoLevel + 5, xpIntoLevel: 5, xpForLevel: 180 };
const STREAK = { days: 7, earned: "On fire badge · +1 streak freeze for a busy day", nextMilestone: 14 };
const NEW_BADGE = { name: "Comeback kid", icon: "bolt", tier: "silver", reason: "You cleared a question you had given up on. That is how learning works.", xp: 20 } as const;

const rankFor = (lv: number): string => STAGE_INFO.reduce<string>((r, s) => (lv >= s.lv ? s.rank : r), "Applicant");

/** "Level 10 brings glasses, the rank Shortlisted and a bigger hornbill" (prototype note under the bar). */
function nextLine(level: number): string | null {
  const item = WARDROBE.find((w) => w.unlockLevel !== undefined && w.unlockLevel > level);
  const stage = STAGE_INFO.find((s) => s.lv > level);
  const at = Math.min(item?.unlockLevel ?? Infinity, stage?.lv ?? Infinity);
  if (at === Infinity) return null;
  const parts: string[] = [];
  if (item?.unlockLevel === at) parts.push(item.name.toLowerCase());
  if (stage?.lv === at) parts.push(`the rank ${stage.rank}`, "a bigger hornbill");
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `Level ${at} brings ${list}`;
}

export function Celebration({ kind, level, onDone, onAction }: {
  kind: "level" | "streak" | "badge";
  /** The level just reached (level up). */
  level: number;
  onDone: () => void;
  onAction?: (t: string) => string | void;
}) {
  const act = (t: string) => { onAction?.(t); onDone(); };
  const compact = useCompact();
  const HORNBILL_NAME = useHornbillName();
  const card = cardFor();
  return compact ? <div className={CELE_COMPACT}>{card}</div> : card;

  function cardFor() {

  if (kind === "streak") {
    return (
      <CeleLayer kind="streak" onClose={onDone}>
        <CeleEye>Streak milestone</CeleEye>
        <CeleHero><CeleFlame size={150} /></CeleHero>
        <CeleTitle><RollingNumber value={STREAK.days} from={STREAK.days - 1} delay={600} /> days in a row!</CeleTitle>
        <CeleSub>A whole week of practice. {HORNBILL_NAME} is proud.</CeleSub>
        <CeleWeek />
        <CeleUnlock label="You earned">{STREAK.earned}</CeleUnlock>
        <CeleNote>Next milestone: {STREAK.nextMilestone} days</CeleNote>
        <CeleButton onClick={onDone}>Keep going</CeleButton>
      </CeleLayer>
    );
  }

  if (kind === "badge") {
    return (
      <CeleLayer kind="badge" onClose={onDone}>
        <CeleEye>New badge unlocked</CeleEye>
        <CeleHero medal><CeleMedal icon={NEW_BADGE.icon} tier={NEW_BADGE.tier} /></CeleHero>
        <CeleTitle>{NEW_BADGE.name}</CeleTitle>
        <CeleSub>{NEW_BADGE.reason}</CeleSub>
        <CeleUnlock label="Bonus">+{NEW_BADGE.xp} XP</CeleUnlock>
        <CeleButton onClick={onDone}>Nice!</CeleButton>
      </CeleLayer>
    );
  }

  // level up: the outfit that unlocks at this level (headphones at Level 8), worn by the hornbill in the picture
  const unlocked = WARDROBE.find((w) => w.unlockLevel === level);
  const pct = Math.round((LEVEL_XP.xpIntoLevel / LEVEL_XP.xpForLevel) * 100);
  const next = nextLine(level);
  return (
    <CeleLayer kind="level" onClose={onDone}>
      <CeleEye>Level up</CeleEye>
      <CeleHero><CeleBird stage={stageForLevel(level)} outfit={unlocked?.key} size={200} /></CeleHero>
      <CeleTitle>Level {level}</CeleTitle>
      <CeleSub>{rankFor(level)} · <RollingNumber value={LEVEL_XP.xpTotal} from={LEVEL_XP.xpTotal - LEVEL_XP.xpIntoLevel} delay={600} /> XP</CeleSub>
      {unlocked && <CeleUnlock label="Unlocked">{unlocked.name} for {HORNBILL_NAME}</CeleUnlock>}
      <CeleBar pct={pct} />
      <CeleNote>{LEVEL_XP.xpIntoLevel.toLocaleString("en-US")} of {LEVEL_XP.xpForLevel.toLocaleString("en-US")} XP to Level {level + 1}{next ? ` · ${next}` : ""}</CeleNote>
      <CeleRow>
        {unlocked
          ? <CeleButton onClick={() => act(`wear:${unlocked.key}`)}>Wear {unlocked.name.toLowerCase()}</CeleButton>
          : <CeleButton onClick={onDone}>Keep going</CeleButton>}
        <CeleButton ghost onClick={() => act("share-parent")}>Share with my parent</CeleButton>
      </CeleRow>
    </CeleLayer>
  );
  }
}
