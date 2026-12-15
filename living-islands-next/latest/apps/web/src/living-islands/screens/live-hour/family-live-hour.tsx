"use client";

/* The weekly live hour, parent view (brand look, EN / ID): what it is, the dates, and the parent's
 * own recordings choice (the same one as at sign-up, saved as a new consent record). No prices here, and no safety
 * promises (Alvaro, 4 Dec 2026, G56). */
import { useEffect, useRef, useState } from "react";

import { now as clockNow } from "../../lib/dates";
import { BP as B, BrandHead, PAGE } from "../parent/parent-brand";
import { words, type Lang } from "../parent/parent-data";
import { ConsentSwitch, Frame, type Dev } from "../signup/signup-parts";
import { setChoice } from "../signup/signup-rules";
import { familyStore, useFamily } from "../signup/signup-store";
import { NOW, TUTORS, dayLabel, tutorById } from "../tutoring/tutoring-data";
import { Avatar, Chip } from "../tutoring/tutoring-ui";
import { endTime, laterHours, nextHour, singaporeTime } from "./live-hour-rules";
import { LIVE_HOURS, useLiveHour } from "./live-hour-store";

export function FamilyLiveHour({ lang: lang0 = "en", onClose, onBack, onProblem }: { lang?: Lang; onClose: () => void; onBack?: () => void; onProblem: () => void }) {
  const fam = useFamily(), { questions } = useLiveHour();
  const child = fam.child?.name ?? "Dimas", rec = fam.choices.recordings;
  const [lang, setLang] = useState<Lang>(lang0), [dev, setDev] = useState<Dev>("desk"), [toast, setToast] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  const w = words(lang);
  useEffect(() => { familyStore.ensureSample(); closeRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (!toast) return; const x = setTimeout(() => setToast(""), 3200); return () => clearTimeout(x); }, [toast]);
  const hour = nextHour(LIVE_HOURS, NOW), dates = laterHours(LIVE_HOURS, NOW);
  const mine = questions.filter((q) => q.hourId === hour?.id);
  const flip = () => {
    familyStore.changeChoices(setChoice(fam.choices, "recordings", !rec), lang, clockNow());
    setToast(rec ? w.t(`Off. ${child}'s camera and voice stay out of recordings.`, `Mati. Kamera dan suara ${child} tidak ikut terekam.`) : w.t(`On. ${child} may use the camera and microphone.`, `Menyala. ${child} boleh memakai kamera dan mikrofon.`));
  };
  return (
    <Frame title="Live hour (parent)" sub="The weekly group hour with a mentor. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev} url="nextscholar.id/parent/live-hour" toast={toast} onClose={onClose} closeRef={closeRef}
      notes={{ title: "Live hour (parent)", items: [
        "Nothing is running yet: the dates, topics and mentors are samples, and no call opens.",
        "The switch is the recordings choice from sign-up. It starts off, and each change is saved as a new consent record.",
        "Not decided yet: how long recordings are kept, and the most children in one hour.",
      ] }}>
      <div className={PAGE}>
        <BrandHead w={w} setLang={setLang} tag={w.t("Parent", "Orang tua")} />
        <main className="mx-auto box-border flex w-full max-w-[980px] flex-col gap-5 p-4 in-[.pv-desk]:px-6 in-[.pv-desk]:py-7">
          {onBack && <button type="button" className={`${B.link} self-start`} onClick={onBack}>{w.t("‹ Tutoring", "‹ Les privat")}</button>}
          <div className="flex flex-col gap-2">
            <h1 className={B.h1}>{w.t("A live hour with a mentor, every week", "Satu jam langsung bersama mentor, setiap minggu")}</h1>
            <p className="m-0 max-w-[62ch] text-[16px] leading-[1.55] text-[#0f3d40]">{w.t(`${child} joins a small online class led by a former ASEAN scholar. They work on one topic, then answer the children's questions. It is in English, and ${child} can just listen.`, `${child} ikut kelas online kecil yang dipandu alumni Beasiswa ASEAN. Mereka membahas satu topik, lalu menjawab pertanyaan anak-anak. Kelasnya dalam bahasa Inggris, dan ${child} boleh hanya mendengarkan.`)}</p>
          </div>
          <div className="grid grid-cols-1 items-start gap-[14px] in-[.pv-desk]:grid-cols-[1fr_1.1fr]">
            <div className="flex min-w-0 flex-col gap-[14px]">
              {hour && (
                <section className={B.card}>
                  <span className={B.eye}>{w.t("This week", "Minggu ini")}</span>
                  <h2 className={B.h2}>{hour.topic[lang === "id" ? 1 : 0]}</h2>
                  <div className="flex flex-col gap-[2px]"><b className="text-[16px] font-semibold text-[#0f3d40]">{dayLabel(hour.at, lang)}, {hour.at.slice(11)} {w.t("to", "sampai")} {endTime(hour.at)} WIB</b>
                    <span className={B.sub}>{singaporeTime(hour.at)} {w.t("in Singapore", "di Singapura")}</span></div>
                  <div className="flex items-center gap-3"><Avatar name={tutorById(hour.mentorId).name} i={TUTORS.indexOf(tutorById(hour.mentorId))} />
                    <div className="flex min-w-0 flex-col"><span className="flex flex-wrap items-center gap-2 text-[16px] font-semibold text-[#0f3d40]">{tutorById(hour.mentorId).name}<Chip>{w.t("Sample mentor", "Contoh mentor")}</Chip></span><span className={B.sub}>{tutorById(hour.mentorId).school}</span></div></div>
                  <p>{w.t(`${child} joins from the app. The link opens 10 minutes before.`, `${child} masuk lewat aplikasi. Tautannya terbuka 10 menit sebelumnya.`)}</p>
                </section>
              )}
              <section className={B.card}>
                <h2 className={B.h2}>{w.t("Next dates", "Tanggal berikutnya")}</h2>
                <ul className="m-0 flex list-none flex-col p-0">
                  {dates.map((h) => (
                    <li key={h.id} className={`${B.line} flex flex-col gap-[2px] py-3 first:pt-0 last:pb-0`}>
                      <b className="text-[15px] font-semibold text-[#0f3d40]">{h.topic[lang === "id" ? 1 : 0]}</b>
                      <span className={B.sub}>{dayLabel(h.at, lang)}, {h.at.slice(11)} WIB · {tutorById(h.mentorId).name}</span>
                    </li>
                  ))}
                </ul>
                <p className={B.fine}>{w.t("Recordings of past hours are in the app.", "Rekaman sesi sebelumnya ada di aplikasi.")}</p>
              </section>
            </div>
            <div className="flex min-w-0 flex-col gap-[14px]">
              <section className={B.card}>
                <h2 className={B.h2}>{w.t("Your choice", "Pilihan Anda")}</h2>
                <ConsentSwitch w={w} k="recordings" on={rec} child={child} onToggle={flip} lockedNote="" />
                <p>{rec ? w.t(`${child} may turn on the camera and microphone. They start off every time.`, `${child} boleh menyalakan kamera dan mikrofon. Setiap kali masuk, keduanya mulai dalam keadaan mati.`) : w.t(`${child} can still join: they watch, listen and type to the mentor.`, `${child} tetap bisa ikut: menonton, mendengarkan, dan mengetik ke mentor.`)}</p>
              </section>
              <section className={B.card}>
                <h2 className={B.h2}>{w.t(`Questions ${child} sent`, `Pertanyaan dari ${child}`)}</h2>
                {mine.length ? <ul className="m-0 flex list-none flex-col gap-2 p-0">{mine.map((q) => <li key={q.id} lang="en" className="rounded-[12px] bg-[#f2f0e9] px-4 py-3 text-[15px] leading-[1.5] text-[#0f3d40] [overflow-wrap:anywhere]">{q.text}</li>)}</ul>
                  : <p>{w.t("None yet. Questions go to the mentor and NextScholar, and you can read them here.", "Belum ada. Pertanyaan dikirim ke mentor dan NextScholar, dan Anda bisa membacanya di sini.")}</p>}
              </section>
              <button type="button" className={`${B.link} self-start`} onClick={onProblem}>{w.t("Report a problem", "Laporkan masalah")}</button>
            </div>
          </div>
        </main>
      </div>
    </Frame>
  );
}
