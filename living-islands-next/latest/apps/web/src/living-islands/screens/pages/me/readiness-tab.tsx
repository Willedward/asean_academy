/* Me > Readiness (prototype readinessTab, dgResultHtml(inMe) and dgShareHtml).
 * Not taken yet: start it (onAction "readiness") or see the sample report. The report shows the sample until the
 * readiness API is wired up. */
import { startHereLine, useTrack } from "../../../student-store";
import { useFamily } from "../../signup/signup-store";
import { parentStore } from "../../parent/parent-store";
import { useState } from "react";

import type { Stage } from "../../../art/hornbill-art";
import { HornbillPortrait } from "../../../components/hornbills";
import { ISLANDS } from "../../../course";
import { BAND, SAMPLE_READINESS, aheadFrom, groupPct, readinessLine, lowestGroups, strengths, type ReadyGroup } from "./data";
import { TopicBar, eye, h2, kb, small, useCard } from "./ui";
import { useCompact } from "../../../components/compact";
import { useRoughBand } from "../../start/short-check-store";
import { CHECK_PARTS, PART_MINUTES } from "../../start/readiness-parts";
import { checkStatus, useReadiness } from "../../start/readiness-store";
import { DISPLAY, RangeBar, SectionLabel, WaffleGrid } from "../../../components/calm/calm";

/* Calm islands (Dec 2026): Figtree card titles, white boxes with the hairline, sea for the two summary boxes,
 * and a data row on top (a range bar for now against the Ahead band, a grid of squares for the marks).
 * Decision 2 (2 Dec 2026): one readiness picture everywhere, the band plus marks ("On track, 66 of 112 marks"), so
 * the range bar counts marks (Ahead from 90 of 112, the report's 80% cut-off) rather than a percentage. */
const H3 = "mb-[2px] text-[17px] font-bold text-ns-ink";
const COL = "flex min-w-0 flex-col gap-[6px] rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3";
const BOX = "flex min-w-0 flex-col gap-[8px] rounded-[16px] bg-[#e6f0ef] p-5";

export interface ReadinessTabProps {
  stage: Stage;
  firstName: string;
  shown: boolean;
  onShowSample: () => void;
  act: (target: string) => void;
}

function Bars({ groups }: { groups: ReadyGroup[] }) {
  const cc = useCompact();
  return <>{groups.map((g) => <TopicBar key={`${g.level}${g.code}`} cols={cc ? "grid-cols-[minmax(0,1fr)_72px_40px] text-[15px]" : undefined} label={`${g.code} · ${g.title}`} pct={Math.max(3, groupPct(g))} marks={`${g.got}/${g.max}`} />)}</>;
}

