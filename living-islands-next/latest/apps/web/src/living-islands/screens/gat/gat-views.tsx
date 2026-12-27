"use client";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { GAT_CHECKPOINTS, GAT_DAILY_COUNT, GAT_DAILY_MINUTES, GAT_DAILY_NAME, GAT_LESSONS, GAT_MOCK_NAME, GAT_PENALTY_NOTE, drillCount, drillPass, lessonById, lessonOfFamily, type GatLesson } from "../../lib/gat-curriculum";
import { GAT_FAMILIES, MODES, cellSVG, familyById, make, mockPaceOf, patchSVG, texturePatchSVG, type Kind, type Question } from "../../lib/gatgen";
import type { Act } from "./gat-question";
import { GAT_SECONDS_PER_QUESTION, paceSummary } from "../../lib/pacing";
import { clock, mockTimes, type GatState } from "./gat-state";
import { TITLE_F, H2, MUTED, P, SMALL, kb, useGat } from "./gat-ui";
import { GatReviewNote } from "./gat-review-note";
import { CheckIcon, CrossIcon } from "../../components/icons";
import { Svg } from "./puzzle";
/* audit F-015: the two notes come from mock-cards (text only). maths-mock-rules imports the whole maths bank (3.2 MB). */
import { MOCK_FORMAT_NOTE, MOCK_RESULTS_NOTE } from "../mocks/mock-cards";
import { useFocusLook } from "../../lib/look";
import { P as LP } from "../learn-ui";
import { ResultTiles, WeekIslands, clockOf, pctOf, useWeek } from "../../components/calm-app/calm-ui";

/* ------------------------------------------------------------------------------------------------
 * The other GAT views (prototype patmod.js): ptHomeInner (rules, Today's patterns, mocks), ptLessonInner,
 * ptMintroInner, ptResultsInner + ptChart, ptDailyDoneInner.
 * ---------------------------------------------------------------------------------------------- */

/* the small example picture on each card: fixed seeds, the same every time */
const EXAMPLES = new Map<string, Question>();
function example(kind: Kind, key: string): string {
  let q = EXAMPLES.get(key);
  if (!q) { q = make(kind, 4242 + key.length * 17)!; EXAMPLES.set(key, q); }
  return q.type === "picture" ? patchSVG(q, q.answerCell, 54) : q.type === "texture" ? texturePatchSVG(q.answerCell, 54) : cellSVG(q.cells?.[0]?.[0] ?? q.options[0]!, 54);
}
const TAG = "justify-self-start rounded-lg border-2 border-ns-dark px-[6px] text-[13px] font-black";
const LESSON_BTN = "grid cursor-pointer grid-cols-[54px_1fr] items-center gap-x-[10px] gap-y-[2px] rounded-[16px] border-2 border-b-4 border-ns-dark bg-white px-[11px] py-[9px] text-left text-[13px] font-bold text-[#0f3d40] hover:bg-[#fdebc8] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0";
const LESSON_SVG = "row-span-3 h-[54px] w-[54px] rounded-lg border-2 border-[#9aa9a7] bg-white";

function LessonButton({ l, n, done, act }: { l: GatLesson; n: number; done: boolean; act: Act }) {
  return (
    <button type="button" className={LESSON_BTN} onClick={() => act("lesson", undefined, l.id)}>
      <Svg className={LESSON_SVG} markup={example(l.kinds[0]!, l.id)} />
      <b className="text-[15px]">{n}. {l.name}</b><span className="text-[13px] leading-[1.3] text-[#4e6667]">{l.short}</span>
      {done ? <span className={`${TAG} bg-[#bfe8d8] text-[#0f3d40]`}>Learned</span> : l.tag ? <span className={`${TAG} bg-[#ff9f7a] text-[#4a1b08]`}>{l.tag}</span> : <span />}
    </button>
  );
}

