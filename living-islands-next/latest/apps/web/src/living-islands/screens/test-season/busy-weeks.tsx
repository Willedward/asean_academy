"use client";

/* Plan set-up, step 5: busy weeks (missing screens 6 Dec row 2, 22 Dec row 4), and the plan's weeks to the test with
 * the lighter last two weeks (22 Dec row 4).
 *   step  the child picks their school exam weeks; Ramadan, Eid, TKA week and the test days are already in
 *   weeks every week to the test: how light it is, new lessons, minutes a day, and why
 * The plan gets lighter in a busy week, never stopped. Rules in test-season-rules.ts. */
import { useMemo, useState } from "react";

import { today } from "../../lib/dates";
import { isoDay } from "../application/application-rules";
import { StudentShell } from "../live-hour/student-shell";
import { kb, pbadge } from "../pages/me/ui";
import { BUSY, EXAM_LOAD, lessonsText, LAST_WEEKS_LOAD, planWeeks, shortDay, weekNote, type PlanWeekRow } from "./test-season-rules";
import { APPROX, BODY, Card, Cols, FOCUS, LoadBar, SMALL } from "./ts-ui";

/** Lessons and checkpoints still to do. // NEW: sample until the API has it (plan-rules planPace().rem) */
const SAMPLE_REMAINING = 58;
/** Minutes on a normal study day. // NEW: sample until the API has it */
const SAMPLE_DAY_MINUTES = 35;

export type BusyView = "step" | "weeks";
export const isBusyView = (x?: string): x is BusyView => x === "step" || x === "weeks";

