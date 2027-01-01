"use client";

/* "After your mock" (targets "after-mock:maths", ":english", ":gat"): the 3 topics that cost the most marks, a practice set
 * made from the mistakes, and the days it could go in. Opened from a mock's results it uses that result; opened on its own
 * it shows a made-up one and says so. Rules: after-mock-rules.ts. The mock's own format, timing and marking are unchanged. */
import { useMemo, useState, type ReactNode } from "react";

import { ISLANDS } from "../../course";
import { drillCount, lessonOfFamily } from "../../lib/gat-curriculum";
import { ENGLISH_MODULES } from "../../lib/english-course";
import { today } from "../../lib/dates";
import { useStudentSelector } from "../../student-store";
import type { ExtraProps } from "../../preview/extra/types";
import { DEFAULT_DAYS, DAY_FULL, MONTHS } from "../pages/plan/plan-rules";
import { cx, kb, useCompact } from "../learn-ui";
import { ReviewSession } from "../review/review-session";
import { englishSet, isSubject, marksLost, mathsSet, missLine, runScore, sameWeek, studyDays, topicsLost, type MockSubject, type TopicLoss } from "./after-mock-rules";
import { ENGLISH_ALL, MATHS_BANK, afterMockStore, sampleRun, useAfterMock } from "./after-mock-store";
import { EnglishSet } from "./english-set";
import { S, StudyPage } from "./study-page";

