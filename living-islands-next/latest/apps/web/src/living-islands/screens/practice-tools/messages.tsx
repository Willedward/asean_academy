"use client";

/* Messages and reminders (targets "messages", "reminders", and "quiet-hours" for the parent's card).
 *   Messages    a small inbox for Me: feedback ready, payment approved, plan ending, a report answered, the tryout
 *   Reminders   on the plan's days (or days you pick), at a time you pick; quiet hours shown as set by the parent and
 *               read-only for the child
 *   QuietHours  the parent's card to set them (brand look; for the parent page)
 * Rules: messages-rules.ts. Feedback on essays is written by the AI, so the message never says a person marked it. */
import { useEffect, useRef, useState } from "react";

import { today } from "../../lib/dates";
import type { ExtraProps } from "../../preview/extra/types";
import { useStudentSelector } from "../../student-store";
import { S, StudyPage } from "../after-mock/study-page";
import { DEFAULT_DAYS } from "../pages/plan/plan-rules";
import { cx, kb, useCompact } from "../learn-ui";
import { DAY_FULL, DAY_SHORT, KIND_NAME, SAMPLE_MESSAGES, daysLine, nextReminder, reminderTimes, sendTime, timeLabel, unreadCount, whenLine, type Quiet } from "./messages-rules";
import { practiceToolsStore, usePracticeTools } from "./practice-tools-store";
import { Tick, chipBox } from "./choice-mark";
import type { Words } from "../parent/parent-data";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";

const LINK = "min-h-11 cursor-pointer self-start text-[14px] font-bold text-[#176f77] underline underline-offset-3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";
const SELECT = "min-h-11 rounded-[10px] border border-[#cfcabd] bg-white px-3 text-[16px] font-semibold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]";

/** The plan's study days (the sample's 5 weekdays when no plan is saved). */
export const usePlanDays = () => useStudentSelector((s) => s.plan?.days) ?? DEFAULT_DAYS[5];

export function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cx("relative h-[30px] w-[52px] flex-none cursor-pointer rounded-full p-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] disabled:cursor-not-allowed disabled:opacity-50", on ? "bg-[#17796f]" : "bg-[#d9d5ca]")}>
      <i className={cx("absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-white [transition:transform_.18s] motion-reduce:[transition:none]", on && "[transform:translateX(22px)]")} />
    </button>
  );
}

