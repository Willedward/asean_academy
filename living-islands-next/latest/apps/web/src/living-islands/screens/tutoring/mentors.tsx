"use client";

/* ------------------------------------------------------------------------------------------------
 * The mentor page (4 Dec 2026, brand look, EN / ID): who the mentors are, and a full profile for each.
 *   MentorList      the cards, with a subject filter (All, Maths, English, GAT, Interview)
 *   MentorProfile   photo, school, their own words, what they help with, what an hour looks like, approved reviews,
 *                   and a side card: the family picks a free time there; a visitor is sent to the interest page
 *   MentorsPage     the public page, nextscholar.id/mentors (linked from the interest page's founders letter)
 * The family's Tutoring page (family-tutoring.tsx) uses the same list and profile, so there is one design.
 * Rules kept: no star scores, no prices, no contact details, approved written reviews only (A107); people are called
 * mentors on every family and student screen, so nobody mixes them up with the AI tutor.
 * Every profile is a sample until a real mentor says yes (A108), and says so. // NEW (mentor profiles API).
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SERIF } from "../../components/calm/tokens";
import { FOCUS, TickIcon } from "../../components/brand-ui";
import { words, type Lang, type Words } from "../parent/parent-data";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { Frame, type Dev } from "../signup/signup-parts";
import { TUTORS, dayLabel, tutorById, type Subject, type Tutor } from "./tutoring-data";
import { mentorsFor } from "./tutoring-rules";
import { Chip, MentorPhoto, badgeWord, subjectWord } from "./tutoring-ui";

export function SampleNote({ w, many }: { w: Words; many?: boolean }) {
  return <span className="inline-flex self-start rounded-[6px] border border-dashed border-[#c87a1e] bg-[#fdf1de] px-2 py-[2px] text-[13px] font-semibold text-[#8a5413]">{many ? w.t("Sample profiles", "Profil contoh") : w.t("Sample profile", "Profil contoh")}</span>;
}

const scholarLine = (w: Words, tu: Tutor) => w.t(`ASEAN Scholar from ${tu.year}, ${tu.entry} entry`, `Penerima Beasiswa ASEAN sejak ${tu.year}, masuk ${tu.entry}`);
const clock = (at: string, l: Lang) => `${at.slice(11, 16).replace(":", l === "id" ? "." : ":")} WIB`;

/* ---------------- the list ---------------- */

const FILTERS: ("all" | Subject)[] = ["all", "maths", "english", "gat", "interview"];