const pct = (x: number) => Math.round(x * 100) + "%";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function BusyWeeks({ view: view0, onBack, onAction }: { view: BusyView; onBack: () => void; onAction: (t: string) => string | void }) {
  const [view, setView] = useState<BusyView>(view0);
  /* sample: one exam week in December so the weeks view shows it */
  const [exams, setExams] = useState<string[]>(view0 === "weeks" ? ["2026-12-07"] : []);
  const now = isoDay(today());
  const weeks = useMemo(() => planWeeks({ today: now, exams, remaining: SAMPLE_REMAINING, dayMinutes: SAMPLE_DAY_MINUTES }), [now, exams]);
  const pickable = weeks.filter((w) => w.kind === "learn");
  const toggle = (m: string) => setExams((x) => (x.includes(m) ? x.filter((v) => v !== m) : [...x, m].sort()));

  if (view === "step") return (
    <StudentShell title="Busy weeks" backLabel="Back to your plan" onBack={onBack} pageKey="step"
      intro="Some weeks are busy. Tell us which, and the plan gets lighter in those weeks. It never stops, so you keep your rhythm.">
      <Cols wide>
        <Card title="Your school exams" label="Your school exams">
          <p className={BODY}>Tap the weeks of your school exams. Check your school calendar if you're not sure. You can change this later.</p>
          <ByMonth weeks={pickable} picked={exams} onToggle={toggle} />
          <p className={SMALL} role="status">{exams.length ? `${exams.length} exam ${exams.length === 1 ? "week" : "weeks"} picked. Those weeks keep about ${pct(EXAM_LOAD)} of a normal week.` : "No exam weeks picked yet. That's fine too."}</p>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="Already in your plan" label="Already in your plan">
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {BUSY.map((b) => (
                <li key={b.kind} className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2"><b className="text-[16px] font-semibold text-ns-ink">{b.name}</b>{b.approx ? <span className={APPROX}>Dates approximate</span> : <span className={pbadge("soft")}>MOE, tentative</span>}</span>
                  <span className={SMALL}>{b.from === b.to ? shortDay(b.from) : `${shortDay(b.from)} to ${shortDay(b.to)}`} 2027. {b.note}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="The last two weeks" tone="sea">
            <p className={BODY}>No new lessons. Just Review, mixed practice and rest, so you arrive fresh. Two weeks out keeps {pct(LAST_WEEKS_LOAD[0])} of a normal week, the week before keeps {pct(LAST_WEEKS_LOAD[1])}.</p>
          </Card>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" className={kb("p")} onClick={() => setView("weeks")}>Make my plan</button>
            <button type="button" className={kb("g")} onClick={onBack}>Skip for now</button>
          </div>
        </div>
      </Cols>
    </StudentShell>
  );

  const learn = weeks.filter((w) => w.kind === "learn"), lighter = learn.filter((w) => w.load < 1).length;
  return (
    <StudentShell title="Your weeks to the test" backLabel="Back to your plan" onBack={onBack} pageKey="weeks"
      intro={`${SAMPLE_REMAINING} lessons and checkpoints to go. ${lighter} busy ${lighter === 1 ? "week is" : "weeks are"} lighter, and the normal weeks carry a little more.`}>
      <Cols wide>
        <Card title="Week by week" label="Week by week">
          <ol className="m-0 flex list-none flex-col p-0">
            {weeks.map((w) => <WeekRow key={w.monday} w={w} />)}
          </ol>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title="How it bends" tone="sea">
            <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[16px] leading-[1.5] text-ns-ink marker:text-[#1b7f88]">
              <li>A busy week keeps Today's 5 and Review. Only new lessons move.</li>
              <li>Lessons from busy weeks go to the normal weeks around them.</li>
              <li>The plan still checks every Monday, and sooner if you miss a few days.</li>
            </ul>
          </Card>
          <Card title="Dates we're not sure of">
            <p className={BODY}>Ramadan, Eid and TKA week are approximate. When the real dates are out, the plan moves by itself.</p>
          </Card>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" className={kb("g")} onClick={() => setView("step")}>Change busy weeks</button>
            <button type="button" className={kb("s")} onClick={() => onAction("plan")}>Back to this week</button>
          </div>
        </div>
      </Cols>
    </StudentShell>
  );
}

function ByMonth({ weeks, picked, onToggle }: { weeks: PlanWeekRow[]; picked: string[]; onToggle: (m: string) => void }) {
  const groups: [string, PlanWeekRow[]][] = [];
  for (const w of weeks) {
    const k = MONTHS[+w.monday.slice(5, 7) - 1]! + " " + w.monday.slice(0, 4);
    const g = groups[groups.length - 1];
    if (g && g[0] === k) g[1].push(w); else groups.push([k, [w]]);
  }
  return (
    <div className="flex flex-col gap-3">
      {groups.map(([k, ws]) => (
        <fieldset key={k} className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className={`${SMALL} mb-1 p-0 font-bold`}>{k}</legend>
          <div className="flex flex-wrap gap-2">
            {ws.map((w) => {
              const on = picked.includes(w.monday);
              return <button key={w.monday} type="button" aria-pressed={on} onClick={() => onToggle(w.monday)}
                className={`min-h-11 cursor-pointer rounded-[12px] border px-3 text-[15px] font-semibold text-ns-ink ${FOCUS} ${on ? "border-[#1b7f88] bg-[#e6f0ef] shadow-[inset_0_0_0_1px_#1b7f88]" : "border-[#e4e1d8] bg-white hover:border-[#c9c4b5]"}`}>{w.label}</button>;
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function WeekRow({ w }: { w: PlanWeekRow }) {
  const tag = w.kind === "test" ? "Test week" : w.kind === "review" ? "Review" : w.load < 1 ? "Lighter" : null;
  return (
    <li className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 border-t border-[#efece4] py-2.5 first:border-t-0 first:pt-0 ${w.kind !== "learn" ? "rounded-[10px] bg-[#f6f4ee] px-3 first:pt-2.5" : ""}`}>
      <span className="flex flex-wrap items-center gap-2"><b className="text-[15px] font-semibold text-ns-ink">{w.label}</b>{tag && <span className={pbadge(w.kind === "learn" ? "warn" : "ok")}>{tag}</span>}{w.approx && <span className={APPROX}>Dates approximate</span>}</span>
      <span className="text-right text-[14px] font-semibold tabular-nums text-ns-ink">{w.lessons ? `${lessonsText(w.lessons)} · ` : ""}{w.minutes} min a day</span>
      <span className="col-span-2"><LoadBar load={w.load} label={`${pct(w.load)} of a normal week`} /></span>
      {(w.load < 1 || w.kind !== "learn") && <span className={`${SMALL} col-span-2`}>{weekNote(w)}</span>}
    </li>
  );
}
