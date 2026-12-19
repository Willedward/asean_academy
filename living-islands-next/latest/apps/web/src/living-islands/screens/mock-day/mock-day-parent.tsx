"use client";

/* The parent's page about the mock day (target "mock-day-parent", ":id" for Bahasa Indonesia): the date, the day, and the
 * five things to do at home. Same date as the child's page. */
import { useState } from "react";

import type { ExtraProps } from "../../preview/extra/types";
import { useFirstName } from "../../student-store";
import { BP, BrandHead } from "../parent/parent-brand";
import { words, type Lang } from "../parent/parent-data";
import { Frame, type Dev } from "../signup/signup-parts";
import { clockTime, dateText, timetable, type BlockId } from "./mock-day-rules";
import { useMockDay } from "./mock-day-store";

export function MockDayParent({ arg, onClose }: ExtraProps) {
  const [lang, setLang] = useState<Lang>(arg === "id" ? "id" : "en"), [dev, setDev] = useState<Dev>("desk");
  const w = words(lang), name = useFirstName(), { date } = useMockDay(), slots = timetable();
  const time = (m: number) => (lang === "id" ? clockTime(m).replace(":", ".") : clockTime(m));
  const NAME: Record<BlockId, string> = { maths: w.t("Maths", "Matematika"), lunch: w.t("Lunch", "Makan siang"), english: w.t("English", "Bahasa Inggris"), break: w.t("Break", "Istirahat"), gat: w.t("General Ability Test (picture puzzles)", "General Ability Test (soal pola gambar)") };
  const jobs: [string, string][] = [
    [w.t("Print the papers the day before", "Cetak soal sehari sebelumnya"), w.t(`Open Mock day in ${name}'s app and print the three papers and the answer sheet. Keep them until the morning.`, `Buka Mock day di aplikasi ${name}, lalu cetak tiga soal dan lembar jawabannya. Simpan sampai pagi harinya.`)],
    [w.t("Find a quiet table", "Siapkan meja yang tenang"), w.t("No phone, no calculator, no TV nearby.", "Tanpa HP, tanpa kalkulator, dan jauh dari TV.")],
    [w.t("Let the clock decide", "Ikuti waktu di aplikasi"), w.t("The app times each paper. When it ends, the pencil goes down, even with blanks.", "Aplikasi menghitung waktu tiap soal. Saat waktu habis, pensil diletakkan, walau masih ada yang kosong.")],
    [w.t("Make lunch simple", "Siapkan makan siang yang ringan"), w.t("Talk about something else. The maths paper can wait.", "Bicarakan hal lain dulu. Soal matematika bisa dibahas nanti.")],
    [w.t("Leave the marking to the app", "Biarkan aplikasi yang menilai"), w.t(`${name} types in the answers afterwards and sees which topics to work on.`, `${name} memasukkan jawabannya setelah selesai, lalu melihat topik mana yang perlu dilatih.`)],
  ];
  return (
    <Frame title="Mock day (parent)" sub="Signed in as the parent. Brand look, EN / ID." lang={lang} setLang={setLang} dev={dev} setDev={setDev} url="nextscholar.app/parent/mock-day" toast="" onClose={onClose}
      notes={{ title: "Mock day, for the parent", items: ["The order of the papers and the 30-minute break are MOE's. The start time, the lunch hour and the GAT length are ours, because MOE gives none.", "The date comes from the child's Mock day page."] }}>
      <BrandHead w={w} setLang={setLang} />
      <main className="mx-auto flex max-w-[920px] flex-col gap-5 px-4 py-6 in-[.pv-desk]:px-6 in-[.pv-desk]:py-9">
        <header className="flex flex-col gap-2">
          <h1 className={BP.h1}>{w.t(`${name}'s mock day is ${dateText(date, "en")}`, `Hari simulasi tes ${name}: ${dateText(date, "id")}`)}</h1>
          <p className="m-0 max-w-[60ch] text-[16px] leading-[1.55]">{w.t("Three papers at home in one day, on paper, about two weeks before the real tests. You don't need to teach anything. You only need to keep the day calm.", "Tiga soal di rumah dalam satu hari, di atas kertas, sekitar dua minggu sebelum tes sebenarnya. Anda tidak perlu mengajar. Cukup jaga agar harinya tenang.")}</p>
        </header>
        <div className="flex flex-col gap-5 in-[.pv-desk]:grid in-[.pv-desk]:grid-cols-[1fr_1.2fr] in-[.pv-desk]:items-start">
          <section className={BP.card}>
            <h2 className={BP.h2}>{w.t("The day", "Jadwal hari itu")}</h2>
            <ol className="m-0 flex list-none flex-col p-0">
              {slots.map((b) => <li key={b.id} className={`${BP.line} flex gap-4 py-3 text-[15px]`}><span className="w-[116px] flex-none whitespace-nowrap tabular-nums text-[#4e6667]">{time(b.from)} {w.t("to", "–")} {time(b.to)}</span><span className={b.paper ? "font-semibold" : "text-[#4e6667]"}>{NAME[b.id]}</span></li>)}
            </ol>
            <p className={BP.fine}>{w.t("Singapore's Ministry of Education (MOE) gives this order and the 30-minute break. The times are our own, because MOE hasn't published them.", "Urutan ini dan istirahat 30 menit berasal dari Kementerian Pendidikan Singapura (MOE). Jamnya kami tentukan sendiri, karena MOE belum mengumumkannya.")}</p>
          </section>
          <section className={BP.card}>
            <h2 className={BP.h2}>{w.t("What you do", "Yang perlu Anda lakukan")}</h2>
            <ol className="m-0 flex list-none flex-col p-0">
              {jobs.map(([t, d], i) => <li key={t} className={`${BP.line} flex gap-3 py-3`}><b className="w-5 flex-none text-[16px] font-bold text-[#176f77]">{i + 1}</b><span className="flex flex-col gap-0.5"><b className="text-[16px] font-semibold leading-[1.35]">{t}</b><span className="text-[15px] leading-[1.5] text-[#4e6667]">{d}</span></span></li>)}
            </ol>
          </section>
        </div>
      </main>
    </Frame>
  );
}
