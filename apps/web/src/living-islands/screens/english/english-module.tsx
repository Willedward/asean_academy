"use client";

import { englishLessonOpen, hasFull } from "../../billing/plan-rules";
import { usePlan } from "../../billing/plan-store";
import { LockBadge, LockedCard } from "../../components/plan-lock";
import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { SubjectHero } from "../../components/calm/subject-scene";
import { checkpointForms, englishLesson, englishModule, MODULE_NICKNAME, modulePractice } from "../../lib/english-course";
import { kb, useCompact } from "../learn-ui";
import { E, EC, TITLE_FONT } from "./english-ui";
import { essayTarget, type EssayTrack } from "./essay-rules";
import { MARKING_BACK, useEssays } from "./essay-store";
import { GAME_BACK } from "../../components/game-ui";
import { CheckIcon } from "../../components/icons";
import { englishLessonTitle, englishModuleTitle } from "../../lib/child-titles";

/* ------------------------------------------------------------------------------------------------
 * One harbour stop (an English module of William's course): what it is for, its lessons in order, extra practice
 * and the two checkpoint forms. Opens when a stop on the harbour map is tapped. This is the simple version of the
 * "zoom into a stop" question (open question A101): a dockside page, not a separate scene per module.
 * Lessons William's team hasn't written yet show "Still being written" and open a friendly placeholder.
 *
 * onAction targets: "english-lesson:<module>:<n>" (n = 1-based lesson position), "english-practice:<module>",
 * "english-checkpoint:<form key>", "english-essay:<module>" and "english-essay:<module>:model" (composition stops E6 to E9).
 * ---------------------------------------------------------------------------------------------- */

export interface EnglishModuleProps {
  code: string;
  /** Lessons done in this module (1-based positions). */
  done: number[];
  /** The lesson the student is on, when this is the current module. */
  current?: number;
  /** Checkpoint passed already. */
  passed?: boolean;
  stage: Stage;
  /** Entry track, for the essay length on composition stops (B5 a). */
  track?: EssayTrack;
  onClose: () => void;
  onAction: (target: string) => void;
}

const STAGE_NAME: Record<string, string> = { orientation: "Orientation", toolkit: "Toolkit", paper_application: "Exam paper skills", composition: "Composition" };

