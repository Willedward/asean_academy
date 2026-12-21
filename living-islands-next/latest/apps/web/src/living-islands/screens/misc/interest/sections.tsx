"use client";

/* ------------------------------------------------------------------------------------------------
 * The interest page sections, "Calm islands" rebuild (1 Dec 2026).
 * 16 Dec 2026: the page now shows only Hero, PH and stepItems from this file. Everything below the hero is ./sections-v4.tsx;
 * the older sections stay here unused and can be dropped when this moves into the app.
 * Direction: design/calm-islands-direction-2026-12.md, section "The landing page". Design system: ./calm-ui.tsx.
 * Fraunces headlines (an italic accent word on the five key ones only: hero, why, parents, price, join), Figtree body,
 * one teal button ("Join the list" / "Daftar sekarang"), tilted sticker artefacts around the hero (./stickers.tsx;
 * on phone two of them sit above the headline so the first screen shows the product), dark teal bands alternating
 * with cream and sea, a bento with a small real artefact per part,
 * a sample parent report card, "a normal week" timeline, a split FAQ, one price card, the final call to action with
 * the hornbill and the form, and a footer with a ghost wordmark.
 * Band rhythm: hero cream, why dark, letter sea, bento cream, app dark, parents cream, week dark, steps cream,
 * price sea, questions cream, join dark, footer cream.
 * `in-[.in-desk]:` is the laptop layout; phone is the default.
 *
 * PLACEHOLDERS: everything in PH waits on Alvaro (A108 to A112). Each shows as a dashed gold chip.
 * Honest: no user counts, ratings, countdowns or made-up quotes. The report card is labelled as a sample and shows
 * the readiness the app computes (band plus marks, decision 2 of the 2 Dec 2026 audit).
 * Names (decision 1): the spaced queue is "Review" / "Ulang" here too, like the app.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { BandScale, MapScreen, MockScreen, PaperScreen, PhoneFrame, ReportScreen, RetryScreen, SAMPLE_BAND, WhatsAppCard } from "./mockups";
import { Avatar, Band, CT, DarkBand, FOCUS, FOCUS_DARK, Header, JoinButton, Label, QUIET, SERIF, SeaLine, Ticks, V, WRAP, accent } from "./calm-ui";
import { GatPuzzle, HornbillFlag, ScreenCrop, Sticker } from "./stickers";
import { HERO_CSS, useHeroMotion } from "./landing-motion";

export type Lang = "en" | "id";
export type T = (en: string, id: string) => string;

/** Waiting on Alvaro (A108 to A112). */
export const PH = {
  month: { en: "[BETA MONTH]", id: "[BULAN BETA]" },
  /** The two founders. `photo` stays empty until real photos arrive (initials show until then). */
  founders: [
    { name: "Alvaro", year: "[YEAR]", uni: "NUS Business", photo: "" },
    { name: "William", year: "[YEAR]", uni: "[UNIVERSITY]", photo: "" },
  ],
  tutorPrice: "Rp [X]",
  packPrice: "Rp [Y]",
  helper: "[ALUMNI NAME]",
  helperYear: "[YEAR]",
  wa: "[WHATSAPP NUMBER]",
  email: "[EMAIL]",
  handle: "[@HANDLE]",
};

const MUTED = "text-[#4e6667]";

/* ---------------- 1. hero ---------------- */
function HeroStickers({ t, lang }: { t: T; lang: Lang }) {
  return (
    <>
      {/* laptop: five stickers around the headline */}
      <div className="pointer-events-none absolute inset-0 hidden in-[.in-desk]:block">
        <Sticker drift={0} tone="sea" tilt={-6} className="top-[34px] left-[-8px]" caption={t("Island map", "Peta pulau")}>
          <ScreenCrop pan w={176} h={214} top={104}><MapScreen /></ScreenCrop>
        </Sticker>
        <Sticker drift={1} tone="gold" tilt={5} className="top-[352px] left-[34px]" caption={t("Marked like the exam", "Dinilai seperti ujian")}>
          <ScreenCrop pan w={168} h={196} top={236}><PaperScreen /></ScreenCrop>
        </Sticker>
        <Sticker drift={2} tone="coral" tilt={6} className="top-[24px] right-[-4px]" caption={t("Sample parent report", "Contoh laporan orang tua")}>
          <ScreenCrop pan w={176} h={206} top={44}><ReportScreen lang={lang} /></ScreenCrop>
        </Sticker>
        <Sticker drift={3} tone="cream" tilt={-4} className="top-[372px] right-[40px]">
          <GatPuzzle w={164} />
        </Sticker>
        <Sticker drift={4} tone="white" tilt={-3} className="top-[540px] right-[262px]">
          <HornbillFlag size={128} />
        </Sticker>
      </div>
      {/* phone: the other three below the button (the map and the report sit above the headline, PhoneTopStickers) */}
      <div className="pointer-events-none relative mx-auto mt-8 h-[268px] w-full max-w-[380px] in-[.in-desk]:hidden">
        <Sticker drift={3} tone="cream" tilt={-5} className="top-[14px] left-[-2px]"><GatPuzzle w={132} /></Sticker>
        <Sticker drift={1} tone="gold" tilt={5} className="top-[0px] right-[-2px]"><ScreenCrop w={132} h={150} top={392}><PaperScreen /></ScreenCrop></Sticker>
        <Sticker drift={4} tone="white" tilt={-2} className="top-[124px] left-[calc(50%-74px)] z-[1]"><HornbillFlag size={128} /></Sticker>
      </div>
    </>
  );
}

/** Phone only (F-008): the island map and the sample report, small, above the headline, so the first screen a parent
 *  sees from Instagram or WhatsApp already shows the product. About 140px tall. */
function PhoneTopStickers({ lang }: { lang: Lang }) {
  return (
    <div aria-hidden="true" className="pointer-events-none relative mx-auto h-[146px] w-full max-w-[300px] in-[.in-desk]:hidden">
      <Sticker drift={0} tone="sea" tilt={-5} className="top-[8px] left-[6px]"><ScreenCrop pan w={112} h={116} top={150}><MapScreen /></ScreenCrop></Sticker>
      <Sticker drift={2} tone="coral" tilt={4} className="top-[0px] right-[6px]"><ScreenCrop pan w={128} h={116} top={150}><ReportScreen lang={lang} /></ScreenCrop></Sticker>
    </div>
  );
}