export function Home({ st, practised, act }: { st: GatState; practised: Set<string>; act: Act }) {
  const d = st.daily;
  const tool = GAT_LESSONS.filter((l) => l.part === "toolkit"), groups = GAT_LESSONS.filter((l) => l.part === "group"), test = GAT_LESSONS.filter((l) => l.part === "test");
  /* one gold button on the page: the next lesson, or Today's 5 when every lesson is done */
  const nextUp = GAT_LESSONS.find((l) => !practised.has(l.id));
  /* phase 19: one column on phone and tablet; lesson buttons 1, 2 or 3 a row as the width allows */
  const { CARD, compact } = useGat();
  const lessonGrid = compact ? "grid grid-cols-1 gap-2 @min-[480px]:grid-cols-2 @min-[700px]:grid-cols-3" : "grid grid-cols-3 gap-[10px]";
  return (
    <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 py-3" : "absolute inset-0 box-border grid grid-cols-[1fr_380px] grid-rows-[auto_1fr] gap-x-[26px] gap-y-[14px] px-10 pt-[22px] pb-5"}>
      <div className={compact ? "flex flex-col items-start gap-2" : "col-span-full flex items-end gap-4"}>
        <div className="flex flex-col gap-1">
          <h1 className={`m-0 li-display ${compact ? "text-[28px]" : "text-[34px]"}`}>General Ability Test</h1>
          <p className={`m-0 max-w-[78ch] text-[15px] ${MUTED}`}>First the toolkit (how to look at any puzzle), then five pattern groups, then speed. Recent candidates report mostly 3 by 3 grids with 4 choices, so that is most of what you practise here. Every puzzle is new.</p>
          {/* G31: the generated GAT puzzles are still being reviewed. One calm line, here only (8 Nov 2026) */}
          <GatReviewNote />
        </div>
        {!compact && <span className="flex-1" />}
        {nextUp ? <button className={kb()} type="button" onClick={() => act("lesson", undefined, nextUp.id)}>Next: {nextUp.name}</button> : null}
      </div>
      <div className={`${CARD} ${compact ? "" : "overflow-y-auto overscroll-contain"}`}>
        <div className={compact ? "flex flex-wrap items-baseline justify-between gap-x-2" : "flex items-center justify-between"}><h2 className={H2}>Toolkit</h2><span className={SMALL}>Start here: how to look at any puzzle</span></div>
        <div className={lessonGrid}>{tool.map((l, i) => <LessonButton key={l.id} l={l} n={i + 1} done={practised.has(l.id)} act={act} />)}</div>
        <div className={compact ? "flex flex-wrap items-baseline justify-between gap-x-2" : "flex items-center justify-between"}><h2 className={H2}>Pattern groups</h2><span className={SMALL}>Learn to know each pattern when you see it</span></div>
        <div className={lessonGrid}>{[...groups, ...test].map((l, i) => <LessonButton key={l.id} l={l} n={tool.length + i + 1} done={practised.has(l.id)} act={act} />)}</div>
        <button type="button" className={kb("g", "sm", "min-h-[44px] self-start !justify-self-auto")} onClick={() => act("guide")}>Pattern guide: every pattern on one page</button>
        <details className="text-[13px]">
          <summary className={`cursor-pointer font-extrabold text-[#0f3d40] ${compact ? "flex min-h-[44px] items-center text-[14px]" : ""}`}>Drill one puzzle type ({GAT_FAMILIES.length} types)</summary>
          <div className={`mt-2 flex flex-wrap gap-[6px] ${compact ? "[&>button]:min-h-[44px]" : ""}`}>{GAT_FAMILIES.map((f) => <button key={f.id} type="button" className={kb("g", "xs", "!justify-self-auto")} onClick={() => act("drill", undefined, f.id)}>{f.name}</button>)}</div>
        </details>
      </div>
      <div className={compact ? "flex flex-col gap-[10px]" : "flex min-h-0 flex-col gap-[10px] overflow-y-auto overscroll-contain pr-1 pb-1"}>
        <div className={`${CARD} flex-none`}>
          <h2 className={H2}>{GAT_DAILY_NAME}</h2>
          <p className={SMALL}>{d.done ? (d.got >= 0 ? `Done today: ${d.got} of ${GAT_DAILY_COUNT}. New puzzles tomorrow.` : "Done today. New puzzles tomorrow.") : `${GAT_DAILY_COUNT} mixed puzzles from what you have learned, about ${GAT_DAILY_MINUTES} minutes. Keeps your streak.`}</p>
          <button className={kb(nextUp || d.done ? "g" : "p", "md", "self-start")} type="button" onClick={() => act("daily")}>{d.done ? `Do ${GAT_DAILY_COUNT} more` : `Start · ${GAT_DAILY_MINUTES} min`}</button>
        </div>
        <div className={`${CARD} flex-none`}>
          <h2 className={H2}>Get faster</h2>
          <p className={SMALL}>{drillCount("speed")} mixed puzzles in about 12 minutes. Or just name the pattern, no solving: knowing it on sight is what makes you fast.</p>
          <div className="flex flex-wrap gap-2"><button className={kb("g", "sm", "min-h-[44px]")} type="button" onClick={() => act("drill", undefined, "speed")}>Start the speed set</button>
          <button className={kb("g", "sm", "min-h-[44px]")} type="button" onClick={() => act("spot")}>Spot the pattern · 3 min</button></div>
        </div>
        <div className={`${CARD} flex-none`}>
          <h2 className={H2}>Mock tests</h2>
          <p className={SMALL}>100 questions in 60 minutes, 4 choices each, no hints, results at the end. Five spread over the course is enough.</p>
          <div className={MOCK_ROW}><b className={`${TITLE_F} text-[18px]`}>{GAT_MOCK_NAME["2024"]}</b><span className={`text-[13px] ${MUTED}`}>100 questions in 60 minutes. {MODES["2024"].era}. Mostly 3 by 3 grids. 5 parts of 20, getting harder, about 36 s each</span><button className={kb("g", "md", "self-start")} type="button" onClick={() => act("mintro", undefined, "2024")}>Start a mock</button></div>
        </div>
      </div>
    </div>
  );
}
const CENTER = "absolute inset-0 box-border flex items-center justify-center p-5";
const BIG = "w-[900px] max-w-full max-h-full overflow-auto";
/* phase 19: phone and tablet: the card sits at the top of the scrolling body and fills the width */
const CENTER_C = "box-border flex justify-center p-3";
const BIG_C = "w-full max-w-[760px]";
const WEAK = "flex items-center gap-[10px] rounded-xl border-2 border-ns-dark bg-white px-[10px] py-[6px] text-[14px]";
/* phone (QA T4-11): the rule name on its own line, the count and both buttons in a row under it */
const WEAK_C = "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 rounded-xl border-2 border-ns-dark bg-white px-[10px] py-[6px] text-[14px] [&>button]:whitespace-nowrap";
const MOCK_ROW = "flex flex-col gap-[6px] rounded-[16px] border-2 border-b-4 border-ns-dark bg-white px-3 py-[10px]";

