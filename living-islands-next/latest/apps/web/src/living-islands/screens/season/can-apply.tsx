"use client";

/* "Can my child apply?" and the 2027 dates (phase 43): the public page nextscholar.id/can-apply, EN / ID, no sign-in.
 * Checks MOE's published basic rules only, says so, and keeps nothing the visitor types. */
import { useRef, useState } from "react";

import { DATE_LINE, MOE, dayText } from "../application/application-rules";
import { dateWords } from "../application/application-words";
import type { Lang, Words } from "../parent/parent-data";
import { GRADES, MAILING_LIST, canApply, makeDay, type Grade, type Verdict } from "./season-rules";
import { B, H1, H2, LEAD, MUTED, Out, Pills, Points, Rows, SeasonFrame, Ticks, showResult } from "./season-ui";

const SEL = `${B.input} cursor-pointer`;
const YEARS = Array.from({ length: 11 }, (_, i) => 2018 - i);

function Result({ w, v, onJoin }: { w: Words; v: Verdict; onJoin: () => void }) {
  const again = <button type="button" className={B.btn} onClick={onJoin}>{w.t("Join NextScholar's list", "Gabung daftar NextScholar")}</button>;
  if (v.kind === "yes") {
    const s1 = v.track === "sec1";
    return (
      <>
        <h2 className={H2}>{w.t("Yes, on MOE's basic rules", "Ya, menurut syarat dasar MOE")}</h2>
        <p>{s1 ? w.t("Your child's birth date and grade fit Secondary 1 entry in 2027. The scholarship lasts 6 years.", "Tanggal lahir dan kelas anak Anda sesuai untuk masuk Secondary 1 tahun 2027. Beasiswanya 6 tahun.") : w.t("Your child's birth date and grade fit Secondary 3 entry in 2027. The scholarship lasts 4 years.", "Tanggal lahir dan kelas anak Anda sesuai untuk masuk Secondary 3 tahun 2027. Beasiswanya 4 tahun.")}</p>
        <p>{w.t(`Apply between ${dayText(MOE.opens, "en")} and ${dayText(MOE.closes, "en")} 2027. MOE also looks at school results, English and activities, and decides who sits the test.`, `Daftar antara ${dayText(MOE.opens, "id")} dan ${dayText(MOE.closes, "id")} 2027. MOE juga melihat nilai sekolah, bahasa Inggris, dan kegiatan, lalu menentukan siapa yang ikut tes.`)}</p>
        {again}
      </>
    );
  }
  if (v.kind === "later") return (
    <>
      <h2 className={H2}>{w.t("Not yet, but maybe in a later year", "Belum, tetapi mungkin di tahun berikutnya")}</h2>
      <p>{w.t("The 2027 scholarship is for children in SD 6 and above, born by 1 January 2016. MOE sets new birth dates each year, and the 2028 ones aren't out.", "Beasiswa 2027 untuk anak kelas SD 6 ke atas yang lahir paling lambat 1 Januari 2016. MOE menetapkan batas lahir baru setiap tahun, dan untuk 2028 belum keluar.")}</p>
      {again}
    </>
  );
  const why = {
    nation: w.t("This route is for Indonesian nationals. Citizens of other ASEAN countries apply through their own country's page on MOE's site.", "Jalur ini untuk warga negara Indonesia. Warga negara ASEAN lain mendaftar lewat halaman negaranya di situs MOE."),
    sg: w.t("A child who studies in a Singapore school, or has accepted a place in one, can't apply.", "Anak yang bersekolah di Singapura, atau sudah menerima tempat di sekolah Singapura, tidak bisa mendaftar."),
    old: w.t("The oldest birth date for 2027 is 2 January 2011.", "Tanggal lahir paling tua untuk 2027 adalah 2 Januari 2011."),
    mismatch: w.t("The birth date and the grade don't fit the same route. Secondary 1 is for SD 6 and SMP 1, born 2 January 2013 to 1 January 2016. Secondary 3 is for SMP 2 and 3, born 2 January 2011 to 1 January 2014.", "Tanggal lahir dan kelasnya tidak cocok dengan jalur yang sama. Secondary 1 untuk SD 6 dan SMP 1, lahir 2 Januari 2013 sampai 1 Januari 2016. Secondary 3 untuk SMP 2 dan 3, lahir 2 Januari 2011 sampai 1 Januari 2014."),
  };
  return (
    <>
      <h2 className={H2}>{w.t("Not on MOE's 2027 rules", "Tidak menurut syarat MOE 2027")}</h2>
      {v.why.map((x) => <p key={x}>{why[x]}</p>)}
      <p>{w.t("If your case is unusual, ask MOE: ", "Jika kasus Anda khusus, tanyakan ke MOE: ")}<b className="font-semibold [overflow-wrap:anywhere]">{MOE.email}</b></p>
    </>
  );
}

