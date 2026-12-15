/* Phase 35 (G4 fix): the words on the level-up card, read from the stage data (STAGE_INFO in art/hornbill-art.ts), so
 * the card can never disagree with the hornbill drawn on it. Before this the rank and the "what's new" line could be
 * out of step with the bird when you jumped levels in the Demo menu (questions/product-and-technical.md G4).
 *
 * Which celebration a level-up gets (plan 4.7):
 *   Explorer  the full card, short and skippable.
 *   Focus     a quiet toast ("Level 8 reached"), unless the level starts a new hornbill stage (Levels 5, 10, 15, 20):
 *             that one is the end of a level band, so it gets the full card, with the plain headline.
 */
import { STAGE_INFO, type Stage } from "../../art/hornbill-art";
import { lookCopy, type Look } from "../../lib/look";

export interface LevelUpText {
  /** The growth stage for this level, by the same table as the words (draw the bird with this). */
  stage: Stage;
  /** This level is the first level of a new stage (a new rank and a bigger hornbill). */
  newStage: boolean;
  /** Show the full-screen card (true) or only a toast (false). */
  full: boolean;
  eyebrow: string;
  title: string;
  sub: string;
  /** The one line used when the moment is a toast. */
  toast: string;
}

/** Index into STAGE_INFO for a level: the last stage whose start level is at or below it. */
export function stageIndex(level: number): Stage {
  let at = 0;
  STAGE_INFO.forEach((s, i) => { if (level >= s.lv) at = i; });
  return at as Stage;
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");

export function levelUpText(level: number, look: Look, hornbillName: string): LevelUpText {
  const stage = stageIndex(level);
  const info = STAGE_INFO[stage];
  const newStage = level === info.lv && stage > 0;
  const kind = info.name.toLowerCase();
  const toast = newStage ? `${lookCopy(look).hornbillGrew(level)}. New rank: ${info.rank}.` : `Level ${level} reached. Rank: ${info.rank}.`;
  if (look === "focus") {
    return {
      stage, newStage, full: newStage, toast,
      eyebrow: newStage ? "New rank" : "Level up",
      title: lookCopy("focus").hornbillGrew(level),
      sub: newStage ? `New rank: ${info.rank}` : `Rank: ${info.rank}`,
    };
  }
  return {
    stage, newStage, full: true, toast,
    eyebrow: newStage ? `Level ${level} · new stage` : "Level up",
    title: newStage ? lookCopy("explorer").hornbillGrew(level) : `Level ${level}`,
    sub: newStage ? `${hornbillName} is now ${article(kind)} ${kind}. New rank: ${info.rank}` : `${info.rank} · ${info.name} stage`,
  };
}
