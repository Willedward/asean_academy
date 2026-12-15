"use client";

/* Waiting, the result and Plan B (phase 43): nextscholar.id/parent/after-the-test, EN / ID. The family reads it together.
 *   waiting       what is normal, where to look, "what did the email say?"
 *   no-test, no-interview, no-award   three kind screens: no confetti, no ranks, nothing to buy
 *   award         the week to decide
 *   plan-b        the routes still open, by grade. Open before the test, so it is not a consolation prize
 * The parent tells us the result. We never guess it and never show odds (MOE publishes no numbers). */
import { useLayoutEffect, useState } from "react";

import { MOE, dayText } from "../application/application-rules";
import type { Lang, Words } from "../parent/parent-data";
import { familyStore, useFamily, type Track } from "../signup/signup-store";
import { MOE_AEIS, nextRoutes, type Grade, type OutcomeView } from "./season-rules";
import { B, FOCUS, H1, H2, LEAD, MUTED, Out, Pills, Rows, SeasonFrame, Ticks } from "./season-ui";

/** What the child can do now that they couldn't at the start. // NEW: sample until the API has it */
const GAINS: [string, [string, string]][] = [ // NEW
  ["38", ["maths lessons finished", "pelajaran matematika selesai"]], ["214", ["new English words learned", "kata bahasa Inggris baru"]], ["61", ["days of practice", "hari latihan"]],
];

function Gains({ w, c }: { w: Words; c: string }) {
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:p-8">
      <h2 className={H2}>{w.t(`What ${c} takes along`, `Yang tetap dimiliki ${c}`)}</h2>
      <dl className="m-0 grid grid-cols-1 gap-3 in-[.pv-desk]:grid-cols-3">
        {GAINS.map(([n, t]) => <div key={n} className="flex items-baseline gap-2"><dt className="order-2 text-[15px] leading-[1.4]">{w.t(...t)}</dt><dd className="m-0 text-[28px] font-bold tabular-nums">{n}</dd></div>)}
      </dl>
      <span className={`text-[13px] ${MUTED}`}>{w.t("Sample numbers in this preview.", "Angka contoh di pratinjau ini.")}</span>
    </section>
  );
}

function Routes({ w, c, track }: { w: Words; c: string; track: Track }) {
  const grades: Grade[] = track === "sec1" ? ["SD 6", "SMP 1"] : ["SMP 2", "SMP 3"];
  const [g, setG] = useState<Grade>(grades[0]!);
  const t = {
    again1: [w.t("Apply again for Secondary 1", "Daftar lagi untuk Secondary 1"), w.t(`${c} will be in SMP 1 next year, a grade MOE accepted for 2027. MOE allows another try if the new birth dates still fit.`, `Tahun depan ${c} di SMP 1, kelas yang diterima MOE untuk 2027. MOE mengizinkan mencoba lagi jika batas lahir yang baru masih sesuai.`)],
    again3: [w.t("Apply for Secondary 3", "Daftar untuk Secondary 3"), track === "sec3" ? w.t(`${c} will be in SMP 3 next year, a grade MOE accepted for 2027. MOE allows another try if the new birth dates still fit.`, `Tahun depan ${c} di SMP 3, kelas yang diterima MOE untuk 2027. MOE mengizinkan mencoba lagi jika batas lahir yang baru masih sesuai.`) : w.t("This route is for SMP 2 and SMP 3, so there's time to grow into it. The tests are harder and the scholarship is 4 years.", "Jalur ini untuk SMP 2 dan SMP 3, jadi masih ada waktu. Tesnya lebih sulit dan beasiswanya 4 tahun.")],
    home: [w.t("Stay at home and keep growing", "Tetap di rumah dan terus berkembang"), w.t("The maths and English still count for school, entrance tests and other scholarships. This is a real plan, not a lesser one.", "Matematika dan bahasa Inggrisnya tetap berguna untuk sekolah, tes masuk, dan beasiswa lain. Ini rencana yang sungguhan, bukan pilihan kedua.")],
    aeis: [w.t("Pay for a Singapore school (AEIS)", "Sekolah di Singapura dengan biaya sendiri (AEIS)"), <>{w.t("AEIS is a separate test for a paid place in a government school. Read the costs first. If you accept a place, the scholarship is closed to your child.", "AEIS adalah tes terpisah untuk tempat berbayar di sekolah negeri. Baca biayanya dulu. Jika Anda menerima tempatnya, beasiswa tertutup untuk anak Anda.")} <Out w={w} href={MOE_AEIS}>{w.t("MOE's AEIS page", "Halaman AEIS dari MOE")}</Out></>],
  } as const;
  return (
    <section className="flex flex-col gap-5">
      <Pills label={w.t(`${c}'s grade now`, `Kelas ${c} sekarang`)} opts={grades.map((x) => [x, x])} cur={g} onPick={setG} />
      <Rows rows={nextRoutes(track, g).map((k) => [t[k][0], t[k][1]])} />
      <p className={`m-0 text-[14px] leading-[1.5] ${MUTED}`}>{w.t("MOE hasn't published the 2028 birth dates yet. We'll update this page when it does.", "MOE belum mengumumkan batas lahir 2028. Kami akan memperbarui halaman ini setelah keluar.")}</p>
    </section>
  );
}

