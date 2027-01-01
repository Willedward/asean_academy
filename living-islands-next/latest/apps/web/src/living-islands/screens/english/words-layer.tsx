"use client";

import { useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { applyOutcome, chestCounts, chestStore, pickReview, type ChestWord } from "../../lib/words";
import type { MapProgress } from "../../types";
import { useEssays } from "./essay-store";
import { HarbourBoard } from "./harbour-board";
import { WordChest } from "./word-chest";
import { WordReview, type WordReviewResult } from "./word-review";

/* ------------------------------------------------------------------------------------------------
 * The harbour's quay pages in one layer: Word chest, Word review and the Harbour board. It keeps the word list
 * and moves between the three itself. Mount it absolute inset-0 in the stage.
 * start: "words" (chest), "words-review" (review straight away), "board" (Harbour board).
 * The word list: `words` when given (the API later), else the session chest (lib/words.ts chestStore), so a
 * review's results are still there the next time the chest, the board or the map look (QA T2-06).
 * onAction: targets that leave the quay, passed through: "english-lesson:<module>:<n>", "english-practice:<module>",
 *   "english-checkpoint:<form key>", "english-essay:<module>".
 * onProgress: { wordsReviewed, wordsDue, wordsMet, xp } after each review, so MapProgress.english can update
 *   (wordsDue drops, and the board's "Word review" task can be marked done) and the XP rail moves.
 * onWords: the whole new word list after each review (for a parent that keeps the list itself).
 * ---------------------------------------------------------------------------------------------- */

/** XP for each word right in a Word review. */
export const WORD_XP = 5;

export interface WordsLayerProps {
  start: "words" | "words-review" | "board";
  progress: MapProgress["english"];
  stage: Stage;
  /** The student's words; the session chest (sample from William's E1 content) when left out. */
  words?: ChestWord[];
  doneTargets?: string[];
  onClose: () => void;
  onAction: (target: string) => void;
  onProgress?: (e: { wordsReviewed: WordReviewResult[]; wordsDue: number; wordsMet: number; xp: number }) => void;
  onWords?: (words: ChestWord[]) => void;
}

type Quay = "words" | "words-review" | "board";

export function WordsLayer({ start, progress, stage, words: given, doneTargets, onClose, onAction, onProgress, onWords }: WordsLayerProps) {
  const [words, setWords] = useState<ChestWord[]>(() => given ?? chestStore.get());
  const [view, setView] = useState<Quay>(start);
  /** where Word review goes back to: the chest, or the board when it was started there (QA T2-22) */
  const [back, setBack] = useState<"words" | "board">(start === "board" ? "board" : "words");
  const [today, setToday] = useState<ChestWord[]>(() => pickReview(words));
  const [reviewed, setReviewed] = useState(false);
  const essays = useEssays();

  const apply = (res: WordReviewResult[]) => {
    if (!res.length) return;
    const next = words.map((w) => { const r = res.find((x) => x.word === w.word); return r ? applyOutcome(w, r.outcome) : w; });
    setWords(next);
    if (!given) chestStore.set(next);
    onWords?.(next);
    setReviewed(true);
    const c = chestCounts(next);
    onProgress?.({ wordsReviewed: res, wordsDue: c.due, wordsMet: c.met, xp: res.filter((r) => r.right).length * WORD_XP });
  };
  const local = (from: "words" | "board") => (t: string) => {
    if (t === "words-review") { setToday(pickReview(words)); setBack(from); setView("words-review"); }
    else if (t === "words") setView("words");
    else onAction(t);
  };

  if (view === "words-review") {
    return (
      <WordReview key={today.map((w) => w.word).join()} words={today} stage={stage} backLabel={back === "board" ? "Back to the board" : "Back to the chest"}
        onClose={(r) => { apply(r); setView(back); }} onFinish={(r) => { apply(r); setView(back); }} />
    );
  }
  if (view === "board") {
    // the layer owns the word list, so the board's counts come from it; a handed-in essay ticks the Writing task
    const c = chestCounts(words), wrote = essays.length > 0;
    const p = {
      ...progress, wordsMet: c.met, wordsDue: c.due,
      board: progress.board.map((t) => {
        const l = t.label.toLowerCase();
        return (reviewed && l.startsWith("word")) || (wrote && l.startsWith("writing")) ? { ...t, done: true } : t;
      }),
    };
    return <HarbourBoard progress={p} stage={stage} doneTargets={doneTargets} essays={essays} onClose={onClose} onAction={local("board")} />;
  }
  return <WordChest words={words} stage={stage} onClose={start === "board" ? () => setView("board") : onClose} onAction={local("words")} />;
}

