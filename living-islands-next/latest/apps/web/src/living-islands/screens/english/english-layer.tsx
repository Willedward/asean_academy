"use client";

import { planGate } from "../../billing/plan-store";
import { useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { MODULES } from "../../course";
import { englishForm, englishLesson, englishModule, modulePractice } from "../../lib/english-course";
import { chestCounts, chestStore, missWords, type MarkedQuestion } from "../../lib/words";
import type { MapProgress } from "../../types";
import { CeleButton, CeleHero, CeleLayer, CeleMedal, CeleRow, CeleStats, CeleSub, CeleTitle } from "../celebrate/cele-parts";
import { playSfx } from "../../lib/sfx";
import { kb, useCompact } from "../learn-ui";
import { EnglishLessonScreen } from "./english-lesson";
import { EnglishModulePage } from "./english-module";
import { EnglishPaper, type EnglishPaperMode } from "./english-paper";
import type { EssayTrack } from "./essay-rules";
import { EssayFlow, type EssayStart } from "./essay-screens";
import { EssayReviewFlow, REVIEW_SCREENS, type ReviewScreen } from "./essay-review-student"; // NEW (4 Dec 2026): essay review screens
import { E, EC, TITLE_FONT } from "./english-ui";
import { englishLessonTitle, englishModuleTitle } from "../../lib/child-titles";

/* ------------------------------------------------------------------------------------------------
 * The English layer: one harbour stop (module page) and everything that opens from it (lessons, extra practice,
 * checkpoint forms), moving between them itself, like the GAT screen. Mount it absolute inset-0 in the stage.
 * start: "english-lesson:E1" (module page), "english-lesson:E1:3" (lesson 3), "english-practice:E1",
 * "english-checkpoint:<form key>", "english-essay:E6" (essay practice; add ":draft", ":final" or ":model" for the demo
 * shortcuts: sample comments back, sample mark back, the model essay).
 * onProgress:
 *   { lessonDone: { code, n }, xp }        after a lesson
 *   { checkpointPassed: code, xp }         after a passed checkpoint, once the "stop done" card is closed
 *   { xp }                                 after skill practice or a checkpoint not passed (10 XP a right answer)
 *   { essayHandedIn: { code, kind } }      after an essay is handed in (the board's Writing task)
 *   { wordsDue, wordsMet }                 when a lesson or practice moved chest words (missed words go back down)
 * A passed checkpoint shows a "stop done" card (Celebrations switch respected) before going back to the map.
 * ---------------------------------------------------------------------------------------------- */

/** XP for each right answer (part) in an English lesson, skill practice or checkpoint, as in maths practice. */
export const ENGLISH_XP_PER_MARK = 10;

type View =
  | { v: "module"; code: string }
  | { v: "lesson"; code: string; n: number }
  | { v: "paper"; code: string; title: string; keys: string[]; mode: EnglishPaperMode; form?: string }
  | { v: "essay"; code: string; start: EssayStart }
  | { v: "review"; code: string; screen: ReviewScreen } // NEW (4 Dec 2026)
  | { v: "done"; code: string; got: number; total: number; xp: number };

function parse(target: string): View {
  const [what, a, b] = target.split(":");
  const code = a && /^E\d$/.test(a) ? a : "E1";
  if (what === "english-essay" && REVIEW_SCREENS.includes(b as ReviewScreen)) return { v: "review", code: a && /^E[6-9]$/.test(a) ? a : "E6", screen: b as ReviewScreen }; // NEW (4 Dec 2026)
  if (what === "english-essay") return { v: "essay", code: a && /^E[6-9]$/.test(a) ? a : "E6", start: b === "draft" || b === "final" || b === "model" ? b : "start" };
  if (what === "english-practice") return { v: "paper", code, title: `${code} skill practice`, keys: modulePractice(code).map((q) => q.stable_key), mode: "practice" };
  if (what === "english-checkpoint" && a) {
    const f = englishForm(a);
    if (f) return { v: "paper", code: f.module_code ?? code, title: f.title.replace(/ checkpoint form ([AB])$/i, ": checkpoint (form $1)"), keys: f.question_keys, mode: f.form_type === "checkpoint" ? "checkpoint" : "check", form: f.form_key };
  }
  if (b) return { v: "lesson", code, n: Math.max(1, Number(b) || 1) };
  return { v: "module", code };
}

export interface EnglishProgressEvent {
  lessonDone?: { code: string; n: number };
  checkpointPassed?: string;
  xp?: number;
  essayHandedIn?: { code: string; kind: "draft" | "final" };
  wordsDue?: number;
  wordsMet?: number;
}

export interface EnglishLayerProps {
  start: string;
  progress: MapProgress["english"];
  stage: Stage;
  /** Entry track, for the essay length (B5 a); Sec 1 entry when left out (the sample student). */
  track?: EssayTrack;
  onClose: () => void;
  onProgress?: (e: EnglishProgressEvent) => void;
  onReport?: (questionKey: string) => void;
}

export function EnglishLayer({ start, progress, stage, track = "sec1", onClose, onProgress, onReport }: EnglishLayerProps) {
  const [view, setView] = useState<View>(() => parse(start));
  const [passed, setPassed] = useState<string[]>([]);
  const compact = useCompact();
  const idx = (code: string) => MODULES.findIndex((m) => m.code === code);
  /** Lessons ticked as done: only written ones (QA T2-11: a lesson "still being written" is never ticked). */
  const doneIn = (code: string): number[] => {
    const i = idx(code), m = englishModule(code);
    if (!m) return [];
    const written = m.lessons.filter((l) => !!englishLesson(l.stable_key));
    if (progress.done.includes(i)) return written.map((l) => l.position);
    if (i === progress.module) return written.filter((l) => l.position < progress.lesson).map((l) => l.position);
    return [];
  };
  /** Chest words missed here go back down the ladder (QA T2-22); the shell hears the new counts. */
  const chest = (marked: MarkedQuestion[]) => {
    const before = chestStore.get(), next = missWords(before, marked);
    if (next === before) return;
    chestStore.set(next);
    const c = chestCounts(next);
    onProgress?.({ wordsDue: c.due, wordsMet: c.met });
  };

  if (view.v === "done") {
    const m = englishModule(view.code);
    const sail = () => { playSfx("sail"); onProgress?.({ checkpointPassed: view.code, xp: view.xp }); onClose(); };
    if (!compact) {
      return (
        <div className="absolute inset-0 bg-[#fffaf0]">
          <CeleLayer kind="unit" z="z-[35]" onClose={sail}>
            <CeleHero medal><CeleMedal icon="boat" tier="gold" /></CeleHero>
            <CeleTitle>{view.code} done</CeleTitle>
            <CeleSub>{m ? englishModuleTitle(m.module_code, m.title) : view.code}. The hornbill sails on to the next stop.</CeleSub>
            <CeleStats items={[[`${view.got}/${view.total}`, "checkpoint"], [`+${view.xp.toLocaleString("en-US")}`, "XP"], [MODULES[idx(view.code) + 1]?.code ?? "Done", "next stop"]]} />
            <CeleRow><CeleButton onClick={sail}>Sail on</CeleButton></CeleRow>
          </CeleLayer>
        </div>
      );
    }
    return (
      <div className={EC.harbour} role="dialog" aria-label={`${view.code} done`} data-li-learn data-ui="study" data-calm>
        <div className="mx-auto box-border flex w-full max-w-[620px] flex-col items-center gap-3 px-3 pt-6 pb-6 text-center">
          <HornbillPortrait stage={stage} size={110} mood="happy" />
          <h1 className={`m-0 li-display text-[30px] leading-tight`}>{view.code} done</h1>
          <p className="m-0 text-[16px] text-[#2c4a48]">{m ? englishModuleTitle(m.module_code, m.title) : view.code} · checkpoint {view.got} of {view.total} · +{view.xp.toLocaleString("en-US")} XP</p>
          <button type="button" className={kb("", false)} autoFocus onClick={sail}>Sail on</button>
        </div>
      </div>
    );
  }
  if (view.v === "module") {
    const i = idx(view.code);
    return (
      <EnglishModulePage code={view.code} done={doneIn(view.code)} current={i === progress.module ? progress.lesson : undefined} passed={progress.done.includes(i) || passed.includes(view.code)} stage={stage} track={track}
        onClose={onClose} onAction={(t) => { if (planGate(t)) return; setView(parse(t)); }} />
    );
  }
  if (view.v === "essay") {
    return <EssayFlow key={`${view.code}-${view.start}`} code={view.code} start={view.start} stage={stage} track={track} onClose={() => setView({ v: "module", code: view.code })}
      onHandIn={(e) => onProgress?.({ essayHandedIn: { code: e.code, kind: e.kind } })} />;
  }
  if (view.v === "review") { // NEW (4 Dec 2026): the essay review screens (AI feedback, rewrite, error log, photo check, waiting, failed, hold)
    return <EssayReviewFlow key={`${view.code}-${view.screen}`} code={view.code} start={view.screen} stage={stage} onClose={() => setView({ v: "module", code: view.code })} onAction={(t) => { if (planGate(t)) return; setView(parse(t)); }} />;
  }
  if (view.v === "lesson") {
    const m = englishModule(view.code), l = m?.lessons.find((x) => x.position === view.n);
    return (
      <EnglishLessonScreen key={`${view.code}-${view.n}`} lessonKey={l?.stable_key ?? ""} plannedTitle={l ? `${l.lesson_code} ${englishLessonTitle(l.stable_key, l.title)}` : undefined} moduleLabel={m ? `${m.module_code} ${englishModuleTitle(m.module_code, m.title)}` : view.code} stage={stage}
        onClose={() => setView({ v: "module", code: view.code })}
        onDone={(r) => { playSfx("lesson"); chest(r.scores); onProgress?.({ lessonDone: { code: view.code, n: view.n }, xp: r.right * ENGLISH_XP_PER_MARK }); setView({ v: "module", code: view.code }); }}
        onPractise={() => setView(parse(`english-practice:${view.code}`))}
        onReport={onReport} />
    );
  }
  return (
    <EnglishPaper key={`${view.mode}-${view.form ?? view.code}`} title={view.title} questionKeys={view.keys} mode={view.mode} stage={stage}
      onClose={() => setView({ v: "module", code: view.code })}
      onFinish={(r) => {
        const xp = r.right * ENGLISH_XP_PER_MARK;
        if (r.mode === "practice") chest(r.questions);
        if (r.passed) { setPassed((p) => [...p, view.code]); setView({ v: "done", code: view.code, got: r.right, total: r.total, xp }); return; }
        if (xp) onProgress?.({ xp });
        setView({ v: "module", code: view.code });
      }}
      onReport={onReport} />
  );
}
