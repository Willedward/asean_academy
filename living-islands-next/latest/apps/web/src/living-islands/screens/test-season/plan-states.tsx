"use client";

/* The plan's missing states (22 Dec section 5, Plan row):
 *   missed  3 to 6 days missed: re-plan, sharing the missed lessons over the next weeks (no catching up in one day)
 *   passed  the test date has passed: the plan has ended, so ask what happened instead of showing an old countdown
 * Longer gaps (7 days or more) get the welcome back screen (welcome-back.tsx). */
import { useState } from "react";

import { MOE } from "../application/application-rules";
import { StudentShell } from "../live-hour/student-shell";
import { kb } from "../pages/me/ui";
import { lessonsText, longDay, missedDays, planWeeks } from "./test-season-rules";
import { BODY, Card, Cols, FOCUS, SMALL } from "./ts-ui";

export type PlanStateView = "missed" | "passed";
export const isPlanStateView = (x?: string): x is PlanStateView => x === "missed" || x === "passed";

/** "Today" and the last study day. // NEW: sample until the API has it */
const SAMPLE = { today: "2027-01-14", last: "2027-01-10", remaining: 44, perDay: 1 } as const;

export function PlanStates({ view, onBack, onAction }: { view: PlanStateView; onBack: () => void; onAction: (t: string) => string | void }) {
  return view === "missed" ? <Missed onBack={onBack} onAction={onAction} /> : <Passed onBack={onBack} onAction={onAction} />;
}

function Missed({ onBack, onAction }: { onBack: () => void; onAction: (t: string) => string | void }) {
  const [done, setDone] = useState(false);
  const missed = missedDays(SAMPLE.today, SAMPLE.last), owed = missed * SAMPLE.perDay;
  const before = planWeeks({ today: SAMPLE.today, exams: [], remaining: SAMPLE.remaining - owed }).slice(0, 4);
  const after = planWeeks({ today: SAMPLE.today, exams: [], remaining: SAMPLE.remaining }).slice(0, 4);
  const rest = owed - after.reduce((s, w, i) => s + w.lessons - before[i]!.lessons, 0);
  return (
    <StudentShell title={done ? "Your plan is updated" : `You missed ${missed} days. Let's re-plan`} backLabel="Back to your plan" onBack={onBack} pageKey={done ? "missed-done" : "missed"}
      intro={done ? "Same lessons, spread out. Today is a normal day again." : "That happens. No need to catch up in one day. The lessons you missed go into the next few weeks instead."}>
      <Cols wide>
        <Card title="Next 4 weeks" label="Next 4 weeks">
          <table className="w-full border-collapse text-left text-[15px] text-ns-ink">
            <thead><tr className={SMALL}><th scope="col" className="pb-2 font-bold">Week</th><th scope="col" className="pb-2 text-right font-bold">Before</th><th scope="col" className="pb-2 text-right font-bold">New plan</th></tr></thead>
            <tbody>
              {after.map((w, i) => {
                const b = before[i]!.lessons, more = w.lessons - b;
                return (
                  <tr key={w.monday} className="border-t border-[#efece4]">
                    <th scope="row" className="py-2.5 font-semibold">{w.label}</th>
                    <td className="py-2.5 text-right tabular-nums">{lessonsText(b)}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">{lessonsText(w.lessons)}{more > 0 && <span className="ml-1 text-[13px] text-[#17796f]">(+{more})</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className={SMALL}>{rest > 0 ? `The other ${rest} go into the weeks after. ` : ""}Your last two weeks stay for review.</p>
        </Card>
        <div className="flex flex-col gap-5">
          <Card tone="sea">
            <p className={BODY}>Review and Today's 5 stay the same. Only new lessons move, one extra in some weeks.</p>
          </Card>
          {done ? (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={kb("p")} onClick={() => onAction("plan")}>See this week</button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={kb("p")} onClick={() => setDone(true)}>Spread them out</button>
              <button type="button" className={kb("g")} onClick={() => onAction("plan")}>Pick new study days</button>
            </div>
          )}
          <p className={SMALL}>Away for a week or more? You'll get a lighter week first instead.</p>
        </div>
      </Cols>
    </StudentShell>
  );
}

type Answer = "sat" | "moved" | "next-year";

function Passed({ onBack, onAction }: { onBack: () => void; onAction: (t: string) => string | void }) {
  const [a, setA] = useState<Answer | null>(null);
  const opts: [Answer, string, string][] = [
    ["sat", "I sat the test", "See what happens next while you wait"],
    ["moved", "My test date changed", "Pick the new month and the plan counts to it"],
    ["next-year", "I'm aiming for next year", "Keep learning at your own pace"],
  ];
  return (
    <StudentShell title="Your test date has passed" backLabel="Back to the map" onBack={onBack} pageKey="passed"
      intro={`Your plan counted to ${longDay(MOE.test1)}. That day is over, so the plan has stopped. What happened?`}>
      <Cols wide>
        <Card title="Pick one" label="What happened">
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="What happened">
            {opts.map(([k, t, s]) => (
              <button key={k} type="button" role="radio" aria-checked={a === k} onClick={() => setA(k)}
                className={`flex min-h-14 cursor-pointer flex-col items-start justify-center rounded-[12px] border px-4 py-2.5 text-left text-ns-ink ${FOCUS} ${a === k ? "border-[#1b7f88] bg-[#e6f0ef] shadow-[inset_0_0_0_1px_#1b7f88]" : "border-[#e4e1d8] bg-white hover:border-[#c9c4b5]"}`}>
                <b className="text-[16px] font-semibold">{t}</b><span className={SMALL}>{s}</span>
              </button>
            ))}
          </div>
        </Card>
        <div className="flex flex-col gap-5">
          {a === null && <Card tone="sea"><p className={BODY}>Your lessons, streak and words are all kept. Nothing is lost.</p></Card>}
          {a === "sat" && <Card title="Well done for getting there" tone="sea"><p className={BODY}>The plan is off now, and so are reminders.</p><button type="button" className={`${kb("p")} self-start`} onClick={() => onAction("season-after")}>What happens next</button></Card>}
          {a === "moved" && <Card title="Set the new month" tone="sea"><p className={BODY}>Pick it in plan set-up. Your plan counts to the new day, with the last two weeks for review.</p><button type="button" className={`${kb("p")} self-start`} onClick={() => onAction("plan")}>Change my test month</button></Card>}
          {a === "next-year" && <Card title="Good plan" tone="sea"><p className={BODY}>The map stays open. Learn at your own pace, with no countdown. When next year's dates are out, set them in your plan.</p><button type="button" className={`${kb("p")} self-start`} onClick={() => onAction("map")}>Back to the map</button></Card>}
        </div>
      </Cols>
    </StudentShell>
  );
}
