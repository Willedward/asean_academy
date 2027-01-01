"use client";

/* ------------------------------------------------------------------------------------------------
 * The application helper for parents (4 Dec 2026, brand look, EN / ID): nextscholar.id/parent/application.
 *   top      the one thing to do now, and MOE's five dates on a line
 *   tabs     Get ready (facts and papers) · The form (its ten parts, then "Did you press Submit?") · After you submit
 *   side     reminders, the AEIS warning, the age check, where the facts come from
 * We never fill in or send MOE's form: the parent does that on MOE's site and ticks it off here. Ticks only, no ID
 * numbers and no uploads. Facts and dates: application-rules.ts (MOE). State: application-store.ts. // NEW (API, reminders).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { FOCUS, TickIcon } from "../../components/brand-ui";
import { SERIF } from "../../components/calm/tokens";
import { words, type Lang, type Words } from "../parent/parent-data";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { familyStore, useFamily } from "../signup/signup-store";
import {
  AFTER, BEST_MAX, DATE_LINE, MOE, PARTS, READY, ageFits, bestText, dateState, dayText, daysBetween, newestFirst, nextStep, phaseOf, reminders,
  type Best, type Step,
} from "./application-rules";
import { applicationStore as store, useApplication } from "./application-store";
import { afterWords, dateWords, partWords, readyWords, reminderWords } from "./application-words";

type Tab = "ready" | "form" | "after";
const H = `m-0 ${SERIF} text-[24px] leading-[1.2] [font-weight:560] tracking-[-0.015em] text-[#0f3d40] in-[.pv-desk]:text-[28px]`;
const MUTED = "text-[#4e6667]";

/** A link to MOE's site, marked as leaving NextScholar. */
function Moe({ w, href, children, big }: { w: Words; href: string; children: ReactNode; big?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={big ? `${B.btn} no-underline` : `${B.link} inline!`}>
      {children}<span className="sr-only"> {w.t("(opens MOE's site)", "(membuka situs MOE)")}</span>
      <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" className={big ? "" : "ml-1 inline align-[0px]"}><path d="M3 9l6-6M4.5 3H9v4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </a>
  );
}

/** One thing to tick: the box, its title and one line. */
function Tick({ on, onFlip, title, line, extra }: { on: boolean; onFlip: () => void; title: string; line: string; extra?: ReactNode }) {
  return (
    <li className="border-t border-[#e4e1d8] first:border-t-0">
      <label className="flex cursor-pointer items-start gap-3 py-[14px]">
        <span className="relative mt-[1px] flex size-6 flex-none">
          <input type="checkbox" checked={on} onChange={onFlip} className={`peer m-0 size-6 cursor-pointer appearance-none rounded-[8px] border-[1.5px] border-[#7f9292] bg-white transition-colors checked:border-[#1b7f88] checked:bg-[#1b7f88] hover:border-[#1b7f88] motion-reduce:transition-none ${FOCUS}`} />
          <TickIcon className="pointer-events-none absolute left-1 top-1 text-white opacity-0 peer-checked:opacity-100" />
        </span>
        <span className="flex min-w-0 flex-col gap-[2px]">
          <b className="text-[16px] font-semibold leading-[1.35] text-[#0f3d40]">{title}</b>
          <span className={`text-[14px] leading-[1.5] ${MUTED}`}>{line}</span>
        </span>
      </label>
      {extra && <div className="pb-4 pl-9">{extra}</div>}
    </li>
  );
}