export function MentorList({ w, current, onOpen, free }: {
  w: Words; onOpen: (id: string) => void;
  /** The family's own mentor (signed in only). */
  current?: string;
  /** The mentor's bookable times (signed in only). */
  free?: (tu: Tutor) => string[];
}) {
  const [f, setF] = useState<"all" | Subject>("all");
  const list = mentorsFor(TUTORS, f);
  return (
    <>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={w.t("Show mentors for", "Tampilkan mentor untuk")}>
        {FILTERS.map((k) => (
          <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}
            className={`min-h-11 cursor-pointer rounded-full border border-[#e4e1d8] bg-white px-4 text-[14px] font-semibold text-[#0f3d40] transition-colors hover:border-[#1b7f88] aria-pressed:border-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white motion-reduce:transition-none ${FOCUS}`}>
            {k === "all" ? w.t("All", "Semua") : subjectWord(w, k)}
          </button>
        ))}
        <span role="status" className="text-[14px] font-medium text-[#4e6667]">{w.t(`${list.length} mentors`, `${list.length} mentor`)}</span>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-[14px] p-0 in-[.pv-desk]:grid-cols-2">
        {list.map((tu) => {
          const next = free?.(tu)[0];
          return (
            <li key={tu.id} className="relative flex overflow-hidden rounded-[20px] border border-[#e4e1d8] bg-white transition-colors focus-within:border-[#1b7f88] hover:border-[#1b7f88] motion-reduce:transition-none">
              <MentorPhoto tu={tu} className="w-[104px] in-[.pv-desk]:w-[132px]" />
              <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 in-[.pv-desk]:p-5">
                <div className="flex flex-col">
                  {/* the button covers the whole card, so the card is one target with one name */}
                  <button type="button" onClick={() => onOpen(tu.id)}
                    className={`cursor-pointer border-0 bg-transparent p-0 text-left ${SERIF} text-[22px] leading-[1.2] [font-weight:560] tracking-[-0.015em] text-[#0f3d40] after:absolute after:inset-0 after:rounded-[20px] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-[#0f3d40]`}>
                    {tu.name}
                  </button>
                  <span className="text-[14px] font-semibold text-[#0f3d40]">{tu.school}</span>
                  <span className="text-[13px] font-medium text-[#4e6667]">{w.t("from", "dari")} {tu.from} · {w.t(...tu.now)}</span>
                </div>
                <p className="m-0 text-[14px] leading-[1.45] text-[#0f3d40]">{w.t(...tu.helps[0]!)}</p>
                <span className="text-[13px] font-semibold text-[#176f77]">{tu.subjects.map((s) => subjectWord(w, s)).join(" · ")}</span>
                <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[13px] font-medium text-[#4e6667]">
                  {current === tu.id && <Chip tone="teal">{w.t("Your mentor", "Mentor Anda")}</Chip>}
                  {next ? w.t(`Next free: ${dayLabel(next, "en")}, ${clock(next, "en")}`, `Jadwal kosong: ${dayLabel(next, "id")}, ${clock(next, "id")}`) : w.t(`${tu.sessionsTaught} sessions taught`, `${tu.sessionsTaught} sesi diajar`)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ---------------- one mentor ---------------- */

export function MentorProfile({ w, tu, side, back }: { w: Words; tu: Tutor; side: ReactNode; back: ReactNode }) {
  const hour: [string, string][] = [
    [w.t("First 5 minutes", "5 menit pertama"), w.t("A quick chat, and a look at what went wrong in practice this week.", "Mengobrol sebentar dan melihat apa yang salah di latihan minggu ini.")],
    [w.t("Most of the hour", "Sebagian besar sesi"), w.t("One or two topics, worked through together. Your child does the writing.", "Satu atau dua topik, dikerjakan bersama. Anak Anda yang menulis.")],
    [w.t("Last 5 minutes", "5 menit terakhir"), w.t("What to practise next. It shows in the app, and you get a short report.", "Apa yang dilatih berikutnya. Muncul di aplikasi, dan Anda mendapat laporan singkat.")],
  ];
  const H = "m-0 text-[20px] font-bold leading-[1.3] tracking-[-0.01em] text-[#0f3d40]";
  return (
    <>
      {back}
      <div className="grid grid-cols-1 items-start gap-6 in-[.pv-desk]:grid-cols-[minmax(0,1fr)_300px] in-[.pv-desk]:gap-10">
        <header className="flex items-center gap-4 in-[.pv-desk]:gap-6">
          <MentorPhoto tu={tu} className="h-[136px] w-[108px] rounded-[20px] in-[.pv-desk]:h-[200px] in-[.pv-desk]:w-[160px]" letter="text-[56px] in-[.pv-desk]:text-[80px]" />
          <div className="flex min-w-0 flex-col gap-1">
            {tu.sample && <SampleNote w={w} />}
            <h1 className={`m-0 ${SERIF} text-[32px] leading-[1.1] [font-weight:560] tracking-[-0.02em] text-[#0f3d40] in-[.pv-desk]:text-[40px]`}>{tu.name}</h1>
            <span className="text-[15px] font-semibold text-[#0f3d40] in-[.pv-desk]:text-[16px]">{tu.school}</span>
            <span className="text-[14px] font-medium text-[#4e6667]">{scholarLine(w, tu)}</span>
            <span className="text-[14px] font-medium text-[#4e6667]">{w.t("From", "Dari")} {tu.from} · {w.t(...tu.now)}</span>
          </div>
        </header>
        <aside className="in-[.pv-desk]:sticky in-[.pv-desk]:top-[84px] in-[.pv-desk]:col-start-2 in-[.pv-desk]:row-span-2 in-[.pv-desk]:row-start-1">{side}</aside>
        <div className="flex min-w-0 flex-col gap-8">
          <section className="flex flex-col gap-3" aria-label={w.t(`About ${tu.name}`, `Tentang ${tu.name}`)}>
            <p className={`m-0 ${SERIF} text-[22px] leading-[1.3] [font-weight:520] tracking-[-0.01em] text-balance text-[#0f3d40] in-[.pv-desk]:text-[26px]`}>{w.t(...tu.hello)}</p>
            <p className="m-0 max-w-[60ch] text-[16px] leading-[1.6] text-[#0f3d40]">{w.t(...tu.about)}</p>
          </section>
          <section className="flex flex-col gap-3">
            <h2 className={H}>{w.t("Good at helping with", "Paling bisa membantu dengan")}</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {tu.helps.map((x) => <li key={x[0]} className="flex items-start gap-2 text-[16px] leading-[1.45] text-[#0f3d40]"><TickIcon className="mt-1 text-[#1b7f88]" />{w.t(...x)}</li>)}
            </ul>
            <div className="flex flex-wrap gap-[6px]">
              {tu.subjects.map((s) => <Chip key={s} tone="teal">{subjectWord(w, s)}</Chip>)}
              {tu.badges.map((b) => <Chip key={b} tone="amber">{badgeWord(w, b)}</Chip>)}
            </div>
          </section>
          <section className="flex flex-col gap-3">
            <h2 className={H}>{w.t("What an hour looks like", "Seperti apa satu jam sesi")}</h2>
            <dl className="m-0 flex flex-col">
              {hour.map(([k, v]) => (
                <div key={k} className="grid grid-cols-1 gap-x-4 border-t border-[#e4e1d8] py-3 in-[.pv-desk]:grid-cols-[150px_1fr]">
                  <dt className="text-[15px] font-semibold text-[#0f3d40]">{k}</dt><dd className="m-0 text-[15px] leading-[1.5] text-[#4e6667]">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="flex flex-col gap-3">
            <h2 className={H}>{w.t("From parents", "Dari orang tua")}</h2>
            {tu.reviews.length === 0 && <p className="m-0 text-[15px] text-[#4e6667]">{w.t(`No written reviews yet. ${tu.name} has taught ${tu.sessionsTaught} sessions.`, `Belum ada ulasan tertulis. ${tu.name} sudah mengajar ${tu.sessionsTaught} sesi.`)}</p>}
            {tu.reviews.map((r) => (
              <figure key={r.en} className="m-0 flex flex-col gap-2 rounded-[16px] bg-[#f2f0e9] px-5 py-4">
                <blockquote className="m-0 text-[16px] leading-[1.5] text-[#0f3d40]">"{w.t(r.en, r.id)}"</blockquote>
                <figcaption className="text-[13px] font-medium text-[#4e6667]">{w.t(...r.by)}</figcaption>
              </figure>
            ))}
            {tu.reviews.length > 0 && <p className={B.fine}>{w.t("Written by parents and checked by us before they show.", "Ditulis orang tua dan kami periksa sebelum ditampilkan.")}</p>}
          </section>
        </div>
      </div>
    </>
  );
}

/** The family's side card: pick a free time, then confirm on the booking page. */
export function BookSide({ w, tu, times, left, mine, onBook, onMakeMine, onPacks }: {
  w: Words; tu: Tutor; times: string[]; left: number; mine: boolean; onBook: (at?: string) => void; onMakeMine: () => void; onPacks: () => void;
}) {
  return (
    <section className={B.card} aria-label={w.t(`Book ${tu.name}`, `Pesan ${tu.name}`)}>
      <h2 className={B.h2}>{w.t("Free times", "Jadwal kosong")}</h2>
      {left === 0 ? (
        <>
          <p>{w.t("You have no sessions left to book.", "Tidak ada sesi tersisa untuk dipesan.")}</p>
          <button type="button" className={B.btnWide} onClick={onPacks}>{w.t("See packs", "Lihat paket")}</button>
        </>
      ) : (
        <>
          {times.length === 0 && <p>{w.t("No free times this week.", "Tidak ada jadwal kosong minggu ini.")}</p>}
          <div className="flex flex-col gap-2">
            {times.slice(0, 4).map((at) => (
              <button key={at} type="button" onClick={() => onBook(at)} className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-[#e4e1d8] bg-white px-4 text-[15px] font-semibold text-[#0f3d40] transition-colors hover:border-[#1b7f88] hover:bg-[#e6f0ef] motion-reduce:transition-none ${FOCUS}`}>
                <span>{dayLabel(at, w.lang)}</span><span className="font-medium text-[#4e6667] tabular-nums">{clock(at, w.lang)}</span>
              </button>
            ))}
          </div>
          {times.length > 0 && <button type="button" className={B.btnWide} onClick={() => onBook()}>{w.t("Book a session", "Pesan sesi")}</button>}
          <p className={B.fine}>{w.t(`Uses 1 of your ${left} sessions. 1 hour on ${tu.provider === "meet" ? "Google Meet" : "Zoom"}.`, `Memakai 1 dari ${left} sesi Anda. 1 jam di ${tu.provider === "meet" ? "Google Meet" : "Zoom"}.`)}</p>
        </>
      )}
      {mine ? <Chip tone="teal">{w.t("Your mentor", "Mentor Anda")}</Chip>
        : <button type="button" className={`${B.link} self-start`} onClick={onMakeMine}>{w.t(`Make ${tu.name} your main mentor`, `Jadikan ${tu.name} mentor utama`)}</button>}
    </section>
  );
}

/* ---------------- the public page ---------------- */

export function MentorsPage({ open, lang: lang0, onClose, onJoin }: {
  /** Open on one mentor's profile. */
  open?: string; lang?: Lang; onClose: () => void;
  /** To the interest page. */
  onJoin: () => void;
}) {
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>("desk");
  const [id, setId] = useState<string | null>(open && TUTORS.some((x) => x.id === open) ? open : null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [id]);
  const w = words(lang);
  const tu = id ? tutorById(id) : null;
  const steps: [string, string][] = [
    [w.t("Pick a mentor", "Pilih mentor"), w.t("Choose who fits your child. You can switch at any time.", "Pilih yang cocok untuk anak Anda. Bisa ganti kapan saja.")],
    [w.t("Meet online for an hour", "Bertemu online selama satu jam"), w.t("On Zoom or Google Meet, with a link NextScholar makes.", "Lewat Zoom atau Google Meet, dengan tautan buatan NextScholar.")],
    [w.t("Read the report", "Baca laporannya"), w.t("After every session the mentor tells you what went well and what to practise.", "Setelah setiap sesi, mentor memberi tahu apa yang berjalan baik dan apa yang perlu dilatih.")],
  ];
  const join = <button type="button" className={B.btnWide} onClick={onJoin}>{w.t("Join the list", "Gabung daftar")}</button>;
  return (
    <Frame title="Mentors (public page)" sub="For visitors, before sign-up. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url={`nextscholar.id/mentors${id ? `/${id}` : ""}`} toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}
      notes={{ title: "Mentors (public page)", items: [
        "Every person here is a sample. The page can't go live until real mentors agree to their name, photo and story (A108).",
        "No prices, star scores or contact details. Only approved written reviews show (A107).",
        "Signed-in parents see the same cards and profiles on their Tutoring page, with free times to book.",
      ] }}>
      <div className={PAGE}>
        <BrandHead w={w} setLang={setLang} tag={w.t("Mentors", "Mentor")} />
        <main key={id ?? "list"} className="mx-auto box-border flex w-full max-w-[980px] flex-col gap-5 p-4 pb-10 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:gap-6 in-[.pv-desk]:px-6 in-[.pv-desk]:py-10">
          {tu ? (
            <MentorProfile w={w} tu={tu}
              back={<button type="button" className={`${B.link} self-start`} onClick={() => setId(null)}>{w.t("‹ All mentors", "‹ Semua mentor")}</button>}
              side={(
                <section className={B.card}>
                  <h2 className={B.h2}>{w.t(`Learn with ${tu.name}`, `Belajar dengan ${tu.name}`)}</h2>
                  <p>{w.t("Mentor sessions are for NextScholar families. Join the list and we'll message you when places open.", "Sesi mentor untuk keluarga NextScholar. Gabung daftar, dan kami akan menghubungi Anda saat tempat dibuka.")}</p>
                  {join}
                </section>
              )} />
          ) : (
            <>
              <div className="flex flex-col gap-3 in-[.pv-desk]:py-4">
                <h1 className={`m-0 max-w-[18ch] ${SERIF} text-[38px] leading-[1.06] [font-weight:560] tracking-[-0.025em] text-balance text-[#0f3d40] in-[.pv-desk]:text-[52px]`}>
                  {w.t("Learn from someone who ", "Belajar dari orang yang ")}<em className="[font-weight:520] text-[#b5462d]">{w.t("sat the same test", "pernah ikut tes yang sama")}</em>
                </h1>
                <p className="m-0 max-w-[54ch] text-[17px] leading-[1.55] text-[#4e6667]">{w.t("Our mentors are Indonesians who won the ASEAN Scholarship. They teach one to one, online.", "Mentor kami adalah orang Indonesia yang meraih Beasiswa ASEAN. Mereka mengajar satu lawan satu, secara online.")}</p>
                {TUTORS.some((x) => x.sample) && <SampleNote w={w} many />}
              </div>
              <MentorList w={w} onOpen={setId} />
              <section className="mt-4 flex flex-col gap-5 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:p-9">
                <h2 className={`m-0 ${SERIF} text-[26px] leading-[1.15] [font-weight:560] tracking-[-0.015em] in-[.pv-desk]:text-[30px]`}>{w.t("How it works", "Cara kerjanya")}</h2>
                <ol className="m-0 grid list-none grid-cols-1 gap-5 p-0 in-[.pv-desk]:grid-cols-3 in-[.pv-desk]:gap-8">
                  {steps.map(([a, b], i) => <li key={a} className="flex flex-col gap-1"><b className="text-[17px] font-bold">{i + 1}. {a}</b><span className="text-[15px] leading-[1.5] text-[#4e6667]">{b}</span></li>)}
                </ol>
              </section>
              <section className="grid grid-cols-1 items-center gap-5 rounded-[24px] bg-[#0f3d40] p-5 text-[#fffaf0] in-[.pv-desk]:grid-cols-[1fr_240px] in-[.pv-desk]:gap-10 in-[.pv-desk]:p-9">
                <div className="flex flex-col gap-2">
                  <h2 className={`m-0 ${SERIF} text-[26px] leading-[1.15] [font-weight:560] tracking-[-0.015em] in-[.pv-desk]:text-[30px]`}>{w.t("You see everything", "Anda melihat semuanya")}</h2>
                  <p className="m-0 max-w-[56ch] text-[16px] leading-[1.55] text-[#fffaf0]/80">{w.t("Messages go in one WhatsApp group with you, the mentor and NextScholar. Mentors never chat with your child on their own.", "Pesan lewat satu grup WhatsApp berisi Anda, mentor, dan NextScholar. Mentor tidak pernah mengobrol sendiri dengan anak Anda.")}</p>
                </div>
                {join}
              </section>
            </>
          )}
        </main>
      </div>
    </Frame>
  );
}
