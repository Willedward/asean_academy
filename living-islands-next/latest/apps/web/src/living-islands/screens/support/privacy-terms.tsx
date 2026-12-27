"use client";

/* Privacy and terms (23 Dec 2026): nextscholar.id/privasi, one page with two parts, EN / ID.
 *   Privacy notice: the one we already wrote (screens/signup/privacy-notice.tsx), shown as it is, not rewritten.
 *   Beta terms: short and plain, marked SAMPLE until the founders approve them. A lawyer should read both before launch.
 * Targets: "privacy-terms" (privacy, Bahasa), "privacy-terms:terms", "privacy-terms:privacy:en", "privacy-terms:terms:en". */
import { useEffect, useRef, useState } from "react";

import { BrandHead, PAGE } from "../parent/parent-brand";
import { words, type Lang, type Words } from "../parent/parent-data";
import { PrivacyNotice } from "../signup/privacy-notice";
import { B, Frame, type Dev } from "../signup/signup-parts";
import { FOCUS } from "../../components/brand-ui";
import { SUPPORT_EMAIL } from "./support-config";

export type PtTab = "privacy" | "terms";
export const isPtTab = (x?: string): x is PtTab => x === "privacy" || x === "terms";

/** SAMPLE wording, version shown on the page. Change TERMS_VERSION when the founders approve a new text. */
export const TERMS_VERSION = "SAMPLE v0.1 · 23 Dec 2026";

