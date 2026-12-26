"use client";

/* Mock day (target "mock-day", with "plan", "during", "answers" or "report"; ":sample" after answers or report fills a
 * made-up sheet for the Demo). One day in March with the three papers on paper: choose the day and print, a clock for each
 * paper, type the answers in, and the result of each paper. Rules and what is MOE's and what is ours: mock-day-rules.ts. */
import { useCallback, useEffect, useMemo, useState } from "react";

import { HornbillPortrait } from "../../components/hornbills";
import { MathsKeys, insertAtCaret } from "../../components/maths-keys";
import { secondsLeft } from "../../lib/countdown";
import { passageOf } from "../../lib/english-course";
import type { ExtraProps } from "../../preview/extra/types";
import { useTrack } from "../../student-store";
import { marksLost, missLine, runScore, topicsLost, type MockSubject } from "../after-mock/after-mock-rules";
import { afterMockStore } from "../after-mock/after-mock-store";
import { S, StudyPage } from "../after-mock/study-page";
import { cx, kb, useCompact } from "../learn-ui";
import { useTabs } from "../pages/me/ui";
import { shortStem } from "../mocks/maths-mock-rules";
import { BLOCKS, DAYS, PAPERS, START, bigClock, clockTime, dateText, filled, length, pickEnglish, pickGat, timetable, type BlockId } from "./mock-day-rules";
import { englishQs, mockDayStore as store, papersFor, reportRun, useMockDay, type Papers } from "./mock-day-store";
import { PrintPaper, type PrintWhat } from "./print-paper";

