"use client";

/* The student home after the test (22 Dec row 4). The family side is screens/season/outcome.tsx; this one takes its
 * months and "meanwhile" ideas and says them to the child. Waiting is normal, nothing to buy, no odds, no ranks.
 * The plan has ended, so there are no deadlines and no streak pressure. */
import { MOE, daysBetween } from "../application/application-rules";
import { StudentShell } from "../live-hour/student-shell";
import { kb } from "../pages/me/ui";
import { SAMPLE_RECAP, hoursText, longDay } from "./test-season-rules";
import { BODY, Card, Cols, Line, Lines, SMALL, Stat } from "./ts-ui";

/** "Today": Monday 12 April 2027. // NEW: today() from the server */
const SAMPLE_DAY = "2027-04-12";

export function AfterTest({ onBack, onAction }: { onBack: () => void; onAction: (t: string) => string | void }) {
  const since = daysBetween(MOE.test2, SAMPLE_DAY), r = SAMPLE_RECAP;
  return (
    <StudentShell title={`You did it, ${r.name}`} backLabel="Back to the map" onBack={onBack} pageKey="after"
      intro={`The test was ${since} days ago. Now we wait for MOE. Waiting is part of it, and it can take a while.`}>
      <Cols wide>
        <div className="flex flex-col gap-5">
          <Card title="What happens next" label="What happens next">
            <Lines>
              <Line t="April" s="MOE may ask your family for a short form, your ID and your school results. Your family sends them." />
              <Line t="May" s="Some children are asked to an interview. The email comes at least a week before." />
              <Line t="June" s="Results come by email, a few at a time. A friend can hear first. That says nothing about you." />
            </Lines>
            <p className={SMALL}>These are MOE's tentative months for 2027. Your family checks the email once a day. You don't need to.</p>
          </Card>
          <Card title="Meanwhile" label="Meanwhile" tone="sea">
            <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[16px] leading-[1.5] text-ns-ink marker:text-[#1b7f88]">
              <li>Take a real break first. Your plan and reminders are off.</li>
              <li>Then one light thing a week, like a book in English or a chat about the news.</li>
              <li>If an interview email comes, a little speaking practice each day.</li>
            </ul>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card title="Your 4 months" label="Your 4 months">
            <div className="grid grid-cols-2 gap-2.5">
              <Stat n={r.lessons} t="lessons" />
              <Stat n={hoursText(r.minutes)} t="of practice" />
            </div>
            <button type="button" className={`${kb("p")} self-start`} onClick={() => onAction("season-recap:card")}>See your recap</button>
          </Card>
          <Card title="If you want something to do">
            <Lines>
              <Line t="Today's 5" s="Still here every day, just for fun" right={<button type="button" className={kb("g", "sm")} onClick={() => onAction("gat-daily")}>Open</button>} />
              <Line t="Interview practice" s="Only if an interview email comes" right={<button type="button" className={kb("g", "sm")} onClick={() => onAction("interview")}>Open</button>} />
            </Lines>
          </Card>
          <p className={BODY}>Whatever MOE says, what you learned stays with you. It counts for school and for other tests too.</p>
          <p className={SMALL}>Test days were {longDay(MOE.test1)} and {longDay(MOE.test2)}. Sample numbers in this preview.</p>
        </div>
      </Cols>
    </StudentShell>
  );
}
