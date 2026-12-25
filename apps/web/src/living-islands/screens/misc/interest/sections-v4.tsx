"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): the landing page below the hero, Version 4 (Alvaro's pick of 13 Dec 2026).
 * Design and screenshots: design/landing-below-hero-2026-12-13/. Styles: ./landing-css.ts (scoped under .nx).
 * The hero, the form, the thanks screen and the privacy sheet are unchanged; only the sections between them are new.
 * Order: 2027 timeline and entry picker, the founders block, "Good practice is hard to find", the parts of the test and
 * "Everything on the map", a week and "Short wins that add up", "Free while we're early" and "Not sure yet?",
 * questions, join, footer.
 *
 * Words to keep honest (founders' review, 16 Dec 2026):
 *   - Secondary 3 entry leads; Secondary 1 entry is "coming later"
 *   - essays get instant (AI) essay feedback; no line may say that a person marks them
 *   - interview practice and group Q&A with alumni are "coming later"; the weekly group board comes in January;
 *     no weekly WhatsApp note is promised
 *   - "100 questions in 60 minutes" is what recent candidates told us: MOE doesn't publish the GAT format
 *   - dates come from MOE's page for Indonesia and stay marked tentative until MOE confirms them
 *   - sample numbers say "sample"; no user counts, ratings or made-up quotes
 * PLACEHOLDERS: PH in ./sections.tsx (A108 to A112). Each shows as a dashed chip. The prices under "Free while we're
 * early" are real (prices from 17 Dec 2026) and link to /plans; the private-tutor comparison uses William's figure of about Rp 500.000 an hour.
 * ---------------------------------------------------------------------------------------------- */
import Image from "next/image";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { standingHornbillMarkup } from "../../../art/hornbill-art";
import { PaperScreen, ReportScreen } from "./mockups";
import { LANDING_CSS } from "./landing-css";
import { MOTION_CSS, useLandingMotion } from "./landing-motion";
import { PH, stepItems, type Lang, type T } from "./sections";
import { ThemeSwitch } from "./theme-switch";
import { FREE_LESSON, useFreeLesson } from "./free-lesson";

const MOE_URL = "https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarship/indonesia";

const Chip = ({ v }: { v: string }) => <span className="chip">{v.replace(/^\[|\]$/g, "")}</span>;
/** A real value shows as text, a placeholder ("[YEAR]", "Rp [X]") as a chip. */
const Val = ({ v }: { v: string }) => { const m = v.match(/^(.*?)(\[[^\]]+\])$/); return m ? <>{m[1]}<Chip v={m[2]!} /></> : <>{v}</>; };
const Tick = ({ w = 2.2 }: { w?: number }) => <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Go = () => <i aria-hidden="true"><svg width="14" height="14" viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></i>;
/* The happy hornbill, the same drawing as HornbillPortrait, with its eye in its own group so it can blink (landing-motion.ts). */
const MASCOT_SVG = standingHornbillMarkup(3, "happy").replace(/<path d="[^"]*" stroke="#FBFAF7" stroke-width="5" stroke-linecap="round" fill="none"\/>(?!.*stroke="#FBFAF7" stroke-width="5")/, '<g class="hb-eye">$&</g>');
const Mascot = ({ size, className = "" }: { size: number; className?: string }) => <div className={`mas ${className}`} aria-hidden="true"><div className="nk flex justify-center"><svg viewBox="0 0 200 210" width={size} height={size * 1.05} style={{ overflow: "visible" }} aria-hidden dangerouslySetInnerHTML={{ __html: MASCOT_SVG }} /></div></div>;

