"use client";
/* The welcome a learner sees once, over the map: four short cards and a Skip button. Everything in it is also on the
 * "How to use NextScholar" page (how-to-page.tsx), which stays open from Help. */
import { useRef, useState } from "react";
import { BookOpen, ChartColumn, Map as MapIcon, MessageCircleQuestion } from "lucide-react";

import type { Stage } from "../../art/hornbill-art";
import { GAME_FOCUS } from "../../components/game-ui";
import { HornbillPortrait } from "../../components/hornbills";
import { RS } from "../../components/route-shell-styles";
import { Sheet } from "../../components/sheet";

export const WELCOME_STEPS = [
  { Icon: MapIcon, title: "This is your map", text: "Each island is a topic, and each island has a few lessons. Switch between Maths and English at any time." },
  { Icon: BookOpen, title: "Learn, then practise", text: "Read the lesson, then answer its questions. Maths questions you find hard come back later in Review." },
  { Icon: MessageCircleQuestion, title: "Stuck? Get help", text: "Take a hint. Hints never cost marks. In Maths practice, the AI tutor button appears after your first wrong try, and it helps you step by step." },
  { Icon: ChartColumn, title: "See how far you've come", text: "Open Me to see your progress. Open Help whenever you want to read how things work." },
] as const;

/** The main button: plain gold, no dark outline or lip (the calm look, 25 Dec 2026). */
const PLAIN_GOLD = `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[14px] border-0 bg-[#f2a93b] px-5 py-[9px] text-[15px] font-bold text-ns-ink transition-colors hover:bg-[#e89a26] motion-reduce:transition-none ${GAME_FOCUS}`;

export function WelcomeTour({ stage, onClose }: { stage: Stage; /** Finished or skipped: it doesn't come back. */ onClose: () => void }) {
  const [at, setAt] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const step = WELCOME_STEPS[at]!, last = at === WELCOME_STEPS.length - 1;
  return (
    <Sheet labelledBy="li-welcome-title" onClose={onClose} initialFocus={next}
      backdropClassName="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(10,42,44,.45)] p-3 sm:items-center"
      className="flex max-h-full w-full max-w-[440px] flex-col gap-4 overflow-y-auto rounded-[24px] bg-[#fffaf0] p-5 font-ns text-[#0f3d40]">
      <div className="flex items-center justify-between gap-3">
        <span className={RS.small}>{at + 1} of {WELCOME_STEPS.length}</span>
        {!last && <button type="button" onClick={onClose} className={`min-h-11 cursor-pointer rounded-[12px] px-3 text-[15px] font-extrabold underline underline-offset-4 ${GAME_FOCUS}`}>Skip</button>}
      </div>
      <div className="flex items-center justify-center gap-5 rounded-[20px] bg-[#e6f0ef] py-4" aria-hidden>
        <HornbillPortrait stage={stage} size={104} mood="happy" />
        <step.Icon size={56} strokeWidth={1.75} className="text-[#1b7f88]" />
      </div>
      {/* as tall as the longest card, so the buttons stay where they are */}
      <div aria-live="polite" className="flex min-h-[132px] flex-col gap-2">
        <h2 id="li-welcome-title" className={`${RS.h2} text-[24px]!`}>{step.title}</h2>
        <p className={`${RS.text} text-[16px]!`}>{step.text}</p>
      </div>
      <div className="flex items-center justify-between gap-3">
        {at > 0 ? <button type="button" className={RS.quiet} onClick={() => setAt(at - 1)}>Back</button> : <span />}
        <button ref={next} type="button" className={PLAIN_GOLD} onClick={() => (last ? onClose() : setAt(at + 1))}>{last ? "Start learning" : "Next"}</button>
      </div>
    </Sheet>
  );
}
