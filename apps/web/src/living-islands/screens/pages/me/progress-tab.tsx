/* Me > Progress (prototype pgmod.js progressTab for Maths; regmod.js v25.17 progEnglish, progPatterns, progAll and the
 * All | English | Maths | GAT chips). Buttons that leave the page go through `act` (PageProps.onAction).
 * Phase 35 (1 Dec 2026, grown-up look plan 5, Progress row): numbers first (the summary card already leads). In Focus a
 * readiness band sits at the top: the readiness band and % of marks (once the check is taken) against the days left to
 * the test (daysToTest from the profile's test month).
 * Calm islands (Dec 2026, direction item 3): data cards. Stat tiles with Fraunces numbers, numbered card labels, a
 * range bar for readiness now against the Ahead band (80% and up, the report's own cut-off) and a grid of squares
 * for the latest GAT mock (one square per question).
 * Audit fixes (2 Dec 2026, design/audit-2026-12-02/00-fix-list.md, batch 3):
 *   F-010  one gold button per view (the "next" card's); row and side buttons are the white secondary pill. Passed and
 *          learned are mint, Island passed is ink, retry is a coral tint: the five calm tokens, no off-palette colours.
 *   F-011  no text under 13px. F-055: every row button names its lesson for screen readers, and is 36px or more.
 *   F-057  stat lines wrap to two lines; the skill meter legend is behind "What the colours mean"; readiness has one
 *          entry, the band at the top (the old readiness card is now "This week").
 *   F-079  no section numbers (these cards are not steps). Decision 1: the queue is "Review"; decision 2: readiness
 *          is the band plus marks ("On track, 66 of 112 marks"). */
import { daysToTest, useTestMonth, useTryAgainCounts } from "../../../student-store";
import { WeekIslands, useWeek } from "../../../components/calm-app/calm-ui";
import { useFocusLook } from "../../../lib/look";
import { useState, type CSSProperties, type ReactNode } from "react";

import { ISLANDS, MODULES, RULES } from "../../../course";
import { SUBJECTS } from "../../../sample-data";
import type { MapProgress, Player, Subject } from "../../../types";
import {
  EN_SAMPLE, GAT_SAMPLE, PG_STATE, PT_ACC, RECHECK_READY_SAMPLE, WEEK_SAMPLE, readinessLine,
  enCounts, enLessonStates, mathsCounts, mathsData, mathsNextShort, ptCounts, ptPractised,
  type CheckpointRow, type LessonRow, type LessonState, type NextAction,
} from "./data";
import { ChipIcon, FlagIcon, ProgRing } from "./icons";
import { MasteryLegend, MasteryMeter } from "../../../components/mastery-meter";
import { masteryAt, slipShort, type MasteryLog } from "../../review/mastery";
import { masteryFromState } from "../../../lib/mastery";
import { useLiveData } from "../../../api/live-data";
import { needToPass } from "../../../content/course-summary";
import { FOCUS, PHEAD, card, eye, h2, kb, pbadge, small } from "./ui";
import { SCROLL_HINT, useCompact } from "../../../components/compact";
import { GatReviewNote } from "../../gat/gat-review-note";
import { DISPLAY, WaffleGrid } from "../../../components/calm/calm";

export type ProgSubject = Subject | "all";

export interface ProgressTabProps {
  player: Player;
  progress: MapProgress;
  subject: ProgSubject;
  onSubject: (s: ProgSubject) => void;
  /** The chips were just used (plays the prototype's fade-in). */
  fresh: boolean;
  /** Whether the readiness report is there (the sample one in this port). */
  readiness: boolean;
  onTab: (tab: string) => void;
  act: (target: string) => void;
  goMap: () => void;
  /** This session's skill meter events (the shell's mastery log). */
  mastery?: MasteryLog;
}

const acc = (s: Subject) => ({ "--acc": SUBJECTS[s].accent }) as CSSProperties;
const islandKey = (i: number) => ISLANDS[i]?.key ?? String(i);

/* Class bundles for this tab (the prototype's pg* classes in pages.css). */
const CARD_IN = "animate-[li-cardin_.38s_cubic-bezier(.2,.8,.2,1)_both]"; // keyframes in me-anim.css
/** A Progress card: the page card with the tab's tighter 8px gap, sliding in after a chip switch. */
const pcard = (fresh: boolean, pos: string, o: Parameters<typeof card>[1] = {}, cc = false) => `${card(pos, { gap: "gap-2", ...o }, cc)} ${fresh ? CARD_IN : ""}`;
const PHEAD_H2 = h2();
/** Lesson states and checkpoint states: colour of the segment / legend swatch, and of the pill. */
/* F-010: the five calm tokens. Not started cream grey, started sea, learned mint, Island passed ink, retry coral tint.
 * Gold is kept for the main button only. */
