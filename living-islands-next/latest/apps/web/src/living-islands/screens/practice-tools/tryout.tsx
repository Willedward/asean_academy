"use client";

/* The monthly tryout (target "tryout"; Demo: "tryout:signup" | ":signed" | ":open" | ":waiting" | ":results" | ":missed").
 * Sign up, a countdown, the paper on the day, results the next evening, then "After your mock" for each part.
 * Your own marks only: no ranks, no percentiles, no odds. Rules: tryout-rules.ts, the paper: tryout-paper.ts. */
import { useMemo, useState } from "react";

import { today } from "../../lib/dates";
import type { ExtraProps } from "../../preview/extra/types";
import { trackLabel, useTrack } from "../../student-store";
import { afterMockStore } from "../after-mock/after-mock-store";
import { S, StudyPage } from "../after-mock/study-page";
import { cx, kb, useCompact } from "../learn-ui";
import { practiceToolsStore, usePracticeTools } from "./practice-tools-store";
import { asRun, markTest, type TestAnswer } from "./test-marking";
import { TestPlayer } from "./test-player";
import { AnswerList, ScoreHeader } from "./test-results";
import { sampleTryoutAnswers, tryoutPaper } from "./tryout-paper";
import { TRYOUTS, TRYOUT_MINUTES, countdownLine, currentTryout, dateLine, isPhase, lastStart, nextAfter, tryoutPhase, type Tryout, type TryoutPhase } from "./tryout-rules";
import { timeLabel } from "./messages-rules";

const hm = (d: Date) => timeLabel(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);