export function MockIntro({ st, act }: { st: GatState; act: Act }) {
  const { CARD, H1, compact } = useGat();
  const md = MODES[st.mock], classic = st.mock === "classic", n = md.questions, min = md.minutes;
  return (
    <div className={compact ? CENTER_C : CENTER}>
      <div className={`${CARD} ${compact ? BIG_C : BIG}`}>
        <h1 className={H1}>GAT mock: {md.label}</h1>
        <div className={compact ? "grid grid-cols-2 gap-2 @min-[600px]:grid-cols-4" : "grid grid-cols-4 gap-[10px]"}>
          {([[String(n), "questions"], [`${min} min`, "timed"], [`${md.parts} parts`, `A to ${classic ? "D" : "E"}, getting harder`], ["4 choices", "no hints, results at the end"]] as const).map(([a, b]) => (
            <div key={b} className={`rounded-[16px] border-2 border-ns-dark bg-white px-3 py-2 text-[13px] ${MUTED}`}><b className="block li-display text-[28px] tabular-nums text-[#0f3d40]">{a}</b>{b}</div>
          ))}
        </div>
        <p className={P}><b>How it works:</b> pick a choice and move on. You can go back, skip, and flag questions to check later. The question map shows what you have answered. At 5 minutes left the timer turns amber.</p>
        {classic
          ? <p className={P}><b>Pacing:</b> about 25 seconds a question. That is fast: trust your first good answer, skip anything that takes longer, and come back if there is time. Never leave a blank.</p>
          : <>
              <p className={P}><b>Your plan:</b> easy ones take 15 to 20 seconds, and that buys time for the hard ones in parts D and E. Stuck after about 45 seconds? Cross out what you can, pick the best one left, flag it and move on.</p>
              <div className="flex flex-col gap-1.5">
                <b className="text-[15px]">Where to be on the clock</b>
                <div className="grid grid-cols-5 gap-1.5">{GAT_CHECKPOINTS.map(([qq, m]) => <div key={qq} className="rounded-xl border border-[#e4e1d8] bg-white px-2 py-1.5 text-center text-[13px] text-[#4e6667]"><b className="block text-[16px] text-[#0f3d40] tabular-nums">Q{qq}</b>by {m} min</div>)}</div>
                <span className={SMALL}>Then use the last 10 minutes: first an answer on every empty question, then back to your flags.</span>
              </div>
              <p className={SMALL}>{GAT_PENALTY_NOTE}</p>
            </>}
        <p className={SMALL}>{classic
          ? "Older format (before 2020): 48 questions in 20 minutes, as candidates reported it then. Good speed practice; the current test is reported as 100 in 60."
          : "Built from what recent candidates report: 100 questions in 60 minutes, 4 choices, nearly all 3 by 3 grids. Reports differ (some say 60 questions, or 5 choices) and MOE does not publish the format."} {MOCK_FORMAT_NOTE}</p>
        <div className="flex flex-wrap items-center gap-[10px]">
          <button className={LP.ghost} type="button" onClick={() => act("home")}>Not now</button>
          {!compact && <span className="flex-1" />}
          <button className={kb()} type="button" onClick={() => act("startmock")}>Start the timer</button>
        </div>
      </div>
    </div>
  );
}