export function CanApply({ lang, onClose, onJoin }: { lang?: Lang; onClose: () => void; onJoin: () => void }) {
  const [d, setD] = useState(""), [m, setM] = useState(""), [y, setY] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [nat, setNat] = useState<"yes" | "no" | null>(null), [sg, setSg] = useState<"yes" | "no" | null>(null);
  const [tried, setTried] = useState(false);
  const [v, setV] = useState<Verdict | null>(null);
  const out = useRef<HTMLDivElement>(null);
  const born = d && m && y ? makeDay(+y, +m, +d) : null;
  /* an old answer never stays beside changed inputs */
  const edit = <T,>(f: (x: T) => void) => (x: T) => { f(x); setV(null); };
  const check = () => {
    setTried(true);
    if (!born || !grade || !nat || !sg) return;
    setV(canApply({ born, grade, indonesian: nat === "yes", sgSchool: sg === "yes" }));
    requestAnimationFrame(() => showResult(out.current));
  };
  return (
    <SeasonFrame title="Can my child apply? (public page)" sub="For visitors, before sign-up. EN / ID." url="nextscholar.id/can-apply" lang={lang} onClose={onClose}
      tag={(w) => w.t("2027 entry", "Tahun 2027")}
      notes={["Checks only MOE's published basic rules for 2027: nationality, birth date, grade, Singapore school place.", "Nothing the visitor types is stored or sent.", "Dates and birth ranges come from application-rules.ts and need a fresh check each year."]}>
      {(w) => {
        const dw = dateWords(w);
        const months = Array.from({ length: 12 }, (_, i) => dayText(`2027-${String(i + 1).padStart(2, "0")}`, w.lang).split(" ")[0]!);
        const missing = tried && (!born || !grade || !nat || !sg);
        return (
          <>
            <div className="flex flex-col gap-3">
              <h1 className={H1}>{w.t("Can my child apply for the ASEAN Scholarship?", "Bisakah anak saya mendaftar Beasiswa ASEAN?")}</h1>
              <p className={LEAD}>{w.t("Four questions, for the 2027 scholarship. We don't keep your answers.", "Empat pertanyaan, untuk beasiswa 2027. Jawaban Anda tidak kami simpan.")}</p>
            </div>
            <div className="grid grid-cols-1 items-start gap-5 in-[.pv-desk]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] in-[.pv-desk]:gap-8">
              <form className="flex flex-col gap-6 rounded-[24px] border border-[#e4e1d8] bg-white p-5 in-[.pv-desk]:p-7" onSubmit={(e) => { e.preventDefault(); check(); }}>
                <fieldset className="m-0 min-w-0 border-0 p-0">
                  <legend className="mb-2 p-0 text-[16px] font-semibold">{w.t("Your child's birth date", "Tanggal lahir anak Anda")}</legend>
                  <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2">
                    <select className={SEL} aria-label={w.t("Day", "Tanggal")} value={d} onChange={(e) => edit(setD)(e.target.value)}><option value="">{w.t("Day", "Tgl")}</option>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select>
                    <select className={SEL} aria-label={w.t("Month", "Bulan")} value={m} onChange={(e) => edit(setM)(e.target.value)}><option value="">{w.t("Month", "Bulan")}</option>{months.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select>
                    <select className={SEL} aria-label={w.t("Year", "Tahun")} value={y} onChange={(e) => edit(setY)(e.target.value)}><option value="">{w.t("Year", "Tahun")}</option>{YEARS.map((x) => <option key={x}>{x}</option>)}</select>
                  </div>
                  {d && m && y && !born && <p role="alert" className="m-0 mt-2 text-[14px] font-semibold text-[#a3291d]">{w.t("That day doesn't exist. Check the date.", "Tanggal itu tidak ada. Periksa lagi.")}</p>}
                </fieldset>
                <Pills label={w.t("Grade now", "Kelas sekarang")} opts={GRADES.map((g) => [g, g === "other" ? w.t("Another grade", "Kelas lain") : g])} cur={grade} onPick={edit(setGrade)} />
                <Pills label={w.t("Is your child an Indonesian citizen?", "Apakah anak Anda warga negara Indonesia?")} opts={[["yes", w.t("Yes", "Ya")], ["no", w.t("No", "Tidak")]]} cur={nat} onPick={edit(setNat)} />
                <Pills label={w.t("At a Singapore school, or accepted a place in one?", "Bersekolah di Singapura, atau sudah menerima tempat di sana?")} opts={[["yes", w.t("Yes", "Ya")], ["no", w.t("No", "Tidak")]]} cur={sg} onPick={edit(setSg)} />
                {missing && <p role="alert" className={B.err}>{w.t("Answer all four questions first.", "Jawab keempat pertanyaan dulu.")}</p>}
                <button type="submit" className={B.btnWide}>{w.t("Check", "Periksa")}</button>
              </form>
              <div ref={out} tabIndex={-1} role="status" className="flex flex-col gap-4 rounded-[24px] bg-[#e6f0ef] p-5 outline-none in-[.pv-desk]:p-7 [&_p]:m-0 [&_p]:text-[16px] [&_p]:leading-[1.55]">
                {v ? <Result w={w} v={v} onJoin={onJoin} /> : (
                  <>
                    <h2 className={H2}>{w.t("What MOE looks for", "Apa yang dicari MOE")}</h2>
                    <Ticks items={[w.t("Good English", "Bahasa Inggris yang baik"), w.t("School exam results that stay good", "Nilai ujian sekolah yang konsisten baik"), w.t("Regular activities outside class", "Kegiatan rutin di luar kelas")]} />
                    <p>{w.t("MOE doesn't publish a minimum mark, so nobody can promise you a place.", "MOE tidak mengumumkan nilai minimum, jadi tidak ada yang bisa menjanjikan tempat.")}</p>
                  </>
                )}
              </div>
            </div>
            <section className="flex flex-col gap-3">
              <h2 className={H2}>{w.t("Dates for 2027", "Tanggal untuk 2027")}</h2>
              <Rows rows={DATE_LINE.map(({ id }) => [<>{dw[id].when}<span className={`block text-[14px] font-medium ${MUTED}`}>{dw[id].title}</span></>, {
                opens: w.t("The online form opens on MOE's site. Applying is free.", "Formulir online dibuka di situs MOE. Mendaftar gratis."),
                closes: w.t("The last day to submit. A saved draft doesn't count.", "Hari terakhir mengirim. Draf yang hanya tersimpan tidak dihitung."),
                tests: w.t("Maths, English and a General Ability Test, for children MOE has shortlisted. They hear at least a week before.", "Matematika, bahasa Inggris, dan tes kemampuan umum, untuk anak yang terpilih. MOE memberi tahu minimal seminggu sebelumnya."),
                interview: w.t("For children who did well in the tests.", "Untuk anak yang hasil tesnya baik."),
                result: w.t("Awards by email, not to everyone on the same day. Scholars arrive in Singapore in November.", "Hasil lewat email, tidak semua di hari yang sama. Penerima tiba di Singapura pada November."),
              }[id]])} />
              <p className={`m-0 text-[14px] leading-[1.5] ${MUTED}`}>{w.t(`MOE marks all of these as tentative. Checked on ${dayText(MOE.checked, "en")} 2026.`, `Semua masih sementara menurut MOE. Diperiksa ${dayText(MOE.checked, "id")} 2026.`)} <Out w={w} href={MOE.page}>{w.t("See MOE's page", "Lihat halaman MOE")}</Out> · <Out w={w} href={MAILING_LIST}>{w.t("MOE's own mailing list", "Daftar email MOE")}</Out></p>
            </section>
            <section className="grid grid-cols-1 gap-6 in-[.pv-desk]:grid-cols-2 in-[.pv-desk]:gap-10">
              <div className="flex flex-col gap-4"><h2 className={H2}>{w.t("What it pays for", "Apa yang ditanggung")}</h2>
                <Ticks items={[w.t("School fees and the main exam fees", "Biaya sekolah dan ujian utama"), w.t("A yearly allowance and a place in a hostel", "Uang saku tahunan dan asrama"), w.t("A return economy flight and a settling-in allowance", "Tiket pesawat ekonomi pulang pergi dan uang awal"), w.t("Subsidised medical care and accident insurance", "Subsidi kesehatan dan asuransi kecelakaan")]} /></div>
              <div className="flex flex-col gap-4"><h2 className={H2}>{w.t("Talk about it at home first", "Bicarakan dulu di rumah")}</h2>
                <Points items={[w.t("Your child lives in a hostel for the whole scholarship, even with family in Singapore.", "Anak tinggal di asrama selama beasiswa, meskipun ada keluarga di Singapura."), w.t("MOE chooses the school and the hostel.", "MOE yang memilih sekolah dan asrama."), w.t("You pay for trips home in the holidays.", "Anda membayar perjalanan pulang saat liburan."), w.t("If an offer comes, you have about one week to decide.", "Jika ditawari, Anda punya waktu sekitar satu minggu untuk memutuskan.")]} /></div>
            </section>
          </>
        );
      }}
    </SeasonFrame>
  );
}