/** Tabs with arrow keys, one panel. */
function Tabs({ id, label, tabs, children }: { id: string; label: string; tabs: string[]; children: (i: number) => ReactNode }) {
  const [on, setOn] = useState(0);
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = tabs.length, to = e.key === "ArrowRight" ? (on + 1) % n : e.key === "ArrowLeft" ? (on + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault(); setOn(to);
    e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]")[to]?.focus();
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label={label} onKeyDown={key}>
        {tabs.map((x, i) => <button key={x} type="button" role="tab" id={`${id}-t${i}`} aria-controls={`${id}-p`} aria-selected={i === on} tabIndex={i === on ? 0 : -1} onClick={() => setOn(i)}>{x}</button>)}
      </div>
      <div key={on} role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${on}`}>{children(on)}</div>
    </>
  );
}

/* ---------------- 1. the 2027 dates and the entry picker ---------------- */
function Timeline({ t }: { t: T }) {
  const stops: [string, string][] = [
    [t("4 Jan to 22 Feb", "4 Jan sampai 22 Feb"), t("Applications open", "Pendaftaran dibuka")],
    [t("3 and 4 Apr", "3 dan 4 Apr"), t("Selection test", "Tes seleksi")],
    [t("May", "Mei"), t("Interview, if shortlisted", "Wawancara, jika terpilih")],
    [t("June", "Juni"), t("Awards announced", "Pengumuman penerima")],
    [t("November", "November"), t("Move to Singapore", "Pindah ke Singapura")],
  ];
  /* Secondary 3 first: it is what we prepare for now. Secondary 1 practice comes later. */
  const levels: [string, string, string][] = [
    [t("SMP kelas 8 or 9", "SMP kelas 8 atau 9"), t("2 Jan 2011 to 1 Jan 2014", "2 Jan 2011 sampai 1 Jan 2014"), t("4 years", "4 tahun")],
    [t("SD kelas 6 or SMP kelas 7", "SD kelas 6 atau SMP kelas 7"), t("2 Jan 2013 to 1 Jan 2016", "2 Jan 2013 sampai 1 Jan 2016"), t("6 years", "6 tahun")],
  ];
  const labels = [t("Your child is now in", "Anak Anda sekarang di"), t("Born between", "Lahir antara"), t("The scholarship lasts", "Lama beasiswa")];
  return (
    <section className="tl" aria-labelledby="nx-dates">
      <div className="w">
        <div className="card">
          <span className="sticker">{t("Tentative dates", "Tanggal sementara")}</span>
          <h2 id="nx-dates">{t("The 2027 selection, step by step", "Seleksi 2027, langkah demi langkah")}</h2>
          <p className="src">{t("Dates for Indonesia from the ", "Tanggal untuk Indonesia dari ")}<a href={MOE_URL} target="_blank" rel="noreferrer">{t("MOE page", "halaman MOE")}</a>.</p>
          <ol className="stops">
            {stops.map(([when, what], i) => <li key={when} className={`stop${i === 0 ? " key" : ""}`}><span className="when">{when}</span><span className="what">{what}</span></li>)}
          </ol>
        </div>
        <div className="card choose">
          <h3>{t("Which entry is your child aiming for?", "Anak Anda ingin masuk jenjang mana?")}</h3>
          <Tabs id="nx-lvl" label={t("Entry level", "Jenjang masuk")} tabs={["Secondary 3", t("Secondary 1 · coming later", "Secondary 1 · menyusul")]}>
            {(i) => <>
              <div className="facts3">{levels[i]!.map((v, k) => <div key={labels[k]} className="fact3"><small>{labels[k]}</small><b>{v}</b></div>)}</div>
              <p className="note">{i === 0
                ? t("This is the entry we prepare for now.", "Jalur inilah yang kami siapkan sekarang.")
                : t("Practice for Secondary 1 entry is coming later.", "Latihan untuk jalur Secondary 1 menyusul.")}</p>
            </>}
          </Tabs>
          <p className="note">{t("From the MOE page for Indonesia, updated 18 Nov 2026. Tentative until MOE confirms.", "Dari halaman MOE untuk Indonesia, diperbarui 18 Nov 2026. Masih sementara sampai MOE memastikannya.")}</p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 2. why it is hard ---------------- */
function Why({ t }: { t: T }) {
  const stats: [string, string, string][] = [
    ["100", t("questions in 60 minutes", "soal dalam 60 menit"), t("The GAT pace, as recent candidates told us (MOE doesn't publish the format). Picture patterns with a missing piece, which school doesn't teach.", "Kecepatan GAT, menurut cerita peserta baru-baru ini (MOE tidak menerbitkan formatnya). Pola gambar dengan bagian yang hilang, yang tidak diajarkan di sekolah.")],
    ["4", t("parts in one test", "bagian dalam satu seleksi"), t("Maths, English, the GAT and an interview. Each needs its own kind of practice.", "Matematika, bahasa Inggris, GAT, dan wawancara. Masing-masing perlu latihan yang berbeda.")],
    ["2", t("ways in", "jalur masuk"), t("Sec 3, if your child is now in SMP kelas 8 or 9: that's what we prepare for now. Sec 1, if now in SD kelas 6 or SMP kelas 7: coming later.", "Sec 3, jika anak Anda sekarang di SMP kelas 8 atau 9: inilah yang kami siapkan sekarang. Sec 1, jika sekarang di SD kelas 6 atau SMP kelas 7: menyusul.")],
  ];
  return (
    <section className="ink" aria-labelledby="nx-why">
      <div className="w why">
        <div>
          <h2 id="nx-why">{t("Good practice is hard to find", "Latihan yang bagus sulit ditemukan")}</h2>
          <p className="lede">{t("Very little practice looks like the real test, and good tutors are expensive and mostly in big cities. We want your child to walk in knowing what to expect.", "Sedikit sekali latihan yang mirip tes aslinya, dan guru les yang bagus mahal serta kebanyakan ada di kota besar. Kami ingin anak Anda masuk ruang tes dan sudah tahu apa yang akan dihadapi.")}</p>
        </div>
        <div className="stack3">
          {stats.map(([n, h, p], i) => <div key={n} className={`card on-ink stat tilt-${"abc"[i]}`}><span className="n">{n}</span><div><h3>{h}</h3><p>{p}</p></div></div>)}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 3. the four parts, and everything on the map ---------------- */
function Parts({ t }: { t: T }) {
  const maths = ["Numbers", "Ratio", "Percentage", "Rate and speed", "Algebra", "Graphs", "Equations", "Angles", "Mensuration", "Data", "Map scales", "Algebra 2", "Quadratics", "Simultaneous equations", "Similarity", "Pythagoras", "Volume", "Statistics"];
  const english = ["Vocabulary", "Sentences", "Banked cloze", "Open cloze", "Reading", "Prompt to plan", "Paragraphs", "Essay language", "Forms and performance"];
  const chips = [maths, english,
    [t("Picture grids with a missing piece", "Kotak gambar dengan bagian yang hilang"), t("Timed sets", "Set soal berwaktu"), t("Full mocks in the format recent candidates describe", "Simulasi penuh sesuai format yang diceritakan peserta baru-baru ini")],
    [t("Interview practice with former scholars: coming later", "Latihan wawancara dengan alumni: menyusul")]];
  const names = [t("Maths", "Matematika"), t("English", "Bahasa Inggris"), "GAT", t("Interview", "Wawancara")];
  return (
    <section className="sea" aria-labelledby="nx-parts">
      <div className="w">
        <div className="parts-head">
          <h2 id="nx-parts">{t("We prepare the parts of the test", "Kami menyiapkan bagian-bagian seleksi")}</h2>
          <p className="lede">{t("Maths, English and the GAT now, written and checked by people who sat the test. Interview practice comes later.", "Matematika, bahasa Inggris, dan GAT sudah tersedia, ditulis dan diperiksa oleh orang yang pernah mengikuti tesnya. Latihan wawancara menyusul.")}</p>
        </div>
        <div className="bento">
          <div className="card b-math">
            <span className="sticker l">{t("Marked like the exam", "Dinilai seperti ujian")}</span>
            <div><h3>{names[0]}</h3><p>{t("Open questions with working, marked the way examiners mark: method marks and answer marks.", "Soal terbuka dengan langkah pengerjaan, dinilai seperti penguji menilai: nilai cara dan nilai jawaban.")}</p></div>
            <div className="ph"><div className="phone" aria-hidden="true"><div className="nk origin-top-left [transform:scale(var(--s))]"><PaperScreen /></div></div></div>
          </div>
          <div className="card b-eng"><h3>{names[1]}</h3><p>{t("Reading, grammar and writing, with instant essay feedback.", "Membaca, tata bahasa, dan menulis, dengan masukan esai instan.")}</p>
            <div className="frag loop" role="img" aria-label={t("Example essay feedback", "Contoh masukan esai")}>I want to study in Singapore because it is <s>very good</s>.<span className="note">Say what is good. Give one example.</span></div>
          </div>
          <div className="card b-gat"><span className="sticker">{t("Timed", "Berwaktu")}</span><h3>GAT</h3><p>{t("Picture patterns against the clock, so pace becomes normal. Recent candidates told us: 100 questions in 60 minutes.", "Pola gambar dengan batas waktu, agar kecepatannya terasa biasa. Menurut peserta baru-baru ini: 100 soal dalam 60 menit.")}</p>
            <div className="frag gatw loop" role="img" aria-label={t("Example pattern question", "Contoh soal pola")}>
              <span className="gat"><i className="f" /><i className="h" /><i /><i className="h" /><i /><i className="f" /><i /><i className="f" /><i className="q"><span className="qm">?</span><b className="ans" /><span className="ok"><svg width="9" height="9" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span><em className="spk" /><em className="spk" /><em className="spk" /></i></span><span>{t("Question 12 of 100", "Soal 12 dari 100")}</span>
            </div>
          </div>
          <div className="card b-int"><span className="sticker">{t("Coming later", "Menyusul")}</span><h3>{names[3]}</h3><p>{t("Interview practice with former scholars is coming later, so talking about yourself feels normal.", "Latihan wawancara dengan alumni penerima beasiswa akan menyusul, agar bercerita tentang diri sendiri terasa biasa.")}</p>
            <div className="frag">“Tell me about a time you helped someone.”<span className="note" style={{ color: "var(--mute)", fontWeight: 500 }}>{t("Take 10 seconds to think, then answer.", "Pikirkan 10 detik, lalu jawab.")}</span></div>
          </div>
        </div>
        <div className="card cover">
          <h3>{t("Everything on the map", "Semua yang ada di peta")}</h3>
          <Tabs id="nx-map" label={t("Subject", "Mata pelajaran")} tabs={names}>
            {(i) => <div className="chips">{chips[i]!.map((x) => <span key={x}>{x}</span>)}</div>}
          </Tabs>
          <p className="note">{t("Island names from the app. They may change before the early version opens.", "Nama pulau dari aplikasi, dalam bahasa Inggris seperti tesnya. Bisa berubah sebelum versi awal dibuka.")}</p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 4. a normal week, and short wins ---------------- */
function WeekAndWins({ t, lang }: { t: T; lang: Lang }) {
  const days: [string, string, string, string][] = [
    [t("Mon", "Sen"), t("Maths lesson", "Pelajaran matematika"), t("One island topic, with worked examples.", "Satu topik pulau, dengan contoh pengerjaan."), t("20 min", "20 mnt")],
    [t("Tue", "Sel"), t("Review", "Ulang"), t("Missed questions come back.", "Soal yang salah muncul lagi."), t("15 min", "15 mnt")],
    [t("Wed", "Rab"), t("English", "Bahasa Inggris"), t("Reading and grammar practice.", "Latihan membaca dan tata bahasa."), t("20 min", "20 mnt")],
    [t("Thu", "Kam"), t("GAT set", "Set GAT"), t("Timed picture pattern puzzles.", "Teka-teki pola gambar berwaktu."), t("15 min", "15 mnt")],
    [t("Sat", "Sab"), t("Paper section", "Bagian soal latihan"), t("One section of a practice paper, marked.", "Satu bagian dari soal latihan, lengkap dengan nilainya."), t("40 min", "40 mnt")],
    [t("Sun", "Min"), t("Rest", "Istirahat"), t("A day off. Missed questions wait for Monday.", "Hari libur. Soal yang salah menunggu hari Senin."), t("0 min", "0 mnt")],
  ];
  const letters = lang === "id" ? "SSRKJSM" : "MTWTFSS";
  const board: [string, number][] = [["A", 3], ["R", 2], ["S", 1]];
  return (
    <section className="cream" aria-labelledby="nx-week">
      <div className="w week">
        <div>
          <h2 id="nx-week">{t("Short sessions, most days", "Sesi singkat, hampir setiap hari")}</h2>
          <p className="lede">{t("The plan fits around school and works back from the test date. You set up the account, your child practises, and you can see how it's going.", "Rencana belajar menyesuaikan jadwal sekolah dan dihitung mundur dari tanggal tes. Anda membuat akun, anak Anda berlatih, dan Anda bisa melihat perkembangannya.")}</p>
          <div className="wk-visual">
            <div className="phone" aria-hidden="true"><div className="nk origin-top-left [transform:scale(var(--s))]"><ReportScreen lang={lang} /></div></div>
          </div>
        </div>
        <div className="card tt">
          <span className="sticker">{t("An example week", "Contoh satu minggu")}</span>
          <ol className="days" aria-label={t("An example week", "Contoh satu minggu")}>
            {days.map(([d, h, s, m]) => <li key={d}><span className="d">{d}</span><div><b>{h}</b><span className="s">{s}</span></div><span className="t">{m}</span></li>)}
          </ol>
        </div>
        <div className="habit" style={{ gridColumn: "1 / -1" }}>
          <div className="habit-head"><h2>{t("Short wins that add up", "Kemajuan kecil yang terus bertambah")}</h2><p className="lede">{t("A streak and a word chest keep practice light, and a weekly group board joins them in January. Sample data.", "Hari beruntun dan peti kata membuat latihan terasa ringan, dan papan grup mingguan menyusul pada bulan Januari. Data contoh.")}</p></div>
          <div className="tiles" role="group" tabIndex={0} aria-label={t("Short wins that add up", "Kemajuan kecil yang terus bertambah")}>
            <div className="card tile t1"><span className="sticker">{t("Streak", "Beruntun")}</span><h3>{t("12 days in a row", "12 hari berturut-turut")}</h3><p>{t("One short session keeps it going.", "Satu sesi singkat sudah cukup untuk melanjutkannya.")}</p>
              <div className="week7" aria-hidden="true">{[...letters].map((x, i) => <i key={i} className={i < 6 ? "on" : undefined}>{x}</i>)}</div></div>
            <div className="card tile t2"><span className="sticker">{t("Word chest", "Peti kata")}</span><h3>{t("8 words ready", "8 kata siap")}</h3><p>{t("Words your child missed come back to review.", "Kata yang salah muncul lagi untuk diulang.")}</p>
              <div className="words" aria-hidden="true">{["reluctant", "thrive", "diverse", "commit", "rely"].map((x) => <span key={x}>{x}</span>)}</div></div>
            <div className="card tile t3"><span className="sticker">{t("Group · coming in January", "Grup · hadir Januari")}</span><h3>{t("2 of 4 this week", "2 dari 4 minggu ini")}</h3><p>{t("A small group board, with preset cheers only. Coming in January.", "Papan grup kecil, hanya dengan pesan semangat yang sudah disediakan. Hadir bulan Januari.")}</p>
              <div className="board" aria-hidden="true">{board.map(([n, v]) => <div key={n}><em>{n}</em><span className="bar"><b style={{ width: `${v * 25}%` }} /></span>{v}</div>)}</div></div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 5. the founders ----------------
 * Rebuilt 21 Dec 2026 (Alvaro: William's founders block was too long, looked unlike the other sections and read as AI).
 * Now: one heading, two sentences, one promise line, two compact cards in the same card + sticker style as the rest.
 * Facts only from William's founders-content.ts (commit a4976314) and the vault. The long letter and the empty photo
 * journal are dropped; both stay in William's founders-content.ts if they come back. Old version: _archive/founders-2026-12-21-before/.
 * Alvaro, 21 Dec: both founders are at NUS on the ASEAN Undergraduate Merit Scholarship, so the cards, hero, FAQ,
 * footer and privacy note say "ASEAN scholars at NUS" (Alvaro came in 2022 on a school scholarship). OPEN: Alvaro's photo. */
type FounderCard = { name: string; first: string; badge: [string, string]; role: [string, string]; path: [string, string]; photo: string; links: [string, string][] };
const FOUNDERS: FounderCard[] = [
  {
    name: "William Sugiharto", first: "W", photo: "/founders/william.webp",
    badge: ["ASEAN scholar at NUS", "Penerima beasiswa ASEAN di NUS"],
    role: ["Co-founder, content and tech", "Pendiri, konten dan teknologi"],
    path: ["Came to Singapore in 2022 on the ASEAN Scholarship, from SMPK Penabur Serang to Ngee Ann Secondary, then Anglo-Chinese Junior College. Now studying Computer Science and Maths at NUS on the ASEAN Undergraduate Merit Scholarship.",
      "Ke Singapura pada 2022 dengan Beasiswa ASEAN, dari SMPK Penabur Serang ke Ngee Ann Secondary, lalu Anglo-Chinese Junior College. Sekarang kuliah Ilmu Komputer dan Matematika di NUS dengan ASEAN Undergraduate Merit Scholarship."],
    links: [["LinkedIn", "https://www.linkedin.com/in/william-sugiharto-33079b284/"], ["Instagram", "https://www.instagram.com/willedward13/"]],
  },
  {
    name: "Alvaro Wijaya", first: "A", photo: "",
    badge: ["ASEAN scholar at NUS", "Penerima beasiswa ASEAN di NUS"],
    role: ["Co-founder, product and design", "Pendiri, produk dan desain"],
    path: ["Came to Singapore in 2022 on a school scholarship, from Surabaya to ACS (Independent) for the Integrated Programme and the IB Diploma. Now studying Business at NUS on the ASEAN Undergraduate Merit Scholarship.",
      "Ke Singapura pada 2022 dengan beasiswa sekolah, dari Surabaya ke ACS (Independent) untuk Integrated Programme dan IB Diploma. Sekarang kuliah Administrasi Bisnis di NUS dengan ASEAN Undergraduate Merit Scholarship."],
    links: [["LinkedIn", "https://www.linkedin.com/in/alvarovw/"], ["Instagram", "https://www.instagram.com/alvarovince.w/"]],
  },
];
function Founders({ t }: { t: T }) {
  return (
    <section className="ink" aria-labelledby="nx-team">
      <div className="w fnd">
        <div>
          <h2 id="nx-team">{t("We left Indonesia for school in Singapore in 2022", "Kami merantau ke Singapura untuk sekolah pada 2022")}</h2>
          <p className="lede">{t("William grew up in Serang and Alvaro in Surabaya. A few years ago we were the ones sitting these tests and guessing what they would ask, so NextScholar is the practice we wish someone had handed us back then.", "William besar di Serang, Alvaro di Surabaya. Beberapa tahun lalu kami yang ikut tes ini sambil menebak-nebak soalnya, jadi NextScholar adalah latihan yang dulu kami harap ada.")}</p>
          <p className="promise">{t("We can't promise a scholarship, since nobody honestly can, but we can make sure your child walks into the test prepared.", "Kami tidak bisa menjanjikan beasiswa, karena tidak ada yang bisa menjanjikannya dengan jujur, tapi kami bisa memastikan anak Anda masuk ruang tes dengan siap.")}</p>
        </div>
        <ul className="fcards">
          {FOUNDERS.map((f) => (
            <li key={f.name} className="card on-ink fcard">
              <span className="sticker">{t(...f.badge)}</span>
              <span className="av" aria-hidden="true">{f.photo ? <Image unoptimized src={f.photo} alt="" width={64} height={64} loading="lazy" /> : f.first}</span>
              <div><h3>{f.name}</h3><span className="role">{t(...f.role)}</span></div>
              <p className="path">{t(...f.path)}</p>
              <p className="links">{f.links.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noopener noreferrer">{label}<span className="vh"> {f.name}</span></a>)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- 6. free while we're early ---------------- */
function Early({ t, lang, onJoin, onCheck }: { t: T; lang: Lang; onJoin: () => void; onCheck: () => void }) {
  const free = useFreeLesson();
  const items = [t("Maths, English and GAT for Secondary 3 entry", "Matematika, bahasa Inggris, dan GAT untuk masuk Secondary 3"), t("Practice papers and timed mocks", "Latihan soal dan tes simulasi dengan batas waktu"), t("Instant essay feedback", "Masukan esai instan"), t("Missed questions come back after 1, 3, 7, 16 and 35 days", "Soal yang salah diulang lagi setelah 1, 3, 7, 16, dan 35 hari")];
  return (
    <section className="cream" aria-labelledby="nx-early">
      <div className="w early">
        <div>
          <h2 id="nx-early">{t("Free while we're early", "Gratis selama versi awal")}</h2>
          <p className="lede">{t("We'll show you the price before anything is charged. No card needed to join.", "Kami akan menunjukkan harganya sebelum ada biaya apa pun. Tidak perlu kartu untuk mendaftar.")}</p>
          <ol className="steps">{stepItems(t, lang, free).map(([h, p], i) => <li key={i}><span className="k">{i + 1}</span><div><b>{h}</b><span className="nk-p">{p}</span></div></li>)}</ol>
        </div>
        <div className="card price">
          <span className="sticker">{t("Early version", "Versi awal")}</span>
          <div className="amt">{t("Free", "Gratis")}</div>
          <p className="soft" style={{ marginTop: 8 }}>{t("during the early version", "selama versi awal")}</p>
          <ul>{items.map((x) => <li key={x}><Tick />{x}</li>)}</ul>
          <button type="button" className="btn" onClick={onJoin}>{t("Join the list", "Daftar sekarang")} <Go /></button>
          <p className="after">{t("After the early version, there is a free plan, and the full course costs Rp 299.000 a month, or Rp 996.000 paid once until the April test. With the AI tutor: Rp 549.000 a month, or Rp 1.900.000 once. For comparison, one hour with a private tutor costs about Rp 500.000. ", "Setelah versi awal, ada paket gratis, dan kursus lengkap seharga Rp 299.000 per bulan, atau Rp 996.000 sekali bayar sampai tes April. Dengan tutor AI: Rp 549.000 per bulan, atau Rp 1.900.000 sekali bayar. Sebagai perbandingan, satu jam les privat sekitar Rp 500.000. ")}<a className="tlink" style={{ marginTop: 0 }} href={`/plans${lang === "id" ? "?lang=id" : ""}`}>{t("See the plans", "Lihat paketnya")}</a></p>
        </div>
      </div>
      <div className="w">
        <div className="card notsure">
          <Mascot size={84} />
          <div><h3>{t("Not sure yet?", "Masih ragu?")}</h3><p>{free ? t(FREE_LESSON.notSure.en, FREE_LESSON.notSure.id) : t("Try 15 minutes of maths. 12 questions, no account, and you see how your child does.", "Coba matematika 15 menit. 12 soal, tanpa akun, dan Anda langsung melihat hasil anak Anda.")}</p></div>
          <button type="button" className="btn" onClick={onCheck}>{free ? t(FREE_LESSON.button.en, FREE_LESSON.button.id) : t("Try the free maths check", "Coba cek matematika gratis")} <Go /></button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- 7. questions ---------------- */
function Questions({ t, onPrivacy, onWhatsApp }: { t: T; onPrivacy: () => void; onWhatsApp: () => void }) {
  const qs: [string, ReactNode][] = [
    [t("What is the ASEAN Scholarship?", "Apa itu Beasiswa ASEAN?"), t("A scholarship from Singapore's Ministry of Education for students from ASEAN countries to study at a Singapore secondary school, usually entering Sec 1 or Sec 3. It covers school fees, boarding and an allowance.", "Beasiswa dari Kementerian Pendidikan Singapura untuk siswa dari negara ASEAN agar bersekolah di sekolah menengah Singapura, biasanya masuk Sec 1 atau Sec 3. Beasiswa ini menanggung biaya sekolah, asrama, dan uang saku.")],
    [t("Is it safe for my child?", "Apakah aman untuk anak saya?"), <>{t("Yes. You create the account, there's no chat with strangers, and we never sell data. Read the ", "Ya. Anda yang membuat akun, tidak ada obrolan dengan orang asing, dan kami tidak pernah menjual data. Baca ")}<button type="button" className="tlink linkbtn inline" onClick={onPrivacy}>{t("privacy notice", "pemberitahuan privasi")}</button>.</>],
    [t("How much time does it take each week?", "Berapa lama waktu belajarnya per minggu?"), t("Short sessions on most days are enough. The study plan fits around school and works back from the test date.", "Sesi singkat hampir setiap hari sudah cukup. Rencana belajar menyesuaikan jadwal sekolah dan dihitung mundur dari tanggal tes.")],
    [t("Is it in Bahasa Indonesia?", "Apakah dalam Bahasa Indonesia?"), t("Messages and parent pages are in Bahasa Indonesia and English. Lessons are in English, like the test.", "Pesan dan halaman orang tua dalam Bahasa Indonesia dan Inggris. Pelajaran dalam bahasa Inggris, seperti tesnya.")],
    [t("What is the GAT?", "Apa itu GAT?"), t("The General Ability Test. Recent candidates describe 100 questions in 60 minutes, mostly picture grids where you work out the missing piece. It isn't taught at school, so practice helps. MOE doesn't publish the format. Our GAT questions are our own, written to match the style.", "General Ability Test. Menurut peserta baru-baru ini, ada 100 soal dalam 60 menit, sebagian besar berupa kotak pola gambar yang bagian hilangnya harus ditemukan. Tidak diajarkan di sekolah, jadi latihan sangat membantu. MOE tidak menerbitkan formatnya. Soal GAT kami buatan sendiri, mengikuti gayanya.")],
    [t("Can you promise my child gets the scholarship?", "Apakah anak saya pasti lolos?"), t("No one honestly can. We help your child practise well and show you where they stand.", "Tidak ada yang bisa menjanjikannya dengan jujur. Kami membantu anak Anda berlatih dengan baik dan menunjukkan posisinya.")],
    [t("Are you part of MOE Singapore?", "Apakah NextScholar bagian dari MOE Singapura?"), t("No. We're two ASEAN scholars at NUS running our own practice platform, not part of or endorsed by MOE or the ASEAN Scholarship.", "Bukan. Kami dua penerima beasiswa ASEAN di NUS yang menjalankan platform latihan sendiri. NextScholar tidak berafiliasi dengan dan tidak didukung oleh Kementerian Pendidikan Singapura atau Beasiswa ASEAN.")],
  ];
  return (
    <section className="sea" aria-labelledby="nx-faq">
      <div className="w faq">
        <div>
          <h2 id="nx-faq">{t("Questions parents ask", "Pertanyaan yang sering ditanyakan")}</h2>
          <div className="card ask"><Mascot size={78} /><b>{t("Still have a question?", "Masih punya pertanyaan?")}</b><p>{t("Ask a former scholar on WhatsApp. A real person answers, usually within a day.", "Tanya alumni lewat WhatsApp. Dijawab orang sungguhan, biasanya dalam sehari.")}</p><button type="button" className="btn" onClick={onWhatsApp}>{t("Chat on WhatsApp", "Chat di WhatsApp")}</button></div>
        </div>
        <div>
          {qs.map(([q, a]) => (
            <details key={q}>
              <summary>{q}<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="#f2a93b" stroke="#0f3d40" strokeWidth="2" /><path d="M11 6.5v9M6.5 11h9" stroke="#0f3d40" strokeWidth="2" strokeLinecap="round" /></svg></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 8. join: the page's real form sits in the card ---------------- */
function Join({ t, form }: { t: T; form: ReactNode }) {
  const ticks = [t("A WhatsApp alert the day MOE opens 2027 applications", "Pengingat WhatsApp di hari MOE membuka pendaftaran 2027"), t("A one-page checklist of what to prepare", "Daftar periksa satu halaman tentang apa yang perlu disiapkan"), t("A place in the early version, if you tick the box", "Tempat di versi awal, jika Anda mencentang kotaknya")];
  return (
    <section className="ink" aria-labelledby="nx-join">
      <div className="w final">
        <div>
          <h2 id="nx-join">{t("Be first to know when applications open", "Jadi yang pertama tahu saat pendaftaran dibuka")}</h2>
          <ul className="ticks">{ticks.map((x) => <li key={x}><Tick w={2.4} />{x}</li>)}</ul>
        </div>
        <div className="card on-ink formcard"><Mascot size={64} className="disc" /><div className="nk">{form}</div></div>
      </div>
    </section>
  );
}

/** Everything between the hero and the footer. Goes inside the page's main landmark. */
export function BelowHero({ t, lang, form, onJoin, onCheck, onPrivacy, onWhatsApp }: {
  t: T; lang: Lang; form: ReactNode; onJoin: () => void; onCheck: () => void; onPrivacy: () => void; onWhatsApp: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLandingMotion(box);
  return (
    <div className="nx" ref={box}>
      <style>{LANDING_CSS + MOTION_CSS}</style>
      <Timeline t={t} />
      <Founders t={t} />
      <Why t={t} />
      <Parts t={t} />
      <WeekAndWins t={t} lang={lang} />
      <Early t={t} lang={lang} onJoin={onJoin} onCheck={onCheck} />
      <Questions t={t} onPrivacy={onPrivacy} onWhatsApp={onWhatsApp} />
      <Join t={t} form={form} />
    </div>
  );
}

export function FooterV4({ t, lang = "en", onPrivacy, onSignIn, onCheck }: { t: T; lang?: Lang; onPrivacy: () => void; onSignIn: () => void; onCheck: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLandingMotion(box);
  const free = useFreeLesson();
  const links: [string, () => void][] = [[free ? t(FREE_LESSON.footer.en, FREE_LESSON.footer.id) : t("Free maths check", "Cek matematika gratis"), onCheck], [t("Sign in", "Masuk"), onSignIn], [t("Privacy notice", "Pemberitahuan privasi"), onPrivacy]];
  return (
    <div className="nx" ref={box}>
      <footer>
        <div className="w">
          <div><span className="logo"><b>Next</b>Scholar</span><p style={{ fontSize: 15, maxWidth: "40ch" }}>{t("Practice for the ASEAN Scholarship, made by ASEAN scholars at NUS, for families in Indonesia.", "Latihan Beasiswa ASEAN, dibuat oleh penerima beasiswa ASEAN di NUS, untuk keluarga di Indonesia.")}</p><ThemeSwitch t={t} /></div>
          <nav aria-label={t("Footer", "Kaki halaman")}><h4>NextScholar</h4><ul>{links.map(([l, go]) => <li key={l}><button type="button" className="flink" onClick={go}>{l}</button></li>)}
            <li><a className="flink" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={`/reading-at-home${lang === "id" ? "?lang=id" : ""}`}>{t("Reading at home: a guide for parents", "Membaca di rumah: panduan untuk orang tua")}</a></li></ul></nav>
          <div><h4>{t("Contact", "Kontak")}</h4><ul><li>WhatsApp <Val v={PH.wa} /></li><li>Email nextscholar1@gmail.com</li><li>Instagram <Val v={PH.handle} /></li></ul></div>
          <div className="legal"><span>© 2026 NextScholar</span><span>{t("Not part of, or endorsed by, Singapore's Ministry of Education or the ASEAN Scholarship.", "Tidak berafiliasi dengan dan tidak didukung oleh Kementerian Pendidikan Singapura atau Beasiswa ASEAN.")}</span></div>
        </div>
        <div className="big" aria-hidden="true">NextScholar</div>
      </footer>
    </div>
  );
}