type View = "plan" | "during" | "answers" | "report";
const VIEWS: [View, string][] = [["plan", "Get ready"], ["during", "The day"], ["answers", "Your answers"], ["report", "Results"]];
const NAME: Record<BlockId, string> = { maths: "Maths", english: "English", gat: "General Ability Test", lunch: "Lunch", break: "Break" };
const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
const LETTER = (on: boolean, big: boolean) => cx("flex cursor-pointer items-center justify-center rounded-[10px] border text-[15px] font-bold", FOCUS, big ? "size-11" : "size-9", on ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#d6d2c6] bg-white text-[#0f3d40] hover:border-[#1b7f88]");

/* ---------- get ready ---------- */
function Plan({ papers, onStart }: { papers: Papers; onStart: () => void }) {
  const s = useMockDay(), compact = useCompact();
  const [print, setPrint] = useState<PrintWhat | null>(null);
  const done = useCallback(() => setPrint(null), []);
  const list: [PrintWhat, string, string][] = [
    ["maths", "Maths paper", `${papers.maths.length} questions, with space for working`],
    ["english", "English paper", `${papers.english.length} sections, with the passages`],
    ["gat", "GAT paper", `${papers.gat.length} puzzles`],
    ["answers", "Answer sheet", "One line for each answer"],
  ];
  return <>
    <header className="flex flex-col gap-2">
      <h1 className={S.h1}>Your mock day is {dateText(s.date)}</h1>
      <p className={S.text}>Three papers in one day, on paper, like the real test. You type in your answers afterwards and see what to work on before April.</p>
    </header>
    <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-2 items-start gap-5"}>
      <section className={S.card} aria-label="The day">
        <h2 className={S.h2}>The day</h2>
        <ol className="m-0 flex list-none flex-col p-0">
          {timetable().map((b) => (
            <li key={b.id} className={cx("grid grid-cols-[112px_1fr_auto] items-center gap-3 border-t border-[#e4e1d8] py-3 first:border-t-0", !b.paper && "text-[#4e6667]")}>
              <span className="text-[15px] font-medium tabular-nums">{clockTime(b.from)} to {clockTime(b.to)}</span>
              <b className={cx("text-[16px]", !b.paper && "font-medium")}>{NAME[b.id]}</b>
              <span className="text-[14px] font-medium text-[#4e6667]">{length(b.minutes)}</span>
            </li>
          ))}
        </ol>
        <p className={S.small}>The order and the 30-minute break are from Singapore&apos;s Ministry of Education (MOE). MOE hasn&apos;t published the start time, how long lunch is, or how long the GAT is. Those are ours.</p>
      </section>
      <div className={compact ? "contents" : "flex flex-col gap-5"}>
        <section className={S.card} aria-label="Print these">
          <h2 className={S.h2}>Print these the day before</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {list.map(([k, name, sub]) => (
              <li key={k} className={cx(S.row, "flex items-center gap-3")}>
                <span className="min-w-0 flex-1"><b className="block text-[16px] leading-[1.35]">{name}</b><span className={S.small}>{sub}</span></span>
                <button type="button" className={kb("g", true)} aria-label={`Print: ${name}`} disabled={print !== null} onClick={() => setPrint(k)}>{print === k ? "Opening" : "Print"}</button>
              </li>
            ))}
          </ul>
          <p className={S.small}>Don&apos;t read them before the day. The English paper is the same one as the English mock in the app, so leave that one until after.</p>
        </section>
        <section className={S.card} aria-label="Another day">
          <h2 className={S.h2}>Can&apos;t do that day?</h2>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Your mock day">
            {DAYS.map((d) => (
              <label key={d} className={cx("flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] border px-3.5 text-[15px] font-bold", s.date === d ? "border-[#1b7f88] bg-[#e6f0ef]" : "border-[#e4e1d8] bg-white")}>
                <input type="radio" name="mock-day" className="size-4 accent-[#1b7f88]" checked={s.date === d} onChange={() => store.setDate(d)} />{dateText(d)}
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
    <section className={S.card} aria-label="On the table">
      <h2 className={S.h2}>On the table that morning</h2>
      <p className={S.text}>The papers face down, two pencils, an eraser, a ruler, water and this clock. No calculator and no phone. Ask someone at home to keep the room quiet from {clockTime(START)} to {clockTime(timetable().at(-1)!.to)}.</p>
      <button type="button" className={kb("", false, "self-start")} onClick={onStart}>Open the clock</button>
    </section>
    {print && <PrintPaper what={print} papers={papers} onDone={done} />}
  </>;
}

/* ---------- the day ---------- */
const DO: Record<BlockId, string> = {
  maths: "Write your working. Stuck for 3 minutes? Go on and come back.",
  english: "Read each passage before its questions. Keep 25 minutes for the reading section.",
  gat: "About 36 seconds each. Skip a hard one and come back.",
  lunch: "Eat, walk around, and leave the maths paper closed.",
  break: "Drink some water. Don't talk about the English paper.",
};
function During({ stage, onAnswers }: { stage: ExtraProps["stage"]; onAnswers: () => void }) {
  const s = useMockDay(), compact = useCompact();
  const [now, setNow] = useState(() => Date.now()), [ask, setAsk] = useState(false);
  const b = BLOCKS[s.at], next = BLOCKS[s.at + 1], left = b ? secondsLeft(s.endsAt, now) : 0, running = !!b && left > 0;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);
  const go = () => { store.next(); setNow(Date.now()); setAsk(false); };
  const box = cx("mx-auto flex w-full max-w-[720px] flex-col items-center gap-4 text-center", compact ? "pt-6" : "pt-10");
  const steps = (
    <ol className="m-0 mt-6 flex w-full list-none justify-center gap-2 p-0" aria-label="The day so far">
      {BLOCKS.map((x, i) => (
        <li key={x.id} aria-current={i === s.at ? "step" : undefined} className={cx("flex flex-col items-center gap-1.5 text-[13px]", x.paper ? "flex-[2]" : "flex-1", i === s.at ? "font-bold text-[#0f3d40]" : "font-medium text-[#4e6667]")}>
          <i className={cx("block h-1.5 w-full rounded-full", i < s.at ? "bg-[#17796f]" : i === s.at ? "bg-[#0f3d40]" : "bg-[#e4e1d8]")} />{x.id === "gat" ? "GAT" : NAME[x.id]}
        </li>
      ))}
    </ol>
  );
  if (s.at < 0) return (
    <div className={box}>
      <HornbillPortrait stage={stage} size={140} mood="calm" />
      <h1 className={S.h1}>Ready for maths?</h1>
      <p className={S.text}>Turn the paper over when you press start. You have {length(BLOCKS[0]!.minutes)}. The clock keeps going if you leave this page.</p>
      <button type="button" className={kb("")} onClick={go}>Start maths</button>
      {steps}
    </div>
  );
  if (!b) return (
    <div className={box}>
      <HornbillPortrait stage={stage} size={140} mood="happy" />
      <h1 className={S.h1}>All three papers are done</h1>
      <p className={S.text}>Rest first. Type in your answers tonight or tomorrow, while you still have the papers.</p>
      <button type="button" className={kb("")} onClick={onAnswers}>Type in my answers</button>
      <button type="button" className={cx("min-h-11 cursor-pointer text-[14px] font-bold text-[#4e6667] underline underline-offset-3", FOCUS)} onClick={() => store.restart()}>Start the day again</button>
      {steps}
    </div>
  );
  if (!running) return (
    <div className={box}>
      <h1 className={S.h1} role="status">{b.paper ? "Pencil down" : `${NAME[b.id]} is over`}</h1>
      <p className={S.text}>{b.paper ? `${NAME[b.id]} is finished. Put the paper away, even if some questions are blank.` : `Sit down and put the ${next?.id === "gat" ? "GAT" : "English"} paper in front of you.`}</p>
      <button type="button" className={kb("")} onClick={go}>{!next ? "Finish the day" : next.paper ? `Start ${next.id === "gat" ? "the GAT" : NAME[next.id]}` : `Start ${next.id === "lunch" ? "lunch" : "the break"}`}</button>
      {steps}
    </div>
  );
  const low = b.paper && left <= 600;
  return (
    <div className={box}>
      <h1 className="m-0 text-[20px] font-bold">{NAME[b.id]}</h1>
      <b role="timer" aria-label="Time left" className={cx("li-display rounded-[24px] px-6 py-2 font-semibold leading-none tabular-nums", compact ? "text-[72px]" : "text-[132px]", low ? "bg-[#fdf0d5] text-[#6b4a10]" : "text-[#0f3d40]")}>{bigClock(left)}</b>
      <p className={S.text}>{low ? "Last 10 minutes. Put something down for the blanks." : DO[b.id]}</p>
      {ask ? (
        <div className="flex flex-wrap items-center justify-center gap-3" role="group" aria-label="Stop the clock?">
          <span className="text-[16px]">{b.paper ? "Stop the clock? You can't start this paper again." : "End it now?"}</span>
          <button type="button" className={kb("g", true)} onClick={() => setAsk(false)}>Keep going</button>
          <button type="button" className={kb("", true)} onClick={() => { store.stop(); setNow(Date.now()); setAsk(false); }}>{b.paper ? "Stop" : "End it"}</button>
        </div>
      ) : <button type="button" className={kb("g", true)} onClick={() => setAsk(true)}>{b.paper ? "I finished early" : "I'm ready now"}</button>}
      {steps}
    </div>
  );
}

/* ---------- the answers ---------- */
function MathsAnswers({ papers }: { papers: Papers }) {
  const { sheet } = useMockDay(), compact = useCompact();
  const put = (i: number, j: number, v: string) => store.write({ maths: papers.maths.map((q, a) => q.parts.map((_, b) => (a === i && b === j ? v : sheet.maths[a]?.[b] ?? ""))) });
  /* the maths keys show while an answer box is in use */
  const [last, setLast] = useState<[number, number] | null>(null);
  return <>
    <ol className={cx("m-0 grid list-none p-0", compact ? "grid-cols-1" : "grid-cols-2 gap-x-10")}>
      {papers.maths.map((q, i) => (
        <li key={q.key} className="flex min-w-0 flex-col gap-2 border-t border-[#e4e1d8] py-3">
          <span className="truncate text-[14px] font-medium text-[#4e6667]"><b className="text-[16px] font-bold text-[#0f3d40]">{i + 1}</b>&ensp;{shortStem(q, 54)}</span>
          {q.parts.map((p, j) => (
            <label key={j} className="flex items-center gap-2 text-[15px]">{p.label && <span className="w-7">({p.label})</span>}
              <input id={`mdA-${i}-${j}`} aria-label={`Question ${i + 1}${p.label ? `, part ${p.label}` : ""}`} value={sheet.maths[i]?.[j] ?? ""} onFocus={(e) => { const el = e.currentTarget; setLast([i, j]); if (compact) window.setTimeout(() => el.scrollIntoView({ block: "center" }), 60); }} onBlur={() => setLast(null)} onChange={(e) => put(i, j, e.target.value)} autoComplete="off" spellCheck={false} placeholder="Your answer"
                className={cx("min-h-11 w-full min-w-0 max-w-[320px] rounded-[12px] border border-[#7f9292] bg-white px-3 text-[17px] font-medium placeholder:text-[#617576]", FOCUS)} />
            </label>
          ))}
        </li>
      ))}
    </ol>
    {last && <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-[#e4e1d8] bg-white px-4 py-2 @min-[700px]:-mx-5 @min-[700px]:px-5">
      <span className="text-[14px] font-medium text-[#4e6667]">For question {last[0] + 1}</span>
      <MathsKeys onKey={(k) => { const el = document.getElementById(`mdA-${last[0]}-${last[1]}`) as HTMLInputElement | null; if (el) put(last[0], last[1], insertAtCaret(el, k)); }} />
    </div>}
  </>;
}

function EnglishAnswers({ papers }: { papers: Papers }) {
  const { sheet } = useMockDay(), compact = useCompact();
  const first = new Map(englishQs(papers).map((q, i) => [q.stable_key, i + 1]));
  return <>
    {papers.english.map((s) => (
      <section key={s.key} aria-label={`Section ${s.letter}`} className="flex flex-col">
        <h3 className="m-0 border-t border-[#e4e1d8] pt-4 text-[17px] font-bold">Section {s.letter}: {s.title}</h3>
        <ol className="m-0 list-none p-0">
          {s.questions.map((q) => (
            <li key={q.stable_key} className="py-2">
              <span className="text-[14px] font-medium text-[#4e6667]"><b className="text-[16px] font-bold text-[#0f3d40]">{first.get(q.stable_key)}</b>&ensp;{passageOf(q)?.title ?? q.title}</span>
              <div className={cx("grid", !compact && q.parts.length > 1 && "grid-cols-2 gap-x-10")}>
                {q.parts.map((p) => {
                  const now = sheet.english[q.stable_key]?.[p.position], r = p.response;
                  const put = (v: string | string[]) => store.write({ english: { ...sheet.english, [q.stable_key]: { ...sheet.english[q.stable_key], [p.position]: v } } });
                  const label = `Question ${first.get(q.stable_key)}${q.parts.length > 1 ? `, part ${p.position}` : ""}`;
                  return (
                    <div key={p.position} className="flex items-center gap-3 py-1.5" role="group" aria-label={label}>
                      {q.parts.length > 1 && <span className="w-8 flex-none text-[15px]">({p.position})</span>}
                      {r.type === "short_text"
                        ? <input aria-label={label} value={typeof now === "string" ? now : ""} onChange={(e) => put(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Your word" className={cx("min-h-11 w-full min-w-0 max-w-[320px] rounded-[12px] border border-[#7f9292] bg-white px-3 text-[17px] font-medium placeholder:text-[#617576]", FOCUS)} />
                        : <span className="flex flex-wrap items-center gap-1.5">{r.options.map((o) => <button key={o.key} type="button" aria-pressed={Array.isArray(now) ? now.includes(o.key) : now === o.key} className={LETTER(Array.isArray(now) ? now.includes(o.key) : now === o.key, compact)} onClick={() => put(pickEnglish(p, now, o.key))}>{o.key}</button>)}{r.type === "multiple_response" && <span className={S.small}>More than one</span>}</span>}
                    </div>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
      </section>
    ))}
  </>;
}

function GatAnswers({ papers }: { papers: Papers }) {
  const { sheet } = useMockDay(), compact = useCompact();
  return (
    <div className={cx("grid", compact ? "gap-4" : "grid-cols-5 gap-x-5")}>
      {"ABCDE".split("").map((part, c) => (
        <ol key={part} start={c * 20 + 1} className="m-0 list-none p-0" aria-label={`Puzzles ${c * 20 + 1} to ${c * 20 + 20}`}>
          {papers.gat.slice(c * 20, c * 20 + 20).map((q, r) => {
            const i = c * 20 + r;
            return (
              <li key={i} className={cx("flex items-center gap-1.5 py-1", r % 5 === 0 && r > 0 && "border-t border-[#e4e1d8]")} role="group" aria-label={`Puzzle ${i + 1}`}>
                <span className="w-8 flex-none text-[15px] tabular-nums">{i + 1}</span>
                {q.options.map((_, k) => <button key={k} type="button" aria-label={"ABCDEFGH"[k]} aria-pressed={sheet.gat[i] === k} className={LETTER(sheet.gat[i] === k, compact)} onClick={() => store.write({ gat: pickGat(sheet.gat, i, k) })}>{"ABCDEFGH"[k]}</button>)}
              </li>
            );
          })}
        </ol>
      ))}
    </div>
  );
}

function Answers({ papers, onReport }: { papers: Papers; onReport: () => void }) {
  const s = useMockDay(), n = filled(s.sheet);
  const [paper, setPaper] = useState<MockSubject>("maths");
  const size: Record<MockSubject, number> = { maths: papers.maths.reduce((a, q) => a + q.parts.length, 0), english: englishQs(papers).reduce((a, q) => a + q.parts.length, 0), gat: papers.gat.length };
  const tabs = useTabs(PAPERS, paper, (k) => setPaper(k as MockSubject)), i = PAPERS.indexOf(paper), next = PAPERS[i + 1];
  return <>
    <header className="flex flex-col gap-2">
      <h1 className={S.h1}>Type in your answers</h1>
      <p className={S.text}>Copy them from your papers, just as you wrote them. Leave the blanks blank. You see your marks at the end.</p>
      {s.sample && <p className={S.small}>Demo: this sheet is filled with made-up answers. <button type="button" className={cx("min-h-11 cursor-pointer font-bold text-[#176f77] underline underline-offset-3", FOCUS)} onClick={() => store.clear()}>Clear it</button></p>}
    </header>
    <section className={S.card} aria-label="Answer sheet">
      <div {...tabs.list("Which paper")} className="flex flex-wrap gap-2">
        {PAPERS.map((k) => <button key={k} {...tabs.tab(k)} className={cx("min-h-11 cursor-pointer rounded-full border px-4 text-[15px] font-bold", FOCUS, k === paper ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#d6d2c6] bg-white text-[#0f3d40]")}>{k === "gat" ? "GAT" : NAME[k]} <span className="font-medium tabular-nums">{n[k]} of {size[k]}</span></button>)}
      </div>
      <div {...tabs.panel()} className="flex min-w-0 flex-col gap-2 outline-none">
        {paper === "maths" ? <MathsAnswers papers={papers} /> : paper === "english" ? <EnglishAnswers papers={papers} /> : <GatAnswers papers={papers} />}
      </div>
    </section>
    <div className="flex flex-wrap items-center gap-3">
      {next && <button type="button" className={kb("g")} onClick={() => setPaper(next)}>Next: {next === "gat" ? "GAT" : NAME[next]}</button>}
      <button type="button" className={kb("")} disabled={!(n.maths + n.english + n.gat)} onClick={onReport}>See my marks</button>
    </div>
  </>;
}

/* ---------- the results ---------- */
function Report({ papers, onAnswers, onAction }: { papers: Papers; onAnswers: () => void; onAction: ExtraProps["onAction"] }) {
  const s = useMockDay(), compact = useCompact(), n = filled(s.sheet);
  const runs = useMemo(() => PAPERS.map((p) => reportRun(p, papers, s.sheet, s.sample)), [papers, s.sheet, s.sample]);
  const inn = runs.filter((r) => n[r.subject] > 0);
  if (!inn.length) return (
    <header className="flex flex-col items-start gap-3">
      <h1 className={S.h1}>No results yet</h1>
      <p className={S.text}>Your marks show here once you have typed in your answers from the mock day.</p>
      <button type="button" className={kb("")} onClick={onAnswers}>Type in my answers</button>
    </header>
  );
  const blanks = inn.reduce((a, r) => a + r.items.filter((x) => x.blank).length, 0);
  /* start where the biggest share of the marks went */
  const share = (r: (typeof runs)[number]) => { const x = runScore(r); return 1 - x.got / x.max; };
  const worst = [...inn].sort((a, b) => share(b) - share(a))[0]!, t0 = topicsLost(worst.items)[0], short = worst.subject === "gat" ? "the GAT" : worst.subject === "maths" ? "maths" : "English";
  return <>
    <header className="flex flex-col gap-2">
      <h1 className={S.h1}>{t0 ? `Start with ${short}` : "You lost no marks"}</h1>
      <p className={S.text}>{t0 ? `${inn.length > 1 ? "You lost the biggest share of the marks there. " : ""}${t0.name} cost you the most, with ${marksLost(t0.lost)}.` : "Every answer was right."}{blanks ? ` You left ${blanks} question${blanks === 1 ? "" : "s"} blank, and a try can still get the mark.` : ""}</p>
      {s.sample && <p className={S.small}>Demo: these marks come from made-up answers on the real papers.</p>}
    </header>
    <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-3 items-start gap-5"}>
      {runs.map((r) => {
        const sc = runScore(r), top = topicsLost(r.items).slice(0, 3), empty = !n[r.subject];
        return (
          <section key={r.subject} className={S.card} aria-label={NAME[r.subject]}>
            <h2 className={S.h2}>{NAME[r.subject]}</h2>
            {empty ? <><p className={S.text}>You haven&apos;t typed in this paper yet.</p><button type="button" className={kb("g", true, "self-start")} onClick={onAnswers}>Type it in</button></> : <>
              <p className="m-0 text-[16px] font-medium"><b className="li-display text-[40px] leading-none tabular-nums">{sc.got}</b> of {sc.max} marks</p>
              {top.length > 0 && <ul className="m-0 flex list-none flex-col p-0" aria-label="Topics that cost the most">
                {top.map((t) => <li key={t.id} className={cx(S.row, "flex flex-col gap-0.5")}><b className="text-[16px] leading-[1.35]">{t.name}</b><span className={S.small}>{marksLost(t.lost)} · {missLine(t)}</span></li>)}
              </ul>}
              {top.length > 0 && <button type="button" className={kb(r === worst ? "" : "g", true, "self-start")} aria-label={`Work on ${NAME[r.subject]}`} onClick={() => { afterMockStore.finished(r); onAction(`after-mock:${r.subject}`); }}>Work on these</button>}
            </>}
          </section>
        );
      })}
    </div>
    <p className={S.small}>Maths and English are marked on the final answer only. MOE doesn&apos;t publish a pass mark, so these marks can&apos;t tell you if you will get in.</p>
  </>;
}

export function MockDay({ arg, arg2, stage, onClose, onAction }: ExtraProps) {
  const track = useTrack(), papers = useMemo(() => papersFor(track), [track]), compact = useCompact();
  const [view, setView] = useState<View>(() => VIEWS.find(([k]) => k === arg)?.[0] ?? "plan");
  useEffect(() => { if (arg2 === "sample") store.fillSample(track); }, [arg2, track]);
  const tabs = useTabs(VIEWS.map(([k]) => k), view, (k) => setView(k as View));
  return (
    <StudyPage label="Mock day" onClose={onClose} at={view}
      tabs={
        <div {...tabs.list("Mock day")} className={cx("flex flex-none overflow-x-auto border-b border-[#e4e1d8] bg-[#fffaf0] [scrollbar-width:none]", compact ? "px-2" : "gap-2 px-[34px]")}>
          {VIEWS.map(([k, label]) => <button key={k} {...tabs.tab(k)} className={cx("min-h-12 flex-none cursor-pointer border-b-[3px] text-[15px] font-bold -outline-offset-3 focus-visible:outline-3 focus-visible:outline-[#0f3d40]", compact ? "px-2.5" : "px-4", k === view ? "border-[#0f3d40] text-[#0f3d40]" : "border-transparent text-[#4e6667]")}>{label}</button>)}
        </div>
      }>
      <div {...tabs.panel()} className={cx("flex flex-col outline-none", compact ? "gap-4" : "gap-5")}>
        {view === "plan" ? <Plan papers={papers} onStart={() => setView("during")} /> : view === "during" ? <During stage={stage} onAnswers={() => setView("answers")} />
          : view === "answers" ? <Answers papers={papers} onReport={() => setView("report")} /> : <Report papers={papers} onAnswers={() => setView("answers")} onAction={onAction} />}
      </div>
    </StudyPage>
  );
}