export function BetaTerms({ w, onBack, onPrivacy }: { w: Words; onBack: () => void; onPrivacy: () => void }) {
  const parts: [string, string][] = [
    [w.t("What the beta is", "Apa itu masa beta"), w.t("An early version of NextScholar. Some screens will change, and some things may break. When they do, tell us and we fix them.", "Versi awal NextScholar. Beberapa tampilan masih akan berubah, dan mungkin ada yang error. Kalau itu terjadi, kabari kami dan akan kami perbaiki.")],
    [w.t("Who it is for", "Untuk siapa"), w.t("Indonesian students preparing for the ASEAN Scholarship. A parent or guardian signs up, says yes to how we use the child's data, and looks after the account.", "Pelajar Indonesia yang bersiap untuk Beasiswa ASEAN. Orang tua atau wali yang mendaftar, menyetujui cara kami memakai data anak, dan mengurus akunnya.")],
    [w.t("Paying", "Pembayaran"), w.t("You see the price before you pay, by QRIS or bank transfer. If you pay twice by mistake, tell us and we return the extra. If you stop, [REFUND RULE].", "Harga terlihat sebelum Anda bayar, lewat QRIS atau transfer bank. Kalau tidak sengaja membayar dua kali, kabari kami dan kelebihannya kami kembalikan. Kalau Anda berhenti, [ATURAN PENGEMBALIAN DANA].")],
    [w.t("No promise of a result", "Tidak ada jaminan hasil"), w.t("NextScholar helps your child practise. MOE Singapore decides who sits the test and who gets the scholarship, and we can't promise a place.", "NextScholar membantu anak Anda berlatih. MOE Singapura yang menentukan siapa yang ikut tes dan siapa yang mendapat beasiswa, jadi kami tidak bisa menjamin anak Anda diterima.")],
    [w.t("Marking by AI", "Penilaian oleh AI"), w.t("Essays and some written answers are marked by AI. AI can get things wrong. If a mark looks wrong, report it and we look into it.", "Esai dan sebagian jawaban tertulis dinilai oleh AI. AI bisa saja keliru. Kalau ada nilai yang terasa salah, laporkan dan akan kami periksa.")],
    [w.t("Using it fairly", "Pemakaian yang wajar"), w.t("One account is for one child. Please don't share it, and don't copy our lessons or questions to post or sell.", "Satu akun untuk satu anak. Mohon jangan dipakai bersama, dan jangan menyalin pelajaran atau soal kami untuk diunggah atau dijual.")],
    [w.t("Your data", "Data Anda"), w.t("The privacy notice on this page says what we keep, why, and how to change or delete it.", "Pemberitahuan privasi di halaman ini menjelaskan data apa yang kami simpan, untuk apa, dan cara mengubah atau menghapusnya.")],
    [w.t("If these terms change", "Kalau ketentuan ini berubah"), w.t("We tell you in the app and by email before the change starts.", "Kami kabari lewat aplikasi dan email sebelum perubahannya berlaku.")],
    [w.t("Questions", "Pertanyaan"), w.t(`Use Talk to us in the app, or email ${SUPPORT_EMAIL}.`, `Gunakan menu Hubungi kami di aplikasi, atau email ke ${SUPPORT_EMAIL}.`)],
  ];
  return (
    <main className="mx-auto box-border flex w-full max-w-[640px] flex-col gap-[14px] p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:py-7">
      <button className={`${B.link} self-start`} type="button" onClick={onBack}>‹ {w.t("Back", "Kembali")}</button>
      <section className={B.card}>
        <span className="self-start rounded-full bg-[#fdf0d5] px-[10px] py-[3px] text-[13px] font-bold text-[#7a4b00]">{w.t("SAMPLE: not approved by the founders yet", "CONTOH: belum disetujui para pendiri")} · {TERMS_VERSION}</span>
        <h1 className={B.h1}>{w.t("Beta terms", "Ketentuan masa beta")}</h1>
        <p>{w.t("The rules for using NextScholar during the beta, in plain words.", "Aturan memakai NextScholar selama masa beta, dengan bahasa sederhana.")}</p>
        {parts.map(([h, p]) => (
          <div key={h} className="flex flex-col gap-1 border-t border-[#e4e1d8] pt-3">
            <h2 className={B.h2}>{h}</h2>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <button className={`${B.link} self-start`} type="button" onClick={onPrivacy}>{w.t("Read the privacy notice", "Baca pemberitahuan privasi")}</button>
    </main>
  );
}

const TAB = `min-h-11 cursor-pointer rounded-full px-4 text-[15px] font-semibold text-[#0f3d40] aria-pressed:bg-[#0f3d40] aria-pressed:text-white ${FOCUS}`;

export function PrivacyTerms({ tab: tab0, lang: lang0, onClose }: { tab?: PtTab; lang?: Lang; onClose: () => void }) {
  const [lang, setLang] = useState<Lang>(lang0 ?? "id");
  const [tab, setTab] = useState<PtTab>(tab0 ?? "privacy");
  const [dev, setDev] = useState<Dev>("desk");
  const closeRef = useRef<HTMLButtonElement>(null), scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [tab]);
  const w = words(lang);
  return (
    <Frame title="Privacy and terms" sub="One page: the privacy notice we wrote, plus beta terms (SAMPLE). EN / ID." url={`nextscholar.id/${lang === "id" ? "privasi" : "privacy"}`}
      lang={lang} setLang={setLang} dev={dev} setDev={setDev} toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}
      notes={{ title: "Privacy and terms", items: [
        "Privacy notice: screens/signup/privacy-notice.tsx, shown as it is (its last button still says \"Back to my choices\" from sign-up).",
        "Beta terms: SAMPLE until the founders approve them. [REFUND RULE] and the support email are placeholders.",
        "A lawyer should read both before launch (UU PDP, PP Tunas).",
      ] }}>
      <div className={PAGE}>
        <BrandHead w={w} setLang={setLang} tag={w.t("Privacy and terms", "Privasi dan ketentuan")} />
        <nav className="mx-auto flex w-full max-w-[640px] justify-start px-4 pt-4" aria-label={w.t("Parts of this page", "Bagian halaman ini")}>
          <div className="inline-flex gap-1 rounded-full border border-[#e4e1d8] bg-white p-1">
            <button type="button" className={TAB} aria-pressed={tab === "privacy"} onClick={() => setTab("privacy")}>{w.t("Privacy notice", "Privasi")}</button>
            <button type="button" className={TAB} aria-pressed={tab === "terms"} onClick={() => setTab("terms")}>{w.t("Beta terms", "Ketentuan beta")}</button>
          </div>
        </nav>
        {tab === "privacy"
          ? <PrivacyNotice w={w} onBack={onClose} />
          : <BetaTerms w={w} onBack={onClose} onPrivacy={() => setTab("privacy")} />}
      </div>
    </Frame>
  );
}
