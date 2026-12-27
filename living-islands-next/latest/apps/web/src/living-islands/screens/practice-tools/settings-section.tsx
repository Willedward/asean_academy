"use client";

/* New settings for Me > Settings (missing states, 22 Dec 2026): language, the test date and track, the reminder
 * schedule. `PracticeSettings` is the section to drop into the Settings tab; `PracticeSettingsPage` shows it on its own
 * (target "more-settings"). It does not edit settings-tab.tsx.
 * // NEW: language and track are profile fields in the API. A track change keeps finished lessons. */
import { useState } from "react";

import { TEST_MONTHS } from "../../lib/dates";
import type { ExtraProps } from "../../preview/extra/types";
import { studentStore, trackLabel, useTestMonth, useTrack, type Track } from "../../student-store";
import { S, StudyPage } from "../after-mock/study-page";
import { kb, useCompact } from "../learn-ui";
import { daysLine, sendTime, timeLabel } from "./messages-rules";
import { usePlanDays } from "./messages";
import { practiceToolsStore, usePracticeTools, type AppLang } from "./practice-tools-store";
import { RadioDot, optionBox } from "./choice-mark";

const LANGS: [AppLang, string][] = [["en", "English"], ["id", "Bahasa Indonesia"]];
const TRACKS: Track[] = ["sec1", "sec3"];
const SELECT = "min-h-11 max-w-[260px] rounded-[10px] border border-[#cfcabd] bg-white px-3 text-[16px] font-semibold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]";
const opt = (on: boolean) => optionBox(on, "text-[15px] font-bold");

export function PracticeSettings({ onAction }: { onAction: (target: string) => string | void }) {
  const s = usePracticeTools(), test = useTestMonth(), track = useTrack(), planDays = usePlanDays(), compact = useCompact();
  const [ask, setAsk] = useState<Track | null>(null);
  const r = s.reminders;
  return (
    <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-2 items-start gap-5"}>
      <section className={S.card} aria-labelledby="ps-lang">
        <h2 id="ps-lang" className={S.h2}>Language</h2>
        <div role="radiogroup" aria-labelledby="ps-lang" className="flex flex-col gap-2">
          {LANGS.map(([k, name]) => <button key={k} type="button" role="radio" aria-checked={s.lang === k} lang={k} className={opt(s.lang === k)} onClick={() => practiceToolsStore.setLang(k)}><RadioDot on={s.lang === k} />{name}</button>)}
        </div>
        <p className={S.small}>For menus, buttons and messages. Lessons and questions stay in English, like the test.</p>
      </section>

      <section className={S.card} aria-labelledby="ps-test">
        <h2 id="ps-test" className={S.h2}>Your test</h2>
        <label className="flex flex-col gap-1 text-[15px] font-bold">
          <span>Test date</span>
          <select className={SELECT} value={test} onChange={(e) => studentStore.setTestMonth(e.target.value)}>{TEST_MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <p className={S.small}>Your plan counts down to this. Change it when your invitation gives the real date.</p>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-1 text-[15px] font-bold">Track</legend>
          {TRACKS.map((k) => <button key={k} type="button" aria-pressed={track === k} className={opt(track === k)} onClick={() => track !== k && setAsk(k)}><RadioDot on={track === k} />{trackLabel(k)}</button>)}
        </fieldset>
        {ask && (
          <div role="alertdialog" aria-label={`Switch to ${trackLabel(ask)}?`} className="flex flex-col gap-2 rounded-[12px] bg-[#f3f1ea] p-4">
            <b className="text-[16px]">Switch to {trackLabel(ask)}?</b>
            <p className={S.small}>Your plan, mocks and short tests move to the {trackLabel(ask)} paper. Lessons you finished stay finished.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={kb("", true)} onClick={() => { studentStore.setTrack(ask); setAsk(null); }}>Switch</button>
              <button type="button" className={kb("g", true)} onClick={() => setAsk(null)}>Keep {trackLabel(track)}</button>
            </div>
          </div>
        )}
      </section>

      <section className={S.card} aria-labelledby="ps-rem">
        <h2 id="ps-rem" className={S.h2}>Reminders</h2>
        <p className={S.text}>{r.on ? `${daysLine(r.days ?? planDays)} at ${timeLabel(sendTime(r.time, s.quiet))}${r.days === null ? ", the same days as your plan" : ""}.` : "Off."}</p>
        <p className={S.small}>Quiet hours, set by {s.quiet.setBy}: {timeLabel(s.quiet.from)} to {timeLabel(s.quiet.to)}.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={kb("g", true)} onClick={() => onAction("reminders")}>Change reminders</button>
          <button type="button" className={kb("g", true)} onClick={() => onAction("messages")}>Messages</button>
        </div>
      </section>
    </div>
  );
}

export function PracticeSettingsPage({ onClose, onAction }: Pick<ExtraProps, "onClose" | "onAction">) {
  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Settings" onClose={onClose}>
        <header className="flex flex-col gap-2"><h1 className={S.h1}>Language, test and reminders</h1></header>
        <PracticeSettings onAction={onAction} />
      </StudyPage>
    </div>
  );
}