export function EnglishModulePage({ code, done, current, passed, stage, track = "sec1", onClose, onAction }: EnglishModuleProps) {
  /* phase 19: phone and tablet: one scrolling column (lessons, then the cards), up to 760 px wide */
  const compact = useCompact();
  const essays = useEssays(code);
  /* phase 21: on the free plan only Lesson 1 and its practice open; the checkpoint is locked */
  const plan = usePlan().kind;
  const m = englishModule(code);
  if (!m) return null;
  const written = m.lessons.filter((l) => englishLesson(l.stable_key)).length;
  const practice = modulePractice(code);
  const forms = checkpointForms(code);
  const allDone = m.lessons.every((l) => done.includes(l.position) || !englishLesson(l.stable_key));
  const waiting = essays.length;
  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label={`${m.module_code} ${m.title}`} data-li-learn={compact || undefined} data-ui="study" data-calm data-subj="english" data-subj-page>
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-4 px-3 pb-6 pt-3" : "absolute inset-0 box-border grid grid-cols-[1fr_380px] grid-rows-[auto_1fr] gap-x-6 gap-y-4 px-8 pt-5 pb-6"}>
        {/* bolder subjects (28 Dec 2026): the harbour scene runs the full width at the top; the back button and title sit on its sky */}
        <SubjectHero subject="english" compact={compact} className={compact ? "-mx-3 -mt-3" : "col-span-full -mx-8 -mt-5"} innerClassName={compact ? "flex flex-col gap-3 px-3 pt-3" : "flex flex-col gap-3 px-8 pt-5 pb-[44px] pr-[520px]"} artClassName="right-10">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={GAME_BACK} onClick={onClose}>‹ Back to harbour</button>
            <span className={E.pill()}>{m.module_code}</span>
            <span className={E.pill(false)}>{STAGE_NAME[m.stage] ?? m.stage}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className={`m-0 li-display ${compact ? "text-[26px]" : "text-[34px]"} leading-tight`}>{englishModuleTitle(m.module_code, m.title)}</h1>
            {MODULE_NICKNAME[code] && <span className="text-[15px] font-extrabold italic text-[#8f3b23]" title="Draft nickname, to test with students">“{MODULE_NICKNAME[code]}”</span>}
          </div>
        </SubjectHero>
        <div className="flex min-h-0 flex-col gap-3">
          <p className="m-0 max-w-[70ch] text-[16px] leading-[1.5] text-[#2c4a48]">{m.purpose}</p>
          <ol className={compact ? "m-0 flex list-none flex-col gap-2 p-0" : "m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto p-0 pr-1"}>
            {m.lessons.map((l) => {
              const ready = !!englishLesson(l.stable_key), isDone = done.includes(l.position), now = current === l.position;
              const route = l.route_tags.includes("sprint") ? "Sprint" : l.route_tags.includes("core") ? "Core" : "Full";
              return (
                <li key={l.stable_key} className={`grid ${compact ? "grid-cols-[40px_minmax(0,1fr)_auto] gap-2.5" : "grid-cols-[44px_1fr_auto] gap-3"} items-center rounded-[16px] border-2 border-b-4 px-3 py-2 ${now ? "border-[#e07a5f] bg-[#fff4ef]" : "border-ns-dark bg-white"}`}>
                  <span className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-ns-dark text-[15px] font-black ${isDone ? "bg-[#17796f] text-white" : now ? "bg-[#b5462d] text-white" : "bg-[#fffaf0]"}`}>{isDone ? <CheckIcon /> : l.position}</span>
                  <span className="flex min-w-0 flex-col">
                    <b className="text-[16px]">{l.lesson_code} {englishLessonTitle(l.stable_key, l.title)}</b>
                    <span className="text-[13px] leading-snug text-[#4e6667]">{l.outcome}</span>
                    <span className="mt-0.5 flex flex-wrap gap-1.5">
                      <span className={E.pill(false)} title="Which study route includes this lesson">{route}</span>
                      {!ready ? <span className="rounded-full bg-[#eee7d7] px-2.5 py-[3px] text-[12px] font-black text-[#5f5a4d]">Still being written</span> : null}
                      {!englishLessonOpen(plan, l.position) && <LockBadge />}
                    </span>
                  </span>
                  <button type="button" className={kb(now ? "" : "g", true)} onClick={() => onAction(`english-lesson:${code}:${l.position}`)}>
                    {!ready ? "See it" : isDone ? "Review" : now ? "Continue" : "Open"}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <div data-tint="" className={`flex flex-col items-center gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 text-center ${m.stage === "composition" ? "py-2.5" : "py-4"}`}>
            <HornbillPortrait stage={stage} size={m.stage === "composition" ? 50 : 84} mood={allDone ? "happy" : "calm"} />
            <b className={`${TITLE_FONT} text-[20px]`}>{done.length} of {m.lessons.length} lessons done</b>
            <span className={E.small}>{written} of {m.lessons.length} written so far. {passed ? "Checkpoint passed." : "Pass the checkpoint to finish this stop."}</span>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-4">
            <b className={`${TITLE_FONT} text-[20px]`}>Skill practice</b>
            <span className={E.small}>{practice.length ? `${practice.length} more questions from this stop, with hints, feedback and a second go if you miss.` : "No extra questions for this stop yet."}</span>
            <button type="button" className={kb("s", true)} disabled={!practice.length} onClick={() => onAction(`english-practice:${code}`)}>Practise</button>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-4">
            <b className={`${TITLE_FONT} text-[20px]`}>Checkpoint <span className={E.pill(false)}>Exam-style</span></b>
            <span className={E.small}>Like the real paper: no hints, results at the end. {allDone ? "You're ready." : "Best after the lessons."} A second form is there for another try.</span>
            {hasFull(plan) ? <div className="flex flex-wrap gap-2">
              {forms.map((f, i) => (
                <button key={f.form_key} type="button" className={kb(i === 0 ? "" : "g", true)} onClick={() => onAction(`english-checkpoint:${f.form_key}`)}>{i === 0 ? "Take the checkpoint" : "Form B"}</button>
              ))}
              {!forms.length ? <span className={E.small}>Not written yet.</span> : null}
            </div> : <LockedCard reason="checkpoint" small />}
          </div>
          {m.stage === "composition" ? (
            <div className="flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fff4ef] px-4 py-3.5">
              <b className={`${TITLE_FONT} text-[20px]`}>Essay practice <span className={E.pill()}>New</span></b>
              <span className={E.small}>Write a full essay, about {essayTarget(track).about} words. An alumnus marks it in about 3 days.</span>
              {waiting ? <span className="self-start rounded-full bg-[#fdecc4] px-2.5 py-[3px] text-[13px] font-black text-[#7a5208]" role="status">{waiting} waiting for marking, {MARKING_BACK}</span> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={kb("", true)} onClick={() => onAction(`english-essay:${code}`)}>Write an essay</button>
                <button type="button" className={kb("g", true)} onClick={() => onAction(`english-essay:${code}:model`)}>Model essay</button>
              </div>
            </div>
          ) : null}
          <p className={`${E.small} ${compact ? "" : "mt-auto"}`}>New lessons are added as they are ready.</p>
        </div>
      </div>
    </div>
  );
}