function BestList({ w, best, c, kind }: { w: Words; best: Best[]; c: string; kind?: Best["kind"] }) {
  const [copied, setCopied] = useState<"" | "ok" | "no">("");
  const list = newestFirst(kind ? best.filter((x) => x.kind === kind) : best);
  if (!list.length) return <p className={`m-0 text-[14px]! ${MUTED}`}>{w.t(`${c} hasn't written any yet. It's in ${c}'s app under Me, Application.`, `${c} belum menulis apa pun. Tempatnya di aplikasi ${c}: Me, lalu Application.`)}</p>;
  const copy = () => { try { navigator.clipboard.writeText(bestText(list)).then(() => setCopied("ok"), () => setCopied("no")); } catch { setCopied("no"); } };
  return (
    <div className="flex flex-col gap-2 rounded-[16px] bg-[#f2f0e9] px-4 py-3">
      <ol className="m-0 flex list-none flex-col gap-2 p-0 select-text">
        {list.map((x) => <li key={x.id} className="text-[14px] leading-[1.45] text-[#0f3d40]"><b className="font-semibold">{x.title}</b> ({x.year}){x.did && <span className={`block ${MUTED}`}>{x.did}</span>}</li>)}
      </ol>
      <div className={B.row}>
        <button type="button" className={B.link} onClick={copy}>{w.t("Copy the text", "Salin teksnya")}</button>
        <span role="status" className={`text-[13px] ${MUTED}`}>{copied === "ok" ? w.t("Copied. Paste it into MOE's form.", "Tersalin. Tempel di formulir MOE.") : copied === "no" ? w.t("Your browser blocked copying. Select the text instead.", "Browser memblokir salin. Pilih teksnya secara manual.") : ""}</span>
      </div>
    </div>
  );
}

/* ---------------- the top ---------------- */