const NAME: Record<MockSubject, string> = { maths: "maths", english: "English", gat: "GAT" };
const dayName = (d: Date) => `${DAY_FULL[(d.getDay() + 6) % 7]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Where a topic is taught, as a button target. */
function lessonFor(s: MockSubject, t: TopicLoss): [string, string] | null {
  if (s === "maths") { const i = ISLANDS.find((x) => `${x.level}:${x.code}` === t.id); return i ? [`Go over ${i.title}`, `island:${i.key}`] : null; }
  if (s === "gat") { const l = lessonOfFamily(t.id); return l.families.includes(t.id) ? [`Read the lesson: ${l.name}`, `gat-lesson:${l.id}`] : null; }
  const codes = t.items.flatMap((x) => ENGLISH_ALL.find((q) => q.stable_key === x.key)?.outcome_code ?? []);
  const m = ENGLISH_MODULES.find((x) => x.lessons.some((l) => codes.includes(l.outcome_code)));
  return m ? [`Practise: ${m.title}`, `english-practice:${m.module_code}`] : null;
}

export function AfterMock({ arg, stage, onClose, onAction }: ExtraProps) {
  const subject: MockSubject = isSubject(arg) ? arg : "maths";
  const s = useAfterMock(), compact = useCompact(), saved = useStudentSelector((x) => x.plan);
  const run = useMemo(() => s.runs[subject] ?? sampleRun(subject), [s.runs, subject]);
  const [doing, setDoing] = useState(false), [did, setDid] = useState(false);
  const top = useMemo(() => topicsLost(run.items).slice(0, 3), [run]);
  const maths = useMemo(() => (subject === "maths" ? mathsSet(run, MATHS_BANK) : []), [run, subject]);
  const english = useMemo(() => (subject === "english" ? englishSet(run, ENGLISH_ALL) : []), [run, subject]);
  const score = runScore(run), lost = score.max - score.got, three = top.reduce((a, t) => a + t.lost, 0);

  if (doing && maths.length) return <ReviewSession mode="mixed" set={{ title: "From your maths mock", items: maths }} stage={stage} xp={0} onClose={() => setDoing(false)} onFinish={() => { setDid(true); setDoing(false); }} />;
  if (doing && english.length) return <EnglishSet items={english} onClose={() => setDoing(false)} onDone={() => { setDid(true); setDoing(false); }} />;

  if (!top.length) return (
    <StudyPage label={`After your ${NAME[subject]} mock`} onClose={onClose}>
      <header className="flex flex-col gap-2"><h1 className={S.h1}>You lost no marks</h1><p className={S.text}>There is nothing to fix from this paper. Try a new one in a week or two.</p></header>
      <button type="button" className={kb("", true, "self-start")} onClick={onClose}>Done</button>
    </StudyPage>
  );

  const parts = english.reduce((a, x) => a + x.q.parts.length, 0), marks = maths.reduce((a, x) => a + x.q.marks, 0), again = english.filter((x) => x.again).length;
  const set: { title: string; line: string; mins: number; start: ReactNode } = subject === "gat"
    ? { title: "New puzzles of the kinds you missed", line: "Each button starts one kind, with hints and the reason after every puzzle.", mins: 8,
        start: <div className="flex flex-col gap-2">{top.map((t, i) => <button key={t.id} type="button" className={kb(i ? "g" : "", true, "w-full")} onClick={() => onAction(`gat-drill:${t.id}`)}>{t.name} · {drillCount(t.id)} puzzles</button>)}</div> }
    : { title: "A practice set from your mistakes",
        line: subject === "maths" ? `${maths.length} new questions on the topics you lost marks on. Hints are open, and you see the working.`
          : `${english.length} questions with ${parts} answers, on the kinds you lost marks on.${again ? ` ${again === 1 ? "One is" : `${again} are`} from the mock, because we have no new one of that kind left.` : ""}`,
        mins: subject === "maths" ? Math.round((marks * 1.5) / 5) * 5 : Math.max(5, Math.round((parts * 1.2) / 5) * 5),
        start: <button type="button" className={kb("", false, "self-start")} onClick={() => setDoing(true)}>{did ? "Do it again" : "Start the set"}</button> };

  const days = studyDays(saved?.days ?? DEFAULT_DAYS[5], today(), 3), l1 = lessonFor(subject, top[0]!), l2 = top[1] ? lessonFor(subject, top[1]) : null;
  const setStep: [string, string] = subject === "gat" ? [`${top[0]!.name}, ${drillCount(top[0]!.id)} puzzles`, `gat-drill:${top[0]!.id}`] : [`The practice set from this mock, about ${set.mins} minutes`, ""];
  const steps = [setStep, l1, l2 && l2[1] !== l1?.[1] ? l2 : null].flatMap((x) => (x ? [x] : [])).slice(0, days.length);
  const inWeek = steps.filter((_, i) => sameWeek(days[i]!, today())).length, planned = !!s.planned[subject];

  return (
    <StudyPage label={`After your ${NAME[subject]} mock`} onClose={onClose}>
      <header className="flex flex-col gap-2">
        <h1 className={S.h1}>{top.length === 1 ? "One topic cost you all the marks" : `${top.length === 2 ? "Two" : "Three"} topics cost you ${three} of the ${lost} marks you lost`}</h1>
        <p className={S.text}>{run.title}: {score.got} of {score.max} marks. Work on these first, because they give you the most marks back.</p>
        {run.sample && <p className={S.small}>Demo: these are made-up answers on the real paper.</p>}
      </header>

      <ol className={cx("m-0 grid list-none p-0", compact ? "gap-3" : "grid-cols-3 gap-5")} aria-label="The topics that cost the most">
        {top.map((t, i) => (
          <li key={t.id} className={S.card}>
            <h2 className={S.h2}><span className="text-[#4e6667]">{i + 1}. </span>{t.name.replace(/Level (\d)/, "Level\u00a0$1")}</h2>
            <b className="text-[24px] font-extrabold leading-none tabular-nums text-[#9a3a24]">{marksLost(t.lost)}</b>
            <span className="h-2 overflow-hidden rounded-full bg-[#f3d5cb]" aria-hidden><i className="block h-full rounded-full bg-[#17796f]" style={{ width: `${((t.max - t.lost) / t.max) * 100}%` }} /></span>
            <p className={S.small}>You got {t.max - t.lost} of {t.max}. {missLine(t)}: question{t.items.length === 1 ? "" : "s"} {t.items.slice(0, 8).map((x) => x.n).join(", ")}{t.items.length > 8 ? ` and ${t.items.length - 8} more` : ""}.</p>
          </li>
        ))}
      </ol>

      <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-2 items-start gap-5"}>
        <section className={S.card} aria-label="Practice set">
          <div className="flex items-start justify-between gap-3"><h2 className={S.h2}>{set.title}</h2>{did ? <span className={S.ok}>Done</span> : <span className={S.chip}>About {set.mins} min{subject === "gat" ? " each" : ""}</span>}</div>
          <p className={S.text}>{set.line}</p>
          {set.start}
        </section>

        <section className={S.card} aria-label="Your plan">
          <div className="flex items-start justify-between gap-3"><h2 className={S.h2}>{inWeek === steps.length ? "Put it in your week" : "Put it in your next study days"}</h2>{planned && <span className={S.ok}>Added</span>}</div>
          <p className={S.text}>Your lessons stay where they are. {steps.length === 1 ? "This goes" : "These go"} on top, one a day.</p>
          <ol className="m-0 flex list-none flex-col p-0">
            {steps.map(([label, target], i) => (
              <li key={label} className={cx(S.row, "flex items-center gap-3")}>
                <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium text-[#4e6667]">{dayName(days[i]!)}</span><b className="block text-[16px] font-bold leading-[1.35]">{label}</b></span>
                {target && <button type="button" className={kb("g", true)} aria-label={`Open: ${label}`} onClick={() => onAction(target)}>Open</button>}
              </li>
            ))}
          </ol>
          <button type="button" className={kb("g", true, "self-start")} aria-pressed={planned} onClick={() => afterMockStore.plan(subject, !planned)}>{planned ? "Take them out" : `Add ${steps.length === 1 ? "it" : `these ${steps.length}`}`}</button>
          <p className={S.small}>{planned ? "Demo: the Plan page doesn't show these yet." : "Nothing changes in your plan unless you add them."}</p>
        </section>
      </div>

      <button type="button" className="min-h-11 cursor-pointer self-start text-[15px] font-bold text-[#176f77] underline underline-offset-3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]" onClick={() => onAction("mistakes")}>See why you miss questions</button>
    </StudyPage>
  );
}
