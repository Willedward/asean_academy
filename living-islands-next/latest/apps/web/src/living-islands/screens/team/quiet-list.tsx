"use client";

/* "Needs a hello" (NextScholar team, brand look, English only): who never started, went quiet or is stuck, why, and a text
 * to copy into WhatsApp. Nothing is sent from here: a person writes to the parent by hand, then marks it. Sample students. */
import { useEffect, useRef, useState } from "react";

import { useCompact } from "../../components/compact";
import { FOCUS } from "../../components/brand-ui";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { TODAY, dayLabel } from "../tutoring/tutoring-data";
import { Chip } from "../tutoring/tutoring-ui";
import { KIND_NAME, SUBJECTS, SUBJECT_NAME, backOn, message, reasonText, split, type Mark, type MarkKind, type ReasonKind, type Row } from "./quiet-rules";
import { SAMPLE_STUDENTS, quietStore, useQuiet } from "./quiet-store";

const DONE: Record<MarkKind, string> = { messaged: "Messaged", snoozed: "Snoozed", solved: "Solved" };
const aside = (m: Mark) => { const b = backOn(m); return b ? `${DONE[m.kind]}, back ${dayLabel(b)} if nothing changes` : "Solved, back only if it happens again"; };

/** `head`: the name and the reason on top (on a phone the row above already says both). */
function Detail({ row, onMark, head }: { row: Row; onMark: (k: MarkKind) => void; head: boolean }) {
  const { s, r } = row, { notes } = useQuiet();
  const [lang, setLang] = useState<"en" | "id">(s.lang);
  const [text, setText] = useState(() => message(s, TODAY, s.lang)), [copied, setCopied] = useState<"" | "ok" | "no">("");
  const area = useRef<HTMLTextAreaElement>(null);
  const pick = (l: "en" | "id") => { setLang(l); setText(message(s, TODAY, l)); setCopied(""); };
  const copy = () => {
    const no = () => { area.current?.focus(); area.current?.select(); setCopied("no"); };
    try { navigator.clipboard.writeText(text).then(() => setCopied("ok"), no); } catch { no(); }
  };
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {head && <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2"><h2 className="m-0 text-[24px] font-bold leading-[1.2] tracking-[-0.01em] text-[#0f3d40]">{s.name}</h2><Chip tone="teal">{KIND_NAME[r.kind]}</Chip></div>
        <p className="m-0 max-w-[60ch] text-[16px] leading-[1.5] text-[#0f3d40]">{reasonText(s, TODAY)}</p>
      </div>}
      <dl className={B.dl}>
        <dt>Parent</dt><dd>{s.parent}</dd>
        <dt>Signed up</dt><dd>{dayLabel(s.joined)}, {s.entry}</dd>
        {SUBJECTS.map((x) => <div key={x} className="contents"><dt>{SUBJECT_NAME[x]}</dt><dd>{s.last[x] ? `${s.last[x]!.what}, ${dayLabel(s.last[x]!.on)}` : "Nothing yet"}</dd></div>)}
      </dl>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="li-quiet-msg" className="text-[16px] font-bold text-[#0f3d40]">WhatsApp text for {s.parent}</label>
          <span className="inline-flex gap-[2px] rounded-full border border-[#e4e1d8] bg-white p-[2px]" role="group" aria-label="Message language">
            {(["id", "en"] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => pick(l)} className={`min-h-9 cursor-pointer rounded-full px-3 text-[13px] font-semibold text-[#4e6667] in-[[data-compact]]:min-h-11 aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`}>{l === "id" ? "Bahasa" : "English"}</button>)}
          </span>
        </div>
        <textarea ref={area} id="li-quiet-msg" lang={lang} className={`${B.input} min-h-[156px]! resize-y leading-[1.5] in-[.pv-phone]:min-h-[250px]!`} value={text} onChange={(e) => { setText(e.target.value); setCopied(""); }} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={B.btn} onClick={copy}>Copy message</button>
          <span role="status" className="text-[14px] font-medium text-[#4e6667]">{copied === "ok" ? "Copied. Paste it in WhatsApp." : copied === "no" ? "Couldn't copy. The text is selected, so copy it by hand." : "You send it yourself."}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-[#e4e1d8] pt-4">
        <b className="text-[16px] font-bold text-[#0f3d40]">What happened?</b>
        <div className={B.row}>
          <button type="button" className={B.btnG} onClick={() => onMark("messaged")}>Messaged</button>
          <button type="button" className={B.btnG} onClick={() => onMark("snoozed")}>Snooze 7 days</button>
          <button type="button" className={B.btnG} onClick={() => onMark("solved")}>Solved</button>
        </div>
        <p className={B.fine}>Messaged comes back in 4 days if {s.name} still needs help.</p>
      </div>
      <label className={B.fld}>Notes about {s.name}
        <textarea className={`${B.input} min-h-[84px]! resize-y leading-[1.5]`} value={notes[s.id] ?? ""} placeholder="What the parent said, and what to try next" onChange={(e) => quietStore.note(s.id, e.target.value)} />
        <span className={B.fine}>Only the team sees this.</span>
      </label>
    </div>
  );
}

