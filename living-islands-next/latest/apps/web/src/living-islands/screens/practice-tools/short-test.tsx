"use client";

/* "Build a short test" (targets "short-test", "short-test:maths" | ":english" | ":gat", "short-test:results" for a sample
 * result). Pick a part, 10, 20 or 30 minutes, the topics (weakest first) and "include ones I got wrong". The questions
 * all come from the existing bank (short-test-pools.ts); the rules are in short-test-rules.ts. */
import { useMemo, useState } from "react";

import type { ExtraProps } from "../../preview/extra/types";
import { useTrack } from "../../student-store";
import { useAfterMock } from "../after-mock/after-mock-store";
import { S, StudyPage } from "../after-mock/study-page";
import { cx, kb, useCompact } from "../learn-ui";
import { useMistakes } from "../review/mistake-store";
import { practiceToolsStore, usePracticeTools } from "./practice-tools-store";
import { answerFor } from "./sample-answers";
import { missesFor, poolFor, wrongFor } from "./short-test-pools";
import { MINUTE_CHOICES, PARTS, PART_KINDS, buildShortTest, isPartKind, rankTopics, suggestedTopics, testLine, type Minutes, type PartKind } from "./short-test-rules";
import { asTest, markTest, type TestAnswer, type TestItem } from "./test-marking";
import { TestPlayer } from "./test-player";
import { AnswerList, ScoreHeader } from "./test-results";
import { RadioDot, Tick, chipBox, optionBox } from "./choice-mark";

const SHOW = 8;

type View = { v: "build" } | { v: "test"; items: TestItem[]; minutes: number } | { v: "results"; items: TestItem[]; answers: Record<string, TestAnswer>; timeUp: boolean; sample: boolean };

