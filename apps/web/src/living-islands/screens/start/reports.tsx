"use client";

import { startHereLine, useTrack } from "../../student-store";
import { useState, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { ISLANDS } from "../../course";
import { EggBig, ShareSheet, tw } from "./ob-parts";
import { useCompact } from "../../components/compact";
import { BAND, compare, islandFor, labelOf, noWeakSpot, reasonFor, statusOf, TOPIC_STATUS, tutorsRead, type CompareRow, type FinalResult, type GroupScore, type ReadinessResult } from "./readiness-data";

/* ------------------------------------------------------------------------------------------------
 * The readiness reports (prototype newmod.js dgResultHtml, egmod.js egReport and egMeTab).
 *   FirstReport    band, marks, "Start here", Level 1 and Level 2 topic bars, strengths, what to work on next
 *   CompareReport  first and final side by side: four numbers, a pair of bars per topic, biggest gains, keep working on
 *   ReadinessTabs  Me, Readiness once both are done: "First vs final" | "First check"
 * `inMe` is the smaller version inside the Me page (the wide Readiness card). Without it the report fills the layer
 * and scrolls, and the comparison bars grow in (li-start-barin in start-anim.css).
 * ---------------------------------------------------------------------------------------------- */

const H3 = `m-0 mb-0.5 ${tw.title} text-[18px] font-semibold text-ns-ink`;
const COLS_D = "grid grid-cols-2 gap-4";
/** A Level 1 or Level 2 topics box. */
const COL = "flex min-w-0 flex-col gap-[5px] rounded-[16px] border-2 border-solid border-[#efe4cc] bg-white px-4 py-3";
/** The strengths and next-steps boxes under the topics (prototype .rcols.two > div). */
const BOX = "flex min-w-0 flex-col gap-2.5 rounded-[16px] border border-solid border-[#dcdcd2] bg-white p-5";
const BOX_P = "m-0 text-[14px] text-[#4e6667]";
const LIST = "m-0 flex flex-col gap-1.5 pl-5 text-[14px] text-ns-ink";
/** Phone and tablet: one column (two on a tablet), the report's buttons in a sticky bar at the bottom. */
const RES_C = "@container absolute inset-0 flex flex-col gap-3.5 overflow-y-auto overflow-x-hidden px-4 pt-4";
const COLS_C = "grid gap-4 @min-[560px]:grid-cols-2";
const ACTS_C = "sticky bottom-0 z-[2] -mx-4 mt-auto flex flex-wrap gap-2 border-t-2 border-[#efe4cc] bg-[#fffaf0]/95 px-4 py-3 [&>button]:min-h-12 [&>button]:flex-1";
const res = (inMe?: boolean) => `flex flex-col gap-3.5${inMe ? "" : " absolute inset-0 overflow-y-auto px-16 py-[26px]"}`;
const h1 = (inMe?: boolean) => `mb-1 mt-0.5 li-display ${inMe ? "text-[32px]" : "text-[40px]"} leading-[1.05] text-balance text-ns-ink`;
const HEAD_P = "m-0 max-w-[70ch] text-[16px] text-[#4e6667]";
const ACTS = "flex flex-none flex-col items-stretch gap-2.5";

function Bars({ groups, level }: { groups: GroupScore[]; level: 1 | 2 }) {
  const cc = useCompact();
  return (
    <>
      {groups.filter((x) => labelOf(x).level === level).map((x) => {
        const t = labelOf(x);
        return (
          <div className={`grid ${cc ? "grid-cols-[minmax(0,1fr)_56px_72px] text-[15px]" : "grid-cols-[250px_1fr_64px] text-[13px]"} items-center gap-2.5`} key={x.g}>
            <span className="min-w-0 leading-tight" title={`${t.code} · ${t.title}`}>{t.code} · {t.title}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${Math.max(3, x.pct)}%` }} /></span>
            <b title={`${x.got} of ${x.max} marks`} className={`rounded-full px-1.5 py-px text-center text-[11px] font-black ${{ not_yet: "bg-[#ffe3da] text-[#8a3418]", close: "bg-[#fdebc8] text-[#8a4a08]", ready: "bg-[#e1f5ec] text-[#0e6b47]" }[statusOf(x.pct)]}`}>{TOPIC_STATUS[statusOf(x.pct)]}</b>
          </div>
        );
      })}
    </>
  );
}

/** onStart: the "Start here" button, which opens the lesson the student should begin with.
 *  (The full check is only taken inside the app. Before sign-up there is the short public check, short-check.ts,
 *  whose rough band shows after sign-up; the old "guest" mode of this report is gone, phase 21, QA T3-16.) */
export function FirstReport({ r, stage, egg, inMe, actions, onStart }: { r: ReadinessResult; stage: Stage; egg?: boolean; inMe?: boolean; actions: ReactNode; onStart?: (target: string) => void }) {
  const start = r.start ?? r.recs[0], size = inMe ? 110 : 140;
  const isl = start && start.isl > -1 ? ISLANDS[start.isl] : undefined;
  const allReady = noWeakSpot(r);
  const track = useTrack();
  const cc = useCompact() && !inMe, COLS = cc ? COLS_C : COLS_D;
  return (
    <div className={cc ? RES_C : res(inMe)}>
      <div className={cc ? "flex flex-col items-start gap-2" : "flex items-center gap-[22px]"}>
        <div className="flex-none">{egg ? <EggBig size={cc ? 96 : size} /> : <HornbillPortrait stage={stage} size={cc ? 96 : size} mood="happy" />}</div>
        <div className="min-w-0 flex-1">
          <span className={tw.eye}>Your readiness · Mathematics</span>
          <h1 className={cc ? `${h1(true)} text-[30px]!` : h1(inMe)}>{BAND[r.band]}</h1>
          <p className={HEAD_P}><b className="text-[12px] font-black tracking-[.06em] text-[#1b7f88] uppercase">Tutor&apos;s read · </b>{tutorsRead(r)}</p>
        </div>
        {!cc && <div className={ACTS}>{actions}</div>}
      </div>
      {start && (
        <div className="flex flex-col gap-0.5 rounded-[16px] border-2 border-solid border-[#f2a93b] bg-[#fdebc8] px-[18px] py-3">
          <span className={tw.eye}>Start here · {start.t.code} {start.t.title}</span>
          <b className={`${tw.title} text-[22px] font-semibold`}>{isl ? `Island ${isl.n}, lesson ${start.lk + 1}: ` : ""}{start.lesson || start.t.title}</b>
          <span className="text-[14px] text-[#4e6667]">{allReady ? `No weak spots: ${start.got} of ${start.max} marks here, and every topic is Ready.` : `Your one biggest fix: ${start.got} of ${start.max} marks here, your lowest Level 1 topic.`} {startHereLine(track)}</span>
          {onStart && isl && <button type="button" className={`${tw.kb} mt-1 ${cc ? "min-h-12 self-stretch" : "self-start"}`} onClick={() => onStart(`lesson:${isl.key}:${start.lk}`)}>Start here</button>}
        </div>
      )}
      <div className={COLS}>
        <div className={COL}><h3 className={H3}>Level 1 topics</h3><Bars groups={r.groups} level={1} /></div>
        <div className={`${COL} relative`}>
          <h3 className={H3}>Level 2 topics</h3>
          <Bars groups={r.groups} level={2} />
        </div>
      </div>
      <div className={COLS}>
        <div className={BOX}><h3 className={H3}>Strengths to keep using</h3><p className={BOX_P}>{r.strengths.length ? r.strengths.map((t) => `${t.code} ${t.title} (Level ${t.level})`).join(", ") : "Your practice will build these as you go."}</p></div>
        <div className={BOX}><h3 className={H3}>What to work on next</h3><p className={BOX_P}>{allReady ? "Nothing is weak. Keep practising on the map so every topic stays Ready." : r.recs.map((x) => `${x.t.code} ${x.t.title} (Level ${x.t.level})`).join(", ")}</p></div>
      </div>
      {cc && <div className={ACTS_C}>{actions}</div>}
    </div>
  );
}

/** The Start here topic, as the report shows it. */
const startOf = (r: ReadinessResult) => { const s = r.start ?? r.recs[0]; return s ? `${s.t.code} ${s.t.title}` : ""; };

export function firstShareProps(r: ReadinessResult, name: string) {
  return {
    title: `${name}'s readiness: ${BAND[r.band]}`,
    /* the same Start here as the report under the sheet (QA T2-07) */
    lines: [`${r.pct}% of marks · ${r.strengths.length} strong topics`, `Start here: ${startOf(r)}`],
    kind: "first" as const,
  };
}

const MINUS = "−";
/** The four numbers above the comparison (prototype .egst). */
const ST = "flex flex-col gap-0.5 rounded-[14px] border-2 border-solid border-[#efe4cc] bg-white px-3.5 py-2.5";
const ST_NOW = "flex flex-col gap-0.5 rounded-[14px] border-2 border-solid border-[#2fb5a5] bg-[#f2fbf8] px-3.5 py-2.5";
const ST_B = "li-display text-[32px] leading-[1.05] tabular-nums";
const ST_SMALL = "text-[12px] text-[#4e6667]";
function Chip({ d }: { d: number }) {
  return <span className={`rounded-full px-1.5 py-0.5 text-center text-[11px] font-black ${d > 0 ? "bg-[#e1f5ec] text-[#0e6b47]" : d < 0 ? "bg-[#fff1ea] text-[#8a3418]" : "bg-[#f3ead6] text-[#4e6667]"}`}>{d > 0 ? `+${d}` : d < 0 ? `${MINUS}${Math.abs(d)}` : "same"}</span>;
}
const BAR = "block h-1.5 rounded-full";
/** The bars grow in on the full-screen report (prototype .ob-result .egbars i), first then final. */
const GROW = "origin-left motion-reduce:animate-none";
function Row({ r, grow }: { r: CompareRow; grow: boolean }) {
  const cc = useCompact();
  return (
    <div className={cc ? "grid grid-cols-[minmax(0,1fr)_auto_46px] items-center gap-x-2 gap-y-1 py-1 text-[15px] [&>span:nth-child(2)]:col-span-3 [&>span:nth-child(2)]:row-start-2" : "grid grid-cols-[minmax(0,1fr)_150px_92px_46px] items-center gap-2 py-[3px] text-[13px]"}>
      <span className={cc ? "min-w-0 text-ns-ink" : "overflow-hidden text-ellipsis whitespace-nowrap text-ns-ink"}>{r.t.code} · {r.t.title}</span>
      <span className="flex flex-col gap-[3px] rounded-[6px] bg-[#f1e4c6] p-[3px]" role="img" aria-label={`First ${r.pa}%, final ${r.pb}%`}>
        <i className={`${BAR} bg-[#c9d4d3]${grow ? ` ${GROW} animate-[li-start-barin_.9s_.3s_cubic-bezier(.2,.8,.2,1)_both]` : ""}`} style={{ width: `${Math.max(2, r.pa)}%` }} />
        <i className={`${BAR} bg-[#2fb5a5]${grow ? ` ${GROW} animate-[li-start-barin_.9s_.7s_cubic-bezier(.2,.8,.2,1)_both]` : ""}`} style={{ width: `${Math.max(2, r.pb)}%` }} />
      </span>
      <b className="whitespace-nowrap text-right text-[12px] text-ns-ink">{r.pa}% → {r.pb}%</b>
      <Chip d={r.d} />
    </div>
  );
}

export function CompareReport({ a, b, stage, inMe, actions, canPractise, onPractise }: {
  a: ReadinessResult; b: FinalResult; stage: Stage; inMe?: boolean; actions: ReactNode;
  /** Whether "Practise island N" shows for an island (it is open on the map). */
  canPractise?: (island: number) => boolean;
  onPractise?: (island: number) => void;
}) {
  const c = compare(a, b), same = a.band === b.band;
  const title = same
    ? <>{BAND[b.band]}{c.delta > 0 ? ", and climbing" : ""}</>
    : <>{BAND[a.band]} <span className="px-1 text-[#1b7f88]" aria-label="to">→</span> {BAND[b.band]}</>;
  const line = c.delta > 0 ? `Up ${c.delta} points since your first check.`
    : c.delta < 0 ? `About ${Math.abs(c.delta)} points under your first check. A tired day happens; the topics below show where to look.`
    : "About the same as your first check.";
  const lv = (n: 1 | 2) => c.rows.filter((r) => r.t.level === n).map((r) => <Row key={r.g} r={r} grow={!inMe} />);
  const cc = useCompact() && !inMe, COLS = cc ? COLS_C : COLS_D;
  return (
    <div className={cc ? RES_C : res(inMe)}>
      <div className={cc ? "flex flex-col items-start gap-2" : "flex items-center gap-[22px]"}>
        <div className="flex-none"><HornbillPortrait stage={stage} size={cc ? 96 : inMe ? 110 : 140} mood="happy" /></div>
        <div className="min-w-0 flex-1">
          <span className={tw.eye}>Your readiness · first and final check</span>
          <h1 className={cc ? `${h1(true)} text-[30px]!` : h1(inMe)}>{title}</h1>
          <p className={HEAD_P}>{line} Different questions, same 19 topics and the same mix of difficulty, so it&apos;s a fair comparison. It still doesn&apos;t predict the scholarship result.</p>
        </div>
        {!cc && <div className={ACTS}>{actions}</div>}
      </div>
      <div className={cc ? "grid grid-cols-2 gap-2.5 @min-[560px]:grid-cols-4" : "grid grid-cols-[1fr_1fr_.7fr_.9fr] gap-2.5"}>
        <div className={ST}><span className={tw.eye}>First check · October</span><b className={`${ST_B} text-ns-ink`}>{a.pct}%</b><span className={ST_SMALL}>{a.got} of {a.max} marks · {BAND[a.band]}</span></div>
        <div className={ST_NOW}><span className={tw.eye}>Final check · today</span><b className={`${ST_B} text-ns-ink`}>{b.pct}%</b><span className={ST_SMALL}>{b.got} of {b.max} marks · {BAND[b.band]}</span></div>
        <div className={ST}><span className={tw.eye}>Change</span><b className={`${ST_B} ${c.delta >= 0 ? "text-[#0e6b47]" : "text-[#8a3418]"}`}>{c.delta > 0 ? "+" : c.delta < 0 ? MINUS : ""}{Math.abs(c.delta)}</b><span className={ST_SMALL}>points</span></div>
        <div className={ST}><span className={tw.eye}>Topics</span><b className={`${ST_B} text-ns-ink`}>{c.up}<small className="text-[15px] text-[#4e6667]"> up</small></b><span className={ST_SMALL}>{c.same} the same · {c.down} dipped</span></div>
      </div>
      <div className="flex flex-wrap gap-4 text-[12px] font-extrabold text-[#4e6667]">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-[22px] rounded-full bg-[#c9d4d3]" />First check</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-[22px] rounded-full bg-[#2fb5a5]" />Final check</span>
      </div>
      <div className={COLS}>
        <div className={COL}><h3 className={H3}>Level 1 topics</h3>{lv(1)}</div>
        <div className={COL}><h3 className={H3}>Level 2 topics</h3>{lv(2)}</div>
      </div>
      <div className={COLS}>
        <div className={BOX}>
          <h3 className={H3}>Biggest gains</h3>
          {c.gains.length
            ? <ul className={LIST}>{c.gains.map((r) => <li key={r.g}><b>{r.t.code} {r.t.title}</b> {r.pa}% → {r.pb}%</li>)}</ul>
            : <p className={BOX_P}>Your practice will show up here next time.</p>}
        </div>
        <div className={BOX}>
          <h3 className={H3}>Keep working on</h3>
          <ul className={LIST}>
            {c.work.map((r) => {
              const i = islandFor(r.t);
              return (
                <li key={r.g}>
                  <b>{r.t.code} {r.t.title}</b> {r.pb}%. <span className="text-[13px] text-[#4e6667]">{reasonFor(r.pb)}</span>
                  {i > -1 && onPractise && (canPractise?.(i) ?? true) && <> <button className={`${tw.qlinkSm} ${cc ? "inline-flex min-h-11 items-center text-[14px]!" : ""}`} type="button" onClick={() => onPractise(i)}>Practise island {i + 1}</button></>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {cc && <div className={ACTS_C}>{actions}</div>}
    </div>
  );
}

export function compareShareProps(a: ReadinessResult, b: FinalResult, name: string) {
  const c = compare(a, b), g = c.gains[0];
  return {
    title: `${name}'s progress: ${BAND[a.band]} → ${BAND[b.band]}`,
    lines: [`${a.pct}% → ${b.pct}% (${c.delta >= 0 ? "+" : MINUS}${Math.abs(c.delta)} points)`, ...(g ? [`Biggest gain: ${g.t.title}`] : [])],
    kind: "progress" as const,
  };
}

const tab = (on: boolean) => `cursor-pointer rounded-[12px] border-2 border-b-4 border-solid px-3 py-[5px] text-[13px] font-extrabold text-ns-ink ${tw.outline2} transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0 ${on ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] bg-white"}`;

/** Me, Readiness after the final check (prototype egMeTab): two tabs, each with its own share sheet. */
export function ReadinessTabs({ first, final, stage, firstName, parent = "", onAction }: {
  first: ReadinessResult; final: FinalResult; stage: Stage; firstName: string; parent?: string;
  onAction?: (t: string) => string | void;
}) {
  const [view, setView] = useState<"compare" | "first">("compare");
  const [share, setShare] = useState(false);
  const shareBtn = <button className={tw.kb} type="button" onClick={() => setShare(true)}>Share with a parent</button>;
  const sp = view === "compare" ? compareShareProps(first, final, firstName) : firstShareProps(first, firstName);
  return (
    <>
      <div className="absolute left-10 top-[156px] box-border flex h-[626px] w-[1200px] flex-col gap-2.5 overflow-y-auto rounded-[20px] border-3 border-b-[6px] border-solid border-ns-dark bg-[#fffaf0] px-6 py-[18px]">
        <div className="mb-2.5 flex gap-1.5" role="tablist" aria-label="Readiness reports">
          <button type="button" role="tab" aria-selected={view === "compare"} className={tab(view === "compare")} onClick={() => { setView("compare"); setShare(false); }}>First vs final</button>
          <button type="button" role="tab" aria-selected={view === "first"} className={tab(view === "first")} onClick={() => { setView("first"); setShare(false); }}>First check</button>
        </div>
        {view === "compare"
          ? <CompareReport a={first} b={final} stage={stage} inMe onPractise={onAction ? (i) => onAction(`island:${ISLANDS[i]?.key ?? i}`) : undefined}
              actions={<>{shareBtn}<button className={tw.kbG} type="button" onClick={() => setView("first")}>See my first report</button></>} />
          : <FirstReport r={first} stage={stage} inMe actions={<>{shareBtn}<button className={tw.kbS} type="button" onClick={() => setView("compare")}>See first vs final</button></>} />}
      </div>
      {share && <ShareSheet {...sp} parent={parent} onClose={() => setShare(false)} onPreview={onAction ? () => onAction(view === "compare" ? "parent-view:progress" : "parent-view:first") : undefined} />}
    </>
  );
}