export function Results({ st, act, onWork }: { st: GatState; act: Act; /** phase 43: opens "After your mock" */ onWork?: () => void }) {
  const r = st.res!, strong = Math.round((r.tot * 5) / 6), mid = Math.round((r.tot * 2) / 3), pace = mockPaceOf(st.mock);
  const band = r.got >= strong ? ["", "Strong"] : r.got >= mid ? ["mid", "Getting there"] : ["low", "Keep practising"];
  const weak = Object.keys(r.wrongFam).sort((a, b) => r.wrongFam[b]! - r.wrongFam[a]!).slice(0, 3);
  const blanks = st.qs.flatMap((_, i) => ((st.picked[i] ?? -1) < 0 ? [i] : []));
  /* phase 19: one column on phone and tablet; the chart scrolls sideways inside its card */
  const { CARD, compact } = useGat();
  /* F-009: one time source for the tile, the pacing note and the chart */
  const { usedSecs, perQ } = mockTimes(st.times, st.qs.length, MODES[st.mock].minutes * 60);
  return (
    <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 py-3" : "absolute inset-0 box-border grid grid-cols-2 grid-rows-[auto_1fr] gap-x-[22px] gap-y-4 px-[30px] py-5"}>
      <div className={compact ? "flex flex-wrap items-center gap-3" : "col-span-full flex items-center gap-[22px]"}>
        {/* Calm islands: three result tiles (score, accuracy, time) in place of the giant number */}
        <ResultTiles compact={compact} className={compact ? "w-full" : "w-[460px] flex-none"} tiles={[
          { label: "Score", value: String(r.got), unit: `of ${r.tot}` },
          { label: "Accuracy", value: pctOf(r.got, r.tot) },
          { label: "Time used", ...clockOf(usedSecs) },
        ]} />
        <div className="flex min-w-0 flex-col gap-[6px]">
          <span className={`self-start rounded-full px-[10px] py-[3px] text-[13px] font-extrabold ${band[0] === "mid" ? "bg-[#fdf0d5] text-[#6b4a10]" : band[0] === "low" ? "bg-[#fbeee9] text-[#9a3a24]" : "bg-[#e5f2ee] text-[#17796f]"}`}>{band[1]}</span>
          <span className={SMALL}>Our target for a strong score: {strong}+ (a NextScholar target, not an official cut-off).{r.blank ? ` ${r.blank} left blank.` : ""} +{r.xp.toLocaleString("en-US")} XP</span>
          <span className={`${SMALL} font-bold`} role="note">{MOCK_RESULTS_NOTE}</span>
        </div>
        {!compact && <span className="flex-1" />}
        <button className={kb("g", "md", "flex-none whitespace-nowrap")} type="button" onClick={() => act("home")}>GAT home</button>
        <button className={kb(onWork && r.got < r.tot ? "g" : "p", "md", "flex-none whitespace-nowrap")} type="button" onClick={() => act("mintro", undefined, st.mock)}>Another mock</button>
        {onWork && r.got < r.tot && <button className={kb("p", "md", "flex-none whitespace-nowrap")} type="button" onClick={onWork}>Work on my mistakes</button>}
      </div>
      <div className={`${CARD} [&_svg]:h-auto [&_svg]:w-full`}>
        <h2 className={H2}>Time per question</h2>
        <p className={SMALL}>Bars show your seconds on each question (solid green right, striped red wrong, dotted outline blank). The dashed line is the target pace ({Math.round(pace)} s).</p>
        {compact ? <div className="-mx-1 overflow-x-auto px-1 pb-1" role="group" aria-label="Chart, scroll sideways"><div className="min-w-[560px]"><Chart st={st} secs={perQ} big /></div></div> : <Chart st={st} secs={perQ} />}
        {(() => {
          /* pacing tips and the guess check (W81): a wrong pick in under 10 s is shown as a likely guess */
          // a blank is not a guess (QA T2-23): it is listed under "Left blank" instead
          const pc = paceSummary(st.qs.map((q, i) => ({ seconds: perQ[i] ?? 0, pace, right: (st.picked[i] ?? -1) === q.answerIndex, ...((st.picked[i] ?? -1) < 0 ? { guess: false } : {}) })));
          /* a fast guess when time is nearly up is good test sense, not a mistake: say so, and don't tell them off */
          const tips = pc.guesses.length ? [`${pc.guesses.length === 1 ? "One wrong answer was" : `${pc.guesses.length} wrong answers were`} very quick. If time was nearly up, guessing was the right thing to do. If you still had time, look a little longer.`, ...pc.tips.slice(1)] : pc.tips;
          return tips.length ? <p className={`${SMALL} rounded-[10px] bg-[#fff6dc] px-2 py-1`}><b>Pacing.</b> {tips.join(" ")}{pc.guesses.length ? ` Likely guesses: Q${pc.guesses.map((i) => i + 1).join(", Q")}. They don't count toward "Rules to work on".` : ""}</p> : null;
        })()}
      </div>
      <div className={CARD}>
        <h2 className={H2}>Rules to work on</h2>
        <div className="flex flex-col gap-2">
          {weak.length ? weak.map((id) => (
            <div key={id} className={compact ? WEAK_C : WEAK}>
              <b className={compact ? "col-span-full" : "flex-1"}>{familyById(id).name}</b><span className={compact ? "mr-auto" : ""}>{r.wrongFam[id]} missed</span>
              <button className={kb("g", "sm", compact ? "min-h-11" : "")} type="button" title={`Lesson: ${lessonOfFamily(id).name}`} aria-label={`Learn it: ${familyById(id).name}`} onClick={() => act("lesson", undefined, id)}>Learn it</button>
              <button className={kb("g", "sm", compact ? "min-h-11" : "")} type="button" aria-label={`Drill it: ${familyById(id).name}`} onClick={() => act("drill", undefined, id)}>Drill it</button>
            </div>
          )) : <div className={WEAK}><b className="flex-1">{blanks.length ? "No rule missed in the ones you answered." : "Nothing missed. Brilliant."}</b></div>}
          {blanks.length ? <p className={SMALL}><b>Left blank:</b> Q{blanks.map((i) => i + 1).join(", Q")}. Blanks don&apos;t count against a rule. A blank can never be right. With 4 choices a guess is right about 1 time in 4, more if you cross some out.</p> : null}
        </div>
        <h2 className={`m-0 ${TITLE_F} text-[18px]`}>Review every question</h2>
        <div className={compact ? "grid grid-cols-[repeat(6,1fr)] gap-1.5 @min-[600px]:grid-cols-[repeat(12,1fr)] [&>button]:min-h-[44px] [&>button]:text-[14px]" : "grid grid-cols-[repeat(12,1fr)] gap-[5px]"}>
          {/* 25 Dec look check (LESB-14): a tick or cross beside each number, so right and wrong don't rely on colour alone */}
          {st.qs.map((q, i) => { const p = st.picked[i] ?? -1, ok = p === q.answerIndex; return <button key={i} type="button" aria-label={`Question ${i + 1}, ${p < 0 ? "left blank" : ok ? "right" : "wrong"}`} className={`inline-flex cursor-pointer items-center justify-center gap-0.5 rounded-lg border-2 border-ns-dark py-1 text-[13px] font-black ${p < 0 ? "bg-[#eee]" : ok ? "bg-[#bfe8d8]" : "bg-[#ffd9cc]"}`} onClick={() => act("review", i)}>{i + 1}{p < 0 ? null : ok ? <CheckIcon size={11} className="flex-none text-[#0e6b47]" /> : <CrossIcon size={11} className="flex-none text-[#9a3a24]" />}</button>; })}
        </div>
      </div>
    </div>
  );
}