export function ShortTest({ arg, onClose, onAction }: Pick<ExtraProps, "arg" | "onClose" | "onAction">) {
  const track = useTrack(), compact = useCompact(), taps = useMistakes(), mocks = useAfterMock(), tools = usePracticeTools();
  const [kind, setKind] = useState<PartKind>(isPartKind(arg) ? arg : "maths");
  const [minutes, setMinutes] = useState<Minutes>(20), [includeWrong, setIncludeWrong] = useState(true), [all, setAll] = useState(false);
  const [round, setRound] = useState(1);

  const pool = useMemo(() => poolFor(kind, track), [kind, track]);
  const run = mocks.runs[kind];
  const misses = useMemo(() => missesFor(kind, pool, [...taps.sample, ...taps.mine], run), [kind, pool, taps, run]);
  const ranked = useMemo(() => rankTopics(pool, misses), [pool, misses]);
  const wrong = useMemo(() => wrongFor(kind, track, run, tools.wrong[kind], tools.wrongGat), [kind, track, run, tools.wrong, tools.wrongGat]);
  const [picked, setPicked] = useState<Record<PartKind, string[] | undefined>>({ maths: undefined, english: undefined, gat: undefined });
  const topics = picked[kind] ?? suggestedTopics(ranked);
  const built = useMemo(() => buildShortTest({ kind, minutes, pool, wrong, includeWrong, topics, ranked, seed: round }), [kind, minutes, pool, wrong, includeWrong, topics, ranked, round]);

  const sampleItems = useMemo(() => (arg === "results" ? asTest("maths", buildShortTest({ kind: "maths", minutes: 20, pool: poolFor("maths", track), wrong: [], includeWrong: false, topics: [], ranked: rankTopics(poolFor("maths", track), new Map()), seed: 1 }).items) : []), [arg, track]);
  const [view, setView] = useState<View>(() => (arg === "results" ? { v: "results", items: sampleItems, answers: Object.fromEntries(sampleItems.map((t, i) => [t.key, answerFor(t, i % 3 !== 1)])), timeUp: false, sample: true } : { v: "build" }));

  const toggle = (id: string) => setPicked((o) => ({ ...o, [kind]: topics.includes(id) ? topics.filter((x) => x !== id) : [...topics, id] }));

  if (view.v === "test") return (
    <TestPlayer label={`Short test: ${PARTS[kind].name}`} parts={[{ title: PARTS[kind].name, items: view.items }]} minutes={view.minutes} onClose={() => setView({ v: "build" })}
      onFinish={(answers, timeUp) => {
        const m = markTest(view.items, answers);
        practiceToolsStore.finishedTest(kind, view.items.map((t) => t.key), m.wrongKeys, view.items.flatMap((t) => (t.kind === "gat" && m.wrongKeys.includes(t.key) ? [t.q] : [])));
        setView({ v: "results", items: view.items, answers, timeUp, sample: false });
      }} />
  );

  if (view.v === "results") {
    const m = markTest(view.items, view.answers), missed = m.wrongKeys.length;
    return (
      <div className="contents" data-ui="study" data-calm>
        <StudyPage label="Short test" onClose={onClose} at="results">
          <ScoreHeader title={view.timeUp ? "Time is up" : "Short test done"} got={m.got} max={m.max}
            line={<>{view.sample ? "A sample result, not yours. " : ""}{missed ? `You missed ${missed} of ${view.items.length}. They go first in your next short test when "include ones I got wrong" is ticked.` : "You got every question right. Try a longer test or a harder part next time."}</>} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={kb("", true)} onClick={() => { setRound((r) => r + 1); setView({ v: "build" }); }}>Build another</button>
            {missed > 0 && <button type="button" className={kb("g", true)} onClick={() => onAction("mistakes")}>Why I miss questions</button>}
            <button type="button" className={kb("g", true)} onClick={onClose}>Done</button>
          </div>
          <AnswerList items={view.items} answers={view.answers} />
        </StudyPage>
      </div>
    );
  }

  const wrongIn = wrong.filter((w) => topics.length === 0 || topics.includes(w.topic)).length;
  const shown = all ? ranked : ranked.slice(0, SHOW);
  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Build a short test" onClose={onClose}>
        <header className="flex flex-col gap-2">
          <h1 className={S.h1}>Build a short test</h1>
          <p className={S.text}>A full mock is long for a school night. Pick one part and the time you have. The questions come from our practice bank, not from your checkpoints.</p>
        </header>
        <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-[1fr_380px] items-start gap-5"}>
          <div className="flex min-w-0 flex-col gap-4">
            <section className={S.card} aria-labelledby="st-part">
              <h2 id="st-part" className={S.h2}>Which part?</h2>
              <div role="radiogroup" aria-labelledby="st-part" className="flex flex-col gap-2">
                {PART_KINDS.map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                    className={optionBox(kind === k)}>
                    <RadioDot on={kind === k} />
                    <span className="flex min-w-0 flex-col items-start"><b className="text-[16px]">{PARTS[k].name}</b><span className={S.small}>{PARTS[k].sub}</span></span>
                  </button>
                ))}
              </div>
            </section>
            <section className={S.card} aria-labelledby="st-topics">
              <h2 id="st-topics" className={S.h2}>Topics</h2>
              <p className={S.small}>{ranked.some((t) => t.misses) ? "The ones you missed most lately are first, and the top two are ticked. Tick none to mix every topic." : "Tick the topics you want, or none to mix every topic."}</p>
              <ul className="m-0 flex list-none flex-col p-0">
                {shown.map((t) => (
                  <li key={t.id} className={S.row}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3">
                      <input type="checkbox" className="size-5 flex-none accent-[#0f3d40]" checked={topics.includes(t.id)} onChange={() => toggle(t.id)} />
                      <span className="flex min-w-0 flex-1 flex-col"><b className="text-[15px]">{t.name}</b>{t.misses > 0 && <span className={S.small}>Missed {t.misses} lately</span>}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {ranked.length > SHOW && <button type="button" className="min-h-11 self-start cursor-pointer text-[14px] font-bold text-[#176f77] underline underline-offset-3" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${ranked.length} topics`}</button>}
            </section>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <section className={S.card} aria-labelledby="st-time">
              <h2 id="st-time" className={S.h2}>How long?</h2>
              <div role="radiogroup" aria-labelledby="st-time" className="flex gap-2">
                {MINUTE_CHOICES.map((m) => <button key={m} type="button" role="radio" aria-checked={minutes === m} className={chipBox(minutes === m)} onClick={() => setMinutes(m)}>{minutes === m && <Tick />}{m} min</button>)}
              </div>
              <label className={cx("flex min-h-11 items-start gap-3", wrongIn ? "cursor-pointer" : "cursor-not-allowed")}>
                <input type="checkbox" className="mt-1 size-5 flex-none accent-[#0f3d40] disabled:opacity-50" checked={includeWrong && wrongIn > 0} disabled={!wrongIn} onChange={(e) => setIncludeWrong(e.target.checked)} />
                <span className="flex flex-col"><b className={cx("text-[15px]", !wrongIn && "text-[#4e6667]")}>Include ones I got wrong</b><span className={S.small}>{wrongIn ? `${wrongIn} from your last mock and short tests. They take up to half the time.` : "None yet in these topics. Finish a mock or a short test first."}</span></span>
              </label>
            </section>
            <section className={S.card} aria-label="Your test">
              <h2 className={S.h2}>Your test</h2>
              <p className={S.text}>{testLine(kind, built)}</p>
              {built.items.some((x) => x.again) && <p className={S.small}>{built.items.filter((x) => x.again).length} you got wrong before.</p>}
              <p className={S.small}>Like a mock: no hints and no tutor. You see the answers at the end.</p>
              <button type="button" className={kb("", false, "w-full")} disabled={!built.items.length} onClick={() => setView({ v: "test", items: asTest(kind, built.items), minutes })}>Start the test</button>
            </section>
          </div>
        </div>
      </StudyPage>
    </div>
  );
}
