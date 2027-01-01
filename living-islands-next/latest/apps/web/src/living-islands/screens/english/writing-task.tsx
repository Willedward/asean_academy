"use client";

// NEW (4 Dec 2026, English lesson rebuild): the student writes their own sentences inside a lesson.
// A box with a live word count, starters to tap, "Check my writing" (lib/writing-check.ts: length, the words the
// task needs, likely slips, capitals and full stops, each with a plain message), then a self-check list and model
// answers to compare with. Never marked: the lesson score counts only the marked questions.
import { useId } from "react";

import { kb, cx } from "../learn-ui";
import { useE } from "./english-ui";
import { applyWritingCheck, wordCount, type WritingState, type WritingTask } from "../../lib/writing-check";
import { playSfx } from "../../lib/sfx";

export interface WritingTaskViewProps { task: WritingTask; value: WritingState; onChange: (s: WritingState) => void; number?: number }

export function WritingTaskView({ task: t, value: s, onChange, number }: WritingTaskViewProps) {
  const E = useE();
  const uid = useId().replace(/:/g, "");
  const words = wordCount(s.text);
  const check = () => {
    const next = applyWritingCheck(t, s);
    playSfx(next.passed ? "right" : "wrong");
    onChange(next);
  };
  const addStarter = (st: string) => {
    const base = s.text.trimEnd();
    onChange({ ...s, text: (base ? `${base} ` : "") + st + " " });
    window.setTimeout(() => { const el = document.getElementById(`${uid}-box`) as HTMLTextAreaElement | null; if (el) { el.focus(); el.selectionStart = el.selectionEnd = el.value.length; } }, 0);
  };
  const tick = (i: number) => onChange({ ...s, ticks: s.ticks.includes(i) ? s.ticks.filter((x) => x !== i) : [...s.ticks, i] });
  const showModels = s.passed || s.peek;
  const hard = s.issues.some((i) => i.kind === "length" || i.kind === "need");

  return (
    <div className="flex flex-col gap-3">
      <div className={E.qhead}>
        {number !== undefined && <span className={E.pill(false)}>Question {number}</span>}
        <span className={E.pill()}>Your writing</span>
        <span className={E.small}>Not marked. Write it, check it, compare it.</span>
      </div>
      <div className={E.taskBox}><span className={E.eye}>Write</span><div id={`${uid}-p`}>{t.prompt}</div></div>
      {t.starters && t.starters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={E.small}>Tap to start with:</span>
          {t.starters.map((st) => (
            <button key={st} type="button" onClick={() => addStarter(st)}
              className="min-h-[40px] cursor-pointer rounded-full border-2 border-[#e8dcc3] bg-white px-3 py-1 text-[14px] font-extrabold text-[#0f3d40] hover:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">{st} …</button>
          ))}
        </div>
      )}
      <textarea id={`${uid}-box`} aria-labelledby={`${uid}-p`} aria-describedby={`${uid}-count`} rows={5} maxLength={1500} spellCheck={false} autoComplete="off"
        className={cx("w-full resize-y rounded-[16px] border-2 border-b-4 bg-white px-3.5 py-2.5 text-[17px] leading-[1.55] text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]",
          s.passed ? "border-[#1f9d6b]" : s.tries > 0 && s.issues.length ? "border-[#e0a090]" : "border-[#e8dcc3]")}
        placeholder="Type here" value={s.text} onChange={(e) => onChange({ ...s, text: e.target.value })} />
      <div className={E.arow}>
        <span id={`${uid}-count`} className={E.small} aria-live="polite">{words} word{words === 1 ? "" : "s"}{words < t.min_words ? ` (aim for ${t.min_words} or more)` : ""}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          {!showModels && s.tries > 0 && <button type="button" className={E.hintBtn} onClick={() => { playSfx("showMe"); onChange({ ...s, peek: true }); }}>Show me an example</button>}
          <button type="button" className={kb("", true)} disabled={words === 0} onClick={check}>{s.tries === 0 ? "Check my writing" : "Check again"}</button>
        </span>
      </div>

      {s.tries > 0 && (
        <div className={E.fb(s.passed && s.issues.length === 0)} role="status">
          {s.issues.length === 0
            ? <span className={`${E.fbHead} text-[#17796f]`}>That does the job. Now check it yourself below.</span>
            : <>
                <span className={`${E.fbHead} ${s.passed ? "text-[#17796f]" : "text-[#9a3a24]"}`}>{s.passed ? "You can go on. Read these notes once more first." : hard ? "Almost. Fix this, then check again." : "Look at these, fix what you agree with, then check again."}</span>
                <ul className="m-0 flex list-disc flex-col gap-1 pl-5">{s.issues.slice(0, 3).map((i, k) => <li key={k}>{i.message}</li>)}</ul>
                {s.issues.length > 3 && <p className={E.small}>Fix these first. I will look again when you check.</p>}
              </>}
        </div>
      )}

      {s.passed && (
        <fieldset className="m-0 flex flex-col gap-1.5 rounded-[16px] border-2 border-[#a9dcd6] bg-[#eefaf8] px-3.5 py-2.5">
          <legend className={cx(E.eye, "px-1 text-[#11666e]")}>Check it yourself. Tick each one that is true.</legend>
          {t.checklist.map((c, i) => (
            <label key={i} className="flex min-h-[36px] cursor-pointer items-start gap-2.5 text-[15px] leading-[1.45]">
              <input type="checkbox" className="mt-1 h-[18px] w-[18px] flex-none accent-[#1b7f88]" checked={s.ticks.includes(i)} onChange={() => tick(i)} />
              <span>{c}</span>
            </label>
          ))}
          {s.ticks.length < t.checklist.length && <span className={E.small}>If one is not true yet, change your writing first.</span>}
        </fieldset>
      )}

      {showModels && (
        <div className="flex flex-col gap-2 rounded-[16px] border-2 border-[#b9d8f2] bg-[#eef6fd] px-3.5 py-2.5">
          <span className={cx(E.eye, "text-[#1f5f99]")}>{t.models.length > 1 ? "Good answers to compare with" : "A good answer to compare with"}</span>
          {t.models.map((m, i) => <p key={i} className="m-0 rounded-[10px] bg-white px-3 py-2 text-[15px] leading-[1.5]">{m}</p>)}
          {t.model_note && <p className={E.small}>{t.model_note}</p>}
        </div>
      )}
    </div>
  );
}
