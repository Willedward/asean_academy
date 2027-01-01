"use client";

/* Parent update sender (NextScholar team, brand look, English only; 23 Dec 2026). Pick a family, the WhatsApp text fills
 * itself with the last 7 days (lessons, minutes by subject), the last mock and one next step, in Bahasa or English.
 * Copy it, send it from WhatsApp by hand, then mark it sent. A log shows what each family got. Sample families. */
import { useEffect, useRef, useState } from "react";

import { useCompact } from "../../components/compact";
import { FOCUS } from "../../components/brand-ui";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { dayLabel } from "../tutoring/tutoring-data";
import { Chip } from "../tutoring/tutoring-ui";
import { SUBJECTS, SUBJECT_NAME, daysSince } from "./quiet-rules";
import { UPDATE_EVERY, buildUpdate, isDue, lastSent, mockLine, totalMinutes, type Lang, type SentUpdate, type UpdateFamily } from "./update-rules";
import { UPDATE_FAMILIES, UPDATE_TODAY as TODAY, updateStore, useUpdateLog } from "./update-store";

const ME = "Alvaro"; // NEW: the signed-in team member
const sentLine = (s: SentUpdate | null) => {
  if (!s) return "Never sent";
  const d = daysSince(s.on, TODAY);
  return `Last sent ${d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`}`;
};

function Detail({ f, head, log }: { f: UpdateFamily; head: boolean; log: SentUpdate[] }) {
  const [lang, setLang] = useState<Lang>(f.lang);
  const [text, setText] = useState(() => buildUpdate(f, f.lang)), [copied, setCopied] = useState<"" | "ok" | "no">("");
  const [justSent, setJustSent] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const mine = log.filter((x) => x.familyId === f.id).sort((a, b) => b.on.localeCompare(a.on));
  const pick = (l: Lang) => { setLang(l); setText(buildUpdate(f, l)); setCopied(""); };
  const copy = () => {
    const no = () => { area.current?.focus(); area.current?.select(); setCopied("no"); };
    try { navigator.clipboard.writeText(text).then(() => setCopied("ok"), no); } catch { no(); }
  };
  const mark = () => { updateStore.sent({ familyId: f.id, on: TODAY, lang, text, by: ME }); setJustSent(true); };
  const undo = () => { updateStore.unsend(f.id, TODAY); setJustSent(false); };
  const mins = totalMinutes(f), mock = mockLine(f, "en");
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {head && <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-[24px] font-bold leading-[1.2] tracking-[-0.01em] text-[#0f3d40]">{f.child}</h2><Chip>{f.entry}</Chip></div>}
      <dl className={B.dl}>
        <dt>Parent</dt><dd>{f.parent} ({f.lang === "id" ? "reads Bahasa" : "reads English"})</dd>
        <dt>Last 7 days</dt><dd>{f.week.lessons} {f.week.lessons === 1 ? "lesson" : "lessons"}, {mins} minutes</dd>
        {SUBJECTS.map((s) => <div key={s} className="contents"><dt>{SUBJECT_NAME[s]}</dt><dd>{f.week.minutes[s] ? `${f.week.minutes[s]} minutes` : "Nothing this week"}</dd></div>)}
        <dt>Last mock</dt><dd>{mock ? mock.replace(/^Last mock /, "").replace(/\.$/, "") : "None yet"}</dd>
      </dl>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="li-update-msg" className="text-[16px] font-bold text-[#0f3d40]">WhatsApp text for {f.parent}</label>
          <span className="inline-flex gap-[2px] rounded-full border border-[#e4e1d8] bg-white p-[2px]" role="group" aria-label="Message language">
            {(["id", "en"] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => pick(l)} className={`min-h-9 cursor-pointer rounded-full px-3 text-[13px] font-semibold text-[#4e6667] in-[[data-compact]]:min-h-11 aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`}>{l === "id" ? "Bahasa" : "English"}</button>)}
          </span>
        </div>
        <textarea ref={area} id="li-update-msg" lang={lang} className={`${B.input} min-h-[220px]! resize-y leading-[1.5] in-[.pv-phone]:min-h-[320px]!`} value={text} onChange={(e) => { setText(e.target.value); setCopied(""); }} />
        <p className={B.fine}>The numbers fill in from the app. You can change the words before you copy.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={B.btn} onClick={copy}>Copy message</button>
          <span role="status" className="text-[14px] font-medium text-[#4e6667]">{copied === "ok" ? "Copied. Paste it in WhatsApp." : copied === "no" ? "Couldn't copy. The text is selected, so copy it by hand." : "You send it yourself from WhatsApp."}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-[#e4e1d8] pt-4">
        {justSent ? (
          <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[14px] bg-[#e6f0ef] px-4 py-2 text-[15px] font-medium text-[#0f3d40]">
            <span>Marked as sent today. Next one is due in {UPDATE_EVERY} days.</span>
            <button type="button" className={B.link} onClick={undo}>Undo</button>
          </div>
        ) : (
          <>
            <b className="text-[16px] font-bold text-[#0f3d40]">Sent it in WhatsApp?</b>
            <button type="button" className={B.btnG} onClick={mark}>Mark as sent</button>
            <p className={B.fine}>This saves the text as you sent it, so the team can see what {f.parent} got.</p>
          </>
        )}
      </div>
      <section className="flex flex-col gap-2" aria-label={`Updates ${f.parent} got`}>
        <b className="text-[16px] font-bold text-[#0f3d40]">What {f.parent} got</b>
        {mine.length === 0 ? <p className={B.fine}>No updates yet.</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {mine.map((x, i) => (
              <li key={`${x.on}-${i}`} className="rounded-[14px] bg-[#f2f0e9] px-4 py-3">
                <details>
                  <summary className={`cursor-pointer text-[15px] font-semibold text-[#0f3d40] ${FOCUS}`}>{dayLabel(x.on)}, {x.lang === "id" ? "Bahasa" : "English"}, sent by {x.by}</summary>
                  <p className="mt-2 whitespace-pre-line text-[14px] leading-[1.5] text-[#0f3d40]" lang={x.lang}>{x.text}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function UpdateSender({ start, onClose }: { start?: string; onClose: () => void }) {
  const log = useUpdateLog(), compact = useCompact();
  const [dev, setDev] = useState<Dev>("desk");
  const [only, setOnly] = useState<"due" | "all">(start ? "all" : "due");
  const [picked, setPicked] = useState<string | null>(start ?? null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => () => updateStore.reset(), []);
  const wide = dev === "desk" && !compact;
  const due = UPDATE_FAMILIES.filter((f) => isDue(log, f.id, TODAY));
  const shown = only === "due" ? due : UPDATE_FAMILIES;
  const open = shown.find((f) => f.id === picked) ?? (wide ? shown[0] : undefined);
  const detail = open && <Detail key={open.id} f={open} head={wide} log={log} />;

  return (
    <Frame title="Parent updates (team)" sub="For the NextScholar team only. English, sample families." lang="en" setLang={() => undefined} langs={false} dev={dev} setDev={setDev} url="admin.nextscholar.id/updates" toast="" onClose={onClose} closeRef={closeRef}
      notes={{ title: "Parent updates", items: [
        "Every family here is made up. The numbers are the last 7 days.",
        "A person sends every update from WhatsApp. Texts from a person worked better than automatic emails in the studies we read (Bergman and Chan, 2021; Berens et al., 2026).",
        "The next step is one small thing: back to one lesson, the first short mock, a subject with no time, or the app's own suggestion.",
        "Mock results are marks only. No ranks, percentiles or chances.",
        "Due: never sent, or 7 days since the last one. Marks last until the preview is closed.",
      ] }}>
      <div className={PAGE}>
        <BrandHead tag="Team" />
        <main className="mx-auto box-border flex w-full max-w-[1080px] flex-col gap-5 p-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3"><h1 className={B.h1}>Parent updates</h1><Chip tone="amber">Sample families</Chip></div>
            <p className="m-0 max-w-[62ch] text-[16px] leading-[1.55] text-[#0f3d40]">{due.length ? `${due.length} ${due.length === 1 ? "family is" : "families are"} due an update this week.` : "Every family has had this week's update."} Pick one, check the text, then send it from WhatsApp.</p>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
            {([["due", "Due", due.length], ["all", "All families", UPDATE_FAMILIES.length]] as const).map(([k, label, c]) => (
              <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)} className={`min-h-10 cursor-pointer rounded-full border border-[#e4e1d8] bg-white px-4 text-[14px] font-semibold text-[#0f3d40] in-[[data-compact]]:min-h-11 aria-pressed:border-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`}>{label} <span className="tabular-nums">{c}</span></button>
            ))}
          </div>
          {shown.length === 0 ? (
            <section className={B.card}><h2 className={B.h2}>All sent for this week</h2><p>Families come back here 7 days after their last update.</p></section>
          ) : (
            <div className={wide ? "grid grid-cols-[320px_1fr] items-start gap-[14px]" : "flex flex-col"}>
              <ul className="m-0 flex min-w-0 list-none flex-col gap-2 p-0">
                {shown.map((f) => {
                  const on = open?.id === f.id;
                  return (
                    <li key={f.id} className={`overflow-hidden rounded-[16px] border bg-white ${on ? "border-[#1b7f88]" : "border-[#e4e1d8]"}`}>
                      <button type="button" aria-expanded={wide ? undefined : on} aria-current={wide && on ? "true" : undefined} onClick={() => setPicked(on && !wide ? null : f.id)}
                        className={`flex w-full cursor-pointer flex-col gap-1 border-0 px-4 py-3 text-left text-[#0f3d40] ${on ? "bg-[#e6f0ef]" : "bg-white hover:bg-[#fbfaf7]"} focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#0f3d40]`}>
                        <span className="flex w-full items-baseline justify-between gap-2"><b className="text-[17px] font-bold">{f.child}</b><span className="text-[13px] font-semibold text-[#176f77]">{f.parent}</span></span>
                        <span className="text-[14px] leading-[1.45]">{totalMinutes(f)} minutes this week · {sentLine(lastSent(log, f.id))}</span>
                      </button>
                      {!wide && on && <div className="border-t border-[#e4e1d8] p-4">{detail}</div>}
                    </li>
                  );
                })}
              </ul>
              {wide && open && <section className={B.card} aria-label={`Update for ${open.parent}`}>{detail}</section>}
            </div>
          )}
          <section className={B.card}>
            <h2 className={B.h2}>Sent log</h2>
            <ul className="m-0 flex list-none flex-col p-0">
              {[...log].sort((a, b) => b.on.localeCompare(a.on)).map((x, i) => {
                const f = UPDATE_FAMILIES.find((y) => y.id === x.familyId);
                return (
                  <li key={`${x.familyId}-${x.on}-${i}`} className={`${B.line} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0`}>
                    <span className="flex min-w-0 flex-col text-[15px] text-[#0f3d40]"><b className="font-semibold">{f?.child ?? x.familyId}, {f?.parent}</b><span className={B.sub}>{dayLabel(x.on)} · {x.lang === "id" ? "Bahasa" : "English"} · {x.by}</span></span>
                    <button type="button" className={B.link} aria-label={`Open ${f?.child ?? "this family"}`} onClick={() => { setOnly("all"); setPicked(x.familyId); }}>Open</button>
                  </li>
                );
              })}
            </ul>
          </section>
        </main>
      </div>
    </Frame>
  );
}