export function QuietList({ start, onClose }: { start?: string; onClose: () => void }) {
  const q = useQuiet(), compact = useCompact();
  const [dev, setDev] = useState<Dev>("desk");
  const [only, setOnly] = useState<ReasonKind | "all">("all");
  const [picked, setPicked] = useState<string | null>(start ?? null);
  const [undo, setUndo] = useState<{ id: string; name: string; kind: MarkKind; was?: Mark } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null), undoRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (undo) undoRef.current?.focus(); }, [undo]);
  const wide = dev === "desk" && !compact;
  const { todo, aside: away, fine } = split(SAMPLE_STUDENTS, q.marks, TODAY);
  const shown = todo.filter((x) => only === "all" || x.r.kind === only);
  /* laptop: someone is always open; phone: only the one you tapped */
  const open = shown.find((x) => x.s.id === picked) ?? (wide ? shown[0] : undefined);
  const mark = (row: Row, kind: MarkKind) => {
    quietStore.mark(row.s.id, { kind, on: TODAY, key: row.r.key });
    setUndo({ id: row.s.id, name: row.s.name, kind, was: row.mark });
    setPicked(null);
  };
  const tabs: [ReasonKind | "all", string, number][] = [["all", "Everyone", todo.length], ...(["stuck", "never", "quiet"] as const).map((k): [ReasonKind, string, number] => [k, KIND_NAME[k], todo.filter((x) => x.r.kind === k).length])];
  const detail = open && <Detail key={open.s.id} head={wide} row={open} onMark={(k) => mark(open, k)} />;

  return (
    <Frame title="Needs a hello (team)" sub="For the NextScholar team only. English, sample students." lang="en" setLang={() => undefined} langs={false} dev={dev} setDev={setDev} url="admin.nextscholar.id/hello" toast="" onClose={onClose} closeRef={closeRef}
      notes={{ title: "Needs a hello", items: [
        "Every student and parent here is made up.",
        "Maths, English and GAT count together. Dion stopped maths three weeks ago but does English, so Dion isn't listed.",
        "Never started: 3 days after sign-up. Went quiet: 7 days. Stuck: 3 failed tries at the same step.",
        "Nothing is sent. Marks and notes last until the preview is reloaded.",
      ] }}>
      <div className={PAGE}>
        <BrandHead tag="Team" />
        <main className="mx-auto box-border flex w-full max-w-[1080px] flex-col gap-5 p-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3"><h1 className={B.h1}>Needs a hello</h1><Chip tone="amber">Sample students</Chip></div>
            <p className="m-0 max-w-[62ch] text-[16px] leading-[1.55] text-[#0f3d40]">{todo.length ? `${todo.length} ${todo.length === 1 ? "family needs" : "families need"} a message. ` : "Nobody needs a message today. "}{fine} {fine === 1 ? "student is" : "students are"} doing fine and not shown.</p>
          </div>
          {undo && (
            <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[14px] bg-[#e6f0ef] px-4 py-2 text-[15px] font-medium text-[#0f3d40]">
              <span>{undo.name}: {DONE[undo.kind].toLowerCase()}.</span>
              <button ref={undoRef} type="button" className={B.link} onClick={() => { quietStore.mark(undo.id, undo.was); setPicked(undo.id); setUndo(null); }}>Undo</button>
            </div>
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
            {tabs.map(([k, label, c]) => (
              <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)} className={`min-h-10 cursor-pointer rounded-full border border-[#e4e1d8] bg-white px-4 text-[14px] font-semibold text-[#0f3d40] in-[[data-compact]]:min-h-11 aria-pressed:border-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`}>{label} <span className="tabular-nums">{c}</span></button>
            ))}
          </div>
          {shown.length === 0 ? (
            <section className={B.card}><h2 className={B.h2}>{todo.length ? "Nobody here" : "All done for today"}</h2><p>{todo.length ? "Pick another group above." : "New names show up here when someone goes quiet or gets stuck."}</p></section>
          ) : (
            <div className={wide ? "grid grid-cols-[340px_1fr] items-start gap-[14px]" : "flex flex-col"}>
              <ul className="m-0 flex min-w-0 list-none flex-col gap-2 p-0">
                {shown.map((x) => {
                  const on = open?.s.id === x.s.id;
                  return (
                    <li key={x.s.id} className={`overflow-hidden rounded-[16px] border bg-white ${on ? "border-[#1b7f88]" : "border-[#e4e1d8]"}`}>
                      <button type="button" aria-expanded={wide ? undefined : on} aria-current={wide && on ? "true" : undefined} onClick={() => setPicked(on && !wide ? null : x.s.id)}
                        className={`flex w-full cursor-pointer flex-col gap-1 border-0 px-4 py-3 text-left text-[#0f3d40] ${on ? "bg-[#e6f0ef]" : "bg-white hover:bg-[#fbfaf7]"} focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#0f3d40]`}>
                        <span className="flex w-full items-baseline justify-between gap-2"><b className="text-[17px] font-bold">{x.s.name}</b><span className="text-[13px] font-semibold text-[#176f77]">{KIND_NAME[x.r.kind]}</span></span>
                        <span className="text-[14px] leading-[1.45]">{reasonText(x.s, TODAY)}</span>
                      </button>
                      {!wide && on && <div className="border-t border-[#e4e1d8] p-4">{detail}</div>}
                    </li>
                  );
                })}
              </ul>
              {wide && <section className={B.card} aria-label={`About ${open?.s.name ?? "the student"}`}>{detail}</section>}
            </div>
          )}
          {away.length > 0 && (
            <section className={B.card}>
              <h2 className={B.h2}>Dealt with</h2>
              <ul className="m-0 flex list-none flex-col p-0">
                {away.map((x) => (
                  <li key={x.s.id} className={`${B.line} flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0`}>
                    <span className="flex min-w-0 flex-col text-[15px] text-[#0f3d40]"><b className="font-semibold">{x.s.name}</b><span className={B.sub}>{x.mark && aside(x.mark)}</span></span>
                    <button type="button" className={B.link} aria-label={`Put ${x.s.name} back on the list`} onClick={() => { quietStore.mark(x.s.id, undefined); if (undo?.id === x.s.id) setUndo(null); }}>Put back</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      </div>
    </Frame>
  );
}
