"use client";

import { Anchor, BookOpen, Check, Flag, PenLine, Star } from "lucide-react";
import type { ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { MODULES } from "../../course";
import { checkpointForms, englishLesson, englishModule, modulePractice } from "../../lib/english-course";
import { reviewMinutes } from "../../lib/words";
import type { MapProgress } from "../../types";
import { essayLabel, FEEDBACK_WAIT, type HandedIn } from "./essay-store";
import { cx, kb, useCompact } from "../learn-ui";
import { E, EC, TITLE_FONT } from "./english-ui";
import { GAME_BACK } from "../../components/game-ui";
import { englishLessonTitle, englishModuleTitle } from "../../lib/child-titles";

/* ------------------------------------------------------------------------------------------------
 * The Harbour board page (harbour map, the notice board on the quay): this week's English tasks, each with its
 * done state and a Go button, and the week's progress. Two parts:
 *   This week     the board's tasks (MapProgress.english.board), the same list as the map pop-up
 *   From the stops   what the stop you are on offers: the next lesson, extra practice, Word review when words are
 *                 due, and its checkpoint once the lessons are done (locked with a note before that)
 * Writing tasks open essay practice (english-essay:E6). Mount it absolute inset-0 in the stage.
 *
 * onAction targets: "english-lesson:<module>:<n>", "english-practice:<module>", "english-checkpoint:<form key>",
 * "words-review", "words" (the Word chest).
 * Board labels map to targets by their first word: Word -> words-review, Reading -> english-practice:E3 (one
 * story cloze), Sentence -> english-practice:E2, Writing -> english-essay:E6.
 * ---------------------------------------------------------------------------------------------- */

export interface HarbourBoardProps {
  progress: MapProgress["english"];
  stage: Stage;
  /** Targets the student finished this week outside the board list (e.g. "english-practice:E1"), shown as done. */
  doneTargets?: string[];
  /** Essays handed in and waiting for feedback (essay-store.ts), shown under "Essay feedback". */
  essays?: HandedIn[];
  onClose: () => void;
  onAction: (target: string) => void;
}

interface Row { label: string; sub: string; done: boolean; target?: string; locked?: string; kind: "word" | "read" | "sentence" | "write" | "lesson" | "practice" | "check" }

/** Which screen a board task opens. */
export function boardTarget(label: string): { target?: string; kind: Row["kind"]; sub: string } {
  const l = label.toLowerCase();
  if (l.startsWith("word")) return { target: "words-review", kind: "word", sub: "Today's due words, one quick check each" };
  if (l.startsWith("reading")) return { target: "english-practice:E3", kind: "read", sub: "A short story with gaps to fill from a word bank" };
  if (l.startsWith("sentence")) return { target: "english-practice:E2", kind: "sentence", sub: "Join and fix sentences, with hints" };
  if (l.startsWith("writing")) return { target: "english-essay:E6", kind: "write", sub: "Write, then get AI feedback" };
  return { kind: "practice", sub: "" };
}

/* icons, not emoji (QA T3-19: "no emoji anywhere"; the anchor glyph showed as an emoji on some phones) */
const LI = { size: 18, strokeWidth: 2.6, "aria-hidden": true } as const;
const ICON: Record<Row["kind"], ReactNode> = {
  word: "Aa", read: <BookOpen {...LI} />, sentence: "+", write: <PenLine {...LI} />, lesson: <Anchor {...LI} />, practice: <Star {...LI} />, check: <Flag {...LI} />,
};

export function HarbourBoard({ progress, stage, doneTargets = [], essays = [], onClose, onAction }: HarbourBoardProps) {
  /* phase 19: phone and tablet: one scrolling column, the board first and the cards under it */
  const compact = useCompact();
  const code = MODULES[progress.module]?.code ?? "E0";
  const m = englishModule(code);
  const lessons = m?.lessons ?? [];
  const cur = lessons.find((l) => l.position === progress.lesson);
  const lessonsDone = lessons.every((l) => l.position < progress.lesson || !englishLesson(l.stable_key));
  const practice = modulePractice(code).length;
  const forms = checkpointForms(code);
  const wordsDue = progress.wordsDue;

  const week: Row[] = progress.board.map((t) => {
    const b = boardTarget(t.label);
    const sub = b.kind === "word" && wordsDue ? `${wordsDue} ready to review · about ${reviewMinutes(wordsDue)} min` : b.sub;
    return { label: t.label, done: t.done, target: b.target, kind: b.kind, sub };
  });
  const hasWordTask = week.some((r) => r.kind === "word");
  const stops: Row[] = [];
  if (cur && !lessonsDone) {
    stops.push({ label: `Next lesson: ${cur.lesson_code} ${englishLessonTitle(cur.stable_key, cur.title)}`, sub: englishLesson(cur.stable_key) ? `${m?.module_code} ${m ? englishModuleTitle(m.module_code, m.title) : ""}` : "Still being written", kind: "lesson", done: false, target: `english-lesson:${code}:${cur.position}` });
  }
  if (practice) stops.push({ label: `Extra practice: ${code}`, sub: `${practice} more questions from this stop`, kind: "practice", done: doneTargets.includes(`english-practice:${code}`), target: `english-practice:${code}` });
  if (!hasWordTask && wordsDue) stops.push({ label: "Word review", sub: `${wordsDue} ready to review · about ${reviewMinutes(wordsDue)} min`, kind: "word", done: false, target: "words-review" });
  if (forms[0]) {
    const t = `english-checkpoint:${forms[0].form_key}`;
    stops.push({ label: `${code} checkpoint`, sub: lessonsDone ? "Like the real paper: no hints, results at the end" : `Opens after the ${lessons.length} lessons of ${code}`, kind: "check", done: doneTargets.includes(t), target: t, locked: lessonsDone ? undefined : "After the lessons" });
  }

  const done = week.filter((r) => r.done).length;
  const pct = week.length ? Math.round((done / week.length) * 100) : 0;

  /* one gold button on the page: the first thing still to do */
  const next = [...week, ...stops].find((r) => !r.done && !r.locked && r.target);

  const card = (r: Row) => (
    <li key={r.label} className={cx(compact ? "grid grid-cols-[36px_minmax(0,1fr)_auto] gap-2.5" : "grid grid-cols-[40px_1fr_auto] gap-3", "items-center rounded-[16px] border-2 border-b-4 px-3 py-[7px]", r.done ? "border-[#e4e1d8] bg-[#f1faf7]" : "border-ns-dark bg-white")}>
      <span aria-hidden className={cx("flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-ns-dark text-[17px] font-black", r.done ? "bg-[#17796f] text-white" : r.locked ? "bg-[#eee7d7] text-[#5f5a4d]" : "bg-[#fde4dc] text-[#8f3b23]")}>
        {r.done ? <Check {...LI} /> : ICON[r.kind]}
      </span>
      <span className="flex min-w-0 flex-col">
        <b className={cx("text-[17px]", r.done && "text-[#4e6667] line-through decoration-2 decoration-[#2fb5a5]")}>{r.label}</b>
        <span className="text-[13px] leading-snug text-[#4e6667]">{r.sub}</span>
      </span>
      {r.locked ? (
        <span className="rounded-full bg-[#eee7d7] px-3 py-1 text-[12px] font-black text-[#5f5a4d]">{r.locked}</span>
      ) : r.target ? (
        <button type="button" className={kb(r === next ? "" : "g", true)} onClick={() => r.target && onAction(r.target)} aria-label={`${r.done ? "Again" : "Go"}: ${r.label}`}>{r.done ? "Again" : "Go"}</button>
      ) : null}
      <span className="sr-only">{r.done ? "(done)" : "(to do)"}</span>
    </li>
  );

  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label="Harbour board" data-li-learn={compact || undefined} data-ui="study" data-calm>
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-4 px-3 pt-3 pb-6" : "absolute inset-0 box-border grid grid-cols-[1fr_360px] gap-6 px-8 pt-5 pb-6"}>
        <div className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-col gap-3"}>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={GAME_BACK} onClick={onClose}>‹ Back to harbour</button>
            <span className={E.pill()}>Harbour board</span>
            <span className={E.pill(false)}>This week</span>
          </div>
          <h1 className={`m-0 li-display ${compact ? "text-[26px]" : "text-[34px]"} leading-tight`}>This week&apos;s English</h1>

          {/* this week's list and the stop's list, in one calm panel (4 Dec 2026: was a wooden frame) */}
          <div className={cx(compact ? "p-2" : "min-h-0 flex-1 overflow-y-auto overscroll-contain p-3", "flex flex-col gap-3 rounded-[24px] border border-[#e4e1d8] bg-white")}>
            <section aria-label="This week" className={cx("flex flex-col gap-2 rounded-[16px] bg-white py-2.5", compact ? "px-2.5" : "px-4")}>
              <div className="flex items-baseline gap-2">
                <h2 className={`m-0 ${TITLE_FONT} text-[20px]`}>This week</h2>
                <span className={E.small}>{done} of {week.length} done</span>
              </div>
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{week.map(card)}</ul>
            </section>
            {essays.length ? (
              <section aria-label="Essay feedback" className={cx("flex flex-col gap-2 rounded-[16px] bg-white py-2.5", compact ? "px-2.5" : "px-4")}>
                <div className="flex items-baseline gap-2">
                  <h2 className={`m-0 ${TITLE_FONT} text-[20px]`}>Essay feedback</h2>
                  <span className={E.small}>{essays.length} essay{essays.length === 1 ? "" : "s"}</span>
                </div>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {essays.map((e) => (
                    <li key={e.id} className={cx(compact ? "grid grid-cols-[36px_minmax(0,1fr)] gap-2.5" : "grid grid-cols-[40px_1fr] gap-3", "items-center rounded-[16px] border-2 border-b-4 border-dashed border-[#e8a08c] bg-white px-3 py-[7px]")}>
                      <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-[12px] border-2 border-ns-dark bg-[#fdecc4] text-[17px] font-black text-[#7a5208]"><PenLine {...LI} /></span>
                      <span className="flex min-w-0 flex-col">
                        <b className="text-[17px]">{essayLabel(e)}</b>
                        <span className="text-[13px] leading-snug text-[#4e6667]">AI feedback, {FEEDBACK_WAIT} · {e.words ? `${e.words} words` : "photo"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {stops.length ? (
              <section aria-label="From the stops" className={cx("flex flex-col gap-2 rounded-[16px] bg-white py-2.5", compact ? "px-2.5" : "px-4")}>
                <div className="flex items-baseline gap-2">
                  <h2 className={`m-0 ${TITLE_FONT} text-[20px]`}>From your stop</h2>
                  <span className={E.small}>{m ? `${m.module_code} ${englishModuleTitle(m.module_code, m.title)}` : code}</span>
                </div>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{stops.map(card)}</ul>
              </section>
            ) : null}
          </div>
        </div>

        <div className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-col gap-3"}>
          <div className="flex flex-col items-center gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-4 text-center">
            <HornbillPortrait stage={stage} size={compact ? 56 : 84} mood={done === week.length ? "happy" : "calm"} />
            <b className={`${TITLE_FONT} text-[22px]`}>{done} of {week.length} done</b>
            <div className="h-4 w-full overflow-hidden rounded-full border-2 border-ns-dark bg-[#f3ead6]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="This week's tasks">
              <div className="h-full rounded-full bg-[#e07a5f] transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className={E.small}>{done === week.length ? "All done this week. New tasks go up on Monday." : "A new list goes up every Monday. Tasks you skip don't pile up."}</span>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-4">
            <b className={`${TITLE_FONT} text-[20px]`}>Word chest</b>
            <span className={E.small}>{progress.wordsMet} words met · {wordsDue} ready to review.</span>
            <button type="button" className={kb("s", true, "self-start")} onClick={() => onAction("words")}>Open the chest</button>
          </div>
          <div className="flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fff4ef] px-4 py-4">
            <b className={`${TITLE_FONT} text-[20px]`}>Essay practice</b>
            <span className={E.small}>{essays.length ? `Feedback on ${essays.length} essay${essays.length === 1 ? "" : "s"}: ${FEEDBACK_WAIT}. Write another any time.` : "Write an essay and get AI feedback in about a minute."}</span>
            <button type="button" className={kb("g", true, "self-start")} onClick={() => onAction("english-essay:E6")}>Write an essay</button>
          </div>
        </div>
      </div>
    </div>
  );
}
