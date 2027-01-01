"use client";

import type { Stage } from "../../art/hornbill-art";
import { useEffect } from "react";
import { ObCard, ObLayer, tw } from "./ob-parts";
import { TinyPattern, Title } from "./welcome-parts";

/* "See what the test looks like" (4 Dec 2026): the first card for a student who has never seen the test. Two minutes,
 * one screen: the three tests with one small example each. No timings or question counts on purpose, because MOE's page
 * and recent candidates don't agree on them yet (G47, dates-and-facts). Add them here once that is settled. */
const TESTS = [
  { name: "English", what: "Words, missing words and reading passages.", eg: <span>She ___ to school every day. <b className="text-[#17796f]">walks</b></span> },
  { name: "Maths", what: "Secondary school maths. Our islands cover it one topic at a time.", eg: <span>3x + 2 = 11, so x = <b className="text-[#17796f]">3</b></span> },
  { name: "Patterns", what: "Called the General Ability Test. Find the picture that fits the gap.", eg: <span className="flex items-center gap-3"><TinyPattern size={64} /><b className="text-[#17796f]">A triangle fits</b></span> },
];

export function TestLook({ stage, onClose, onLesson }: { stage: Stage; onClose: () => void; onLesson: () => void }) {
  useEffect(() => { document.getElementById("obTitle")?.focus({ preventScroll: true }); }, []);
  return (
    <ObLayer study label="What the test looks like">
      <div className={tw.screen}>
        <ObCard side="bird" stage={stage} say="Three tests. You'll practise all of them here.">
          <Title help="Your invitation letter will have the exact times and places.">What the test looks like</Title>
          <ul className="m-0 flex list-none flex-col gap-0 p-0">
            {TESTS.map((t) => (
              <li key={t.name} className="flex flex-col gap-1 border-t border-[#e4e1d8] py-3 first:border-t-0 first:pt-0">
                <b className="text-[18px]">{t.name}</b>
                <span className="text-[16px] leading-[1.4] text-[#4e6667]">{t.what}</span>
                <span className="mt-1 self-start rounded-[12px] bg-[#f6f4ec] px-3 py-2 text-[16px]">{t.eg}</span>
              </li>
            ))}
          </ul>
          <div className={tw.trow}><button className={tw.kb} type="button" onClick={onLesson}>Start lesson 1</button><button className={tw.ghost} type="button" onClick={onClose}>Back to my map</button></div>
        </ObCard>
      </div>
    </ObLayer>
  );
}
