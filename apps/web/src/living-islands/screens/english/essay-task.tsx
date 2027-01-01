"use client";
/* ------------------------------------------------------------------------------------------------
 * Essay Writing island: somewhere to write inside the lesson (front end only, 1 Jan 2027).
 *   WriteTaskBox      the task as now, a writing box with a live word count, the checklist as tick boxes, and the
 *                     model behind "Show the model" (open once the student has written 20 words). Self-marked.
 *   CompositionCards  chapter 8's timed compositions: choose A or B, Start, write against a countdown, then tick
 *                     the self-review (the general lines and the block for the type chosen).
 * Work is kept in localStorage under the lesson key and task id ("4B", "main", "comp-1"); no server, no marking.
 * EssaySection renders a section's text exactly as before when it has no task (essay-task-text.ts).
 * Used by the preview lesson (english-lesson.tsx) and the live lesson (english-live.tsx), so it imports neither.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import type { LessonSectionType } from "../../lib/english-course";
import { cx, kb } from "../learn-ui";
import { E, TITLE_FONT } from "./english-ui";
import { wordCount } from "./essay-rules";
import { hasEssayTasks, parseEssayTasks, reviewBlockFor, type ChoiceKey, type Composition, type CompositionSet, type WriteTask } from "./essay-task-text";

/** Words needed before the model opens. */
export const MODEL_MIN_WORDS = 20;
export const SAVED_NOTE = "Saved on this device.";
export const essayTaskStorageKey = (lessonKey: string, taskId: string) => `ns.essay-task.v1:${lessonKey}:${taskId}`;

type RenderText = (content: string[]) => ReactNode;

/** State kept in localStorage (read after mount, so the server render and the first client render match). */
function useSaved<T extends object>(key: string, initial: T): [T, (f: (v: T) => T) => void] {
  const [value, setValue] = useState<T>(initial);
  const first = useRef(initial);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      setValue(raw ? { ...first.current, ...(JSON.parse(raw) as Partial<T>) } : first.current);
    } catch { /* private mode or bad JSON: start empty */ }
  }, [key]);
  const update = useCallback((f: (v: T) => T) => setValue((prev) => {
    const next = f(prev);
    try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode: lasts this visit */ }
    return next;
  }), [key]);
  return [value, update];
}

