"use client";

/* Founders' weekly numbers (NextScholar team, brand look, English only; 23 Dec 2026). One week at a time with
 * previous and next: invited, started, active this week, minutes by subject, mocks taken, paid. Sample weeks. */
import { useEffect, useRef, useState } from "react";

import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { dateLabel } from "../tutoring/tutoring-data";
import { Chip } from "../tutoring/tutoring-ui";
import { SUBJECTS, SUBJECT_NAME } from "./quiet-rules";
import { SAMPLE_WEEKS } from "./weekly-data";
import { COUNT_NAME, activeOfStarted, change, changeText, minutesPerActive, soFar, weekEnd, weekMinutes, type Count, type Week } from "./weekly-rules";

const W = SAMPLE_WEEKS;
const short = (iso: string) => dateLabel(iso).replace(/ \d{4}$/, "");

function Tile({ label, value, sub, note }: { label: string; value: number | string; sub?: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3">
      <span className="text-[14px] font-semibold text-[#4e6667]">{label}</span>
      <b className="text-[32px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[#0f3d40]">{value}</b>
      {sub && <span className="text-[14px] font-medium text-[#0f3d40]">{sub}</span>}
      {note && <span className="text-[13px] font-medium text-[#4e6667]">{note}</span>}
    </div>
  );
}

export function WeeklyNumbers({ week, onClose }: { week?: number; onClose: () => void }) {
  const [dev, setDev] = useState<Dev>("desk");
  const [i, setI] = useState(() => Math.min(W.length - 1, Math.max(0, week ?? W.length - 1)));
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  const w: Week = W[i]!, last = i === W.length - 1;
  const mins = weekMinutes(w), top = Math.max(1, ...SUBJECTS.map((s) => w.minutes[s]));
  const act = activeOfStarted(W, i);
  const count = (k: Count) => <Tile key={k} label={`${COUNT_NAME[k]} this week`} value={w[k]} sub={`${soFar(W, i, k)} so far`} note={changeText(change(W, i, (x) => x[k]))} />;

  return (
    <Frame title="Weekly numbers (team)" sub="For the NextScholar team only. English, sample weeks." lang="en" setLang={() => undefined} langs={false} dev={dev} setDev={setDev} url="admin.nextscholar.id/weeks" toast="" onClose={onClose} closeRef={closeRef}
      notes={{ title: "Weekly numbers", items: [
        "Every number here is made up.",
        "A week runs Monday to Sunday, Jakarta time.",
        "Started: finished a first lesson. Active: did anything in maths, English or GAT that week.",
        "Paid: payments approved that week, from the payments page.",
        "William's admin has a student list, payments and AI cost, but no week by week view. This is that view.",
      ] }}>
      <div className={PAGE}>
        <BrandHead tag="Team" />
        <main className="mx-auto box-border flex w-full max-w-[1080px] flex-col gap-5 p-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3"><h1 className={B.h1}>Weekly numbers</h1><Chip tone="amber">Sample weeks</Chip></div>
            <p className="m-0 max-w-[62ch] text-[16px] leading-[1.55] text-[#0f3d40]">How the beta is going, one week at a time.</p>
          </div>
          <nav className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-[#f2f0e9] px-4 py-3" aria-label="Pick a week">
            <button type="button" className={B.btnG} disabled={i === 0} onClick={() => setI(i - 1)}>‹ Previous week</button>
            <b className="text-[17px] font-bold text-[#0f3d40]" aria-live="polite">{short(w.start)} to {short(weekEnd(w))}{last ? " (this week)" : ""}</b>
            <button type="button" className={B.btnG} disabled={last} onClick={() => setI(i + 1)}>Next week ›</button>
          </nav>
          <section className="grid grid-cols-1 gap-[10px] in-[.pv-desk]:grid-cols-3" aria-label="Families">
            {count("invited")}
            {count("started")}
            <Tile label="Active this week" value={w.active} sub={`of ${act.of} who have started`} note={changeText(change(W, i, (x) => x.active))} />
          </section>
          <section className="grid grid-cols-1 gap-[10px] in-[.pv-desk]:grid-cols-[2fr_1fr_1fr]">
            <div className={B.card}>
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className={B.h2}>Minutes by subject</h2><span className={B.sub}>{mins} in all, about {minutesPerActive(w)} per active child</span></div>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {SUBJECTS.map((s) => (
                  <li key={s} className="flex flex-col gap-1">
                    <span className="flex justify-between text-[15px] font-semibold text-[#0f3d40]"><span>{SUBJECT_NAME[s]}</span><span className="tabular-nums">{w.minutes[s]} min</span></span>
                    <span className="h-[10px] overflow-hidden rounded-full bg-[#e6f0ef]" aria-hidden="true"><i className="block h-full rounded-full bg-[#1b7f88]" style={{ width: `${(w.minutes[s] / top) * 100}%` }} /></span>
                  </li>
                ))}
              </ul>
              <p className={B.fine}>{changeText(change(W, i, weekMinutes)).replace("on last week", "minutes on last week").replace("fewer than", "fewer minutes than")}</p>
            </div>
            <Tile label="Mocks taken" value={w.mocks} note={changeText(change(W, i, (x) => x.mocks))} />
            {count("paid")}
          </section>
          <section className={B.card}>
            <h2 className={B.h2}>Every week</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[14px] tabular-nums text-[#0f3d40]">
                <thead><tr className="border-b border-[#e4e1d8] text-[13px] text-[#4e6667]">{["Week of", "Invited", "Started", "Active", "Minutes", "Mocks", "Paid"].map((h) => <th key={h} scope="col" className="px-2 py-2 font-semibold first:pl-0">{h}</th>)}</tr></thead>
                <tbody>
                  {W.map((x, k) => (
                    <tr key={x.start} className={`border-b border-[#e4e1d8] last:border-b-0 ${k === i ? "bg-[#e6f0ef]" : ""}`} aria-current={k === i ? "true" : undefined}>
                      <th scope="row" className="px-2 py-2 font-semibold first:pl-0"><button type="button" className={B.link} onClick={() => setI(k)}>{short(x.start)}</button></th>
                      <td className="px-2 py-2">{x.invited}</td><td className="px-2 py-2">{x.started}</td><td className="px-2 py-2">{x.active}</td>
                      <td className="px-2 py-2">{weekMinutes(x)}</td><td className="px-2 py-2">{x.mocks}</td><td className="px-2 py-2">{x.paid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </Frame>
  );
}