export function Outcome({ view: view0, lang, onClose, onBack }: { view: OutcomeView; lang?: Lang; onClose: () => void; onBack: () => void }) {
  useLayoutEffect(() => { familyStore.ensureSample(); }, []);
  const child = useFamily().child;
  const [view, setView] = useState<OutcomeView>(view0);
  return (
    <SeasonFrame title="After the test (family)" sub="Waiting, the result and Plan B. EN / ID." url={`nextscholar.id/parent/after-the-test${view === "waiting" ? "" : `/${view}`}`} lang={lang} pageKey={view} onClose={onClose}
      tag={(w) => w.t("After the test", "Setelah tes")}
      notes={["The parent tells us the result. We never guess it, and we show no odds because MOE publishes no numbers.", "The three 'no' screens have no confetti, ranks, offers or prices.", "Plan B can be opened before the test.", "The gains are sample numbers. They need real progress from the API."]}>
      {(w) => {
        const c = child?.name ?? w.t("your child", "anak Anda"), track = child?.track ?? "sec1";
        const back = <button type="button" className={`${B.link} self-start`} onClick={view === "waiting" || view === view0 ? onBack : () => setView("waiting")}>{view === "waiting" || view === view0 ? w.t("‹ Application", "‹ Pendaftaran") : w.t("‹ Back", "‹ Kembali")}</button>;
        const head = (h: string, lead: string) => <div className="flex flex-col gap-3">{back}<h1 className={H1}>{h}</h1><p className={LEAD}>{lead}</p></div>;
        const planB = <button type="button" className={B.btnG} onClick={() => setView("plan-b")}>{w.t("See Plan B, when you're ready", "Lihat Rencana B, saat Anda siap")}</button>;

        if (view === "waiting") {
          const said: [OutcomeView, string, string][] = [
            ["no-test", w.t("No test invitation", "Tidak ada undangan tes"), w.t("The test weekend has passed", "Akhir pekan tes sudah lewat")],
            ["no-interview", w.t("Not going to the interview", "Tidak lanjut ke wawancara"), w.t("After the tests", "Setelah tes")],
            ["no-award", w.t("No scholarship this time", "Belum mendapat beasiswa kali ini"), w.t("After the interview", "Setelah wawancara")],
            ["award", w.t("A scholarship offer", "Tawaran beasiswa"), w.t("Congratulations", "Selamat")],
          ];
          return (
            <>
              {head(w.t("Waiting is part of it", "Menunggu itu bagian dari prosesnya"), w.t("You can't speed this up, and checking every hour won't help. Here is what's normal.", "Ini tidak bisa dipercepat, dan memeriksa setiap jam tidak membantu. Inilah yang wajar."))}
              <section className="flex flex-col gap-3"><h2 className={H2}>{w.t("What to expect from MOE", "Apa yang akan terjadi")}</h2>
                <Rows rows={[
                  [w.t("After the tests, April", "Setelah tes, April"), w.t("MOE asks for a short questionnaire, the ID and the exam results. Send them quickly, because MOE needs them before the outcome.", "MOE meminta kuesioner singkat, identitas, dan hasil ujian. Kirim segera, karena MOE memerlukannya sebelum hasil keluar.")],
                  [w.t("Interview, May", "Wawancara, Mei"), w.t("Children who did well get an email at least a week before.", "Anak dengan hasil baik mendapat email minimal seminggu sebelumnya.")],
                  [w.t("Awards, June", "Hasil, Juni"), w.t("Emails go out bit by bit. Another family can hear before you do, and that says nothing about your child.", "Email dikirim bertahap. Keluarga lain bisa mendapat kabar lebih dulu, dan itu tidak berarti apa-apa tentang anak Anda.")],
                ]} />
                <p className={`m-0 text-[14px] leading-[1.5] ${MUTED}`}>{w.t("Months are MOE's tentative ones for 2027. Look in your email and its spam folder, and check the status in MOE's portal. Once a day is enough.", "Bulan-bulan ini masih sementara dari MOE untuk 2027. Lihat email dan folder spam, serta status di portal MOE. Sekali sehari cukup.")}</p>
              </section>
              <section className="flex flex-col gap-4 rounded-[24px] bg-[#e6f0ef] p-5 in-[.pv-desk]:p-8"><h2 className={H2}>{w.t(`For ${c}, meanwhile`, `Sementara itu, untuk ${c}`)}</h2>
                <Ticks items={[w.t("A real break first. Deadline reminders are off, and a missed day is fine.", "Istirahat dulu. Pengingat tenggat sudah mati, dan melewatkan satu hari tidak apa-apa."), w.t("Then one light thing a week, like reading a book in English or talking about a news story.", "Lalu satu hal ringan seminggu, seperti membaca buku bahasa Inggris atau membahas sebuah berita."), w.t("If an interview email comes, a little speaking practice each day.", "Jika email wawancara datang, sedikit latihan berbicara setiap hari.")]} /></section>
              <section className="flex flex-col gap-4"><h2 className={H2}>{w.t("Has something arrived?", "Sudah ada kabar?")}</h2>
                <div className="grid grid-cols-1 gap-3 in-[.pv-desk]:grid-cols-2">
                  {said.map(([k, t, s]) => <button key={k} type="button" onClick={() => setView(k)} className={`flex min-h-16 cursor-pointer flex-col items-start justify-center rounded-[16px] border border-[#e4e1d8] bg-white px-5 py-3 text-left text-[#0f3d40] transition-colors hover:border-[#1b7f88] motion-reduce:transition-none ${FOCUS}`}><b className="text-[16px] font-semibold">{t}</b><span className={`text-[14px] ${MUTED}`}>{s}</span></button>)}
                </div>
                <button type="button" className={`${B.link} self-start`} onClick={() => setView("plan-b")}>{w.t("Look at Plan B now", "Lihat Rencana B sekarang")}</button>
              </section>
            </>
          );
        }
        if (view === "plan-b") return (
          <>
            {head(w.t("Plan B is a good plan too", "Rencana B juga rencana yang baik"), w.t(`Worth reading before the test, while everyone is calm. It takes some weight off ${c}'s one day.`, `Baik dibaca sebelum tes, saat semua masih tenang. Ini mengurangi beban ${c} di hari tes.`))}
            <Routes w={w} c={c} track={track} />
          </>
        );
        if (view === "award") return (
          <>
            {head(w.t(`Congratulations, ${c}`, `Selamat, ${c}`), w.t("Enjoy tonight. MOE gives you about one week to decide, and that's enough time to do it calmly.", "Nikmati malam ini. MOE memberi Anda sekitar satu minggu untuk memutuskan, dan itu cukup untuk melakukannya dengan tenang."))}
            <section className="flex flex-col gap-3"><h2 className={H2}>{w.t("Your week", "Minggu Anda")}</h2>
              <Rows rows={[
                [w.t("First, read the offer", "Pertama, baca tawarannya"), w.t("All of it, and note the exact reply date. Email MOE about anything unclear.", "Semuanya, dan catat tanggal jawabannya. Email MOE jika ada yang tidak jelas.")],
                [w.t(`Then, ask ${c}`, `Lalu, tanya ${c}`), w.t("What are you looking forward to? What worries you? Saying no is allowed.", "Apa yang kamu nantikan? Apa yang kamu khawatirkan? Menolak itu boleh.")],
                [w.t("Check the practical side", "Periksa hal praktis"), w.t("Is the passport valid? Can you pay for trips home? What school costs aren't covered?", "Apakah paspor masih berlaku? Bisakah membayar perjalanan pulang? Biaya sekolah apa yang tidak ditanggung?")],
                [w.t("Answer MOE yourself", "Jawab MOE sendiri"), w.t("NextScholar can't do it for you. Don't accept another Singapore school place, or MOE withdraws the offer.", "NextScholar tidak bisa melakukannya untuk Anda. Jangan menerima tempat di sekolah Singapura lain, karena MOE akan membatalkan tawarannya.")],
              ]} /></section>
            <p className={LEAD}>{w.t("Scholars arrive in Singapore in November. MOE emails what to prepare.", "Penerima tiba di Singapura pada November. MOE mengirim email tentang persiapannya.")}</p>
          </>
        );
        const no = {
          "no-test": [w.t("No invitation this time", "Belum ada undangan kali ini"), w.t(`MOE shortlists on school results, activities and more, and doesn't explain each choice. ${c} never got to show what they can do on paper, so this isn't a mark for their work.`, `MOE memilih berdasarkan nilai sekolah, kegiatan, dan lainnya, tanpa menjelaskan setiap pilihan. ${c} belum sempat menunjukkan kemampuannya di tes, jadi ini bukan nilai untuk usahanya.`)],
          "no-interview": [w.t("It stops here this time", "Kali ini sampai di sini"), w.t(`${c} was chosen to sit a hard test in a second language, and did it. That's something to be proud of today.`, `${c} terpilih mengikuti tes yang sulit dalam bahasa kedua, dan menyelesaikannya. Itu patut dibanggakan hari ini.`)],
          "no-award": [w.t("So close, and it hurts", "Sudah sangat dekat, dan rasanya sedih"), w.t(`${c} got all the way to the interview. Being sad about it is fine, and nobody needs a plan today.`, `${c} berhasil sampai ke wawancara. Wajar jika sedih, dan tidak perlu membuat rencana hari ini.`)],
        }[view] as [string, string];
        return (
          <>
            {head(no[0], no[1])}
            {view === "no-test" && <p className="m-0 rounded-[16px] bg-[#f2f0e9] px-5 py-4 text-[15px] leading-[1.55]">{w.t(`Make sure first: look in the spam folder for "Invite to ASEAN Scholarship tests" and check the status in MOE's portal. Still unsure? Write to ${MOE.email} with your application number. The tests are planned for ${dayText(MOE.test1, "en")} and ${dayText(MOE.test2, "en")}.`, `Pastikan dulu: cari "Invite to ASEAN Scholarship tests" di folder spam dan periksa status di portal MOE. Masih ragu? Tulis ke ${MOE.email} dengan nomor pendaftaran Anda. Tes direncanakan ${dayText(MOE.test1, "id")} dan ${dayText(MOE.test2, "id")}.`)}</p>}
            <Gains w={w} c={c} />
            <section className="flex flex-col gap-4"><h2 className={H2}>{w.t("Words that help tonight", "Kata-kata yang membantu malam ini")}</h2>
              <Ticks items={[w.t("\"I'm proud of how you worked.\"", "\"Ayah dan Ibu bangga dengan usahamu.\""), w.t("\"You can be sad. I'm here.\"", "\"Kamu boleh sedih. Kami di sini.\""), w.t("\"We'll talk about what's next another day.\"", "\"Kita bicarakan langkah berikutnya lain hari.\"")]} />
              <p className={`m-0 text-[15px] leading-[1.55] ${MUTED}`}>{w.t("If the sadness stays for weeks, or your child stops eating, sleeping or seeing friends, talk to a doctor or the school counsellor.", "Jika sedihnya berlangsung berminggu-minggu, atau anak berhenti makan, tidur, atau bertemu teman, bicaralah dengan dokter atau guru BK.")}</p></section>
            {planB}
          </>
        );
      }}
    </SeasonFrame>
  );
}