/** Seconds per question, against the target pace (prototype ptChart). */
function Chart({ st, secs, big }: { st: GatState; /** seconds per question (mockTimes, F-009) */ secs: number[]; big?: boolean }) {
  const n = st.qs.length, W = 560, H = 190, pad = 24, bw = (W - pad) / n, target = Math.round(mockPaceOf(st.mock)), max = Math.max(target * 2.2, Math.max(0, ...secs) * 1.05);
  const y = (v: number) => H - 16 - ((H - 30) * Math.min(v, max)) / max;
  const label = { fontSize: big ? 14 : 12, fontFamily: "Figtree, sans-serif", fontWeight: 700 } as const;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Seconds per question">
      <line x1={pad} x2={W} y1={H - 16} y2={H - 16} stroke="#0a2a2c" strokeWidth={1.5} />
      {/* T4-28: not colour alone. Wrong bars are striped, blank bars are an outline, and each bar has a text label */}
      <defs><pattern id="gatWrongHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#c8624a" /><rect width="2.4" height="6" fill="#fffaf0" opacity=".75" /></pattern></defs>
      {st.qs.map((q, i) => {
        const p = st.picked[i] ?? -1, k = p < 0 ? "blank" : p === q.answerIndex ? "right" : "wrong", v = Math.max(1, secs[i] ?? 0);
        return (
          <rect key={i} x={(pad + i * bw + 1).toFixed(1)} y={y(v).toFixed(1)} width={Math.max(2, bw - 2).toFixed(1)} height={(H - 16 - y(v)).toFixed(1)}
            fill={k === "right" ? "#3f9c8f" : k === "wrong" ? "url(#gatWrongHatch)" : "#f1efe8"} stroke={k === "blank" ? "#8a9a97" : undefined} strokeWidth={k === "blank" ? 1 : undefined} strokeDasharray={k === "blank" ? "2 2" : undefined}>
            <title>{`Q${i + 1}: ${k}, ${Math.round(secs[i] ?? 0)} s`}</title>
          </rect>
        );
      })}
      <line x1={pad} x2={W} y1={y(target)} y2={y(target)} stroke="#c87a1e" strokeWidth={2} strokeDasharray="6 4" />
      <text x={W - 2} y={y(target) - 4} textAnchor="end" fill="#8a4a08" style={label}>target {target} s</text>
      <text x={pad} y={H - 2} fill="#4e6667" style={label}>Q1 (easy)</text>
      <text x={W} y={H - 2} textAnchor="end" fill="#4e6667" style={label}>Q{n} (hard)</text>
    </svg>
  );
}