export function Hero({ t, lang, full, onJoin, onCheck }: { t: T; lang: Lang; full: boolean; onJoin: () => void; onCheck: () => void }) {
  const box = useRef<HTMLElement>(null);
  useHeroMotion(box);
  return (
    <section ref={box} className="ns-hero relative overflow-hidden bg-[#fffaf0] pt-4 text-[#0f3d40] in-[.in-desk]:pt-6" aria-labelledby="inHeroH">
      <style>{HERO_CSS}</style>
      <div className={`${WRAP} relative in-[.in-desk]:h-[720px]`}>
        <PhoneTopStickers lang={lang} />
        <div className="relative z-[1] mx-auto flex max-w-[640px] flex-col items-center gap-4 pt-3 text-center in-[.in-desk]:gap-6 in-[.in-desk]:pt-[84px]">
          <Label center>
            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 3l2.4 5.6L20 9.2l-4.3 3.9 1.3 5.9L12 16l-5 3 1.3-5.9L4 9.2l5.6-.6z" fill="currentColor" /></svg>
            {full ? t("Early version: the first group is full", "Versi awal: grup pertama sudah penuh") : <>{t("Early version, opening ", "Versi awal, dibuka ")}<V v={PH.month[lang]} /></>}
          </Label>
          <h1 id="inHeroH" className={`${CT.hero} max-w-[14ch]`}>{accent(t("Get your child *ready* for the ASEAN Scholarship", "Bantu anak Anda *siap* untuk Beasiswa ASEAN"))}</h1>
          <p className={`${CT.lead} max-w-[44ch] ${MUTED}`}>{t("Maths, English, GAT and interview practice made by ASEAN scholars at NUS, as a game your child wants to open.", "Latihan matematika, bahasa Inggris, GAT, dan wawancara buatan penerima beasiswa ASEAN di NUS, dikemas seperti game, jadi anak Anda senang membukanya.")}</p>
          <div className="flex flex-col items-center gap-2 pt-1">
            <JoinButton onClick={onJoin}>{t("Join the list", "Daftar sekarang")}</JoinButton>
            <button type="button" className={QUIET} onClick={onCheck}>{t("or try the free 15-minute maths check", "atau coba cek matematika gratis 15 menit")}</button>
          </div>
          <p className={`${CT.small} m-0 max-w-[46ch] ${MUTED}`}>{t("For families with a child in SD kelas 5 to SMP kelas 8.", "Untuk keluarga dengan anak SD kelas 5 sampai SMP kelas 8.")}</p>
        </div>
        <div role="img" aria-label={t("Pictures from the app, with sample data: the island map, a marked practice question, a sample parent report showing On track, a GAT puzzle, and the hornbill planting a flag.", "Gambar dari aplikasi, dengan data contoh: peta pulau, soal latihan yang sudah dinilai, contoh laporan orang tua dengan hasil Sesuai jalur, teka-teki GAT, dan burung enggang menancapkan bendera.")}>
          <HeroStickers t={t} lang={lang} />
        </div>
      </div>
      <SeaLine className="mt-6 in-[.in-desk]:mt-0" color="#9cc9c4" />
      <div className="h-6 bg-[#fffaf0]" />
    </section>
  );
}

