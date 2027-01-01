"use client";

/* Welcome back after a long gap (22 Dec row 15): "You missed 9 days, here's a lighter week", and a streak repair.
 * The repair is earned, never bought: finish the lighter week's days within 7 days and the old streak comes back
 * (Duolingo sells its repair; we don't sell streaks, the same as freezes on the streak page). */
import { useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { useCompact } from "../../components/compact";
import { useFocusLook } from "../../lib/look";
import { StudentShell } from "../live-hour/student-shell";
import { kb, pbadge } from "../pages/me/ui";
import { comeback, shortDay } from "./test-season-rules";
import { BODY, Card, Cols, Line, Lines, SMALL } from "./ts-ui";

/** Last studied Sunday 3 January, back on Wednesday 13 January 2027, a 12-day streak before. // NEW: sample until the API has it */
const SAMPLE = { today: "2027-01-13", last: "2027-01-03", streak: 12, studyDays: 5 } as const;

export function WelcomeBack({ stage, onBack, onAction }: { stage: Stage; onBack: () => void; onAction: (t: string) => string | void }) {
  const cc = useCompact(), bird = !useFocusLook();
  const c = comeback(SAMPLE.today, SAMPLE.last, SAMPLE.streak, SAMPLE.studyDays);
  const [started, setStarted] = useState(false);
  /* the lighter week's days: today and then every other day */
  const days = Array.from({ length: c.days }, (_, i) => i * 2);
  const what = c.lessonsPerDay ? `Review and one lesson, about ${c.minutes} min` : `Review and Today's 5, about ${c.minutes} min`;
  return (
    <StudentShell title={`Welcome back. You missed ${c.missed} days`} backLabel="Back to the map" onBack={onBack} pageKey="back"
      intro="Good to see you. Here's a lighter week to find your rhythm again. Your full plan comes back after these 7 days.">
      <Cols wide>
        <div className="flex flex-col gap-5">
          <Card title="Your lighter week" label="Your lighter week">
            <Lines>
              {days.map((d, i) => (
                <Line key={d} t={i === 0 ? "Today" : `In ${d} days`} s={what}
                  right={i === 0 ? <button type="button" className={kb("p", "sm")} onClick={() => { setStarted(true); onAction("review"); }}>Start</button> : <span className={pbadge("soft")}>Later</span>} />
              ))}
            </Lines>
            <p className={SMALL}>{c.days} short days instead of {SAMPLE.studyDays}. Move them to any days that suit you.</p>
          </Card>
          <Card tone="sea">
            <div className={`flex ${cc ? "flex-col items-start" : "items-center"} gap-3`}>
              {bird && <HornbillPortrait stage={stage} size={64} mood="happy" />}
              <p className={BODY}>Nothing you learned is lost. Review starts with things you knew well, so the first day feels easy.</p>
            </div>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          {c.canRepair ? (
            <Card title="Bring your streak back" label="Streak repair">
              <p className={BODY}>You had a {SAMPLE.streak}-day streak. Study on {c.repairNeed} days by {shortDay(c.repairBy)} and it comes back, as if you never left.</p>
              <div className="flex items-center gap-2" role="img" aria-label={`${started ? 1 : 0} of ${c.repairNeed} days done`}>
                {Array.from({ length: c.repairNeed }, (_, i) => (
                  <span key={i} className={`grid size-11 place-items-center rounded-full border text-[14px] font-bold ${i < (started ? 1 : 0) ? "border-[#1b7f88] bg-[#1b7f88] text-white" : "border-[#d8d3c6] bg-white text-[#4e6667]"}`}>{i < (started ? 1 : 0) ? "✓" : i + 1}</span>
                ))}
              </div>
              <p className={SMALL}>{started ? `1 of ${c.repairNeed} done. Nice start.` : `0 of ${c.repairNeed} days done.`} Streaks can't be bought.</p>
            </Card>
          ) : (
            <Card title="A fresh streak">
              <p className={BODY}>Your streak starts again today. One short day is all it takes.</p>
            </Card>
          )}
          <Card title="After this week">
            <p className={BODY}>Your plan checks again and shares the lessons you missed over the weeks to the test. No catching up in one day.</p>
            <button type="button" className={`${kb("g")} self-start`} onClick={() => onAction("plan")}>See your plan</button>
          </Card>
          <p className={SMALL}>Your lighter week runs from {shortDay(SAMPLE.today)} to {shortDay(c.repairBy)}. Sample dates in this preview.</p>
        </div>
      </Cols>
    </StudentShell>
  );
}