const SEG: Record<string, string> = { ns: "bg-[#ece9e0]", ip: "bg-[#a9d2cb]", pf: "bg-[#17796f]", ms: "bg-[#0f3d40]", rr: "bg-[#f0b9a8]" };
const PILL_TONE: Record<string, string> = {
  "s-ns": "border-transparent bg-[#f3f1ea] text-[#4e6667]", "c-locked": "border-transparent bg-[#f3f1ea] text-[#4e6667]",
  "s-ip": "border-[#a9d2cb] bg-[#e6f0ef] text-ns-ink", "c-in_progress": "border-[#a9d2cb] bg-[#e6f0ef] text-ns-ink",
  "s-rr": "border-[#f0b9a8] bg-[#fbeee9] text-[#8a3418]",
  "s-pf": "border-[#17796f] bg-[#e5f2ee] text-[#0e5f57]",
  "s-ms": "border-[#0f3d40] bg-[#0f3d40] text-white", "c-passed": "border-[#0f3d40] bg-[#0f3d40] text-white",
  "c-available": "border-[#e0b65c] bg-[#fdf5e1] text-ns-ink",
};
const pillCls = (tone: string) => `justify-self-start whitespace-nowrap rounded-full border px-[9px] py-[3px] text-[13px] font-bold ${PILL_TONE[tone] ?? "border-transparent"}`;
const BAR = "mt-[3px] h-2 overflow-hidden rounded-full bg-[#ece9e0]";
const BAR_I = "block h-full rounded-full bg-[#17796f]";
const LIST_D = "flex min-h-0 flex-1 flex-col gap-[6px] overflow-y-auto pr-1";
const LIST_C = "flex flex-col gap-[6px]";
const ROW = "flex-none rounded-[16px] border-2 bg-white [@media(hover:hover)]:[transition:transform_.15s_ease,box-shadow_.15s_ease]";
const HEAD = "grid w-full items-center gap-[10px] rounded-[12px] px-[10px] py-[7px] text-left text-ns-ink hover:bg-[#fbf4e4]";
const NUM = "flex h-[30px] items-center justify-center font-bold";
const NAME = "flex min-w-0 flex-col [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:whitespace-nowrap [&_b]:text-[15px] [&_em]:text-[13px] [&_em]:not-italic [&_em]:text-[#4e6667]";
const LEGEND = "flex flex-wrap gap-x-[14px] gap-y-1 text-[13px] text-[#4e6667] [&_span]:inline-flex [&_span]:items-center [&_span]:gap-[5px] [&_i]:inline-block [&_i]:h-[10px] [&_i]:w-[14px] [&_i]:rounded-[4px]";
const BIG = "flex flex-col li-title font-ns text-[16px] font-bold leading-[1.1] [&_small]:font-ns [&_small]:text-[13px] [&_small]:font-bold [&_small]:leading-[1.2] [&_small]:text-[#4e6667]";
const PUSH = "self-start mt-auto"; // the button at the bottom of a side card

function PgStat({ eye: label, big, of, small: line, bar }: { eye: string; big: ReactNode; of?: ReactNode; small?: string; bar?: number }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[3px] rounded-[16px] bg-[#e6f0ef] px-3.5 py-2" data-stat-tile>
      <span className="whitespace-nowrap text-[13px] font-semibold text-[#4e6667]">{label}</span>
      <b className={`${DISPLAY} text-[30px] font-semibold leading-[1.05] tracking-[-0.02em] text-ns-ink`}>{big}{of !== undefined && <small className="font-[family-name:var(--font-figtree,Figtree)] text-[14px] font-semibold tracking-normal text-[#4e6667]"> {of}</small>}</b>
      {bar !== undefined ? <span className={BAR}><i className={BAR_I} style={{ width: `${Math.round(bar * 100)}%` }} /></span> : <span className={small("text-[13px]", "line-clamp-2 leading-[1.3]")}>{line}</span>}
    </div>
  );
}

