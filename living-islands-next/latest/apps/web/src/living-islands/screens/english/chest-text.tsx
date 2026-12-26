"use client";

import { createContext, useContext, useState } from "react";

import { chestSegments, sampleChest, type ChestWord } from "../../lib/words";

/* Word-chest links (W84, decided 3 Nov 2026). In lessons and skill practice, any word already in the student's word
 * chest is underlined with dots in passages and question text; tapping it shows the meaning the student learnt.
 * Never in checkpoints, checks or mocks (the provider is simply left out there), and never inside a "what does this
 * word mean?" question, where it would give the answer away. In the app the chest comes from the words API. */

export const ChestWordsContext = createContext<Pick<ChestWord, "word" | "meaning">[] | null>(null);

let sample: Pick<ChestWord, "word" | "meaning">[] | null = null;
/** Preview: the sample chest (E1's real words). */
export function previewChestWords() {
  return (sample ??= sampleChest().map((w) => ({ word: w.word, meaning: w.meaning })));
}

export function ChestText({ text, off }: { text: string; off?: boolean }) {
  const words = useContext(ChestWordsContext);
  const [open, setOpen] = useState<number | null>(null);
  if (!words?.length || off) return <>{text}</>;
  const segs = chestSegments(text, words.map((w) => w.word));
  if (segs.length === 1) return <>{text}</>;
  return (
    <>
      {segs.map((s, i) => {
        if (!s.word) return <span key={i}>{s.text}</span>;
        const w = words.find((x) => x.word === s.word);
        return (
          <span key={i} className="relative inline">
            <button type="button" className="cursor-help border-0 bg-transparent p-0 font-[inherit] text-inherit underline decoration-[#2fb5a5] decoration-dotted decoration-2 underline-offset-4"
              aria-expanded={open === i} title="In your word chest. Tap for the meaning." onClick={() => setOpen(open === i ? null : i)}>{s.text}</button>
            {open === i && w && (
              <span role="tooltip" className="absolute top-full left-0 z-20 mt-1 block w-max max-w-[260px] rounded-[10px] border-2 border-ns-dark bg-[#fffaf0] px-2.5 py-1.5 text-[13px] leading-snug font-bold text-ns-dark shadow-[0_3px_0_#0a2a2c]">
                <span className="block text-[11px] font-black tracking-[.06em] text-[#1b7f88] uppercase">Word chest · {w.word}</span>
                {w.meaning}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}