export function Messages({ onClose, onAction }: Pick<ExtraProps, "onClose" | "onAction">) {
  const s = usePracticeTools(), planDays = usePlanDays(), [open, setOpen] = useState<string | null>(null);
  const n = unreadCount(SAMPLE_MESSAGES, s.read);
  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Messages" onClose={onClose}>
        <header className="flex flex-col gap-2">
          <h1 className={S.h1}>Messages</h1>
          <p className={S.text}>{n ? `${n} new. ` : "Nothing new. "}Messages stay here for 30 days.</p>
        </header>
        <section className={S.card} aria-label="Your messages">
          <div className="flex items-center justify-between gap-3">
            <h2 className={S.h2}>Latest</h2>
            {n > 0 && <button type="button" className={LINK} onClick={() => practiceToolsStore.markAllRead(SAMPLE_MESSAGES.map((m) => m.id))}>Mark all as read</button>}
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {SAMPLE_MESSAGES.map((m) => {
              const unread = !s.read.includes(m.id), isOpen = open === m.id;
              return (
                <li key={m.id} className={S.row}>
                  <button type="button" aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : m.id); practiceToolsStore.markRead(m.id); }}
                    className="flex min-h-11 w-full cursor-pointer items-start gap-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]">
                    <i aria-hidden className={cx("mt-2 size-2.5 flex-none rounded-full", unread ? "bg-[#c87a1e]" : "bg-transparent")} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className={cx("text-[16px] leading-[1.35]", !unread && "font-semibold")}>{unread && <span className="sr-only">New: </span>}{m.title}</b>
                      <span className={S.small}>{KIND_NAME[m.kind]} · {whenLine(m.ago)}</span>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="flex flex-col gap-2 pl-[22px] pt-2">
                      <p className={S.text}>{m.body}</p>
                      {m.go && <button type="button" className={kb("g", true, "self-start")} onClick={() => onAction(m.go![1])}>{m.go[0]}</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
        <section className={S.card} aria-label="Reminders">
          <h2 className={S.h2}>Reminders</h2>
          <p className={S.text}>{s.reminders.on ? `${daysLine(s.reminders.days ?? planDays)} at ${timeLabel(sendTime(s.reminders.time, s.quiet))}.` : "Off."}</p>
          <button type="button" className={kb("g", true, "self-start")} onClick={() => onAction("reminders")}>Change reminders</button>
        </section>
      </StudyPage>
    </div>
  );
}

function QuietLine({ q }: { q: Quiet }) {
  return <p className={S.text}>No messages from {timeLabel(q.from)} to {timeLabel(q.to)}.</p>;
}

export function ReminderSchedule({ compactCard = false }: { compactCard?: boolean }) {
  const s = usePracticeTools(), planDays = usePlanDays(), r = s.reminders;
  const days = r.days ?? planDays, times = reminderTimes(s.quiet);
  const t0 = today(), next = nextReminder(new Date(t0.getFullYear(), t0.getMonth(), t0.getDate(), 16), r, planDays, s.quiet);
  const setDay = (i: number) => practiceToolsStore.setReminders({ days: days.map((d, j) => (j === i ? !d : d)) });
  return (
    <section className={S.card} aria-labelledby="rm-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="rm-title" className={S.h2}>Study reminders</h2>
        <Switch on={r.on} label="Study reminders" onChange={(on) => practiceToolsStore.setReminders({ on })} />
      </div>
      <p className={S.small}>One short message on a study day if you haven't practised yet.</p>
      {r.on && <>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-[15px] font-bold">Which days</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" className="size-5 accent-[#0f3d40]" checked={r.days === null} onChange={(e) => practiceToolsStore.setReminders({ days: e.target.checked ? null : [...planDays] })} />
            <span className="text-[15px] font-semibold">Same as my plan ({daysLine(planDays)})</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {DAY_SHORT.map((d, i) => (
              <button key={d} type="button" aria-pressed={!!days[i]} aria-label={DAY_FULL[i]} disabled={r.days === null} onClick={() => setDay(i)}
                className={chipBox(!!days[i], cx("min-w-11 px-3 text-[14px] disabled:cursor-default", r.days === null && "opacity-70"))}>{days[i] && <Tick className="size-3.5" />}{d}</button>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1 text-[15px] font-bold">
          <span>What time</span>
          <select className={cx(SELECT, "max-w-[220px]")} value={times.includes(r.time) ? r.time : sendTime(r.time, s.quiet)} onChange={(e) => practiceToolsStore.setReminders({ time: e.target.value })}>
            {times.map((t) => <option key={t} value={t}>{timeLabel(t)}</option>)}
          </select>
        </label>
        {!compactCard && <p className={S.small}>{next ? `Next one: ${DAY_FULL[(next.getDay() + 6) % 7]} at ${timeLabel(sendTime(r.time, s.quiet))}.` : "No day is ticked, so no reminders go out."}</p>}
      </>}
    </section>
  );
}

export function QuietHoursReadOnly() {
  const q = usePracticeTools().quiet;
  return (
    <section className={S.card} aria-label="Quiet hours">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={S.h2}>Quiet hours</h2>
        <span className={S.chip}>{`Set by ${q.setBy}, your parent`}</span>
      </div>
      <QuietLine q={q} />
      <p className={S.small}>Reminder times inside these hours are not shown. Only your parent can change quiet hours, from their page.</p>
    </section>
  );
}

export function Reminders({ onClose }: Pick<ExtraProps, "onClose">) {
  const compact = useCompact();
  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Reminders" onClose={onClose}>
        <header className="flex flex-col gap-2">
          <h1 className={S.h1}>Reminders</h1>
          <p className={S.text}>Pick when a reminder helps. You can turn it off any time.</p>
        </header>
        <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-[1fr_380px] items-start gap-5"}>
          <ReminderSchedule />
          <QuietHoursReadOnly />
        </div>
      </StudyPage>
    </div>
  );
}

/* ---------- the parent's side ---------- */

const HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** The parent sets quiet hours for the child's reminders. For the parent page (Focus look, EN / ID). Shows "Saved" for
 * a few seconds after a change (look check 25 Dec 2026, LESB-1). */
export function QuietHoursCard({ child = "Dimas", w }: { child?: string; w?: Words }) {
  const q = usePracticeTools().quiet, t = (en: string, id: string) => (w ? w.t(en, id) : en);
  const [saved, setSaved] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (x: Partial<Quiet>) => { practiceToolsStore.setQuiet(x); setSaved(true); clearTimeout(timer.current); timer.current = setTimeout(() => setSaved(false), 4000); };
  return (
    <section className={B.card} aria-labelledby="qh-title">
      <h2 id="qh-title" className={B.h2}>{t(`Quiet hours for ${child}`, `Jam tenang untuk ${child}`)}</h2>
      <p>{t(`No reminders between these times. ${child} can see them but not change them.`, `Tidak ada pengingat di antara jam ini. ${child} bisa melihatnya, tapi tidak bisa mengubahnya.`)}</p>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-[15px] font-semibold"><span>{t("From", "Dari")}</span>
          <select className={SELECT} value={q.from} onChange={(e) => set({ from: e.target.value })}>{HOURS.map((h) => <option key={h} value={h}>{timeLabel(h)}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1 text-[15px] font-semibold"><span>{t("To", "Sampai")}</span>
          <select className={SELECT} value={q.to} onChange={(e) => set({ to: e.target.value })}>{HOURS.map((h) => <option key={h} value={h}>{timeLabel(h)}</option>)}</select>
        </label>
      </div>
      <p role="status" aria-live="polite" className={cx("flex min-h-6 items-center gap-1.5 text-[14px]!", saved ? "font-semibold text-[#17796f]!" : "font-medium text-[#4e6667]!")}>
        {saved ? <><Tick />{t(`Saved. No reminders from ${timeLabel(q.from)} to ${timeLabel(q.to)}.`, `Tersimpan. Tidak ada pengingat dari ${timeLabel(q.from)} sampai ${timeLabel(q.to)}.`)}</> : t("Changes save by themselves.", "Perubahan tersimpan otomatis.")}
      </p>
    </section>
  );
}

/** Target "quiet-hours": the parent's page, in the parent shell like the other parent pages. */
export function QuietHoursParent({ onClose }: Pick<ExtraProps, "onClose">) {
  return (
    <SeasonFrame title="Quiet hours (parent)" sub="The parent sets when no reminders go out." url="nextscholar.id/parent" onClose={onClose}
      tag={(w) => w.t("Quiet hours", "Jam tenang")}
      notes={["Only the parent changes quiet hours. The child sees them on Reminders, read-only.", "Reminder times inside these hours are not offered to the child."]}>
      {(w) => (
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-4">
          <button type="button" className={`${B.btnG} self-start`} onClick={onClose}>{w.t("Back", "Kembali")}</button>
          <h1 className={B.h1}>{w.t("Quiet hours", "Jam tenang")}</h1>
          <QuietHoursCard w={w} />
        </div>
      )}
    </SeasonFrame>
  );
}