export function DailyDone({ st, stage, act }: { st: GatState; stage: Stage; act: Act }) {
  const { CARD, H1, compact } = useGat();
  const focus = useFocusLook();
  const got = st.daily.got;
  const week = useWeek(true); /* Calm islands */
  const secs = st.times.reduce((a, t) => a + (t ?? 0), 0);
  return (
    <div className={compact ? CENTER_C : CENTER}>
      <div className={`${CARD} ${compact ? "w-full max-w-[620px]" : `${BIG} !w-[620px]`} items-center text-center`}>
        {/* phase 35: Focus shows no hornbill on study screens */}
        {!focus && <HornbillPortrait stage={stage} size={104} mood="happy" />}
        <h1 className={H1}>{GAT_DAILY_NAME}: {got} of {GAT_DAILY_COUNT}</h1>
        <ResultTiles compact={compact} className="w-full text-left" tiles={[
          { label: "Questions", value: String(GAT_DAILY_COUNT) },
          { label: "Accuracy", value: pctOf(got, GAT_DAILY_COUNT) },
          { label: "Time", ...clockOf(secs) },
        ]} />
        <WeekIslands days={week} compact={compact} className="w-full text-left" />
        <p className={P}>{st.practice ? "A practice round: no XP this time. Today's XP came from your first go." : `+${st.xp.toLocaleString("en-US")} XP · your streak is safe for today.`}</p>
        <p className={SMALL}>{got >= 4 ? "Sharp eyes! Try a drill on a hard rule to stretch yourself." : "Each miss comes back in a few days as a fresh puzzle on the same rule."}</p>
        <div className="flex flex-wrap items-center justify-center gap-[10px]">
          <button className={kb("g")} type="button" onClick={() => act("close")}>Back to the map</button>
          <button className={kb()} type="button" onClick={() => act("home")}>GAT home</button>
        </div>
      </div>
    </div>
  );
}