function headline(w: Words, c: string, s: Step, today: string): { title: string; line: string; action?: string; tab?: Tab } {
  const toOpen = daysBetween(today, MOE.opens), toClose = daysBetween(today, MOE.closes);
  const open = dayText(MOE.opens, w.lang, true), close = dayText(MOE.closes, w.lang, true);
  const opensIn = w.t(`The form opens on ${open}, in ${toOpen} ${toOpen === 1 ? "day" : "days"}.`, `Formulir dibuka ${open}, ${toOpen} hari lagi.`);
  const closesIn = toClose === 0 ? w.t("Today is the last day.", "Hari ini hari terakhir.") : w.t(`The last day is ${close}, in ${toClose} ${toClose === 1 ? "day" : "days"}.`, `Hari terakhir ${close}, ${toClose} hari lagi.`);
  switch (s.kind) {
    case "ready": return { title: w.t(`Next: ${readyWords(w, c)[s.id].title}`, `Berikutnya: ${readyWords(w, c)[s.id].title}`), line: `${opensIn} ${w.t(`${s.left} ${s.left === 1 ? "thing" : "things"} left to get ready.`, `${s.left} hal lagi yang perlu disiapkan.`)}`, action: w.t("See the list", "Lihat daftarnya"), tab: "ready" };
    case "wait": return { title: w.t("You're ready for the form", "Anda siap mengisi formulir"), line: `${opensIn} ${w.t("We'll remind you that day.", "Kami akan mengingatkan Anda hari itu.")}`, action: w.t("See what the form asks", "Lihat isi formulir"), tab: "form" };
    case "part": return { title: w.t(`Next in the form: ${partWords(w, c)[s.id].title}`, `Bagian berikutnya: ${partWords(w, c)[s.id].title}`), line: `${closesIn} ${w.t(`${s.left} of 10 parts left.`, `${s.left} dari 10 bagian tersisa.`)}`, action: w.t("Go to this part", "Buka bagian ini"), tab: "form" };
    case "submit": return { title: w.t("Did you press Submit?", "Sudah menekan Submit?"), line: `${w.t("All ten parts are done, but a saved form isn't an application yet.", "Sepuluh bagian sudah selesai, tetapi formulir yang hanya tersimpan belum terkirim.")} ${closesIn}`, action: w.t("Check now", "Periksa sekarang"), tab: "form" };
    case "missed": return { title: w.t("The 2027 form has closed", "Formulir 2027 sudah ditutup"), line: w.t(`The last day was ${close}. If you did submit, tell us and we'll carry on from there. If not, ${c} may apply in a later year while still in MOE's age range.`, `Hari terakhir adalah ${close}. Jika Anda sudah mengirim, beri tahu kami dan kita lanjutkan. Jika belum, ${c} boleh mendaftar di tahun lain selama masih sesuai batas usia MOE.`), action: w.t("We did submit", "Kami sudah mengirim"), tab: "form" };
    case "after": { const a = afterWords(w, c)[s.id]; return { title: w.t(`Next: ${a.title}`, `Berikutnya: ${a.title}`), line: `${a.when}. ${w.t(`${c}'s form is in.`, `Formulir ${c} sudah terkirim.`)}`, action: w.t("See how", "Lihat caranya"), tab: "after" }; }
    case "end": return { title: w.t(`That's everything. Well done, ${c}`, `Semua selesai. Hebat, ${c}`), line: w.t("Whatever the result, you did this together.", "Apa pun hasilnya, Anda melakukannya bersama.") };
  }
}

function DateLine({ w, today }: { w: Words; today: string }) {
  const d = dateWords(w);
  return (
    <ol className="m-0 flex list-none flex-col p-0 in-[.pv-desk]:grid in-[.pv-desk]:grid-cols-5" aria-label={w.t("MOE's dates for 2027", "Tanggal MOE untuk 2027")}>
      {DATE_LINE.map(({ id }, i) => {
        const st = dateState(id, today), last = i === DATE_LINE.length - 1;
        return (
          <li key={id} aria-current={st === "next" ? "step" : undefined} className="relative flex items-center gap-3 pb-4 last:pb-0 in-[.pv-desk]:flex-col in-[.pv-desk]:items-start in-[.pv-desk]:gap-2 in-[.pv-desk]:pb-0">
            {!last && <i aria-hidden="true" className={`absolute left-[9px] top-5 h-full w-[2px] in-[.pv-desk]:left-5 in-[.pv-desk]:top-[9px] in-[.pv-desk]:h-[2px] in-[.pv-desk]:w-full ${st === "past" ? "bg-[#1b7f88]" : "bg-[#c5d9d7]"}`} />}
            <span aria-hidden="true" className={`relative z-[1] flex size-5 flex-none items-center justify-center rounded-full border-2 ${st === "past" ? "border-[#1b7f88] bg-[#1b7f88] text-white" : st === "next" ? "border-[#1b7f88] bg-white after:size-2 after:rounded-full after:bg-[#1b7f88] after:content-['']" : "border-[#a9c4c1] bg-white"}`}>
              {st === "past" && <svg viewBox="0 0 16 16" width="11" height="11"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
            <span className="flex flex-1 items-baseline justify-between gap-3 in-[.pv-desk]:flex-col in-[.pv-desk]:gap-0 in-[.pv-desk]:pr-3">
              <b className="text-[16px] font-bold text-[#0f3d40] in-[.pv-desk]:order-none">{d[id].when}</b>
              <span className={`text-[14px] ${st === "next" ? "font-semibold text-[#0f3d40]" : MUTED}`}>{d[id].title}{st === "past" && <span className="sr-only"> {w.t("(past)", "(sudah lewat)")}</span>}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------------- tab 2: the form ---------------- */

function FormParts({ w, c }: { w: Words; c: string }) {
  const s = useApplication();
  const t = partWords(w, c);
  const first = PARTS.find((x) => !s.parts.includes(x.id))?.id ?? null;
  const [open, setOpen] = useState<string | null>(first);
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {PARTS.map(({ id, moe }, i) => {
        const on = s.parts.includes(id), up = open === id;
        return (
          <li key={id} id={`li-row-${id}`} className="border-t border-[#e4e1d8] first:border-t-0">
            <h3 className="m-0">
              <button type="button" aria-expanded={up} aria-controls={`li-part-${id}`} onClick={() => setOpen(up ? null : id)} className={`flex w-full cursor-pointer items-center gap-3 rounded-[8px] border-0 bg-transparent py-[14px] text-left font-[Figtree,sans-serif] ${FOCUS}`}>
                <span aria-hidden="true" className={`flex size-7 flex-none items-center justify-center rounded-full text-[14px] font-semibold tabular-nums ${on ? "bg-[#1b7f88] text-white" : "bg-[#e6f0ef] text-[#0f3d40]"}`}>{on ? <TickIcon className="text-white" /> : i + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="text-[16px] font-semibold leading-[1.35] text-[#0f3d40]">{t[id].title}{on && <span className="sr-only"> {w.t("(done)", "(selesai)")}</span>}</b>
                  <span className={`text-[13px] font-medium ${MUTED}`}>{w.t("On MOE's site: ", "Di situs MOE: ")}{moe}</span>
                </span>
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className={`flex-none text-[#4e6667] transition-transform motion-reduce:transition-none ${up ? "rotate-180" : ""}`}><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            </h3>
            <div id={`li-part-${id}`} hidden={!up} className="pb-5 pl-10">
              <div className="flex flex-col gap-3">
                <p className="max-w-[60ch]"><b className="font-semibold">{w.t("It asks for: ", "Yang ditanyakan: ")}</b>{t[id].asks}</p>
                <p className="max-w-[60ch]"><b className="font-semibold">{w.t("Tip: ", "Tips: ")}</b>{t[id].tip}</p>
                {id === "awards" && <BestList w={w} best={s.best} c={c} kind="award" />}
                {id === "ccas" && <BestList w={w} best={s.best} c={c} kind="cca" />}
                <button type="button" aria-pressed={on} className={on ? B.btnG : B.btn} onClick={() => { store.part(id); if (!on) setOpen(PARTS.find((x) => x.id !== id && !s.parts.includes(x.id))?.id ?? null); }}>
                  {on ? w.t("Not done after all", "Ternyata belum selesai") : w.t("Done on MOE's site", "Sudah diisi di situs MOE")}
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function SubmitCheck({ w, c, today }: { w: Words; c: string; today: string }) {
  const s = useApplication();
  const [said, setSaid] = useState(false);
  const signs = [
    w.t("MOE's page showed an acknowledgement with an application number.", "Halaman MOE menampilkan tanda terima dengan nomor pendaftaran."),
    w.t("An acknowledgement email arrived. Check the spam folder too.", "Email tanda terima sudah masuk. Periksa juga folder spam."),
  ];
  if (s.submitted) return (
    <section id="li-submit" className="flex flex-col gap-3 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:p-7 [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55]">
      <h2 className={H}>{w.t(`${c}'s form is in`, `Formulir ${c} sudah terkirim`)}</h2>
      <p>{w.t(`You told us on ${dayText(s.submitted, "en")}.`, `Anda memberi tahu kami pada ${dayText(s.submitted, "id")}.`)}{today <= MOE.closes && ` ${w.t(`You can still change it until ${dayText(MOE.closes, "en")}. If you do, press Submit again.`, `Anda masih bisa mengubahnya sampai ${dayText(MOE.closes, "id")}. Jika diubah, tekan Submit lagi.`)}`}</p>
      <button type="button" className={`${B.link} self-start`} onClick={() => store.unsubmit()}>{w.t("We haven't submitted after all", "Ternyata kami belum mengirim")}</button>
    </section>
  );
  const early = phaseOf(s, today) === "before";
  return (
    <section id="li-submit" className="flex flex-col gap-4 rounded-[24px] bg-[#0f3d40] p-5 text-[#fffaf0] in-[.pv-desk]:p-7 [&_p]:m-0 [&_p]:text-[15px] [&_p]:leading-[1.55]">
      <h2 className={`${H} text-[#fffaf0]!`}>{early ? w.t("At the end, press Submit", "Di akhir, tekan Submit") : w.t("Did you press Submit?", "Sudah menekan Submit?")}</h2>
      <p className="max-w-[60ch]">{w.t("When all ten parts are marked complete, the portal lets you press Review, then Submit. Until then MOE only has a draft, and a draft isn't an application. You know it worked when:", "Setelah sepuluh bagian ditandai selesai, portal mengizinkan Anda menekan Review, lalu Submit. Sebelum itu MOE hanya punya draf, dan draf belum dianggap pendaftaran. Tanda berhasil:")}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{signs.map((x) => <li key={x} className="flex items-start gap-2 text-[15px] leading-[1.45]"><TickIcon className="mt-[3px] text-[#f0b48a]" />{x}</li>)}</ul>
      {!early && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={`${B.btn} bg-white! text-[#0f3d40]! hover:bg-[#e6f0ef]!`} onClick={() => store.submit()}>{w.t("Yes, we have the email", "Sudah, emailnya ada")}</button>
          {phaseOf(s, today) === "open" && <button type="button" className={`${B.btn} border border-[#fffaf0]/50! bg-transparent! hover:bg-white/10!`} onClick={() => setSaid(true)}>{w.t("Not yet", "Belum")}</button>}
        </div>
      )}
      {said && <p role="status">{s.remind.email || s.remind.whatsapp ? w.t("OK. We'll keep reminding you until it's sent.", "Baik. Kami akan terus mengingatkan sampai terkirim.") : w.t("OK. Your reminders are off, so note the last day somewhere.", "Baik. Pengingat Anda mati, jadi catat hari terakhirnya.")}</p>}
    </section>
  );
}

/* ---------------- the page ---------------- */

export function FamilyApplication({ lang: lang0, tab: tab0, onClose, onBack, onOpen }: { lang?: Lang; tab?: Tab; onClose: () => void; /** phase 43: opens the test-day kit and the pages for after the test */ onOpen?: (target: string) => void; /** to the parent dashboard */ onBack: () => void }) {
  useLayoutEffect(() => { familyStore.ensureSample(); }, []);
  const fam = useFamily(), s = useApplication();
  const today = store.today();
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const step = nextStep(s, today), phase = phaseOf(s, today);
  const [tab, setTab] = useState<Tab>(tab0 ?? (phase === "before" ? "ready" : phase === "sent" ? "after" : "form"));
  const [allRem, setAllRem] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null), scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  const w = words(lang);
  const child = fam.child, c = child?.name ?? w.t("your child", "anak Anda");

  /** The top button: open the right tab and bring it into view (the Submit check when that is the step). */
  const go = (to: Tab) => {
    setTab(to);
    requestAnimationFrame(() => {
      const sc = scrollRef.current, el = sc?.querySelector<HTMLElement>(step.kind === "submit" || step.kind === "missed" ? "#li-submit" : step.kind === "part" ? `#li-row-${step.id}` : "#li-app-tabs");
      if (!sc || !el) return;
      const k = sc.offsetHeight ? sc.getBoundingClientRect().height / sc.offsetHeight : 1; /* the laptop frame is scaled */
      sc.scrollTo({ top: Math.max(0, sc.scrollTop + (el.getBoundingClientRect().top - sc.getBoundingClientRect().top) / (k || 1) - 76), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  };

  const top = headline(w, c, step, today);
  const rw = readyWords(w, c), aw = afterWords(w, c), mw = reminderWords(w, c);
  const formReady = READY.filter((x) => x.group === "form"), done = formReady.filter((x) => s.ready.includes(x.id)).length;
  const TABS: [Tab, string, string][] = [
    ["ready", w.t("Get ready", "Persiapan"), `${done}/${formReady.length}`],
    ["form", w.t("The form", "Formulir"), `${s.parts.length}/${PARTS.length}`],
    ["after", w.t("After you submit", "Setelah mengirim"), ""],
  ];
  const rem = reminders(s, today);
  const fits = child ? ageFits(child.track, child.month, child.year) : "yes";
  const level = child?.track === "sec3" ? "Sec 3" : "Sec 1";

  const list = (group: "form" | "paper") => (
    <ul className="m-0 flex list-none flex-col p-0">
      {READY.filter((x) => x.group === group).map((x) => (
        <Tick key={x.id} on={s.ready.includes(x.id)} onFlip={() => store.ready(x.id)} title={rw[x.id].title} line={rw[x.id].line}
          extra={x.id === "best5" ? <><p className={`mb-2! text-[14px]! font-semibold ${MUTED}`}>{w.t(`${c} has written ${s.best.length} of ${BEST_MAX}.`, `${c} sudah menulis ${s.best.length} dari ${BEST_MAX}.`)}</p>{s.best.length > 0 && <BestList w={w} best={s.best} c={c} />}</> : undefined} />
      ))}
    </ul>
  );

  return (
    <Frame title="Application helper (parent)" sub="Signed in as the parent. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url="nextscholar.id/parent/application" toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}
      notes={{ title: "Application helper", items: [
        "The parent fills in MOE's form on MOE's site. Here they only tick things off: no ID numbers, no uploads.",
        "Dates are MOE's tentative 2027 dates. The ten parts come from MOE's 2026 guide and need a check when the 2027 form opens.",
        "Reminders aren't sent yet. They need the WhatsApp and email service.",
        "The Demo menu has other moments: form open, ready to submit, deadline missed, submitted, test invitation.",
      ] }}>
      <div className={PAGE}>
        <BrandHead w={w} setLang={setLang} tag={w.t("Parent", "Orang tua")} />
        <main className="mx-auto box-border flex w-full max-w-[980px] flex-col gap-6 p-4 pb-12 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:gap-8 in-[.pv-desk]:px-6 in-[.pv-desk]:py-8">
          <div className="flex flex-col gap-4">
            <button type="button" className={`${B.link} self-start`} onClick={onBack}>{w.t("‹ Parent dashboard", "‹ Dasbor orang tua")}</button>
            <h1 className={`m-0 ${SERIF} text-[32px] leading-[1.1] [font-weight:560] tracking-[-0.02em] text-balance text-[#0f3d40] in-[.pv-desk]:text-[42px]`}>{w.t(`${c}'s scholarship application`, `Pendaftaran beasiswa ${c}`)}</h1>
          </div>

          <section className="flex flex-col gap-6 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:gap-8 in-[.pv-desk]:p-8">
            <div className="flex flex-col items-start gap-4 in-[.pv-desk]:flex-row in-[.pv-desk]:items-center in-[.pv-desk]:justify-between in-[.pv-desk]:gap-10">
              <div className="flex min-w-0 flex-col gap-1" role="status">
                <h2 className={H}>{top.title}</h2>
                <p className="m-0 max-w-[60ch] text-[16px] leading-[1.5] text-[#0f3d40]">{top.line}</p>
              </div>
              {top.action && <button type="button" className={`${B.btn} flex-none in-[.pv-desk]:self-center`} onClick={() => go(top.tab!)}>{top.action}</button>}
            </div>
            <DateLine w={w} today={today} />
          </section>

          <div className="grid grid-cols-1 items-start gap-6 in-[.pv-desk]:grid-cols-[minmax(0,1fr)_288px] in-[.pv-desk]:gap-8">
            <div className="flex min-w-0 flex-col gap-5">
              <div id="li-app-tabs" className="grid grid-cols-3 gap-1 rounded-[20px] border border-[#e4e1d8] bg-white p-1" role="group" aria-label={w.t("Parts of this page", "Bagian halaman ini")}>
                {TABS.map(([k, label, n]) => (
                  <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`flex min-h-11 cursor-pointer flex-wrap items-center justify-center gap-x-2 rounded-[16px] border-0 bg-transparent px-2 py-1 text-center text-[14px] font-semibold leading-[1.2] text-[#0f3d40] transition-colors hover:bg-[#f2f0e9] aria-pressed:bg-[#0f3d40] aria-pressed:text-white motion-reduce:transition-none in-[.pv-desk]:text-[15px] ${FOCUS}`}>
                    {label}{n && <span className="font-medium tabular-nums opacity-75">{n}</span>}
                  </button>
                ))}
              </div>

              {tab === "ready" && (
                <>
                  <section className={B.card}>
                    <h2 className={B.h2}>{w.t("Have these beside you", "Siapkan hal-hal ini")}</h2>
                    <p>{w.t("MOE says the form takes up to 30 minutes. You can save it and come back.", "Menurut MOE, formulir memerlukan waktu hingga 30 menit. Anda bisa menyimpan dan melanjutkannya.")}</p>
                    {list("form")}
                  </section>
                  <section className={B.card}>
                    <h2 className={B.h2}>{w.t(`Papers, only if ${c} is shortlisted`, `Dokumen, hanya jika ${c} terpilih`)}</h2>
                    <p>{w.t("You don't send any papers when you apply. MOE emails shortlisted families and asks for them then, so it helps to have them ready.", "Anda tidak mengirim dokumen saat mendaftar. MOE akan mengirim email ke keluarga yang terpilih dan memintanya saat itu, jadi baik jika sudah siap.")}</p>
                    {list("paper")}
                  </section>
                </>
              )}

              {tab === "form" && (
                <>
                  <section className={B.card}>
                    <h2 className={B.h2}>{w.t("The ten parts of MOE's form", "Sepuluh bagian formulir MOE")}</h2>
                    <p>{phase === "before"
                      ? w.t("Read through them now. The form itself opens later, on MOE's site.", "Baca dulu sekarang. Formulirnya dibuka nanti, di situs MOE.")
                      : phase === "missed" ? w.t("The form is closed now. This is what it asked for, to help you plan for another year.", "Formulir sudah ditutup. Inilah yang ditanyakan, untuk membantu Anda bersiap tahun lain.")
                      : w.t("Fill them in on MOE's site, in any order, and tick each one here. Press \"Mark As Complete\" there when a part is finished.", "Isi di situs MOE dengan urutan bebas, lalu tandai di sini. Tekan \"Mark As Complete\" di sana saat satu bagian selesai.")}</p>
                    {phase === "open" && <Moe w={w} href={MOE.portal} big>{w.t("Open MOE's form", "Buka formulir MOE")}</Moe>}
                    <p className="text-[13px]! text-[#4e6667]!">{w.t("This list is from MOE's 2026 guide. The 2027 form may look a little different.", "Daftar ini dari panduan MOE 2026. Formulir 2027 mungkin sedikit berbeda.")}</p>
                    <FormParts w={w} c={c} />
                  </section>
                  <SubmitCheck w={w} c={c} today={today} />
                </>
              )}

              {tab === "after" && (
                <>
                <section className={B.card}>
                  <h2 className={B.h2}>{w.t("What happens after you submit", "Apa yang terjadi setelah mengirim")}</h2>
                  {phase !== "sent" && <p>{w.t("You can tick these once the form is in.", "Anda bisa menandai ini setelah formulir terkirim.")}</p>}
                  {phase === "sent"
                    ? <ul className="m-0 flex list-none flex-col p-0">{AFTER.map((id) => <Tick key={id} on={s.after.includes(id)} onFlip={() => store.after(id)} title={aw[id].title} line={`${aw[id].when}. ${aw[id].line}`} />)}</ul>
                    : <ol className="m-0 flex list-none flex-col p-0">{AFTER.map((id) => (
                        <li key={id} className="flex flex-col gap-[2px] border-t border-[#e4e1d8] py-[14px] first:border-t-0">
                          <b className="text-[16px] font-semibold leading-[1.35]">{aw[id].title}</b><span className={`text-[14px] leading-[1.5] ${MUTED}`}>{aw[id].when}. {aw[id].line}</span>
                        </li>))}</ol>}
                  <p className="rounded-[16px] bg-[#f2f0e9] px-4 py-3">{w.t(`No invitation by ${dayText(MOE.test1, "en")}? Check the spam folder and the status in MOE's portal. It may mean ${c} wasn't shortlisted this time. ${c} may apply again in a later year while still in MOE's age range.`, `Belum ada undangan sampai ${dayText(MOE.test1, "id")}? Periksa folder spam dan status di portal MOE. Mungkin ${c} belum terpilih kali ini. ${c} boleh mendaftar lagi di tahun lain selama masih sesuai batas usia MOE.`)}</p>
                </section>
                {onOpen && <section className={B.card}>
                  <h2 className={B.h2}>{w.t("Guides for later", "Panduan untuk nanti")}</h2>
                  {([["test-day", w.t("Test-day kit: the order, what to pack, what helps", "Panduan hari tes: urutan, barang bawaan, tips")], ["outcome:waiting", w.t("Waiting for the result, and what comes next", "Menunggu hasil, dan langkah berikutnya")], ["outcome:plan-b", w.t("Plan B, worth reading before the test", "Rencana B, baik dibaca sebelum tes")]] as const).map(([t, label]) => <button key={t} type="button" className={`${B.link} self-start`} onClick={() => onOpen(t === "test-day" ? `test-day${lang === "id" ? ":id" : ""}` : `${t}${lang === "id" ? ":id" : ""}`)}>{label}</button>)}
                </section>}
                </>
              )}
            </div>

            <aside className="flex flex-col gap-5">
              <section className={B.card}>
                <h2 className={B.h2}>{w.t("Reminders", "Pengingat")}</h2>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {(["whatsapp", "email"] as const).map((k) => (
                    <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-semibold text-[#0f3d40]">
                      <input type="checkbox" checked={s.remind[k]} onChange={() => store.remind({ [k]: !s.remind[k] })} className={`size-5 cursor-pointer accent-[#1b7f88] ${FOCUS}`} />{k === "email" ? "Email" : "WhatsApp"}
                    </label>
                  ))}
                </div>
                {!s.remind.email && !s.remind.whatsapp ? <p>{w.t("Off. We won't remind you about the last day.", "Mati. Kami tidak akan mengingatkan Anda tentang hari terakhir.")}</p>
                  : rem.length === 0 ? <p>{w.t("No more reminders this year.", "Tidak ada pengingat lagi tahun ini.")}</p> : (
                    <>
                      <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {(allRem ? rem : rem.slice(0, 3)).map((x) => <li key={x.id} className="flex flex-col text-[14px] leading-[1.4]"><b className="font-semibold">{dayText(x.on, lang)}</b><span className={MUTED}>{mw[x.id]}</span></li>)}
                      </ul>
                      {rem.length > 3 && <button type="button" aria-expanded={allRem} className={`${B.link} self-start text-[14px]!`} onClick={() => setAllRem((v) => !v)}>{allRem ? w.t("Show fewer", "Tampilkan lebih sedikit") : w.t(`See all ${rem.length}`, `Lihat semua (${rem.length})`)}</button>}
                    </>
                  )}
                {phase !== "sent" && phase !== "missed" && (s.remind.email || s.remind.whatsapp) && <p className="text-[13px]! text-[#4e6667]!">{w.t("The messages about the last day stop once you tell us the form is in.", "Pesan tentang hari terakhir berhenti setelah Anda memberi tahu kami formulir sudah terkirim.")}</p>}
              </section>

              {phase !== "missed" && <section className={B.soft}>
                <h3 className={B.h3}>{w.t("Careful with AEIS", "Hati-hati dengan AEIS")}</h3>
                <p>{w.t(`If ${c} accepts a Singapore school place through AEIS or another exercise, MOE withdraws the scholarship, even after an offer.`, `Jika ${c} menerima tempat di sekolah Singapura lewat AEIS atau jalur lain, MOE membatalkan beasiswanya, bahkan setelah ditawarkan.`)}</p>
              </section>}

              <section className="flex flex-col gap-3 px-1 text-[14px] leading-[1.5] text-[#4e6667] [&_p]:m-0">
                {child && <p className={fits === "yes" ? "" : "rounded-[12px] bg-[#fbeeec] px-3 py-2 font-semibold text-[#a3291d]"}>{
                  fits === "yes" ? w.t(`${c}'s birth month fits MOE's range for ${level} in 2027.`, `Bulan lahir ${c} sesuai dengan batas MOE untuk ${level} tahun 2027.`)
                    : fits === "check" ? w.t(`Check ${c}'s exact birth date. MOE's cut-off for ${level} falls in that month.`, `Periksa tanggal lahir ${c}. Batas MOE untuk ${level} jatuh di bulan itu.`)
                      : w.t(`${c}'s birth month is outside MOE's range for ${level} in 2027. Check MOE's page before you apply.`, `Bulan lahir ${c} di luar batas MOE untuk ${level} tahun 2027. Periksa halaman MOE sebelum mendaftar.`)
                }</p>}
                <p>{w.t(`MOE calls its dates tentative. We last checked them on ${dayText(MOE.checked, "en")} 2026.`, `MOE menyebut tanggalnya masih sementara. Terakhir kami periksa pada ${dayText(MOE.checked, "id")} 2026.`)} <Moe w={w} href={MOE.page}>{w.t("MOE's page", "Halaman MOE")}</Moe></p>
                <p>{w.t("Applying is free. NextScholar isn't part of MOE and never sends the form for you.", "Mendaftar itu gratis. NextScholar bukan bagian dari MOE dan tidak pernah mengirim formulir untuk Anda.")}</p>
                <p>{w.t("A problem with the form? Email a screenshot to ", "Ada masalah dengan formulir? Kirim tangkapan layar ke ")}<span className="font-semibold [overflow-wrap:anywhere] text-[#0f3d40]">{MOE.email}</span></p>
              </section>
            </aside>
          </div>
        </main>
      </div>
    </Frame>
  );
}

/** The card on the parent dashboard. */
export function ApplicationCard({ w, c, onOpen }: { w: Words; c: string; onOpen: () => void }) {
  const s = useApplication();
  const top = headline(w, c, nextStep(s, store.today()), store.today());
  return (
    <section className="flex flex-col items-start gap-4 rounded-[20px] bg-[#e6f0ef] p-5 in-[.pv-desk]:flex-row in-[.pv-desk]:items-center in-[.pv-desk]:justify-between in-[.pv-desk]:gap-8 in-[.pv-desk]:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <span className={B.eye}>{w.t("Scholarship application", "Pendaftaran beasiswa")}</span>
        <h2 className={B.h2}>{top.title}</h2>
        <p className="m-0 text-[15px] leading-[1.5]">{top.line}</p>
      </div>
      <button type="button" className={`${B.btn} flex-none in-[.pv-desk]:self-center`} onClick={onOpen}>{w.t("Open", "Buka")}</button>
    </section>
  );
}
