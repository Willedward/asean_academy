"use client";

/* The student home in the last days before the test (22 Dec row 4): "test is this week" and "test is tomorrow".
 * A calm checklist, one short thing to do today, and the test-day kit. No new lessons, no countdown alarm. */
import { HornbillPortrait } from "../../components/hornbills";
import type { Stage } from "../../art/hornbill-art";
import { useCompact } from "../../components/compact";
import { useFocusLook } from "../../lib/look";
import { MOE, daysBetween } from "../application/application-rules";
import { StudentShell } from "../live-hour/student-shell";
import { kb } from "../pages/me/ui";
import { TOMORROW_LIST, WEEK_LIST, longDay } from "./test-season-rules";
import { BODY, Card, Checklist, Cols, Line, Lines, SMALL } from "./ts-ui";

export type TestHomeView = "week" | "tomorrow";
export const isTestHomeView = (x?: string): x is TestHomeView => x === "week" || x === "tomorrow";

/** "Today" for each sample: Tuesday 30 March and Friday 2 April 2027. // NEW: today() from the server */
const SAMPLE_DAY: Record<TestHomeView, string> = { week: "2027-03-30", tomorrow: "2027-04-02" };

export function TestHome({ view, stage, onBack, onAction }: { view: TestHomeView; stage: Stage; onBack: () => void; onAction: (t: string) => string | void }) {
  const cc = useCompact(), bird = !useFocusLook();
  const left = daysBetween(SAMPLE_DAY[view], MOE.test1);
  const week = view === "week";
  return (
    <StudentShell title={week ? "Your test is this week" : "Your test is tomorrow"} backLabel="Back to the map" onBack={onBack} pageKey={view}
      intro={week ? `${longDay(MOE.test1)}, in ${left} days. The work is done. This week is for rest and short reviews.` : `${longDay(MOE.test1)}. You've practised for months. Tonight is for packing and sleep.`}>
      <Cols wide>
        <div className="flex flex-col gap-5">
          <Card title={week ? "This week" : "Tonight"} label={week ? "This week's checklist" : "Tonight's checklist"}>
            <Checklist items={week ? WEEK_LIST : TOMORROW_LIST} label={week ? "This week" : "Tonight"} />
          </Card>
          <Card title="Today" label="Today">
            {week ? (
              <Lines>
                <Line t="Review" s="5 questions you know · about 10 min" right={<button type="button" className={kb("p", "sm")} onClick={() => onAction("review")}>Start</button>} />
                <Line t="Today's 5" s="5 puzzles · about 5 min" right={<button type="button" className={kb("g", "sm")} onClick={() => onAction("gat-daily")}>Start</button>} />
              </Lines>
            ) : <p className={BODY}>Nothing to study today. If you want something to do, Today's 5 is there, and that's all.</p>}
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card tone="sea">
            <div className={`flex ${cc ? "flex-col items-start" : "items-center"} gap-3`}>
              {bird && <HornbillPortrait stage={stage} size={64} mood="happy" />}
              <p className={BODY}>{week ? "Feeling nervous is normal. It means you care. Short reviews keep you sharp without tiring you." : "You don't need to know everything. Read each question slowly, and skip one if it's stuck. Come back later."}</p>
            </div>
          </Card>
          <Card title="The test-day kit">
            <p className={BODY}>What to bring, when to leave and the order of the day: maths, lunch, English, a break, then GAT. Read it with your family.</p>
            <button type="button" className={`${kb("s")} self-start`} onClick={() => onAction("test-day")}>Open the test-day kit</button>
          </Card>
          <p className={SMALL}>Test days are MOE's tentative dates for Indonesia: {longDay(MOE.test1)} and {longDay(MOE.test2)} 2027. Your email from MOE has your own day, place and time.</p>
        </div>
      </Cols>
    </StudentShell>
  );
}