export function ProgressTab(props: ProgressTabProps) {
  /* port slice 6: in the app only Maths reads the API so far; English and GAT come with their slices */
  const live = useLiveData();
  const subject: ProgSubject = live ? "maths" : props.subject;
  const { onSubject } = props;
  const chips: { key: ProgSubject; label: string; acc: string; fill: string }[] = live
    ? [{ key: "maths", label: SUBJECTS.maths.label, acc: SUBJECTS.maths.accent, fill: SUBJECTS.maths.fill }]
    : [
      { key: "all", label: "All", acc: "#0f3d40", fill: "#0f3d40" },
      ...(["english", "maths", "patterns"] as Subject[]).map((s) => ({ key: s, label: SUBJECTS[s].label, acc: SUBJECTS[s].accent, fill: SUBJECTS[s].fill })),
    ];
  const cc = useCompact();
  const focus = useFocusLook();
  return (
    <>
      {focus && <ReadinessBand readiness={props.readiness} onTab={props.onTab} act={props.act} />}
      <div className="contents" key={subject}>
        {subject === "english" ? <ProgEnglish {...props} /> : subject === "patterns" ? <ProgPatterns {...props} /> : subject === "all" ? <ProgAll {...props} /> : <ProgMaths {...props} subject={subject} />}
      </div>
      <div className={cc ? `order-first -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] ${SCROLL_HINT}` : "absolute right-10 top-[76px] z-[2] flex gap-2"} role="group" aria-label="Subject">
        {chips.map((t) => {
          const on = subject === t.key;
          return (
            <button key={t.key} type="button" style={{ "--acc": t.acc, "--accf": t.fill } as CSSProperties} aria-pressed={on} onClick={() => onSubject(t.key)}
              className={`${cc ? "flex-none" : ""} inline-flex h-[38px] cursor-pointer items-center gap-[7px] rounded-[20px] border-[3px] border-b-4 border-ns-dark pl-[10px] pr-[14px] font-ns text-[14px] font-bold leading-none [transition:transform_.15s_ease,background_.2s_ease,color_.2s_ease] hover:[transform:translateY(-1px)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:active:not-disabled:translate-y-0 ${on ? "bg-[var(--accf)] text-white" : "bg-[#fffaf0] text-ns-ink"}`}>
              <ChipIcon subject={t.key} className={`h-[18px] w-[18px] ${on ? "text-white" : "text-[var(--acc)]"}`} /><span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/* ---------------- Focus: readiness against the test date (phase 35) ---------------- */

function ReadinessBand({ readiness, onTab, act }: Pick<ProgressTabProps, "readiness" | "onTab" | "act">) {
  const cc = useCompact();
  const month = useTestMonth();
  const guess = month === "Not sure yet";
  const days = Math.max(0, daysToTest(month));
  const test = guess ? "the test (April 2027 if you are not sure yet)" : `your ${month} test`;
  const link = `cursor-pointer border-0 bg-transparent p-0 text-[14px] font-bold text-[#17796f] underline underline-offset-2 ${FOCUS}`;
  return (
    <div className={cc ? "order-first flex flex-col gap-1 rounded-[16px] bg-[#e6f0ef] px-4 py-3" : "absolute left-[400px] right-10 top-[22px] z-[2] flex h-[46px] items-center gap-4 rounded-full bg-[#e6f0ef] px-5"} data-readiness-band>
      {readiness ? (
        <span className="text-[15px] text-ns-ink"><b>{readinessLine()}</b> on the readiness check</span>
      ) : (
        <span className="text-[15px] text-ns-ink"><b>No readiness band yet</b></span>
      )}
      <span className={small(cc ? "text-[14px]" : "text-[14px]", cc ? "" : "whitespace-nowrap")}><b className="text-ns-ink">{days} days</b> to {test}</span>
      <button className={`${link} ${cc ? "min-h-11 self-start" : "ml-auto whitespace-nowrap"}`} type="button" onClick={() => (readiness ? onTab("readiness") : act("readiness"))}>{readiness ? "See the report" : "Take the readiness check"}</button>
    </div>
  );
}

/* ---------------- Maths ---------------- */

function pill(st: LessonState) { return <span className={pillCls(`s-${PG_STATE[st][1]}`)}>{PG_STATE[st][0]}</span>; }

const SM_G_OFF = "disabled:opacity-55"; // a disabled white button on this tab is faded

function LessonButton({ l, act }: { l: LessonRow; act: (t: string) => void }) {
  const at = `${islandKey(l.island)}:${l.k}`;
  /* F-055: the visible word first, then the lesson, so a screen reader's button list says which lesson */
  const name = (w: string) => `${w}: ${l.title}`;
  if (!l.unlocked) return <button className={kb("g", "sm", SM_G_OFF)} type="button" disabled title="Finish the lesson before it first" aria-label={name("Locked")}>Locked</button>;
  if (!l.hasContent) return <span className={small("text-[13px]", "justify-self-end text-right")}>Not in the course yet</span>;
  if (l.state === "not_started") return <button className={kb("g", "sm")} type="button" aria-label={name("Start")} onClick={() => act(`lesson:${at}`)}>Start</button>;
  if (l.state === "in_progress") return <button className={kb("g", "sm")} type="button" aria-label={name("Continue")} onClick={() => act(`lesson:${at}`)}>Continue</button>;
  if (l.state === "practice_completed") return <button className={kb("g", "sm")} type="button" aria-label={name("Practise again")} onClick={() => act(`retry:${at}`)}>Practise again</button>;
  return <button className={kb("g", "sm", SM_G_OFF)} type="button" aria-label={name("Practise")} onClick={() => act(`practise:${at}`)}>Practise</button>;
}

const CP_PILL: Record<CheckpointRow["state"], string> = { passed: "Passed", in_progress: "In progress", available: "Open", locked: "Locked" };
const CP_HEAD: Record<CheckpointRow["state"], string> = { passed: "Island passed", in_progress: "Checkpoint started", available: "Checkpoint open", locked: "Checkpoint locked" };

const LESSON_LI = "grid grid-cols-[26px_minmax(0,1fr)_126px_80px_72px_112px] items-center gap-2 border-t-2 border-dashed border-[#f3ead6] py-[6px]";
/** Phone and tablet: number and title on top, then the pill, numbers and button wrap underneath. */
const LESSON_LI_C = "grid grid-cols-[26px_minmax(0,1fr)] items-start gap-x-2 gap-y-1.5 border-t-2 border-dashed border-[#f3ead6] py-2 [&>*:nth-child(n+3)]:col-start-2 [&_b]:line-clamp-none!";
const PGN = "flex h-[26px] w-[26px] items-center justify-center rounded-full text-[13px] font-black text-[#4e6667]";
const PGT = "flex min-w-0 flex-col [&_b]:line-clamp-2 [&_b]:text-[14px] [&_b]:leading-[1.25] [&_em]:text-[13px] [&_em]:not-italic [&_em]:text-[#4e6667]";

function CheckpointLine({ c, act }: { c: CheckpointRow; act: (t: string) => void }) {
  const isl = ISLANDS[c.island]!, cc = useCompact();
  const word = c.state === "in_progress" ? "Resume" : c.lastPct != null ? "Retake" : "Start checkpoint";
  const b = c.state === "passed" ? <span className="justify-self-end text-[13px] font-black text-[#0e5f57]">Passed</span>
    : c.state === "locked" ? <button className={kb("g", "sm", SM_G_OFF)} type="button" disabled aria-label={`Locked: ${isl.code} checkpoint`}>Locked</button>
    : <button className={kb("g", "sm")} type="button" aria-label={`${word}: ${isl.code} checkpoint`} onClick={() => act(`checkpoint:${isl.key}`)}>{word}</button>;
  const info = c.hasQuestions ? `${c.questionCount} questions · pass with ${needToPass(c.questionCount)} of ${c.questionCount}` : "Level 2 checkpoint questions aren't written yet";
  return (
    <li className={cc ? LESSON_LI_C : LESSON_LI}>
      <span className={`${PGN} bg-[#fff8e6]`}><FlagIcon className="h-[18px] w-[18px]" /></span>
      <span className={PGT}><b>{isl.code} checkpoint</b><em>{info}{c.lastPct != null ? ` · last score ${c.lastPct}%` : ""}</em></span>
      <span className={pillCls(`c-${c.state}`)}>{CP_PILL[c.state]}</span><span /><span />{b}
    </li>
  );
}

export const NEXT_BTN: Record<Exclude<NextAction["type"], "course_complete">, string> = {
  resume_checkpoint: "Resume checkpoint", start_checkpoint: "Start checkpoint", retry_practice: "Practise again", continue_lesson: "Continue lesson", start_lesson: "Start lesson",
};
export function nextTarget(na: NextAction): string {
  if (na.type === "course_complete") return "";
  if (!("k" in na)) return `checkpoint:${islandKey(na.island)}`;
  return `${na.type === "retry_practice" ? "retry" : "lesson"}:${islandKey(na.island)}:${na.k}`;
}

/* The four cards that sit in the same places for every subject. */
/* calm: the four stat tiles sit straight on the page (no card around them) */
const SUM = (f: boolean, cc = false) => `${cc ? "relative flex min-w-0 flex-row flex-wrap [&>*]:basis-[40%]" : "absolute left-10 top-[156px] flex h-[118px] w-[760px] flex-row"} box-border gap-[10px] [&>*]:py-3 ${f ? CARD_IN : ""}`;
const ISL = (f: boolean, cc = false) => pcard(f, "left-10 top-[290px] h-[486px] w-[760px]", { pad: cc ? "px-3 pb-[10px] pt-[14px]" : "px-4 pb-[10px] pt-[14px]" }, cc);
const NEXT = (f: boolean, cc = false) => pcard(f, "left-[820px] top-[156px] h-[198px] w-[420px]", {}, cc);
const RETRY = (f: boolean, cc = false) => pcard(f, "left-[820px] top-[370px] h-[148px] w-[420px]", {}, cc);
const READY = (f: boolean, cc = false) => pcard(f, "left-[820px] top-[534px] h-[242px] w-[420px]", {}, cc);
const NEXT_H2 = h2("!text-[20px] leading-[1.2]");
const NEXT_P = small("text-[13px]", "line-clamp-4"); /* F-057: the guidance is the useful part, so less of it is cut */

function ProgMaths({ player, progress, readiness, fresh, act, goMap, mastery }: ProgressTabProps) {
  /* QA T2-10: Review numbers from the same list as the Review list page and the Practise card */
  const ta = useTryAgainCounts(), live = useLiveData();
  /* port slice 6: in the app every number comes from GET /progress and the learning home */
  const d0 = live?.maths ?? mathsData(progress, player);
  const d = !live && ta && !d0.first ? { ...d0, retryTotal: ta.due, scheduled: ta.scheduled, nextDue: ta.due ? "today" : ta.next } : d0;
  const c = mathsCounts(d), na = d.next, first = d.first;
  const cur = progress.maths.island, finale = cur >= ISLANDS.length;
  const startIsland = finale ? ISLANDS.length - 1 : cur;
  const [level, setLevel] = useState<0 | 1>(() => (finale || ISLANDS[cur]?.level === 2 ? 1 : 0));
  const [open, setOpen] = useState<Record<number, boolean>>(() => ({ [startIsland]: true }));
  const a = level === 0 ? 0 : 10, b = level === 0 ? 10 : ISLANDS.length;
  const rows = ISLANDS.slice(a, b).map((isl, j) => ({ isl, i: a + j }));
  const recheck = !live && !first && !finale && ISLANDS[cur]?.level === 1 && progress.maths.lessonsDone > 0 && RECHECK_READY_SAMPLE; /* no recheck in the beta (Q3-3) */

  const cc = useCompact();
  const week = useWeek(false);
  return (
    <>
      <div className={SUM(fresh, cc)}>
        <PgStat eye="Lessons done" big={c.prof} of={`of ${c.total}`} bar={c.prof / c.total} />
        <PgStat eye="Islands passed" big={c.mastered} of={`of ${c.cps}`} small={c.mastered === 0 ? "Pass the checkpoint to sail on" : c.mastered >= c.cps ? "Every island passed" : "Pass the next checkpoint to sail on"} />
        <PgStat eye="Questions answered" big={c.res} small={c.res ? `${c.pct}% right in the end` : "None yet"} />
        <PgStat eye="To review" big={d.retryTotal} small={d.nextDue ? `Next review ${d.nextDue}` : "Nothing scheduled"} />
      </div>

      <div className={ISL(fresh, cc)}>
        <div className={PHEAD}>
          <h2 className={PHEAD_H2}>Islands</h2>
          <div className="flex gap-[6px]" role="tablist" aria-label="Level">
            {["Level 1", "Level 2"].map((t, k) => (
              <button key={t} type="button" role="tab" aria-selected={k === level} onClick={() => setLevel(k as 0 | 1)}
                className={`cursor-pointer rounded-[12px] border-2 border-b-4 px-3 py-[5px] text-[13px] font-extrabold text-ns-ink ${FOCUS} transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${k === level ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`}>{t}</button>
            ))}
          </div>
        </div>
        <div className={LEGEND}>
          {(["not_started", "in_progress", "practice_completed", "proficient", "mastered"] as LessonState[]).map((k) => (
            <span key={k}><i className={SEG[PG_STATE[k][1]]} />{PG_STATE[k][0]}</span>
          ))}
        </div>
        <div className={cc ? LIST_C : LIST_D}>
          {rows.map(({ isl, i }) => {
            const ls = d.lessons.filter((l) => l.island === i), cp = d.checkpoints[i]!, isOpen = !!open[i], here = i === cur && !finale;
            const pf = ls.filter((l) => l.state === "proficient" || l.state === "mastered").length;
            return (
              <div key={isl.key} className={`${ROW} ${here ? "border-[#f2a93b]" : "border-[#efe4cc]"}`}>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}
                  className={`${HEAD} cursor-pointer ${cc ? "min-h-12 grid-cols-[30px_minmax(0,1fr)_16px] [&>*:nth-child(3)]:col-span-full [&>*:nth-child(3)]:row-start-2 [&>*:nth-child(4)]:col-[2] [&>*:nth-child(4)]:row-start-3" : "grid-cols-[30px_minmax(0,1fr)_150px_132px_16px]"} ${FOCUS}`}>
                  <span className={`${NUM} w-[30px] rounded-full text-[15px] ${here ? "bg-[#f2a93b] text-ns-ink" : "bg-[#1b7f88] text-white"}`}>{isl.n}</span>
                  <span className={NAME}><b>{isl.code} · {isl.title}</b><em>{pf} of {ls.length} done{here && !first ? " · you are here" : ""}</em></span>
                  <span className="flex gap-[3px]" role="img" aria-label={`${pf} of ${ls.length} lessons done`}>
                    {ls.map((l) => <i key={l.k} className={`h-3 flex-1 rounded-[4px] ${SEG[PG_STATE[l.state][1]]}`} />)}
                  </span>
                  <span className={pillCls(`c-${cp.state}`)}>{CP_HEAD[cp.state]}</span>
                  <span className={`${cc ? "col-[3] row-start-1" : ""} text-[22px] leading-none text-[#4e6667] [transition:transform_.2s] motion-reduce:[transition:none] ${isOpen ? "[transform:rotate(90deg)]" : ""}`} aria-hidden>›</span>
                </button>
                {isOpen && (
                  <ul className="flex flex-col px-[10px] pb-2 pt-[2px]">
                    {/* F-057: the second legend (skill meter) folds away */}
                    <li className="py-1"><details className="text-[13px] text-[#4e6667] [&_summary]:min-h-9 [&_summary]:cursor-pointer [&_summary]:font-bold [&_summary]:text-ns-ink"><summary className="flex items-center rounded-[8px] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">What the colours mean</summary><span className="flex flex-wrap items-center gap-2 pt-1"><b className="text-ns-ink">Skill meter:</b><MasteryLegend /></span></details></li>
                    {ls.map((l) => {
                      const sm = live ? masteryFromState(l.state) : masteryAt(progress.maths, i, l.k, mastery), slip = slipShort(sm);
                      return (
                      <li key={l.k} className={cc ? LESSON_LI_C : LESSON_LI}>
                        <span className={`${PGN} bg-[#f3ead6]`}>{l.position}</span>
                        <span className={PGT}><b>{l.title}</b><span className="my-[2px]"><MasteryMeter m={sm} wide /></span><em className={slip ? "text-[#8a3418]!" : undefined}>{slip ?? (l.resolved ? `${l.resolved} of ${l.questionCount} questions${l.gaveUp ? ` · Show me how used ${l.gaveUp}×` : ""}` : `${l.questionCount} practice questions`)}</em></span>
                        {pill(l.state)}
                        <span className={`${BIG} text-ns-ink`}>{l.resolved ? <>{l.pct}%<small>right</small></> : null}</span>
                        <span className={`${BIG} text-[#8a3418]`}>{l.retry ? <>{l.retry}<small>to review</small></> : null}</span>
                        <LessonButton l={l} act={act} />
                      </li>
                      );
                    })}
                    <CheckpointLine c={cp} act={act} />
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className={NEXT(fresh, cc)} data-tile="sea">
        <h2 className={NEXT_H2}>{na.title}</h2>
        <p className={NEXT_P}>{na.description}</p>
        {na.type === "course_complete"
          ? <button className={kb("p", "md", PUSH)} type="button" onClick={goMap}>Back to the map</button>
          : <button className={kb("p", "md", PUSH)} type="button" onClick={() => act(nextTarget(na))}>{NEXT_BTN[na.type]}</button>}
      </div>

      <div className={RETRY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Review</h2>{d.retryTotal ? <span className={pbadge()}>{d.retryTotal} to review today</span> : <span className={pbadge("ok")}>All clear</span>}</div>
        <p className={small()}>{first ? "Questions you get wrong come back here a few days later." : `${d.scheduled} questions are scheduled. ${d.retryTotal ? "Some are ready to review today, up to 5 a day." : d.nextDue ? `The next one comes back ${d.nextDue}.` : "Nothing is waiting."}`}</p>
        <div className="mt-auto flex flex-wrap gap-2">
          <button className={kb("g", "md", `${PUSH} ${SM_G_OFF}`)} type="button" disabled={first} onClick={() => act("try-again")}>See the list</button>
        </div>
      </div>

      {/* F-057: readiness has one entry (the band at the top of the tab), so this slot shows the week and the recheck */}
      <div className={READY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>This week</h2></div>
        <WeekIslands days={week} title="Days practised" />
        {recheck ? (
          <>
            <p className={small()}>A recheck is ready: a few questions on lessons you finished weeks ago, to show they stuck.</p>
            <button className={kb("g", "md", PUSH)} type="button" onClick={() => act("recheck")}>Start recheck</button>
          </>
        ) : <p className={small()}>Short practice on most days keeps what you learned. {readiness ? "" : "The readiness check at the top shows where to start."}</p>}
      </div>
    </>
  );
}

/* ---------------- English ---------------- */

function ProgEnglish({ progress, fresh, act }: ProgressTabProps) {
  const c = enCounts(progress), e = progress.english;
  const firstDone = e.done.length === 1 ? MODULES[e.done[0]!] : undefined;
  const chest = "flex flex-1 flex-col items-center rounded-[12px] py-[6px] text-[13px] font-bold text-[#4e6667] [&_b]:font-[family-name:var(--font-display)] [&_b]:text-[22px] [&_b]:font-semibold [&_b]:leading-[1.1] [&_b]:text-ns-ink";
  const cc = useCompact();
  return (
    <>
      <div className={SUM(fresh, cc)}>
        <PgStat eye="Lessons done" big={c.pf} of={`of ${c.tot}`} bar={c.tot ? c.pf / c.tot : 0} />
        <PgStat eye="Stops finished" big={c.stops} of={`of ${MODULES.length}`} small={firstDone ? `${firstDone.code} ${firstDone.title} learned` : `${c.stops} stops learned`} />
        <PgStat eye="Words met" big={e.wordsMet} small={`${EN_SAMPLE.knownWell} learned · ${e.wordsDue} to review`} />
        <PgStat eye="Right first try" big={`${EN_SAMPLE.rightFirstTry}%`} small="In English practice" />
      </div>

      <div className={ISL(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Harbour stops</h2><span className={small()}>Stage A: words and sentences · B: cloze and reading · C: writing</span></div>
        <div className={LEGEND}><span><i className={SEG.ns} />Not started</span><span><i className={SEG.ip} />Started</span><span><i className={SEG.pf} />Learned</span></div>
        <div className={cc ? LIST_C : LIST_D}>
          {MODULES.map((m, k) => {
            const st = enLessonStates(progress, k), pf = st.filter((x) => x === "pf").length, cur = k === e.module, done = e.done.includes(k);
            const p = m.soon ? <span className={pillCls("c-locked")}>Coming soon</span> : done ? <span className={pillCls("s-pf")}>Learned</span> : cur ? <span className={pillCls("s-ip")}>Started</span> : <span className={pillCls("s-ns")}>Not started</span>;
            return (
              <div key={m.code} className={`${ROW} ${cur ? "border-[#f2a93b]" : "border-[#efe4cc]"}`}>
                <div className={`${HEAD} cursor-default ${cc ? "grid-cols-[40px_minmax(0,1fr)] [&>*:nth-child(n+3)]:col-start-2" : "grid-cols-[40px_minmax(0,1fr)_150px_110px_0]"}`}>
                  <span className={`${NUM} w-10 rounded-[10px] text-[13px] ${cur ? "bg-[#f2a93b] text-ns-ink" : "bg-ns-coral-strong text-white"}`}>{m.code}</span>
                  <span className={NAME}><b>{m.title}</b><em>Stage {m.stage} · {pf} of {m.lessons} done{cur ? " · you are here" : ""}</em></span>
                  <span className="flex gap-[3px]">{st.map((x, j) => <i key={j} className={`h-3 flex-1 rounded-[4px] ${SEG[x] ?? ""}`} />)}</span>
                  {p}<span />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={NEXT(fresh, cc)} data-tile="sea">
        <h2 className={NEXT_H2}>{EN_SAMPLE.next.title}</h2>
        <p className={NEXT_P}>{EN_SAMPLE.next.description}</p>
        <button className={kb("p", "md", PUSH)} type="button" onClick={() => act(`english-lesson:${MODULES[e.module]?.code ?? e.module}:${e.lesson}`)}>Continue lesson</button>
      </div>

      <div className={RETRY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Word chest</h2><span className={pbadge()}>{e.wordsDue} to review today</span></div>
        <div className="flex items-stretch gap-2">
          <span className={`${chest} bg-[#f6ecd6]`}><b>{EN_SAMPLE.chest.new}</b>new</span>
          <span className={`${chest} bg-[#f6ecd6]`}><b>{EN_SAMPLE.chest.learning}</b>started</span>
          <span className={`${chest} bg-[#dff0ea]`}><b>{EN_SAMPLE.chest.known}</b>learned</span>
        </div>
      </div>

      <div className={READY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Writing</h2><span className={pbadge("soft")}>From E6</span></div>
        <p className={small()}>One composition of about 300 words, marked by a trained marker within 72 hours. Writing opens at stop E6, Prompt to plan.</p>
        <div className="mt-auto flex flex-wrap gap-[6px] [&_span]:rounded-full [&_span]:border-2 [&_span]:border-[#eba48f] [&_span]:bg-[#fbe9e3] [&_span]:px-[10px] [&_span]:py-[3px] [&_span]:text-[13px] [&_span]:font-extrabold [&_span]:text-[#9a3a24]">
          <span>E6 Plan</span><span>E7 Paragraphs</span><span>E8 Language</span><span>E9 Full essays</span>
        </div>
      </div>
    </>
  );
}

/* ---------------- GAT ---------------- */

const DAY: Record<string, string> = { now: "border-2 border-dashed border-[#0f3d40] bg-white", off: "bg-[#ece9e0]", hi: "bg-[#17796f]", mid: "bg-[#a9d2cb]" };

function ProgPatterns({ progress, fresh, act }: ProgressTabProps) {
  const c = ptCounts(progress), daily = progress.gat.dailyDone, got = GAT_SAMPLE.dailyGot;
  const nx = RULES.find((r) => !ptPractised(progress, r.id));
  const days = [...GAT_SAMPLE.last14, daily ? got : -1];
  const cc = useCompact();
  return (
    <>
      <div className={SUM(fresh, cc)}>
        <PgStat eye="Lessons learned" big={c.done} of={`of ${c.tot}`} bar={c.done / c.tot} />
        <PgStat eye="Daily puzzles" big={GAT_SAMPLE.dailyDays} of="days" small={daily ? `Today's 5 done · ${got} of 5` : "Today's 5 not done yet"} />
        <PgStat eye="Puzzles solved" big={GAT_SAMPLE.solved} small={`${GAT_SAMPLE.firstTry}% right first try`} />
        <PgStat eye="Best mock" big={GAT_SAMPLE.bestMock.got} of={`of ${GAT_SAMPLE.bestMock.max}`} small={GAT_SAMPLE.bestMock.line} />
      </div>

      <div className={ISL(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>The {RULES.length} lessons</h2><span className={small()}>Easiest first. Accuracy is from your drills and Today&apos;s 5.</span><GatReviewNote tag /></div>
        <div className={cc ? LIST_C : LIST_D}>
          {RULES.map((f, k) => {
            const ok = ptPractised(progress, f.id), a = PT_ACC[f.id] ?? 0, st = !ok ? "Not started" : a >= 80 ? "Strong" : "Getting there";
            return (
              <div key={f.id} className={`${ROW} border-[#efe4cc]`}>
                <div className={`${HEAD} cursor-default ${cc ? "grid-cols-[30px_minmax(0,1fr)_auto] [&>*:nth-child(3)]:col-span-2 [&>*:nth-child(3)]:col-start-2 [&>*:nth-child(4)]:col-start-2" : "grid-cols-[30px_minmax(0,1fr)_120px_90px_64px]"}`}>
                  <span className={`${NUM} w-[30px] rounded-full bg-[#c87a1e] text-[15px] text-white`}>{k + 1}</span>
                  <span className={`${NAME} [&_em]:overflow-hidden [&_em]:text-ellipsis [&_em]:whitespace-nowrap`}><b>{f.name}</b><em>{f.short}</em></span>
                  <span className="flex items-center gap-[6px]"><span className={`${BAR} flex-1`}><i className={BAR_I} style={{ width: `${a}%`, background: a >= 80 ? "#17796f" : a >= 60 ? "#a9d2cb" : "#f0b9a8" }} /></span><small className="w-[34px] text-right text-[13px] font-black text-[#4e6667]">{a ? `${a}%` : "–"}</small></span>
                  <span className={pillCls(st === "Strong" ? "s-pf" : st === "Getting there" ? "s-ip" : "s-ns")}>{st}</span>
                  <button className={kb("g", "xs", SM_G_OFF)} type="button" aria-label={`${ok ? "Drill" : "Learn"}: ${f.name}`} onClick={() => act(`${ok ? "gat-drill" : "gat-lesson"}:${f.id}`)}>{ok ? "Drill" : "Learn"}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={NEXT(fresh, cc)} data-tile="sea">
        <h2 className={NEXT_H2}>{nx ? `Learn the rule: ${nx.name}` : "Sit a timed mock"}</h2>
        <p className={NEXT_P}>{nx ? `${nx.short} About 5 minutes, then a short drill.` : "Every rule is drilled. A mock shows how you do against the clock."}</p>
        <button className={kb("p", "md", PUSH)} type="button" onClick={() => act(nx ? `gat-lesson:${nx.id}` : "gat-mock:2024")}>{nx ? "Learn it" : "Start a mock"}</button>
      </div>

      <div className={RETRY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Mocks</h2><span className={pbadge("soft")}>1 taken</span></div>
        {/* calm: the latest mock as a grid of squares, one per question, right ones in mint */}
        <div className={cc ? "flex flex-col gap-2" : "flex items-center gap-4"}>
          <WaffleGrid got={GAT_SAMPLE.bestMock.got} max={GAT_SAMPLE.bestMock.max} cols={20} size={cc ? 11 : 8} gap={cc ? 3 : 2} label={`Mock 1: ${GAT_SAMPLE.bestMock.got} of ${GAT_SAMPLE.bestMock.max} right`} />
          <div className="flex min-w-0 flex-col">
            <b className={`${DISPLAY} text-[26px] font-semibold leading-none tracking-[-0.02em] text-ns-ink`}>{GAT_SAMPLE.bestMock.got}<small className="font-[family-name:var(--font-figtree,Figtree)] text-[13px] font-semibold tracking-normal text-[#4e6667]"> of {GAT_SAMPLE.bestMock.max}</small></b>
            <span className="text-[13px] text-[#4e6667]">Mock 1 · 60 min · {GAT_SAMPLE.bestMock.date}</span>
          </div>
        </div>
      </div>

      <div className={READY(fresh, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Last 14 days</h2><span className={pbadge("ok")}>{daily ? "Today done" : "Today waiting"}</span></div>
        <p className={small()}>Today&apos;s 5, day by day. Dark green is 4 or 5 right.</p>
        <div className="grid grid-cols-[repeat(14,1fr)] gap-1">
          {days.map((n, i) => <i key={i} className={`h-[26px] rounded-[6px] ${DAY[n < 0 ? "now" : n === 0 ? "off" : n >= 4 ? "hi" : "mid"]}`} title={n < 0 ? "Today" : n === 0 ? "No puzzles" : `${n} of 5`} />)}
        </div>
        <div className="mt-auto"><button className={kb("g", "sm", `${PUSH} ${SM_G_OFF}`)} type="button" onClick={() => act(daily ? "gat-home" : "gat-daily")}>{daily ? "See patterns" : "Do Today's 5"}</button></div>
      </div>
    </>
  );
}

/* ---------------- All ---------------- */

function ProgAll({ player, progress, fresh, onSubject }: ProgressTabProps) {
  const cc = useCompact();
  const md = mathsData(progress, player), mc = mathsCounts(md), ec = enCounts(progress), pc = ptCounts(progress);
  const nextRule = RULES.find((r) => !ptPractised(progress, r.id));
  const gatNext = nextRule ? (progress.gat.dailyDone ? `Learn ${nextRule.name}` : `Today's 5, then learn ${nextRule.name}`) : "Sit a timed mock";
  const one = (s: Subject, title: string, pct: number, line: string, next: string) => (
    <div className={pcard(fresh, "border-t-8 border-t-[var(--acc)]", { position: "relative", gap: "gap-[10px]" })} style={acc(s)}>
      <div className="flex items-center gap-[14px]">
        <ProgRing pct={pct} col={SUBJECTS[s].accent} />
        <div className="flex flex-col gap-[2px]"><h2 className={h2("!my-0 !text-[20px]")}>{SUBJECTS[s].label}</h2><b className="text-[15px] text-ns-ink">{title}</b><span className={small()}>{line}</span></div>
      </div>
      <div className="flex flex-col gap-[2px] rounded-[12px] bg-[#f8f0dd] px-3 py-2"><span className={eye()}>Next</span><b className="text-[14px] text-ns-ink">{next}</b></div>
      <button className={kb("g", "sm", `${PUSH} ${SM_G_OFF}`)} type="button" onClick={() => onSubject(s)}>See {SUBJECTS[s].label} progress</button>
    </div>
  );
  const firstDone = ec.stops;
  return (
    <>
      <div className={cc ? "grid gap-4 @min-[560px]:grid-cols-2" : "absolute left-10 top-[156px] grid h-[300px] w-[1200px] grid-cols-3 gap-4"}>
        {one("maths", `${mc.prof} of ${mc.total} lessons`, mc.prof / mc.total, `${mc.mastered} islands passed · ${mc.res ? `${mc.pct}% right in the end` : "no questions yet"}`, mathsNextShort(md.next))}
        {one("english", `${ec.pf} of ${ec.tot} lessons`, ec.tot ? ec.pf / ec.tot : 0, `${firstDone} stop${firstDone === 1 ? "" : "s"} finished · ${progress.english.wordsMet} words met`, EN_SAMPLE.next.short)}
        {one("patterns", `${pc.done} of ${pc.tot} lessons learned`, pc.done / pc.tot, `Daily puzzles on ${GAT_SAMPLE.dailyDays} days · best mock ${GAT_SAMPLE.bestMock.got} of ${GAT_SAMPLE.bestMock.max}`, gatNext)}
      </div>

      <div className={pcard(fresh, "left-10 top-[474px] h-[302px] w-[560px]", { gap: "gap-[14px]" }, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>This week</h2><span className={small()}>{WEEK_SAMPLE.range}</span></div>
        <div className="flex h-[22px] gap-[3px] overflow-hidden rounded-[8px]">{WEEK_SAMPLE.split.map((x) => <i key={x.subject} style={{ flex: x.mins, background: x.col }} />)}</div>
        <div className="flex flex-col gap-2 text-[14px] font-bold text-[#4e6667] [&_span]:flex [&_span]:items-center [&_span]:gap-2">
          {WEEK_SAMPLE.split.map((x) => <span key={x.subject}><i className="h-3 w-3 rounded-full" style={{ background: x.col }} />{x.label} <b className="ml-auto text-ns-ink">{x.text}</b></span>)}
          <span className="border-t-2 border-dashed border-[#efe4cc] pt-2 font-black text-ns-ink">{WEEK_SAMPLE.total}</span>
        </div>
      </div>

      <div className={pcard(fresh, "left-[620px] top-[474px] h-[302px] w-[620px]", {}, cc)}>
        <div className={PHEAD}><h2 className={PHEAD_H2}>Strongest and next to work on</h2></div>
        <ul className="flex flex-col gap-[10px]">
          {WEEK_SAMPLE.strong.map((x) => (
            <li key={x.subject} className="flex flex-wrap items-center gap-[10px] rounded-[12px] border-2 border-[#efe4cc] bg-white px-3 py-[10px] text-[14px] text-[#23484a] [&_b]:text-ns-ink">
              <span className="inline-flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border-2 border-[var(--acc)] bg-[#fffaf0] text-[var(--acc)]" style={{ "--acc": x.acc } as CSSProperties}><ChipIcon subject={x.subject} className="h-[15px] w-[15px]" /></span>
              <b>Strong:</b> {x.strong} <span className="text-[#c9b98f]">·</span> <b>Next:</b> {x.next}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