export function TryoutPage({ arg, onClose, onAction }: Pick<ExtraProps, "arg" | "onClose" | "onAction">) {
  const track = useTrack(), compact = useCompact(), s = usePracticeTools();
  const demo = isPhase(arg) ? arg : null;
  /* in the preview "now" is the sample date at 4 pm; a Demo state stands on the January tryout */
  const t0 = today(), now = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate(), 16);
  const t = demo ? TRYOUTS[0]! : currentTryout(now);
  const paper = useMemo(() => tryoutPaper(t.id, track), [t.id, track]);
  const [taking, setTaking] = useState(false), [justTook, setJustTook] = useState(false);
  const taken = s.taken[t.id];
  const phase: TryoutPhase = justTook ? (demo === "open" ? "waiting" : tryoutPhase(now, t, true, true)) : demo ?? tryoutPhase(now, t, s.signed.includes(t.id), !!taken);
  const answers: Record<string, TestAnswer> = useMemo(() => taken?.answers ?? sampleTryoutAnswers(paper), [taken, paper]);
  const items = paper.flatMap((p) => p.items);

  if (taking) return (
    <TestPlayer label={`${t.name}`} parts={paper.map((p) => ({ title: p.title, items: p.items }))} minutes={TRYOUT_MINUTES} onClose={() => setTaking(false)}
      onFinish={(a) => { practiceToolsStore.tookTryout(t.id, { answers: a, track }); setTaking(false); setJustTook(true); }} />
  );

  const next = nextAfter(t);
  const body = (() => {
    if (phase === "results") {
      const m = markTest(items, answers), sample = !taken;
      const open = (i: number) => {
        const p = paper[i]!, pm = markTest(p.items, answers);
        afterMockStore.finished(asRun(p.kind, `${t.name}: ${p.title}`, p.items, pm, sample));
        onAction(`after-mock:${p.kind}`);
      };
      return <>
        <ScoreHeader title={`Your ${t.name} marks`} got={m.got} max={m.max} line={<>{sample ? "A sample result, not yours. " : ""}These marks are only for you and your parent. We don't rank anyone.</>} />
        <section className={S.card} aria-label="By part">
          <h2 className={S.h2}>By part</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {paper.map((p, i) => {
              const pm = markTest(p.items, answers);
              return (
                <li key={p.kind} className={cx(S.row, "flex flex-wrap items-center gap-3")}>
                  <span className="flex min-w-0 flex-1 flex-col"><b className="text-[16px]">{p.title}</b><span className={S.small}>{pm.got} of {pm.max} marks</span></span>
                  <button type="button" className={kb(i ? "g" : "", true)} onClick={() => open(i)}>What to work on</button>
                </li>
              );
            })}
          </ul>
        </section>
        {next && <p className={S.text}>Next tryout: {dateLine(next.day)}. {s.signed.includes(next.id) ? "You're signed up." : <button type="button" className="min-h-11 cursor-pointer font-bold text-[#176f77] underline underline-offset-3" onClick={() => practiceToolsStore.signUp(next.id)}>Sign up for it</button>}</p>}
        <AnswerList items={items} answers={answers} />
      </>;
    }
    if (phase === "waiting") return (
      <section className={S.card} aria-label="Results">
        <h2 className={S.h2}>Done. Results on {dateLine(t.results)} at {hm(t.results)}</h2>
        <p className={S.text}>Everyone gets results at the same time, so nobody can pass answers on. We'll send you a message when they're ready.</p>
        <button type="button" className={kb("g", true, "self-start")} onClick={() => onAction("short-test")}>Build a short test meanwhile</button>
      </section>
    );
    if (phase === "open") return (
      <section className={S.card} aria-label="Take the tryout">
        <h2 className={S.h2}>The tryout is open today</h2>
        <p className={S.text}>Start any time before {hm(lastStart(t))}. Once you start, the clock runs for {TRYOUT_MINUTES} minutes. Find a quiet table and some paper for working.</p>
        <button type="button" className={kb("", false, "self-start")} onClick={() => setTaking(true)}>Start the tryout</button>
      </section>
    );
    if (phase === "missed") return (
      <section className={S.card} aria-label="Missed">
        <h2 className={S.h2}>The {t.name} has closed</h2>
        <p className={S.text}>{next ? `That's fine. The next one is ${dateLine(next.day)}.` : "That was the last one this season. Mocks and short tests are still there."}</p>
        {next && (s.signed.includes(next.id) ? <p className={S.small}>You're signed up for it.</p> : <button type="button" className={kb("", true, "self-start")} onClick={() => practiceToolsStore.signUp(next.id)}>Sign up for {next.name}</button>)}
      </section>
    );
    const signed = phase === "signed";
    return (
      <section className={S.card} aria-label={signed ? "Countdown" : "Sign up"}>
        <p className={S.small}>{dateLine(t.day)}</p>
        <p className="m-0 li-display text-[40px] leading-none text-[#0f3d40]">{countdownLine(now, t.day)}</p>
        <p className={S.text}>Open from {hm(t.opens)} to {hm(t.closes)}. Start any time before {hm(lastStart(t))}.</p>
        {signed ? <>
          <p className={S.text}>You're signed up. We'll send a reminder the day before.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={kb("", true)} onClick={() => onAction("short-test")}>Practise with a short test</button>
            <button type="button" className={kb("g", true)} onClick={() => practiceToolsStore.signUp(t.id, false)}>Cancel sign-up</button>
          </div>
        </> : <button type="button" className={kb("", false, "self-start")} onClick={() => practiceToolsStore.signUp(t.id)}>Sign up</button>}
      </section>
    );
  })();

  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Monthly tryout" onClose={onClose} at={phase}>
        <header className="flex flex-col gap-2">
          <h1 className={S.h1}>{phase === "results" ? t.name : "Monthly tryout"}</h1>
          {phase !== "results" && <p className={S.text}>On the first Sunday of January, February and March. Everyone on {trackLabel(track)} gets the same {TRYOUT_MINUTES}-minute paper. Your marks are just for you and your parent.</p>}
        </header>
        <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-[1fr_340px] items-start gap-5"}>
          <div className="flex min-w-0 flex-col gap-4">{body}</div>
          <div className="flex min-w-0 flex-col gap-4">
            <section className={S.card} aria-label="What is in it">
              <h2 className={S.h2}>What's in it</h2>
              <ul className="m-0 flex list-none flex-col p-0">{paper.map((p) => <li key={p.kind} className={S.row}><b className="text-[15px]">{p.title}</b><span className={cx(S.small, "block")}>{p.minutes} minutes · {p.items.length} {p.items.length === 1 ? "question" : "questions"}</span></li>)}</ul>
              <p className={S.small}>Taken from our mock papers. No hints and no tutor, like the real test.</p>
            </section>
            <Dates now={now} signed={s.signed} taken={Object.keys(s.taken)} />
          </div>
        </div>
      </StudyPage>
    </div>
  );
}

function Dates({ now, signed, taken }: { now: Date; signed: string[]; taken: string[] }) {
  const tag = (x: Tryout) => (taken.includes(x.id) ? "Taken" : now >= lastStart(x) ? "Closed" : signed.includes(x.id) ? "Signed up" : "");
  return (
    <section className={S.card} aria-label="Dates">
      <h2 className={S.h2}>Dates</h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {TRYOUTS.map((x) => <li key={x.id} className={cx(S.row, "flex items-center justify-between gap-2")}><span className="text-[15px] font-semibold">{dateLine(x.day)}</span>{tag(x) && <span className={tag(x) === "Closed" ? S.chip : S.ok}>{tag(x)}</span>}</li>)}
      </ul>
    </section>
  );
}
