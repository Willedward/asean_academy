"use client";

/* ------------------------------------------------------------------------------------------------
 * The landing page's hero, its placeholders (PH) and the three "how it works" steps.
 * Everything below the hero is Version 4 (Alvaro's pick, 13 Dec 2026): ./sections-v4.tsx, styled by ./landing-css.ts.
 * The older "Calm islands" sections (1 Dec 2026) were dropped when Version 4 came into the app (16 Dec 2026).
 * `in-[.in-desk]:` is the laptop layout; phone is the default.
 *
 * PLACEHOLDERS: Only bracketed values still await confirmation.
 * Honest: no user counts, ratings, countdowns or made-up quotes.
 * ---------------------------------------------------------------------------------------------- */
import { useRef, type ReactNode } from "react";

import { MapScreen, PaperScreen, ReportScreen } from "./mockups";
import { CT, JoinButton, Label, QUIET, SeaLine, V, WRAP, accent } from "./calm-ui";
import { GatPuzzle, HornbillFlag, ScreenCrop, Sticker } from "./stickers";
import { HERO_CSS, useHeroMotion } from "./landing-motion";
import { FREE_LESSON, useFreeLesson } from "./free-lesson";

export type Lang = "en" | "id";
export type T = (en: string, id: string) => string;

/** Shared launch date and contact details. */
export const PH = {
  month: { en: "January 2027", id: "Januari 2027" },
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
        <Sticker drift={3} tone="cream" tilt={-4} className="top-[336px] right-[40px]">
          <GatPuzzle w={164} />
        </Sticker>
        <Sticker drift={4} tone="white" tilt={-3} className="top-[575px] right-[calc(50%-390px)]">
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
  const free = useFreeLesson();
  return (
    <section ref={box} className="ns-hero relative overflow-hidden bg-[#fffaf0] pt-4 text-[#0f3d40] in-[.in-desk]:pt-6" aria-labelledby="inHeroH">
      <style>{HERO_CSS}</style>
      <div className={`${WRAP} relative in-[.in-desk]:min-h-[740px]`}>
        <PhoneTopStickers lang={lang} />
        <div className="relative z-[1] mx-auto flex max-w-[640px] flex-col items-center gap-4 pt-3 text-center in-[.in-desk]:gap-6 in-[.in-desk]:pt-[84px]">
          <Label center>
            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 3l2.4 5.6L20 9.2l-4.3 3.9 1.3 5.9L12 16l-5 3 1.3-5.9L4 9.2l5.6-.6z" fill="currentColor" /></svg>
            {full ? t("Early version: the first group is full", "Versi awal: grup pertama sudah penuh") : <>{t("Early version, opening in ", "Versi awal, dibuka ")}<V v={PH.month[lang]} /></>}
          </Label>
          <h1 id="inHeroH" className={`${CT.hero} max-w-[14ch]`}>{accent(t("Get your child *ready* for the ASEAN Scholarship", "Bantu anak Anda *siap* untuk Beasiswa ASEAN"))}</h1>
          <p className={`${CT.lead} max-w-[44ch] ${MUTED}`}>{t("Maths, English and GAT practice for Secondary 3 entry, made by ASEAN scholars at NUS, as a game your child wants to open.", "Latihan matematika, bahasa Inggris, dan GAT untuk masuk Secondary 3, buatan penerima Beasiswa ASEAN di NUS, dikemas seperti game, jadi anak Anda senang membukanya.")}</p>
          <div className="flex flex-col items-center gap-2 pt-1">
            <JoinButton onClick={onJoin}>{t("Join the list", "Daftar sekarang")}</JoinButton>
            <button type="button" className={QUIET} onClick={onCheck}>{free ? t(FREE_LESSON.quiet.en, FREE_LESSON.quiet.id) : t("or try the free 15-minute maths check", "atau coba cek matematika gratis 15 menit")}</button>
          </div>
          <p className={`${CT.small} m-0 max-w-[46ch] ${MUTED}`}>{t("Secondary 3 entry: for children now in SMP kelas 8 or 9, born 2 Jan 2011 to 1 Jan 2014. Secondary 1 entry is coming later.", "Masuk Secondary 3: untuk anak yang sekarang di SMP kelas 8 atau 9, lahir 2 Jan 2011 sampai 1 Jan 2014. Jalur Secondary 1 menyusul.")}</p>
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

/* ---------------- how the early version works (used by sections-v4.tsx) ---------------- */
export function stepItems(t: T, lang: Lang, free = false): [string, ReactNode][] {
  return [
    [t("Join the list", "Gabung daftar tunggu"), t("Leave your WhatsApp number. The one-page checklist comes straight away.", "Tinggalkan nomor WhatsApp Anda. Daftar periksa satu halaman langsung dikirim.")],
    free
      ? [t(FREE_LESSON.button.en, FREE_LESSON.button.id), t(FREE_LESSON.stepLine.en, FREE_LESSON.stepLine.id)]
      : [t("Try the free maths check", "Coba cek matematika gratis"), t("15 minutes, 12 questions, no account needed.", "15 menit, 12 soal, tanpa perlu akun.")],
    [t("Start on Island 1", "Mulai di Pulau 1"), <>{t("When the early version opens in ", "Saat versi awal dibuka pada ")}<V v={PH.month[lang]} />{t(", your child gets an invite.", ", anak Anda mendapat undangan.")}</>],
  ];
}