const BOX = "flex flex-col gap-3 rounded-[20px] border-2 border-[#efe4cc] bg-white px-4 py-4 sm:px-5";
const AREA = "w-full resize-y rounded-[16px] border-2 border-[#e8dcc3] bg-[#fffdf8] bg-[linear-gradient(transparent_31px,#dbe7ef_31px)] bg-[length:100%_32px] bg-local px-4 py-[6px] text-[17px] font-semibold leading-[32px] text-[#1d3a39] placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const TICK_ROW = "flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[12px] border-2 border-[#efe4cc] bg-[#fffaf0] px-3 py-2 text-[16px] leading-[1.45] has-[:checked]:border-[#a9dcd6] has-[:checked]:bg-[#eefaf8]";
const TICK = "mt-[3px] h-5 w-5 flex-none cursor-pointer accent-[#1b7f88] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

function Ticks({ lines, ticked, onTick, label }: { lines: string[]; ticked: (i: number, line: string) => boolean; onTick: (i: number, line: string, on: boolean) => void; label: string }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label={label}>
      {lines.map((line, i) => (
        <li key={i}>
          <label className={TICK_ROW}>
            <input type="checkbox" className={TICK} checked={ticked(i, line)} onChange={(e) => onTick(i, line, e.target.checked)} />
            <span>{line}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function WordLine({ words, id }: { words: number; id?: string }) {
  return <span id={id} className={cx(TITLE_FONT, "text-[18px] leading-none")}>{words} <span className="text-[14px]">{words === 1 ? "word" : "words"}</span></span>;
}

/* ---------- a write-then-check task ---------- */

interface TaskSave { text: string; ticks: boolean[]; shown: boolean }

export function WriteTaskBox({ lessonKey, task, renderText }: { lessonKey: string; task: WriteTask; renderText: RenderText }) {
  const [s, set] = useSaved<TaskSave>(essayTaskStorageKey(lessonKey, task.id), { text: "", ticks: [], shown: false });
  const uid = useId();
  const words = wordCount(s.text);
  const canShow = words >= MODEL_MIN_WORDS;
  const ticked = s.ticks.filter(Boolean).length;
  const heading = task.title ?? "Your writing";
  return (
    <section className={BOX} aria-labelledby={`${uid}-h`} data-essay-task={task.id}>
      <h3 id={`${uid}-h`} className={cx(TITLE_FONT, "m-0 text-[20px] leading-[1.2]")}>{task.title ? <><span className="text-[#8f3b23]">Fix this paragraph · </span>{task.title}</> : "Your turn to write"}</h3>
      {task.prompt.length > 0 && renderText(task.prompt)}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor={`${uid}-t`} className="text-[15px] font-black">Your version</label>
          <WordLine words={words} id={`${uid}-w`} />
        </div>
        <textarea id={`${uid}-t`} className={cx(AREA, "min-h-[200px]")} rows={7} value={s.text} aria-describedby={`${uid}-w ${uid}-saved`}
          placeholder="Write your paragraph here." onChange={(e) => { const text = e.target.value; set((v) => ({ ...v, text })); }} />
        <p id={`${uid}-saved`} className={E.small}>{SAVED_NOTE}</p>
      </div>
      {task.checks.length > 0 && (
        <div className="flex flex-col gap-2">
          <b className="text-[15px]">Check your version</b>
          {task.checkIntro && <p className={cx(E.small, "text-[14px]")}>{task.checkIntro}</p>}
          <Ticks label={`Checklist for ${heading}`} lines={task.checks} ticked={(i) => !!s.ticks[i]}
            onTick={(i, _l, on) => set((v) => { const ticks = [...v.ticks]; ticks[i] = on; return { ...v, ticks }; })} />
          <p className={E.small} aria-live="polite">{ticked} of {task.checks.length} ticked</p>
        </div>
      )}
      {task.after.length > 0 && renderText(task.after)}
      {task.model.length > 0 && (
        s.shown && canShow ? (
          <div className="flex flex-col gap-2.5 border-t-2 border-dashed border-[#f3ead6] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className={cx(TITLE_FONT, "text-[18px]")}>The model</b>
              <button type="button" className={kb("g", true)} onClick={() => set((v) => ({ ...v, shown: false }))}>Hide the model</button>
            </div>
            {renderText(task.model)}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-t-2 border-dashed border-[#f3ead6] pt-3">
            <button type="button" className={kb("", true)} disabled={!canShow} aria-describedby={canShow ? undefined : `${uid}-why`} onClick={() => set((v) => ({ ...v, shown: true }))}>Show the model</button>
            {!canShow && <span id={`${uid}-why`} className={E.small}>Write at least {MODEL_MIN_WORDS} words first ({words} so far), then compare.</span>}
          </div>
        )
      )}
    </section>
  );
}

/* ---------- chapter 8: timed compositions ---------- */

interface CompSave { choice: ChoiceKey | null; endsAt: number | null; left: number | null; text: string; done: boolean; ticks: Record<string, boolean> }
const EMPTY_COMP: CompSave = { choice: null, endsAt: null, left: null, text: "", done: false, ticks: {} };

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
/** What the screen reader hears: changes once a minute only. */
export const minuteNote = (sec: number) => (sec <= 0 ? "Time is up." : `${Math.ceil(sec / 60)} minute${Math.ceil(sec / 60) === 1 ? "" : "s"} left.`);

function CompositionCard({ lessonKey, comp, set: compSet }: { lessonKey: string; comp: Composition; set: CompositionSet }) {
  const [s, set] = useSaved<CompSave>(essayTaskStorageKey(lessonKey, comp.id), EMPTY_COMP);
  const uid = useId();
  const [now, setNow] = useState(() => Date.now());
  const running = s.endsAt !== null && !s.done;
  const left = s.done ? (s.left ?? 0) : s.endsAt === null ? comp.minutes * 60 : Math.max(0, Math.ceil((s.endsAt - now) / 1000));
  const timeUp = running && left <= 0;
  useEffect(() => {
    if (!running || timeUp) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running, timeUp]);

  const choice = comp.choices.find((c) => c.key === s.choice);
  const words = wordCount(s.text);
  const review = compSet.review;
  const block = choice ? reviewBlockFor(review, choice.type) : undefined;
  const title = <h3 id={`${uid}-h`} className={cx(TITLE_FONT, "m-0 text-[20px] leading-[1.2]")}>{`Composition ${comp.n}`}</h3>;

  if (s.endsAt === null) {
    return (
      <section className={BOX} aria-labelledby={`${uid}-h`} data-essay-task={comp.id}>
        <div className="flex flex-wrap items-center gap-2">{title}<span className={E.pill()}>{comp.minutes} minutes</span></div>
        <p className={E.instr}>{comp.heading}</p>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1.5 text-[15px] font-black">Choose one</legend>
          {comp.choices.map((c) => (
            <button key={c.key} type="button" className={E.opt(s.choice === c.key ? "sel" : "", false)} aria-pressed={s.choice === c.key} onClick={() => set((v) => ({ ...v, choice: c.key }))}>
              <span className={E.optKey(s.choice === c.key ? "sel" : "", false)}>{c.key}</span>
              <span className="flex flex-col gap-0.5 text-left"><span className={E.eye}>{c.type}</span><span className="text-[16px] leading-[1.45]">{c.text}</span></span>
            </button>
          ))}
        </fieldset>
        {comp.plan && <p className={E.small}>{comp.plan}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={kb("", true)} disabled={!choice} onClick={() => set((v) => ({ ...v, endsAt: Date.now() + comp.minutes * 60_000, left: null, done: false }))}>Start the {comp.minutes}-minute clock</button>
          {!choice && <span className={E.small}>Choose A or B first.</span>}
        </div>
        <p className={E.small}>{SAVED_NOTE}</p>
      </section>
    );
  }

  return (
    <section className={BOX} aria-labelledby={`${uid}-h`} data-essay-task={comp.id}>
      <div className="flex flex-wrap items-center gap-2">{title}{choice && <span className={E.pill(false)}>{choice.key} · {choice.type}</span>}</div>
      {choice && <div className={E.taskBox}>{choice.text}</div>}
      {comp.plan && <p className={E.small}>{comp.plan}</p>}
      <div className="sticky top-0 z-[2] -mx-1 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[14px] bg-[#fffaf0] px-3 py-2 shadow-[0_6px_10px_-8px_rgba(0,0,0,.25)]">
        <span role="timer" aria-label="Time left" className={cx(TITLE_FONT, "text-[26px] leading-none tabular-nums", timeUp ? "text-[#b5462d]" : left <= 300 && !s.done ? "text-[#8f3b23]" : "text-[#0f3d40]")}>{clock(left)}</span>
        <span className="sr-only" aria-live="polite">{s.done ? "" : minuteNote(left)}</span>
        <WordLine words={words} id={`${uid}-w`} />
        <span className={E.small}>{s.done ? "Finished. The clock has stopped." : timeUp ? "Time is up. Finish your sentence, then tap I've finished." : "about 300 words"}</span>
      </div>
      <label htmlFor={`${uid}-t`} className="text-[15px] font-black">Your composition</label>
      <textarea id={`${uid}-t`} className={cx(AREA, "min-h-[360px]")} rows={12} value={s.text} aria-describedby={`${uid}-w ${uid}-saved`}
        placeholder="Leave a blank line between paragraphs." onChange={(e) => { const text = e.target.value; set((v) => ({ ...v, text })); }} />
      <p id={`${uid}-saved`} className={E.small}>{SAVED_NOTE}</p>
      {!s.done ? (
        <div><button type="button" className={kb(timeUp ? "" : "g", true)} onClick={() => set((v) => ({ ...v, done: true, left }))}>I&rsquo;ve finished</button></div>
      ) : review && (
        <div className="flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pt-3">
          <b className={cx(TITLE_FONT, "text-[18px]")}>Self-review</b>
          {review.intro && <p className={E.small}>{review.intro.charAt(0).toUpperCase() + review.intro.slice(1)}</p>}
          {review.general.length > 0 && <Ticks label="For every composition" lines={review.general} ticked={(_i, l) => !!s.ticks[l]} onTick={(_i, l, on) => set((v) => ({ ...v, ticks: { ...v.ticks, [l]: on } }))} />}
          {block && <>
            <b className="mt-1 text-[15px]">{block.label}</b>
            <Ticks label={block.label} lines={block.lines} ticked={(_i, l) => !!s.ticks[l]} onTick={(_i, l, on) => set((v) => ({ ...v, ticks: { ...v.ticks, [l]: on } }))} />
          </>}
          {review.tip && <p className="m-0 rounded-[12px] border-2 border-[#f1d38c] bg-[#fff7df] px-3 py-2 text-[15px] leading-[1.45]"><b className="text-[#8a5d00]">Counting words by hand. </b>{review.tip}</p>}
          <div><button type="button" className={kb("g", true)} onClick={() => set(() => EMPTY_COMP)}>Start this composition again</button></div>
        </div>
      )}
    </section>
  );
}

export function CompositionCards({ lessonKey, set }: { lessonKey: string; set: CompositionSet }) {
  return <div className="flex flex-col gap-3">{set.comps.map((c) => <CompositionCard key={c.id} lessonKey={lessonKey} comp={c} set={set} />)}</div>;
}

/** A lesson section's text with its writing tasks; exactly renderText(content) when there are none. */
export function EssaySection({ lessonKey, content, section, renderText }: { lessonKey: string; content: string[]; section: LessonSectionType; renderText: RenderText }) {
  const pieces = parseEssayTasks(content, section);
  if (!hasEssayTasks(pieces)) return <>{renderText(content)}</>;
  return (
    <div className="flex flex-col gap-3">
      {pieces.map((p, i) => p.kind === "text" ? <div key={i} className="flex flex-col gap-2.5">{renderText(p.content)}</div>
        : p.kind === "task" ? <WriteTaskBox key={`${p.task.id}-${i}`} lessonKey={lessonKey} task={p.task} renderText={renderText} />
        : <CompositionCards key={i} lessonKey={lessonKey} set={p.set} />)}
    </div>
  );
}