/** The end of a drill (QA T2-16): the score, and for a lesson's drill whether it now counts as learned. */
export function DrillDone({ st, stage, act }: { st: GatState; stage: Stage; act: Act }) {
  const { CARD, H1, compact } = useGat();
  const focus = useFocusLook();
  const got = st.qs.filter((q, i) => st.picked[i] === q.answerIndex).length, tot = st.qs.length;
  const isLesson = GAT_LESSONS.some((l) => l.id === st.fam), need = drillPass(tot), pass = got >= need, speed = st.fam === "speed";
  const name = speed ? "Speed set" : isLesson ? lessonById(st.fam).name : familyById(st.fam).name;
  const week = useWeek(true); /* Calm islands */
  const secs = st.times.reduce((a, t) => a + (t ?? 0), 0);
  return (
    <div className={compact ? CENTER_C : CENTER}>
      <div className={`${CARD} ${compact ? "w-full max-w-[620px]" : `${BIG} !w-[620px]`} items-center text-center`}>
        {!focus && <HornbillPortrait stage={stage} size={104} mood={pass ? "happy" : "calm"} />}
        <h1 className={H1}>{got} of {tot} right</h1>
        <p className={SMALL}>Drill: {name}</p>
        <ResultTiles compact={compact} className="w-full text-left" tiles={[
          { label: "Questions", value: String(tot) },
          { label: "Accuracy", value: pctOf(got, tot) },
          { label: "Time", ...clockOf(secs) },
        ]} />
        <WeekIslands days={week} compact={compact} className="w-full text-left" />
        {isLesson
          ? <p className={P}>{pass ? `Learned! ${name} now joins ${GAT_DAILY_NAME}.` : `Not learned yet: ${need} of ${tot} counts as learned. Each drill has new puzzles, so try again when you're ready.`}</p>
          : <p className={P}>{pass ? "Nice work on this puzzle type." : "This type needs a bit more practice. A drill again gives you new puzzles."}</p>}
        {speed ? <p className={SMALL}>{secs / tot <= GAT_SECONDS_PER_QUESTION ? `${Math.round(secs / tot)} seconds a puzzle: inside the ${GAT_SECONDS_PER_QUESTION} second test pace.` : `${Math.round(secs / tot)} seconds a puzzle. The test pace is about ${GAT_SECONDS_PER_QUESTION}. Get them right first, speed follows.`}</p> : null}
        <p className={SMALL}>+{st.xp.toLocaleString("en-US")} XP</p>
        <div className="flex flex-wrap items-center justify-center gap-[10px]">
          <button className={kb("g")} type="button" onClick={() => act("home")}>GAT home</button>
          <button className={pass ? kb("g") : kb()} type="button" onClick={() => act("drill", undefined, st.fam)}>Drill again</button>
          {isLesson && !pass ? <button className={kb("g")} type="button" onClick={() => act("lesson", undefined, st.fam)}>Back to the lesson</button> : null}
        </div>
      </div>
    </div>
  );
}