export function ReadinessTab({ stage, firstName, shown, onShowSample, act }: ReadinessTabProps) {
  const [share, setShare] = useState(false);
  const [msg, setMsg] = useState("");
  const card = useCard(), cc = useCompact();
  const parentTo = useFamily().parent?.email ?? "";
  const track = useTrack();
  /* phase 21: the rough band from the short public check, until the full check is done */
  const rough = useRoughBand();
  const kept = useReadiness(), check = checkStatus(kept), mine = kept.run?.first;
  if (!shown && mine)
    return (
      <div className={card("left-10 top-[156px] w-[760px]")}>
        <h2 className={h2()}>Readiness check</h2>
        <b className={`${DISPLAY} text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] text-ns-ink`}>{BAND[mine.band]}</b>
        <p className={small()}>{mine.got} of {mine.max} marks. This shows where to start. It doesn&apos;t predict the scholarship result.</p>
        {mine.start && <p className="m-0 text-[17px] font-bold text-ns-ink">Start here: {mine.start.t.code} {mine.start.t.title}</p>}
        <div className="flex flex-wrap gap-[10px]">
          <button className={kb()} type="button" onClick={() => act("plan")}>See it in my plan</button>
          <button className={kb("g")} type="button" onClick={onShowSample}>See a full sample report</button>
        </div>
      </div>
    );
  if (!shown)
    return (
      <div className={card("left-10 top-[156px] w-[760px]")}>
        <h2 className={h2()}>Readiness check</h2>
        {rough && (
          <div className="flex flex-col gap-[2px] rounded-[16px] bg-[#e6f0ef] px-[18px] py-3" aria-label="Rough band from the short check">
            <span className={eye()}>Rough band · from the short check</span>
            <b className={`${DISPLAY} text-[26px] font-semibold leading-[1.1] tracking-[-0.02em] text-ns-ink`}>{BAND[rough.band]}</b>
            <span className={small("text-[14px]")}>From the 12-question maths check before sign-up ({rough.answered} of {rough.total} answered). It&apos;s rough, so it has no topics yet. The full check shows every topic and where to start.</span>
          </div>
        )}
        <p className={small()}>{rough ? "The full check: " : ""}{check.state === "progress" ? `You have done ${check.partsDone} of ${CHECK_PARTS} parts. Your answers are saved.` : `${CHECK_PARTS} short parts, about ${PART_MINUTES} minutes each, no timer. It shows where to start and what to work on first.`}</p>
        <div className="flex flex-wrap gap-[10px]">
          <button className={kb()} type="button" onClick={() => act("readiness")}>{check.state === "progress" ? "Continue the check" : rough ? "Take the full check" : "Take the readiness check"}</button>
          <button className={kb("g")} type="button" onClick={onShowSample}>See a sample report</button>
        </div>
      </div>
    );

  const r = SAMPLE_READINESS, start = r.start, isl = ISLANDS[start.island], recs = lowestGroups(3), good = strengths();
  const lesson = isl?.lessons[start.k] ?? start.title;
  return (
    <>
      <div className={card("left-10 top-[156px] h-[626px] w-[1200px] overflow-y-auto", { pad: "px-6 py-[18px]" })}>
        <div className="flex flex-col gap-[14px]">
          <div className={cc ? "flex flex-col items-start gap-3" : "flex items-center gap-[22px]"}>
            <div className="flex-none"><HornbillPortrait stage={stage} size={110} mood="happy" /></div>
            <div className="min-w-0 flex-1">
              <h1 className={`!mx-0 !mb-1 !mt-[2px] ${DISPLAY} !text-[34px] font-semibold !leading-[1.05] tracking-[-0.02em] text-ns-ink text-balance`}>{BAND[r.band]}</h1>
              <span className={small("text-[14px]", "font-extrabold")}>Your readiness in Mathematics</span>
              <p className="max-w-[70ch] text-[16px] text-[#4e6667]">You earned {r.got} of {r.max} marks ({r.pct}%). This shows where to start. It is not a label, and it doesn&apos;t predict the scholarship result.</p>
            </div>
            <div className={cc ? "flex w-full flex-col items-stretch gap-[10px]" : "flex flex-none flex-col items-stretch gap-[10px]"}>
              <button className={kb()} type="button" onClick={() => { setShare(true); setMsg(""); }}>Share with a parent</button>
              <button className={kb("g")} type="button" onClick={() => act("final-check")}>Final check · opens when every island is done</button>
            </div>
          </div>
          {/* calm data row: where you are now against the Ahead band, and the marks as squares */}
          <div className={cc ? "flex flex-col gap-3" : "grid grid-cols-[minmax(0,1fr)_auto] gap-4"}>
            <div className="flex min-w-0 flex-col gap-2 rounded-[16px] border border-[#e4e1d8] bg-white px-5 py-4">
              <SectionLabel n={1}>Now and the target</SectionLabel>
              <RangeBar value={r.got} max={r.max} unit="" band={[aheadFrom(r.max), r.max]} ticks={cc ? [0, aheadFrom(r.max)] : [0, Math.round(r.max / 2), aheadFrom(r.max), r.max]} nowLabel={`Now: ${readinessLine(r)}`} bandLabel={`Ahead: ${aheadFrom(r.max)} marks and up`} />
            </div>
            <div className="flex min-w-0 flex-col gap-2 rounded-[16px] border border-[#e4e1d8] bg-white px-5 py-4">
              <SectionLabel n={2}>Your marks</SectionLabel>
              <div className="flex items-end gap-4">
                <WaffleGrid got={r.got} max={r.max} cols={cc ? 14 : 16} size={cc ? 12 : 9} gap={3} label={`${r.got} of ${r.max} marks`} />
                <b className={`${DISPLAY} text-[30px] font-semibold leading-none tracking-[-0.02em] text-ns-ink`}>{r.got}<small className="block font-[family-name:var(--font-figtree,Figtree)] text-[13px] font-semibold tracking-normal text-[#4e6667]">of {r.max} marks</small></b>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-[2px] rounded-[16px] border border-[#f3d494] bg-[#fbe7bf] px-[18px] py-3">
            <span className={eye()}>Start here · {start.code} {start.title}</span>
            <b className="text-[20px] font-bold">{isl ? `Island ${isl.n}, lesson ${start.k + 1}: ` : ""}{lesson}</b>
            <span className={small("text-[14px]")}>You got {start.got} of {start.max} marks here, your lowest Level 1 topic. {startHereLine(track)}</span>
          </div>
          <div className={cc ? "grid gap-4 @min-[560px]:grid-cols-2" : "grid grid-cols-2 gap-4"}>
            <div className={COL}><h3 className={H3}>Level 1 topics</h3><Bars groups={r.groups.filter((g) => g.level === 1)} /></div>
            <div className={COL}><h3 className={H3}>Level 2 topics</h3><Bars groups={r.groups.filter((g) => g.level === 2)} /></div>
          </div>
          <div className={cc ? "grid gap-4 @min-[560px]:grid-cols-2" : "grid grid-cols-2 gap-4"}>
            <div className={BOX}><h3 className={H3}>Strengths to keep using</h3><p className="text-[14px] text-[#4e6667]">{good.length ? good.map((g) => `${g.code} ${g.title}`).join(", ") : "Your practice will build these as you go."}</p></div>
            <div className={BOX}><h3 className={H3}>What to work on next</h3><p className="text-[14px] text-[#4e6667]">{recs.map((g) => `${g.code} ${g.title} (Level ${g.level})`).join(", ")}</p></div>
          </div>
        </div>
      </div>
      {share && (
        <div className={`absolute inset-0 z-[5] flex justify-center bg-[rgba(10,42,44,.45)] ${cc ? "items-start rounded-[20px] pt-4" : "items-center"}`} role="dialog" aria-modal="true" aria-label="Share with a parent">
          <div className={`${cc ? "mx-3 w-full max-w-[460px]" : "w-[460px]"} flex flex-col gap-[10px] rounded-[24px] border border-[#e4e1d8] bg-white px-[22px] py-[18px] shadow-[0_12px_32px_rgb(15_61_64/0.10)]`}>
            <div className="flex items-center justify-between">
              <span className={eye()}>Share with a parent</span>
              <button className="h-10 w-10 cursor-pointer rounded-[12px] bg-[#f3ead6] px-[6px] py-[2px] text-[24px] text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#0f3d40]" type="button" aria-label="Close" onClick={() => setShare(false)}>×</button>
            </div>
            <h3 className="li-title font-ns text-[24px] font-bold">Your parent sees this</h3>
            <div className="flex flex-col gap-[3px] rounded-[16px] border-2 border-[#efe4cc] bg-white px-[14px] py-3 text-[15px]">
              <b className="li-title font-ns text-[20px] font-bold">{firstName}&apos;s readiness: {BAND[r.band]}</b>
              <span>{r.got} of {r.max} marks · {good.length} strong topics</span>
              <span>Start here: {start.code} {start.title}</span>
              <span className={small("text-[14px]")}>Scores only. Never individual answers.</span>
            </div>
            <p className={small("text-[14px]")}>{parentTo ? `We'll send it to ${parentTo}.` : "Copy a private link. It stops working after 30 days."}</p>
            {/* QA T2-07: the link joins Me, Settings, Your parent and shared links; with a parent on file it goes straight to them */}
            <div><button className={kb()} type="button" onClick={() => { parentStore.share("first"); setMsg(parentTo ? "Sent (in the real app this goes by email or WhatsApp). It's listed in Me, Settings." : "Link copied (in the real app this is a private link). It's listed in Me, Settings."); }}>{parentTo ? `Send to ${parentTo}` : "Copy private link"}</button></div>
            <p className={small("text-[14px]")} aria-live="polite">{msg}</p>
          </div>
        </div>
      )}
    </>
  );
}
