"use client";

/* ------------------------------------------------------------------------------------------------
 * The short public readiness check (phase 21, A105): opened from the interest page, no sign-in.
 *   intro   a public page in the brand look (EN / ID): 12 questions, about 15 minutes, maths only, in English
 *   q       the questions and the review, in the check's own look (CheckFlow kind "short"); the X comes back here
 *   saved   "Your answers are saved": nothing about the result, only that the answers are kept for 24 hours on
 *           this device, and "Create the parent account to see the result"
 * The answers go to shortCheckStore; the parent-first sign-up (SignupFlow shortCheck) marks them once the account
 * exists and shows the rough band. onAction targets: "short-check:signup", "interest".
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { words, type Lang, type Words } from "../parent/parent-data";
import { B, Frame, Head, type Dev } from "../signup/signup-parts";
import { CheckFlow, type CheckRun } from "./check-flow";
import { newCheckRun, sampleCheck } from "./check-sample";
import { ObLayer } from "./ob-parts";
import { isAnswered } from "./readiness-data";
import { ROUGH_LINE, ROUGH_NOTE, SAVE_HOURS, SHORT_FORM, type ShortResult } from "./short-check";
import { shortCheckStore } from "./short-check-store";
import { useInitialDev } from "../misc/stage-layer";

const NOTES = {
  intro: { title: "The short public check (A105)", items: [
    "Taken before sign-up, from the public page. Maths only for now; the questions are in English, like the test.",
    "12 questions picked from William's first check: 7 Level 1 and 5 Level 2, one per topic group, easy first, no calculator.",
    "About 15 minutes at the full check's pace (30 marks; the full check is 112 marks in about an hour).",
    "The result shows only after a parent creates the account (parent-first sign-up).",
  ] },
  saved: { title: "Before sign-up", items: [
    "No score, band or topic is shown before sign-up. Only that the answers are kept.",
    "The real page keeps the answers 24 hours on this device; the preview keeps them in memory.",
    "Create the account opens the parent-first sign-up with the answers carried; the rough band shows at the end.",
  ] },
};

export function ShortCheck({ stage, lang: lang0 = "en", onClose, onAction }: {
  stage: Stage;
  lang?: Lang;
  onClose: () => void;
  onAction?: (t: string) => string | void;
}) {
  const [lang, setLang] = useState<Lang>(lang0);
  const [dev, setDev] = useState<Dev>(useInitialDev<Dev>("phone"));
  const [run, setRun] = useState<CheckRun>(() => newCheckRun("short"));
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const w = words(lang);
  const N = SHORT_FORM.items.length, answered = run.ans.filter(isAnswered).length;

  useEffect(() => { if (run.step === "result") shortCheckStore.save(run.ans); }, [run.step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); if (run.step === "intro" || run.step === "result") closeRef.current?.focus({ preventScroll: true }); }, [run.step]);

  if (run.step === "q" || run.step === "review") return (
    <ObLayer study label="Maths check">
      <CheckFlow kind="short" run={run} setRun={setRun} stage={stage} egg
        onLeave={(why) => (why === "leave" ? setRun({ ...run, step: "intro" }) : onClose())} onScored={() => {}} result={null}  {...sampleCheck("short", run, setRun)} />
    </ObLayer>
  );

  const saved = run.step === "result";
  const page = saved ? (
    <main className={B.main}>
      <section className={B.card}>
        <span className={B.eye}>{w.t("Maths check", "Cek matematika")}</span>
        <h1 className={B.h1}>{w.t("Done! Your answers are saved", "Selesai! Jawabanmu sudah tersimpan")}</h1>
        <p>{w.t(`${answered} of ${N} questions answered.`, `${answered} dari ${N} soal dijawab.`)} {w.t("To see the result, a parent creates the account. It takes about 3 minutes.", "Untuk melihat hasilnya, orang tua membuat akun. Hanya sekitar 3 menit.")}</p>
        <div className={B.soft}>
          <p><b>{w.t(`Your answers are saved on this device for ${SAVE_HOURS} hours.`, `Jawaban tersimpan di perangkat ini selama ${SAVE_HOURS} jam.`)}</b> {w.t("Create the account on this device within that time and the result is waiting there.", "Buat akun di perangkat ini dalam waktu itu, dan hasilnya sudah menunggu.")}</p>
          <p>{w.t("(In this preview they are kept until you close it.)", "(Di pratinjau ini, jawaban disimpan sampai Anda menutupnya.)")}</p>
        </div>
        <button className={B.btnWide} type="button" onClick={() => onAction?.("short-check:signup")}>{w.t("Create the parent account to see the result", "Buat akun orang tua untuk melihat hasilnya")}</button>
        <button className={B.btnGWide} type="button" onClick={onClose}>{w.t("Not now", "Nanti saja")}</button>
        <p className={B.fine}>{w.t("We don't show any result before sign-up, so a child's result stays with their family.", "Kami tidak menampilkan hasil apa pun sebelum mendaftar, agar hasil anak tetap untuk keluarganya.")}</p>
      </section>
    </main>
  ) : (
    <main className={B.main}>
      <section className={B.card}>
        <span className={B.eye}>{w.t("Free · no sign-up needed", "Gratis · tanpa daftar")}</span>
        <h1 className={B.h1}>{run.started ? w.t("Welcome back! Your answers are kept", "Selamat datang kembali! Jawabanmu masih ada") : w.t("Try a 15-minute maths check", "Coba cek matematika 15 menit")}</h1>
        <p>{w.t(`${N} questions from Level 1 and Level 2 maths, easier ones first. It shows roughly where your child stands.`, `${N} soal matematika Level 1 dan Level 2, yang lebih mudah dulu. Cek ini menunjukkan kira-kira posisi anak Anda.`)}</p>
        <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[15px] leading-[1.45] text-[#23484a]">
          <li>{w.t("About 15 minutes. No timer, and skipping is fine.", "Sekitar 15 menit. Tanpa batas waktu, dan boleh melewati soal.")}</li>
          <li>{w.t("Maths only for now. The questions are in English, like the real test.", "Untuk sekarang hanya matematika. Soalnya dalam bahasa Inggris, seperti tes aslinya.")}</li>
          <li>{w.t("Paper and a pencil help. No calculator needed.", "Siapkan kertas dan pensil. Tidak perlu kalkulator.")}</li>
          <li>{w.t("Afterwards, a parent creates the account to see a rough band: Getting started, On track or Ahead.", "Setelah itu, orang tua membuat akun untuk melihat perkiraan kasar: Baru memulai, Sesuai jalur, atau Lebih maju.")}</li>
        </ul>
        <button className={B.btnWide} type="button" onClick={() => setRun({ ...run, started: true, step: "q" })}>{run.started ? w.t(`Resume at question ${run.n + 1}`, `Lanjut di soal ${run.n + 1}`) : w.t("Start the check", "Mulai cek")}</button>
        {run.started && <button className={B.btnGWide} type="button" onClick={() => setRun({ ...run, step: "review" })}>{w.t("Review and hand in", "Periksa dan kumpulkan")}</button>}
        <p className={B.fine}>{w.t("It's a short check, so the band is rough. The full check inside the app (38 questions, about an hour) shows every topic. Neither one predicts the scholarship result.", "Ini cek singkat, jadi hasilnya perkiraan kasar. Cek lengkap di dalam aplikasi (38 soal, sekitar satu jam) menunjukkan setiap topik. Keduanya tidak memprediksi hasil beasiswa.")}</p>
      </section>
      <section className={B.soft}>
        <p>{w.t("Best taken by your child, on their own, with you nearby.", "Sebaiknya dikerjakan anak sendiri, dengan Anda di dekatnya.")} <button type="button" className={B.link} onClick={() => onAction?.("interest")}>{w.t("Back to the page", "Kembali ke halaman")}</button></p>
      </section>
    </main>
  );

  return (
    <Frame title="Short maths check (public)" sub="Before sign-up. What a parent and child see in the browser." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url="nextscholar.id/check" notes={saved ? NOTES.saved : NOTES.intro} toast="" onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <Head w={w} setLang={setLang} step={saved ? w.t("Saved", "Tersimpan") : undefined} />
      {page}
    </Frame>
  );
}

/** After sign-up: the rough band from the short check, and the way into the full check (brand look, EN / ID). */
export function RoughBandCard({ r, w, onFullCheck }: { r: ShortResult; w: Words; onFullCheck?: () => void }) {
  const line = ROUGH_LINE[r.band];
  return (
    <section className={`${B.card} border-2! border-[#1b7f88]!`} aria-label={w.t("Rough band from the short check", "Perkiraan dari cek singkat")}>
      <span className={B.eye}>{w.t("Maths check · rough band", "Cek matematika · perkiraan kasar")}</span>
      <h2 className={`${B.h1} text-[30px]!`}>{w.band(r.band)}</h2>
      <p>{w.lang === "id" ? line.id : line.en} {w.t(`${r.answered} of ${r.total} questions answered.`, `${r.answered} dari ${r.total} soal dijawab.`)}</p>
      <div className={B.soft}><p>{w.lang === "id" ? ROUGH_NOTE.id : ROUGH_NOTE.en}</p></div>
      {onFullCheck && <button className={B.btnWide} type="button" onClick={onFullCheck}>{w.t("Take the full check inside the app", "Kerjakan cek lengkap di dalam aplikasi")}</button>}
    </section>
  );
}