/** The Pattern guide: every lesson's note and every puzzle type on one page, to look things up (4 Dec 2026). */
export function Guide({ act }: { act: Act }) {
  const { CARD, H1, compact } = useGat();
  return (
    <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 py-3" : "absolute inset-0 box-border flex flex-col gap-3 overflow-y-auto px-10 py-5"}>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={H1}>Pattern guide</h1>
      </div>
      <p className={P}>Every pattern you can practise here, how to spot it and what to do. Open one to read it, then practise it.</p>
      {GAT_LESSONS.map((l, i) => (
        <details key={l.id} className={`${CARD} flex-none`} open={!compact && i === 3}>
          <summary className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[17px] font-extrabold"><Svg className="flex-none rounded-lg bg-white" markup={example(l.kinds[0]!, l.id)} /><span>{i + 1}. {l.name}<span className="block text-[14px] font-bold text-[#4e6667]">{l.note.hook}</span></span></summary>
          <div className="mt-2 flex flex-col gap-3">
            <p className={P}>{l.note.idea} <b>{l.part === "group" ? "How to spot it:" : "When to use it:"}</b> {l.note.spot}</p>
            <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.45]">{l.note.steps.map((x) => <li key={x}>{x}</li>)}</ol>
            {l.part === "group" ? <div className={compact ? "grid grid-cols-1 gap-2 @min-[600px]:grid-cols-2" : "grid grid-cols-3 gap-2"}>{l.families.map((f) => { const fam = familyById(f); return (
              <div key={f} className="flex flex-col gap-1 rounded-xl border border-[#e4e1d8] bg-white p-3 text-[14px] leading-[1.4]">
                <span className="flex items-center gap-2"><Svg className="flex-none" markup={example(fam.kinds[0]!, f)} /><b className="text-[15px]">{fam.name}</b></span>
                <ol className="m-0 flex list-decimal flex-col gap-0.5 pl-5 text-[#36504f]">{fam.how.map((x) => <li key={x}>{x}</li>)}</ol>
                <button className={kb("g", "sm", "mt-auto min-h-[44px] self-start !justify-self-auto")} type="button" aria-label={`Drill ${fam.name}`} onClick={() => act("drill", undefined, f)}>Drill 8</button>
              </div>); })}</div> : null}
            <div className="flex flex-wrap gap-2"><button className={kb()} type="button" onClick={() => act("lesson", undefined, l.id)}>Open the lesson</button></div>
          </div>
        </details>
      ))}
    </div>
  );
}