/* ---------------- 2. why we built this (dark) ---------------- */
export function Problem({ t }: { t: T }) {
  const tiles: [string, string, string][] = [
    ["100", t("questions in 60 minutes", "soal dalam 60 menit"), t("The GAT pace. Picture patterns with a missing piece, which school doesn't teach.", "Kecepatan GAT. Pola gambar dengan satu bagian yang hilang, yang tidak diajarkan di sekolah.")],
    ["4", t("parts in one test", "bagian dalam satu tes"), t("Maths, English, the GAT and an interview. Each needs its own kind of practice.", "Matematika, bahasa Inggris, GAT, dan wawancara. Masing-masing perlu latihan yang berbeda.")],
    ["2", t("ways in", "jalur masuk"), t("Entry at Sec 1 (about SMP kelas 7) or Sec 3 (about SMP kelas 9), for children from SD kelas 5 to SMP kelas 8.", "Masuk di Sec 1 (sekitar SMP kelas 7) atau Sec 3 (sekitar SMP kelas 9), untuk anak SD kelas 5 sampai SMP kelas 8.")],
  ];
  return (
    <Band tone="dark" aria-labelledby="inWhyH" inner="flex flex-col gap-10 in-[.in-desk]:gap-16">
      <div className="grid gap-6 in-[.in-desk]:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] in-[.in-desk]:items-end in-[.in-desk]:gap-16">
        <Header dark label={t("Why we built this", "Kenapa kami membuat ini")} id="inWhyH" title={t("Good practice is *hard* to find", "Latihan yang bagus *sulit* dicari")} />
        <p className={`${CT.lead} max-w-[46ch] text-[#fffaf0]/75`}>{t("Very little practice looks like the real test, and good tutors are expensive and mostly in big cities. We want your child to walk in knowing what to expect.", "Hampir tidak ada latihan yang mirip tes aslinya, dan tutor yang bagus mahal serta kebanyakan di kota besar. Kami ingin anak Anda masuk ruang tes sudah tahu apa yang akan dihadapi.")}</p>
      </div>
      <ul className="m-0 grid list-none gap-3 p-0 in-[.in-desk]:grid-cols-3 in-[.in-desk]:gap-4">
        {tiles.map(([n, unit, line], i) => (
          <li key={n} className={`flex flex-col gap-3 rounded-[24px] p-6 in-[.in-desk]:min-h-[280px] in-[.in-desk]:p-8 ${i === 0 ? "bg-white/10 ring-1 ring-white/15 ring-inset" : "bg-white/[.06] ring-1 ring-white/10 ring-inset"}`}>
            <span className="flex items-baseline gap-3">
              <b className={`${CT.num} text-[64px] leading-[.9] in-[.in-desk]:text-[104px] ${i === 0 ? "text-[#fbe9c4]" : "text-[#fffaf0]"}`}>{n}</b>
              <span className="text-[17px] leading-[1.25] font-semibold text-[#fffaf0] in-[.in-desk]:text-[19px]">{unit}</span>
            </span>
            <p className="m-0 mt-auto max-w-[32ch] text-[15px] leading-[1.55] text-[#fffaf0]/75 in-[.in-desk]:text-[16px]">{line}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

/* ---------------- 3. the founders' letter (sea, a tilted paper card) ---------------- */
function Founder({ f, role, t }: { f: (typeof PH.founders)[number]; role: string; t: T }) {
  return (
    <li className="flex min-w-0 items-center gap-4">
      <Avatar name={f.name} size={64} src={f.photo || undefined} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={`${SERIF} text-[26px] leading-[1.05] [font-weight:460] italic text-[#0f3d40]`}>{f.name}</span>
        <span className="text-[14px] leading-[1.4] font-semibold text-[#176f77]">{role}</span>
        <span className={`${CT.small} ${MUTED}`}>{t("ASEAN scholar ", "Penerima Beasiswa ASEAN ")}<V v={f.year} />{", "}<V v={f.uni} /></span>
      </span>
    </li>
  );
}
export function Alumni({ t, onMentors }: { t: T; /** Opens the mentor page. Leave it out until real mentors are on it (A108). */ onMentors?: () => void }) {
  const p1 = t("A few years ago we were the children sitting this test, far from home and guessing what it would ask. We were lucky to have people who showed us the way.", "Beberapa tahun lalu kami adalah anak-anak yang mengikuti tes ini, jauh dari rumah dan menebak-nebak apa yang akan ditanyakan. Kami beruntung punya orang yang menunjukkan jalannya.");
  const p2 = t("NextScholar is how we pass that on: practice that looks like the real papers, a clear plan to test day, and a report so you always know how your child is doing.", "NextScholar adalah cara kami meneruskannya: latihan yang mirip soal asli, rencana jelas sampai hari tes, dan laporan agar Anda selalu tahu perkembangan anak Anda.");
  const p3 = t("We can't promise a scholarship. Nobody honestly can. We can promise your child will walk in prepared.", "Kami tidak bisa menjanjikan beasiswa. Tidak ada yang bisa menjanjikannya dengan jujur. Yang bisa kami janjikan: anak Anda masuk ruang tes dengan siap.");
  const roles = [t("Product and design", "Produk dan desain"), t("Content and technology", "Konten dan teknologi")];
  const P = "m-0 text-[17px] leading-[1.7] text-pretty in-[.in-desk]:text-[18px]";
  return (
    <Band tone="sea" aria-labelledby="inAlumniH" inner="flex flex-col gap-10 in-[.in-desk]:gap-14">
      <Header onSea label={t("From the founders", "Dari para pendiri")} id="inAlumniH" title={t("Made by scholars who sat the same test", "Dibuat oleh alumni yang pernah ikut tes yang sama")} />
      <article aria-label={t("A letter to parents", "Surat untuk orang tua")}
        className="relative grid gap-8 rounded-[24px] bg-[#fffdf7] p-6 shadow-[0_12px_32px_rgba(15,61,64,.10)] in-[.in-desk]:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] in-[.in-desk]:gap-14 in-[.in-desk]:p-14">
        {/* a strip of tape at the top: only the tape tilts, so the letter's text stays sharp (F-090) */}
        <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-28 -translate-x-1/2 rotate-2 rounded-[4px] bg-[#fbe2a8]/90" />
        <div className="flex min-w-0 max-w-[60ch] flex-col gap-5">
          <h3 className={CT.h3}>{t("Dear parents,", "Bapak dan Ibu yang kami hormati,")}</h3>
          <p className={P}>{p1}</p>
          <div className="hidden flex-col gap-5 in-[.in-desk]:flex"><p className={P}>{p2}</p><p className={P}>{p3}</p></div>
          <details className="group in-[.in-desk]:hidden">
            <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 text-[16px] font-semibold text-[#176f77] [&::-webkit-details-marker]:hidden ${FOCUS}`}>
              <span className="group-open:hidden">{t("Read the full letter", "Baca surat lengkapnya")}</span><span className="hidden group-open:inline">{t("Show less", "Tutup")}</span>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </summary>
            <div className="flex flex-col gap-5 pt-3"><p className={P}>{p2}</p><p className={P}>{p3}</p></div>
          </details>
        </div>
        <div className="flex min-w-0 flex-col gap-6 border-t border-dashed border-[#d9d3c4] pt-8 in-[.in-desk]:justify-end in-[.in-desk]:border-t-0 in-[.in-desk]:border-l in-[.in-desk]:pt-0 in-[.in-desk]:pl-10">
          <span className="text-[16px] font-semibold">{t("With care,", "Salam hangat,")}</span>
          <ul className="m-0 flex list-none flex-col gap-6 p-0">
            {PH.founders.map((f, i) => <Founder key={f.name} f={f} role={roles[i]!} t={t} />)}
          </ul>
          <p className={`${CT.small} m-0 ${MUTED}`}>{t("More former scholars join as mentors during the early version.", "Lebih banyak alumni penerima beasiswa bergabung sebagai mentor selama versi awal.")}</p>
          {onMentors && <button type="button" className={`${QUIET} self-start`} onClick={onMentors}>{t("Meet the mentors", "Kenali para mentor")}</button>}
        </div>
      </article>
    </Band>
  );
}

/* ---------------- 4. what we prepare (bento, one small real artefact per part, F-044) ---------------- */
/** The artefact in each bento tile: a marked working line, an essay margin note, the GAT shape row, an interview
 *  prompt. In English, like the test. Pictures only (hidden from screen readers; the tile text says the same). */
function Artefact({ k, dark }: { k: string; dark: boolean }) {
  const paper = "rounded-[16px] bg-white p-4 text-[#0f3d40] shadow-[0_8px_24px_rgba(15,61,64,.10)] [backface-visibility:hidden]";
  const mark = "rounded-full bg-[#e5f2ee] px-2 py-0.5 text-[12px] font-extrabold text-[#146b62]";
  if (k === "maths") return (
    <div aria-hidden="true" className={`${paper} flex w-full max-w-[340px] -rotate-1 flex-col gap-2 text-[15px] font-medium tabular-nums`}>
      <span className="text-[12px] font-bold text-[#4e6667]">Question 3 · 2 marks</span>
      <span className="flex items-center justify-between gap-2">1 pen = 12 000 ÷ 3 = 4 000<b className={mark}>M1</b></span>
      <span className="flex items-center justify-between gap-2 border-t border-dashed border-[#e4e1d8] pt-2">7 pens = Rp 28 000<b className={mark}>A1</b></span>
    </div>
  );
  if (k === "english") return (
    <div aria-hidden="true" className={`${paper} grid w-full max-w-[300px] rotate-1 grid-cols-[1fr_92px] gap-3 text-[14px] leading-[1.5]`}>
      <p className="m-0">I want to study in Singapore because <span className="underline decoration-[#b5462d] decoration-wavy underline-offset-4">it is very good</span>.</p>
      <span className="rounded-[10px] bg-[#f9ddd2] px-2 py-1.5 text-[12px] leading-[1.35] font-semibold text-[#8f3420]">Say what is good. One example.</span>
    </div>
  );
  if (k === "gat") return <div className="rotate-1 [backface-visibility:hidden]"><GatPuzzle w={dark ? 190 : 170} /></div>;
  return (
    <div aria-hidden="true" className="flex w-full max-w-[340px] flex-col gap-2 text-[15px] leading-[1.4]">
      <span className="self-start rounded-[16px] rounded-bl-[4px] bg-white px-4 py-2.5 font-semibold text-[#0f3d40] shadow-[0_8px_24px_rgba(15,61,64,.10)]">Tell me about a time you helped someone.</span>
      <span className="self-end rounded-[16px] rounded-br-[4px] bg-[#0f3d40] px-4 py-2.5 text-[#fffaf0]">Take 10 seconds to think, then answer.</span>
    </div>
  );
}
export function Prepare({ t }: { t: T }) {
  const items: { k: string; n: string; name: string; line: string; dark: boolean; wide: boolean }[] = [
    { k: "maths", n: "01", name: t("Maths", "Matematika"), line: t("Open questions with working, marked the way examiners mark: method marks and answer marks.", "Soal uraian dengan langkah kerja, dinilai seperti penguji menilai: nilai cara dan nilai jawaban."), dark: false, wide: true },
    { k: "english", n: "02", name: t("English", "Bahasa Inggris"), line: t("Reading, grammar and writing. Essays get AI feedback.", "Membaca, tata bahasa, dan menulis. Esai mendapat masukan AI."), dark: true, wide: false },
    { k: "gat", n: "03", name: "GAT", line: t("Find the missing picture in the pattern. 100 questions in 60 minutes, so we train pace too.", "Temukan gambar yang hilang dalam pola. 100 soal dalam 60 menit, jadi kami melatih kecepatan juga."), dark: true, wide: false },
    { k: "interview", n: "04", name: t("Interview", "Wawancara"), line: t("Mock interviews with former scholars, so speaking about yourself feels normal.", "Simulasi wawancara dengan alumni penerima beasiswa, agar bercerita tentang diri sendiri terasa biasa."), dark: false, wide: true },
  ];
  return (
    <Band tone="cream" aria-labelledby="inPrepH" inner="flex flex-col gap-10 in-[.in-desk]:gap-14">
      <Header center label={t("What we prepare", "Yang kami siapkan")} id="inPrepH" title={t("Every part of the test, one place", "Semua bagian tes, di satu tempat")} lead={t("The selection test has four parts. We prepare all four.", "Tes seleksi punya empat bagian. Kami menyiapkan keempatnya.")} />
      <ul className="m-0 grid list-none gap-3 p-0 in-[.in-desk]:grid-cols-12 in-[.in-desk]:gap-4">
        {items.map((x) => (
          <li key={x.k} className={`relative flex flex-col gap-5 overflow-hidden rounded-[24px] p-6 in-[.in-desk]:min-h-[300px] in-[.in-desk]:p-9 ${x.wide ? "in-[.in-desk]:col-span-7" : "in-[.in-desk]:col-span-5"} ${x.dark ? "bg-[#0f3d40] text-[#fffaf0]" : "bg-[#e6f0ef] text-[#0f3d40]"}`}>
            <span className="flex flex-col gap-2">
              <span className={`text-[15px] font-bold tabular-nums ${x.dark ? "text-[#fffaf0]/75" : "text-[#4e6667]"}`}>{x.n}</span>
              <h3 className={`${CT.h3} in-[.in-desk]:text-[30px]`}>{x.name}</h3>
            </span>
            <div className="flex flex-1 items-center justify-center py-1"><Artefact k={x.k} dark={x.dark} /></div>
            <p className={`m-0 max-w-[36ch] text-[16px] leading-[1.55] ${x.dark ? "text-[#fffaf0]/80" : "text-[#0f3d40]/80"}`}>{x.line}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

/* ---------------- 5. what your child does each day (dark, tabs) ---------------- */
export function AppTabs({ t }: { t: T }) {
  const tabs: { k: string; name: string; h: string; p: string; pic: ReactNode; label: string }[] = [
    { k: "map", name: t("Island map", "Peta pulau"), h: t("A clear path to test day", "Jalur yang jelas sampai hari tes"), p: t("Each island is one topic from the syllabus. Your child always knows the next step.", "Setiap pulau adalah satu topik silabus. Anak Anda selalu tahu langkah berikutnya."), pic: <MapScreen />, label: t("The island map with the next paper", "Peta pulau dengan latihan berikutnya") },
    { k: "paper", name: t("Practice papers", "Latihan soal"), h: t("Papers that look like the real one", "Soal yang mirip ujian asli"), p: t("Open questions with working, marked with method marks and answer marks, not just right or wrong.", "Soal uraian dengan langkah kerja, dinilai dengan nilai cara dan nilai jawaban, bukan hanya benar atau salah."), pic: <PaperScreen />, label: t("A practice question with working and marks", "Soal latihan dengan langkah kerja dan nilai") },
    { k: "retry", name: t("Review", "Ulang"), h: t("Mistakes come back until they stick", "Soal yang salah muncul lagi sampai anak benar-benar paham"), p: t("A missed question returns after 1, 3, 7, 16 and 35 days. Spacing it out is how memory works best.", "Soal yang salah muncul lagi setelah 1, 3, 7, 16, dan 35 hari. Jeda seperti ini membuat ingatan bekerja paling baik."), pic: <RetryScreen />, label: t("Review: a missed question back today, and the days it comes back", "Ulang: soal yang salah muncul lagi hari ini, dan jadwal ulangnya") },
    { k: "mock", name: t("Full mocks", "Tes simulasi"), h: t("Timed mocks before the real thing", "Tes simulasi dengan batas waktu sebelum tes asli"), p: t("Full maths mocks, a timed English paper and GAT sets, so test day feels familiar.", "Simulasi matematika lengkap, soal bahasa Inggris dengan batas waktu, dan set GAT, agar hari tes tidak terasa asing."), pic: <MockScreen />, label: t("A full maths mock with a timer", "Tes simulasi matematika dengan pengatur waktu") },
  ];
  const [cur, setCur] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    const home = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (!d && home < 0) return;
    e.preventDefault();
    const n = home >= 0 ? home : (cur + d + tabs.length) % tabs.length;
    setCur(n); refs.current[n]?.focus();
  };
  const tab = tabs[cur]!;
  // F-049: the phone pictures (the map pulls in the island art) mount only when the band nears the viewport.
  const [near, setNear] = useState(false);
  const bandRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bandRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Band tone="dark" aria-labelledby="inAppH" inner="flex flex-col gap-10 in-[.in-desk]:gap-12">
      <div className="grid gap-6 in-[.in-desk]:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] in-[.in-desk]:items-end in-[.in-desk]:gap-16">
        <Header dark label={t("Inside the app", "Di dalam aplikasi")} id="inAppH" title={t("What your child does each day", "Yang dilakukan anak Anda setiap hari")} />
        <p className={`${CT.lead} max-w-[40ch] text-[#fffaf0]/75`}>{t("Short sessions on a phone or laptop. Screens from the app, with sample data.", "Sesi singkat di ponsel atau laptop. Tampilan dari aplikasi, dengan data contoh.")}</p>
      </div>
      <div ref={bandRef} className="flex flex-col gap-4">
        <div role="tablist" aria-label={t("App screens", "Tampilan aplikasi")} onKeyDown={onKey} className="grid grid-cols-2 gap-2 in-[.in-desk]:inline-flex in-[.in-desk]:self-start in-[.in-desk]:gap-1 in-[.in-desk]:rounded-full in-[.in-desk]:bg-white/[.08] in-[.in-desk]:p-1">
          {tabs.map((x, i) => (
            <button key={x.k} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`inTab-${x.k}`} aria-selected={i === cur} aria-controls={`inTabPanel-${x.k}`} tabIndex={i === cur ? 0 : -1} onClick={() => setCur(i)}
              className={`h-11 cursor-pointer rounded-full px-5 text-[15px] font-semibold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none ${FOCUS_DARK} ${i === cur ? "bg-[#fffaf0] text-[#0f3d40]" : "bg-white/[.08] text-[#fffaf0] hover:bg-white/15 in-[.in-desk]:bg-transparent"}`}>{x.name}</button>
          ))}
        </div>
        {/* All four panels share one grid cell, so the height is the tallest one's and nothing below jumps when the tab
            changes (F-041). The inactive ones are invisible (hidden from keyboard and screen readers) and the picture
            crossfades in 150 ms. The active panel takes focus with Tab, as in the ARIA tabs pattern (F-105). */}
        <div className="grid">
          {tabs.map((x, i) => {
            const on = i === cur;
            return (
              <div key={x.k} role="tabpanel" id={`inTabPanel-${x.k}`} aria-labelledby={`inTab-${x.k}`} tabIndex={on ? 0 : -1}
                className={`[grid-area:1/1] grid overflow-hidden rounded-[24px] bg-[#e6f0ef] text-[#0f3d40] transition-opacity duration-150 motion-reduce:transition-none in-[.in-desk]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] ${FOCUS_DARK} ${on ? "visible opacity-100" : "invisible opacity-0"}`}>
                <div className="order-2 flex items-end justify-center px-6 pt-2 in-[.in-desk]:order-1 in-[.in-desk]:pt-12">
                  {near ? <PhoneFrame light w={260} crop={360} label={x.label}>{x.pic}</PhoneFrame> : <div role="img" aria-label={x.label} style={{ width: 260, height: 360, maxWidth: "100%" }} />}
                </div>
                <div className="order-1 flex min-w-0 flex-col gap-3 p-6 pb-4 in-[.in-desk]:order-2 in-[.in-desk]:justify-center in-[.in-desk]:gap-4 in-[.in-desk]:p-14 in-[.in-desk]:pl-4">
                  <span className="text-[14px] font-bold tabular-nums text-[#4e6667]">{String(i + 1).padStart(2, "0")} / {String(tabs.length).padStart(2, "0")}</span>
                  <h3 className={`${CT.h3} in-[.in-desk]:text-[30px]`}>{x.h}</h3>
                  <p className={`${CT.body} max-w-[40ch] text-[#0f3d40]/80`}>{x.p}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Band>
  );
}

/* ---------------- 6. for parents: the sample report card ---------------- */
/** The sample report card: three small stats, the readiness the app computes (a band plus marks, decision 2: the same
 *  picture the parent view shows on day one), and the next focus. Always labelled as a sample, with made-up numbers
 *  for a sample child. No predicted score range. */
function ReportCard({ t, lang }: { t: T; lang: Lang }) {
  const { got, max } = SAMPLE_BAND;
  return (
    <div role="img" aria-label={t(`Sample parent report for a sample child, Adi: practised 5 of 7 days, 64 questions, 1 hour 50 minutes. Maths readiness: On track, ${got} of ${max} marks. Next focus: ratio.`, `Contoh laporan orang tua untuk anak contoh, Adi: berlatih 5 dari 7 hari, 64 soal, 1 jam 50 menit. Kesiapan matematika: Sesuai jalur, ${got} dari ${max} poin. Fokus berikutnya: rasio.`)}
      className="flex flex-col gap-5 rounded-[16px] bg-white p-5 text-[#0f3d40] in-[.in-desk]:p-7">
      <div aria-hidden="true" className="flex items-start justify-between gap-3">
        <span className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold text-[#4e6667]">{t("This week", "Minggu ini")}</span>
          <b className={`${SERIF} text-[24px] leading-[1.1] font-[560] in-[.in-desk]:text-[28px]`}>{t("Adi, Sec 1 maths", "Adi, matematika Sec 1")}</b>
        </span>
        <span className="shrink-0 rounded-full bg-[#f9ddd2] px-3 py-1 text-[12px] font-bold tracking-[.03em] text-[#8f3420]">{t("Sample report", "Contoh laporan")}</span>
      </div>
      <div aria-hidden="true" className="grid grid-cols-3 gap-2">
        {([[t("Days practised", "Hari berlatih"), t("5 of 7", "5 dari 7")], [t("Questions", "Soal"), "64"], [t("Time", "Waktu"), t("1 h 50 m", "1 jam 50 mnt")]] as const).map(([k, v]) => (
          <span key={k} className="flex flex-col gap-1 rounded-[12px] bg-[#f6f3ec] p-3">
            <span className="text-[12px] leading-[1.25] font-semibold text-[#4e6667]">{k}</span>
            <b className="text-[16px] font-bold whitespace-nowrap tabular-nums in-[.in-desk]:text-[20px]">{v}</b>
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="flex flex-col gap-3">
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="flex flex-col gap-0.5">
            <span className="text-[14px] font-semibold text-[#4e6667]">{t("Maths readiness", "Kesiapan matematika")}</span>
            <b className={`${SERIF} text-[28px] leading-[1.05] font-[560] in-[.in-desk]:text-[32px]`}>{t("On track", "Sesuai jalur")}</b>
          </span>
          <span className="text-[15px] font-bold text-[#4e6667] tabular-nums">{t(`${got} of ${max} marks`, `${got} dari ${max} poin`)}</span>
        </span>
        <BandScale lang={lang} />
      </div>
      <div aria-hidden="true" className="flex items-center gap-3 rounded-[12px] bg-[#e6f0ef] px-4 py-3 text-[15px] leading-[1.4]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0f3d40] text-[#fffaf0]"><svg viewBox="0 0 16 16" width="13" height="13"><path d="M3 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        <span><b className="font-bold">{t("Next focus: ", "Fokus berikutnya: ")}</b>{t("ratio, 3 short sets this week.", "rasio, 3 set singkat minggu ini.")}</span>
      </div>
    </div>
  );
}
export function ParentSafety({ t, lang, onPrivacy }: { t: T; lang: Lang; onPrivacy: () => void }) {
  return (
    <Band tone="cream" aria-labelledby="inParentH" inner="grid gap-12 in-[.in-desk]:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] in-[.in-desk]:items-center in-[.in-desk]:gap-16">
      {/* F-001: everything here is in the normal flow (no absolute card), so the WhatsApp card can never cover the
          sample note or the report. Order: report, WhatsApp summary, then the honesty note under both. */}
      <div className="relative order-2 flex flex-col gap-4 in-[.in-desk]:order-1">
        <div className="rounded-[24px] bg-[#e6f0ef] p-3 in-[.in-desk]:p-8">
          <ReportCard t={t} lang={lang} />
        </div>
        <div className="mx-auto w-[270px] max-w-full rotate-1 [backface-visibility:hidden] in-[.in-desk]:mr-6"><WhatsAppCard lang={lang} /></div>
        <p className={`${CT.small} m-0 text-center ${MUTED} in-[.in-desk]:text-left`}>{t("A sample with made-up numbers. Your own report shows your child's real practice.", "Contoh dengan angka rekaan. Laporan Anda menampilkan latihan anak Anda yang sebenarnya.")}</p>
      </div>
      <div className="order-1 flex min-w-0 flex-col gap-8 in-[.in-desk]:order-2">
        <Header label={t("For parents", "Untuk orang tua")} id="inParentH" title={t("You always *know* how it's going", "Anda selalu *tahu* perkembangannya")} lead={t("You set up the account. Your child plays. You get a summary in plain words.", "Anda membuat akunnya. Anak Anda bermain. Anda menerima ringkasan dengan bahasa sederhana.")} />
        <Ticks items={[
          t("A short WhatsApp summary, and a full report each month", "Ringkasan singkat lewat WhatsApp, dan laporan lengkap setiap bulan"),
          t("You create the account, then add your child", "Anda membuat akun, lalu menambahkan anak"),
          t("No chat with strangers, only preset cheers", "Tidak ada obrolan dengan orang asing, hanya pesan semangat yang sudah kami siapkan"),
          t("We never sell your family's data", "Kami tidak pernah menjual data keluarga Anda"),
        ]} />
        <button type="button" className={`${QUIET} self-start`} onClick={onPrivacy}>{t("Read the privacy notice", "Baca pemberitahuan privasi")}</button>
      </div>
    </Band>
  );
}

/* ---------------- 7. a normal week (dark timeline) ---------------- */
const WEEK_ICONS: Record<string, ReactNode> = {
  lesson: <path d="M4 18c3-6 6-9 8-9s5 3 8 9M12 9V4m0 0l3 2-3 1" />,
  retry: <><path d="M5 12a7 7 0 1 0 2-5" /><path d="M5 3v4h4" /></>,
  read: <><path d="M3 6c3-1.5 6-1.5 9 0 3-1.5 6-1.5 9 0v12c-3-1.5-6-1.5-9 0-3-1.5-6-1.5-9 0z" /><path d="M12 6v12" /></>,
  gat: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><circle cx="17" cy="6.5" r="3.5" /><path d="M3.5 21l3.5-6 3.5 6zM14 14h7v7h-7z" /></>,
  paper: <><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h5" /></>,
  you: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></>,
};
export function Week({ t }: { t: T }) {
  const days: [string, string, string, string, string][] = [
    ["lesson", t("Mon", "Sen"), "20 min", t("Maths lesson", "Pelajaran matematika"), t("One island topic, with worked examples.", "Satu topik pulau, dengan contoh soal.")],
    ["retry", t("Tue", "Sel"), "15 min", t("Review", "Ulang"), t("Missed questions come back.", "Soal yang salah muncul lagi.")],
    ["read", t("Wed", "Rab"), "20 min", t("English", "Bahasa Inggris"), t("Reading and grammar practice.", "Latihan membaca dan tata bahasa.")],
    ["gat", t("Thu", "Kam"), "15 min", t("GAT set", "Set GAT"), t("Timed picture pattern puzzles.", "Teka-teki pola gambar dengan batas waktu.")],
    ["paper", t("Sat", "Sab"), "40 min", t("Paper section", "Bagian latihan soal"), t("One section of a practice paper, marked.", "Satu bagian latihan soal, langsung dinilai.")],
    ["you", t("Sun", "Min"), t("For you", "Untuk Anda"), t("Your summary", "Ringkasan Anda"), t("A short note on WhatsApp: what went well, what's next.", "Pesan singkat di WhatsApp: apa yang sudah baik, apa berikutnya.")],
  ];
  return (
    <Band tone="dark" aria-labelledby="inWeekH" inner="grid gap-10 in-[.in-desk]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] in-[.in-desk]:items-start in-[.in-desk]:gap-16">
      <div className="flex flex-col gap-6 in-[.in-desk]:sticky in-[.in-desk]:top-28">
        <Header dark label={t("A normal week", "Minggu yang biasa")} id="inWeekH" title={t("Short sessions, most days", "Sesi singkat, hampir setiap hari")} lead={t("An example week. The plan fits around school and works back from the test date.", "Contoh satu minggu. Rencananya menyesuaikan jadwal sekolah dan dihitung mundur dari tanggal tes.")} />
      </div>
      <ol className="relative m-0 flex list-none flex-col gap-3 p-0 before:absolute before:top-6 before:bottom-6 before:left-[27px] before:w-px before:bg-white/15">
        {days.map(([k, d, time, h, p]) => (
          <li key={d} className="relative grid grid-cols-[56px_1fr] items-center gap-4 rounded-[16px] bg-white/[.06] p-3 pr-5 ring-1 ring-white/10 ring-inset">
            <span aria-hidden="true" className={`flex h-14 w-14 items-center justify-center rounded-full ${k === "you" ? "bg-[#f3a68e] text-[#0f3d40]" : "bg-[#1b7f88] text-[#fffaf0]"}`}>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{WEEK_ICONS[k]}</svg>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <b className="text-[17px] font-bold">{h}</b>
                <span className="text-[13px] font-semibold text-[#fffaf0]/75 tabular-nums">{d} · {time}</span>
              </span>
              <span className="text-[15px] leading-[1.45] text-[#fffaf0]/75">{p}</span>
            </span>
          </li>
        ))}
      </ol>
    </Band>
  );
}

/* ---------------- 8. how the early version works ---------------- */
export function stepItems(t: T, lang: Lang): [string, ReactNode][] {
  return [
    [t("Join the list", "Gabung daftar tunggu"), t("Leave your WhatsApp number. The one-page checklist comes straight away.", "Tinggalkan nomor WhatsApp Anda. Daftar periksa satu halaman langsung dikirim.")],
    [t("Try the free maths check", "Coba cek matematika gratis"), t("15 minutes, 12 questions, no account needed.", "15 menit, 12 soal, tanpa perlu akun.")],
    [t("Start on Island 1", "Mulai di Pulau 1"), <>{t("When the early version opens in ", "Saat versi awal dibuka pada ")}<V v={PH.month[lang]} />{t(", your child gets an invite.", ", anak Anda mendapat undangan.")}</>],
  ];
}
export function Steps({ t, lang }: { t: T; lang: Lang }) {
  return (
    <Band tone="cream" aria-labelledby="inStepsH" inner="flex flex-col gap-10 in-[.in-desk]:gap-14">
      <Header center label={t("Getting started", "Cara memulai")} id="inStepsH" title={t("How the early version works", "Cara kerja versi awal")} />
      <ol className="m-0 grid list-none gap-3 p-0 in-[.in-desk]:grid-cols-3 in-[.in-desk]:gap-4">
        {stepItems(t, lang).map(([h, p], i) => (
          <li key={i} className="grid grid-cols-[44px_1fr] gap-x-3 gap-y-1.5 rounded-[24px] bg-[#e6f0ef] p-5 in-[.in-desk]:flex in-[.in-desk]:min-h-[240px] in-[.in-desk]:flex-col in-[.in-desk]:gap-3 in-[.in-desk]:p-8">
            <span aria-hidden="true" className={`${CT.num} row-span-2 text-[44px] leading-none text-[#1b7f88] in-[.in-desk]:text-[56px]`}>{i + 1}</span>
            <h3 className={`${CT.h4} in-[.in-desk]:pt-10`}>{h}</h3>
            <p className={`${CT.body} max-w-[32ch] ${MUTED}`}>{p}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}

/* ---------------- 9. price (sea) ---------------- */
export function Price({ t, onJoin }: { t: T; onJoin: () => void }) {
  return (
    <Band tone="sea" aria-labelledby="inPriceH" inner="grid gap-10 in-[.in-desk]:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] in-[.in-desk]:items-center in-[.in-desk]:gap-16">
      <div className="flex flex-col gap-5">
        <Header onSea label={t("Price", "Harga")} id="inPriceH" title={t("Free while we're *early*", "Gratis selama versi *awal*")} lead={t("We'll show you the price before anything is charged. No card needed to join.", "Kami akan menunjukkan harganya sebelum ada tagihan apa pun. Tidak perlu kartu untuk mendaftar.")} />
        <p className={`${CT.body} ${MUTED}`}>{t("For comparison, a private tutor costs about ", "Sebagai perbandingan, tutor privat sekitar ")}<V v={PH.tutorPrice} />{t(" an hour, usually for one subject.", " per jam, biasanya untuk satu mata pelajaran.")}</p>
      </div>
      <div className="grid overflow-hidden rounded-[24px] bg-white in-[.in-desk]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6 p-6 in-[.in-desk]:p-9">
          <span className="text-[15px] font-bold text-[#176f77]">{t("Early version", "Versi awal")}</span>
          <span className="flex flex-col gap-1">
            <b className={`${CT.num} text-[64px] leading-[.95] in-[.in-desk]:text-[76px]`}>{t("Free", "Gratis")}</b>
            <span className={`${CT.small} ${MUTED}`}>{t("during the early version", "selama versi awal")}</span>
          </span>
          <JoinButton onClick={onJoin} className="mt-auto w-full">{t("Join the list", "Daftar sekarang")}</JoinButton>
          <p className={`${CT.small} m-0 ${MUTED}`}>{t("After the early version: ", "Setelah versi awal: ")}<V v={PH.packPrice} />{t(" for the whole prep.", " untuk seluruh persiapan.")}</p>
        </div>
        <div className="flex flex-col gap-5 border-t border-[#e4e1d8] bg-[#fffaf0] p-6 in-[.in-desk]:border-t-0 in-[.in-desk]:border-l in-[.in-desk]:p-9">
          <b className={CT.h4}>{t("What's included", "Yang termasuk")}</b>
          <Ticks items={[
            t("Maths, English, GAT and interview", "Matematika, bahasa Inggris, GAT, dan wawancara"),
            t("Practice papers and timed mocks", "Latihan soal dan tes simulasi dengan batas waktu"),
            t("Missed questions come back after 1, 3, 7, 16 and 35 days", "Soal yang salah diulang lagi setelah 1, 3, 7, 16, dan 35 hari"),
            t("Any time, on a phone or laptop", "Kapan saja, di ponsel atau laptop"),
            t("A monthly report for you", "Laporan bulanan untuk Anda"),
          ]} />
        </div>
      </div>
    </Band>
  );
}

/* ---------------- 10. questions (split FAQ) ---------------- */
function FaqRow({ q, a }: { q: string; a: ReactNode }) {
  return (
    <details className="group">
      <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-5 text-[17px] font-semibold transition-colors hover:text-[#176f77] motion-reduce:transition-none in-[.in-desk]:text-[18px] [&::-webkit-details-marker]:hidden ${FOCUS}`}>
        <span className="min-w-0">{q}</span>
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e6f0ef] text-[#0f3d40] transition-[rotate,background-color] duration-200 group-open:rotate-45 group-open:bg-[#0f3d40] group-open:text-[#fffaf0] motion-reduce:transition-none">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </span>
      </summary>
      <p className={`${CT.body} max-w-[60ch] pr-10 pb-6 ${MUTED}`}>{a}</p>
    </details>
  );
}
export function Faq({ t, onPrivacy, onWhatsApp }: { t: T; onPrivacy: () => void; onWhatsApp: () => void }) {
  const qs: [string, ReactNode][] = [
    [t("What is the ASEAN Scholarship?", "Apa itu Beasiswa ASEAN?"), t("A scholarship from Singapore's Ministry of Education for students from ASEAN countries to study at a Singapore secondary school, usually entering Sec 1 or Sec 3. It covers school fees, boarding and an allowance.", "Beasiswa dari Kementerian Pendidikan Singapura untuk siswa dari negara ASEAN agar bersekolah di sekolah menengah Singapura, biasanya masuk Sec 1 atau Sec 3. Beasiswa ini menanggung biaya sekolah, asrama, dan uang saku.")],
    [t("Is it safe for my child?", "Apakah aman untuk anak saya?"), <>{t("Yes. You create the account, there's no chat with strangers, and we never sell data. Read the ", "Ya. Anda yang membuat akun, tidak ada obrolan dengan orang asing, dan kami tidak pernah menjual data. Baca ")}<button type="button" className={`cursor-pointer bg-transparent p-0 font-semibold text-[#176f77] underline underline-offset-2 ${FOCUS}`} onClick={onPrivacy}>{t("privacy notice", "pemberitahuan privasi")}</button>.</>],
    [t("How much time does it take each week?", "Berapa lama waktu belajarnya per minggu?"), t("Short sessions on most days are enough. The study plan fits around school and works back from the test date.", "Sesi singkat hampir setiap hari sudah cukup. Rencana belajar menyesuaikan jadwal sekolah dan dihitung mundur dari tanggal tes.")],
    [t("Is it in Bahasa Indonesia?", "Apakah dalam Bahasa Indonesia?"), t("Messages and parent pages are in Bahasa Indonesia and English. Lessons are in English, like the test.", "Pesan dan halaman orang tua dalam Bahasa Indonesia dan Inggris. Pelajaran dalam bahasa Inggris, seperti tesnya.")],
    [t("What is the GAT?", "Apa itu GAT?"), t("The General Ability Test. Recent candidates describe 100 questions in 60 minutes, mostly picture grids where you work out the missing piece. It isn't taught at school, so practice helps. MOE doesn't publish the format. Our GAT questions are our own, written to match the style.", "General Ability Test. Menurut peserta baru-baru ini, ada 100 soal dalam 60 menit, sebagian besar berupa kotak pola gambar yang bagian hilangnya harus kamu temukan. Tidak diajarkan di sekolah, jadi latihan sangat membantu. MOE tidak menerbitkan formatnya. Soal GAT kami buatan sendiri, mengikuti gayanya.")],
    [t("Can you promise my child gets the scholarship?", "Apakah anak saya pasti lolos?"), t("No one honestly can. We help your child practise well and show you where they stand.", "Tidak ada yang bisa menjanjikannya dengan jujur. Kami membantu anak Anda berlatih dengan baik dan menunjukkan posisinya.")],
    [t("Are you part of MOE Singapore?", "Apakah NextScholar bagian dari MOE Singapura?"), t("No. We're two ASEAN scholars at NUS running our own practice platform, not part of or endorsed by MOE or the ASEAN Scholarship.", "Bukan. Kami dua penerima beasiswa ASEAN di NUS yang menjalankan platform latihan sendiri. NextScholar tidak berafiliasi dengan dan tidak didukung oleh Kementerian Pendidikan Singapura atau Beasiswa ASEAN.")],
  ];
  return (
    <Band tone="cream" aria-labelledby="inFaqH" inner="grid gap-10 in-[.in-desk]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] in-[.in-desk]:items-start in-[.in-desk]:gap-20">
      <div className="flex min-w-0 flex-col gap-8">
        <Header label={t("Questions", "Pertanyaan")} id="inFaqH" title={t("Questions parents ask", "Pertanyaan yang sering ditanyakan")} />
        <aside className="hidden flex-col gap-4 rounded-[24px] bg-[#e6f0ef] p-6 in-[.in-desk]:flex" aria-labelledby="inAskH">
          <AskBody t={t} onWhatsApp={onWhatsApp} />
        </aside>
      </div>
      <div className="flex min-w-0 flex-col gap-8">
        <div className="divide-y divide-[#e4e1d8] border-y border-[#e4e1d8]">
          {qs.slice(0, 4).map(([q, a], i) => <FaqRow key={i} q={q} a={a} />)}
          <div className="hidden divide-y divide-[#e4e1d8] in-[.in-desk]:block">{qs.slice(4).map(([q, a], i) => <FaqRow key={i} q={q} a={a} />)}</div>
          <details className="group/more in-[.in-desk]:hidden">
            <summary className={`flex min-h-14 cursor-pointer list-none items-center text-[16px] font-semibold text-[#176f77] [&::-webkit-details-marker]:hidden ${FOCUS}`}><span className="group-open/more:hidden">{t("More questions", "Pertanyaan lainnya")}</span><span className="hidden group-open/more:inline">{t("Show fewer", "Sembunyikan")}</span></summary>
            <div className="divide-y divide-[#e4e1d8] border-t border-[#e4e1d8]">{qs.slice(4).map(([q, a], i) => <FaqRow key={i} q={q} a={a} />)}</div>
          </details>
        </div>
        <aside className="flex flex-col gap-4 rounded-[24px] bg-[#e6f0ef] p-6 in-[.in-desk]:hidden" aria-labelledby="inAskHm">
          <AskBody t={t} onWhatsApp={onWhatsApp} mobile />
        </aside>
      </div>
    </Band>
  );
}
function AskBody({ t, onWhatsApp, mobile }: { t: T; onWhatsApp: () => void; mobile?: boolean }) {
  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={PH.helper} size={52} />
        <div className="flex min-w-0 flex-col">
          <h3 id={mobile ? "inAskHm" : "inAskH"} className={CT.h4}>{t("Still have a question?", "Masih punya pertanyaan?")}</h3>
          <span className={`${CT.small} ${MUTED}`}><V v={PH.helper} />{t(", ASEAN scholar ", ", penerima Beasiswa ASEAN ")}<V v={PH.helperYear} /></span>
        </div>
      </div>
      <p className={`${CT.body} ${MUTED}`}>{t("Ask a former scholar on WhatsApp. A real person answers, usually within a day.", "Tanya alumni lewat WhatsApp. Dijawab orang sungguhan, biasanya dalam sehari.")}</p>
      {/* F-029: a real button for now (Space and Enter both work). Once PH.wa is a real number this becomes a plain
          <a href="https://wa.me/..."> with no role. */}
      <button type="button" onClick={onWhatsApp} className={`inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[16px] font-semibold text-[#0f3d40] transition-colors hover:bg-[#fffaf0] ${FOCUS}`}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="#128c4a"><path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zm0 2a7 7 0 1 1-3.6 13l-.3-.2-2.6.7.7-2.5-.2-.3A7 7 0 0 1 12 5zm-3 3.5c-.2 0-.6.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.2.2 2 3.1 4.9 4.2 2.4.9 2.9.8 3.4.7.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-1.9-.9c-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.3-1.4-.8-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.4-.5-.6-.5H9z" /></svg>
        {t("Chat on WhatsApp", "Chat di WhatsApp")}
      </button>
      <span className={`${CT.small} ${MUTED}`}>{t("Or save the number: ", "Atau simpan nomornya: ")}<V v={PH.wa} /></span>
    </>
  );
}

/* ---------------- 11. join (dark, holds the form) ---------------- */
export function FinalCta({ t, form }: { t: T; lang: Lang; form: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-[#0f3d40] py-16 text-[#fffaf0] in-[.in-desk]:py-28" aria-labelledby="inJoinH">
      <DarkBand value>
      <div className={`${WRAP} relative grid gap-10 in-[.in-desk]:grid-cols-[minmax(0,1fr)_480px] in-[.in-desk]:items-center in-[.in-desk]:gap-16`}>
        <div className="flex min-w-0 flex-col gap-7">
          <div className="w-max -rotate-3 rounded-[20px] bg-[#e6f0ef] px-5 pt-4 pb-2 shadow-[0_12px_32px_rgba(0,0,0,.18)] in-[.in-desk]:hidden"><HornbillFlag size={140} /></div>
          <Label dark>{t("Join the list", "Gabung daftar tunggu")}</Label>
          <h2 id="inJoinH" className={`${CT.h2} max-w-[14ch] in-[.in-desk]:text-[48px]`}>{accent(t("Be first to know when we *open*", "Jadi yang pertama tahu saat pendaftaran *dibuka*"))}</h2>
          <Ticks dark items={[
            t("A WhatsApp alert the day MOE opens 2027 registration", "Pengingat WhatsApp di hari MOE membuka pendaftaran 2027"),
            t("A one-page checklist of what to prepare", "Daftar periksa satu halaman tentang apa yang perlu disiapkan"),
            t("A place in the early version, if you tick the box", "Tempat di versi awal, jika Anda mencentang kotaknya"),
          ]} />
          <div className={`mt-4 hidden w-max -rotate-3 rounded-[24px] bg-[#e6f0ef] px-8 pt-6 pb-4 shadow-[0_12px_32px_rgba(0,0,0,.18)] in-[.in-desk]:block`}><HornbillFlag size={220} /></div>
        </div>
        <DarkBand value={false}><div className="rounded-[24px] bg-[#fffaf0] p-6 text-[#0f3d40] in-[.in-desk]:p-9">{form}</div></DarkBand>
      </div>
      </DarkBand>
    </section>
  );
}

/* ---------------- 12. footer (ghost wordmark) ---------------- */
export function Footer({ t, logo, onPrivacy, onSignIn, onCheck, onCanApply }: { t: T; logo: ReactNode; onPrivacy: () => void; onSignIn: () => void; onCheck: () => void; onCanApply: () => void }) {
  const L = `flex min-h-11 cursor-pointer items-center self-start bg-transparent p-0 text-left text-[15px] text-[#0f3d40] underline-offset-4 hover:underline ${FOCUS}`;
  return (
    <footer className="overflow-hidden [container-type:inline-size] bg-[#fffaf0] pt-12 text-[#0f3d40] in-[.in-desk]:pt-20">
      <div className={`${WRAP} flex flex-col gap-10`}>
        <div className="grid gap-8 in-[.in-desk]:grid-cols-[minmax(0,6fr)_minmax(0,3fr)_minmax(0,3fr)]">
          <div className="flex flex-col gap-3">
            {logo}
            <p className={`${CT.small} m-0 max-w-[40ch] ${MUTED}`}>{t("Practice for the ASEAN Scholarship, made by ASEAN scholars at NUS, for families in Indonesia.", "Latihan Beasiswa ASEAN, dibuat oleh penerima beasiswa ASEAN di NUS, untuk keluarga di Indonesia.")}</p>
          </div>
          <nav aria-label={t("Footer", "Kaki halaman")} className="flex flex-col">
            <b className="pb-1 text-[13px] font-bold tracking-[.04em] text-[#4e6667]">NextScholar</b>
            <button type="button" className={L} onClick={onCanApply}>{t("Can my child apply?", "Bisakah anak saya mendaftar?")}</button>
            <button type="button" className={L} onClick={onCheck}>{t("Free maths check", "Cek matematika gratis")}</button>
            <button type="button" className={L} onClick={onSignIn}>{t("Sign in", "Masuk")}</button>
            <button type="button" className={L} onClick={onPrivacy}>{t("Privacy notice", "Pemberitahuan privasi")}</button>
          </nav>
          <div className="flex flex-col">
            <b className="pb-1 text-[13px] font-bold tracking-[.04em] text-[#4e6667]">{t("Contact", "Kontak")}</b>
            <span className="flex min-h-11 items-center text-[15px]">WhatsApp&nbsp;<V v={PH.wa} /></span>
            <span className="flex min-h-11 items-center text-[15px]">Email&nbsp;<V v={PH.email} /></span>
            <span className="flex min-h-11 items-center text-[15px]">Instagram&nbsp;<V v={PH.handle} /></span>
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t border-[#e4e1d8] pt-6 text-[14px] leading-[1.5] text-[#4e6667] in-[.in-desk]:flex-row in-[.in-desk]:justify-between in-[.in-desk]:gap-8">
          <span>© 2026 NextScholar</span>
          <span className="max-w-[70ch]">{t("NextScholar is not part of, or endorsed by, Singapore's Ministry of Education or the ASEAN Scholarship.", "NextScholar tidak berafiliasi dengan dan tidak didukung oleh Kementerian Pendidikan Singapura atau Beasiswa ASEAN.")}</span>
        </div>
      </div>
      <div aria-hidden="true" className={`${SERIF} mt-6 -mb-[0.18em] text-center text-[18.5cqw] leading-[.9] [font-weight:600] tracking-[-0.045em] whitespace-nowrap text-[#0f3d40]/[.08] select-none in-[.in-desk]:mt-10`}>NextScholar</div>
    </footer>
  );
}
