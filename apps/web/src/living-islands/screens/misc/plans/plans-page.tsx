"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): the public plans page at /plans. Ported from the approved artboard
 * (plans/project/Main.dc.html), with its final FAQ answers. English and Bahasa Indonesia, like the landing page.
 * Prices and what each plan includes are William's decisions of 16 Dec 2026. Paid buttons open /pay with the plan
 * picked (?plan=practice|practice_tutor&length=monthly|until_test); "Start free" goes to the sign-up list (/join).
 * No beta plan here. No card payment and no automatic renewal: every plan is paid once by QRIS.
 * ---------------------------------------------------------------------------------------------- */
import { useState, type ReactNode } from "react";

import { PLANS_CSS } from "./plans-css";

export type Lang = "en" | "id";
type Length = "monthly" | "until_test";
type T = (en: string, id: string) => string;

export const PRICES = {
  practice: { monthly: 299_000, until_test: 996_000, perMonth: 249_000 },
  practice_tutor: { monthly: 549_000, until_test: 1_900_000, perMonth: 475_000 },
} as const;

/** "Rp 250.000". */
export const rp = (amount: number) => `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(amount)}`;

export function payHref(tier: "practice" | "practice_tutor", length: Length): string {
  return `/pay?plan=${tier}&length=${length}`;
}

const Tick = ({ color = "#176f77" }: { color?: string }) => (
  <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Later = ({ color = "#6b7c7d" }: { color?: string }) => (
  <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke={color} strokeWidth="1.8" strokeDasharray="3 2.5" /></svg>
);

function Items({ items, dark }: { items: (string | [string, string])[]; dark?: boolean }) {
  return (
    <ul>
      {items.map((item) => typeof item === "string"
        ? <li key={item}><Tick color={dark ? "#f2a93b" : undefined} /><span>{item}</span></li>
        : <li key={item[0]}><Later color={dark ? "#9fc3c0" : undefined} /><span>{item[0]} <span className="later">{item[1]}</span></span></li>)}
    </ul>
  );
}

function Cards({ t, length, lang }: { t: T; length: Length; lang: Lang }) {
  const bundle = length === "until_test";
  const later = t("coming later", "menyusul");
  const qna = t("Group Q&A with alumni", "Tanya jawab grup dengan alumni");
  const note = (total: number) => bundle
    ? t(`${rp(total)} paid once, covers you until the April test`, `${rp(total)} sekali bayar, berlaku sampai tes April`)
    : t("Paid each month by QRIS", "Dibayar setiap bulan dengan QRIS");
  const perMonth = t("/ month", "/ bulan");
  return (
    <section className="pad" style={{ paddingTop: 24 }} aria-label={t("Plans", "Paket")}>
      <div className="w cards">
        <article className="plan" aria-labelledby="np-free">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 id="np-free" className="serif">{t("Free", "Gratis")}</h2>
            <p className="lead">{t("See where your child stands and try the first lessons.", "Lihat posisi anak Anda dan coba pelajaran pertamanya.")}</p>
          </div>
          <div className="price">
            <div className="amt"><span className="n serif">Rp 0</span></div>
            <span className="note">{t("Free, for as long as you like", "Gratis, selama yang Anda mau")}</span>
          </div>
          <a className="cta line" href={`/join?source=plans${lang === "id" ? "&lang=id" : ""}`}>{t("Start free", "Mulai gratis")}</a>
          <div className="list">
            <Items items={[
              t("Readiness check and report", "Cek kesiapan beserta laporannya"),
              t("The first lesson of every unit, with its practice", "Pelajaran pertama di setiap unit, beserta latihannya"),
              t("Hints on every question", "Petunjuk di setiap soal"),
              t("5 worked solutions a week", "5 pembahasan soal per minggu"),
            ]} />
          </div>
        </article>

        <article className="plan" aria-labelledby="np-practice">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 id="np-practice" className="serif">Practice</h2>
            <p className="lead">{t("The full course: every lesson, mock and GAT test.", "Kursus lengkap: semua pelajaran, tes simulasi, dan tes GAT.")}</p>
          </div>
          <div className="price">
            <div className="amt"><span className="n serif" data-testid="price-practice">{rp(bundle ? PRICES.practice.perMonth : PRICES.practice.monthly)}</span><span className="unit">{perMonth}</span></div>
            <span className="note">{note(PRICES.practice.until_test)}</span>
          </div>
          <a className="cta teal" href={payHref("practice", length)}>{t("Choose Practice", "Pilih Practice")}</a>
          <div className="list">
            <span className="plus">{t("Everything in Free, plus", "Semua yang ada di paket Gratis, ditambah")}</span>
            <Items items={[
              t("All maths lessons and practice", "Semua pelajaran dan latihan matematika"),
              t("English practice", "Latihan bahasa Inggris"),
              t("Unlimited worked solutions", "Pembahasan soal tanpa batas"),
              t("Checkpoints and full mock tests", "Checkpoint dan tes simulasi lengkap"),
              t("GAT full practice test and short tests", "Tes latihan GAT lengkap dan tes singkat"),
              t("Full study planner to test day", "Rencana belajar lengkap sampai hari tes"),
              [qna, later],
            ]} />
          </div>
        </article>

        <article className="plan dark" aria-labelledby="np-tutor">
          <span className="flag">{t("Includes AI tutor", "Termasuk tutor AI")}</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 id="np-tutor" className="serif">Practice + AI Tutor</h2>
            <p className="lead">{t("Everything in Practice, with help the moment your child is stuck.", "Semua yang ada di Practice, dengan bantuan begitu anak Anda kesulitan.")}</p>
          </div>
          <div className="price">
            <div className="amt"><span className="n serif" data-testid="price-tutor">{rp(bundle ? PRICES.practice_tutor.perMonth : PRICES.practice_tutor.monthly)}</span><span className="unit">{perMonth}</span></div>
            <span className="note">{note(PRICES.practice_tutor.until_test)}</span>
          </div>
          <a className="cta gold" href={payHref("practice_tutor", length)}>{t("Choose Practice + AI Tutor", "Pilih Practice + AI Tutor")}</a>
          <div className="list">
            <span className="plus">{t("Everything in Practice, plus", "Semua yang ada di Practice, ditambah")}</span>
            <Items dark items={[
              t("AI tutor on every question, up to 50 messages a day", "Tutor AI di setiap soal, hingga 50 pesan per hari"),
              t("“Ask about this lesson” chat beside the notes", "Chat “Tanya soal pelajaran ini” di samping materi"),
              t("Instant feedback on 15 essays a month", "Masukan instan untuk 15 esai per bulan"),
              [qna, later],
            ]} />
          </div>
        </article>
      </div>
    </section>
  );
}

function Compare({ t }: { t: T }) {
  const yes = <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label={t("Included", "Termasuk")}><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#176f77" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  const no = <span className="no" aria-label={t("Not included", "Tidak termasuk")}>&mdash;</span>;
  const all = t("All", "Semua"), unlimited = t("Unlimited", "Tanpa batas"), full = t("Full", "Lengkap"), later = t("Coming later", "Menyusul"), free = t("Free", "Gratis");
  const rows: [string, ReactNode, ReactNode, ReactNode][] = [
    [t("Readiness check and report", "Cek kesiapan dan laporannya"), yes, yes, yes],
    [t("Maths lessons", "Pelajaran matematika"), t("First of each unit", "Pertama di tiap unit"), all, all],
    [t("Worked solutions", "Pembahasan soal"), t("5 a week", "5 per minggu"), unlimited, unlimited],
    [t("Hints", "Petunjuk"), yes, yes, yes],
    [t("English practice", "Latihan bahasa Inggris"), no, yes, yes],
    [t("Checkpoints and mock tests", "Checkpoint dan tes simulasi"), no, yes, yes],
    [t("GAT practice tests", "Tes latihan GAT"), no, yes, yes],
    [t("Study planner", "Rencana belajar"), t("First week", "Minggu pertama"), full, full],
    [t("AI tutor", "Tutor AI"), no, no, t("50 messages a day", "50 pesan per hari")],
    [t("“Ask about this lesson” chat", "Chat “Tanya soal pelajaran ini”"), no, no, yes],
    [t("Essay feedback", "Masukan esai"), no, no, t("15 a month", "15 per bulan")],
    [t("Group Q&A with alumni", "Tanya jawab grup dengan alumni"), no, later, later],
    [t("One month", "Satu bulan"), free, rp(PRICES.practice.monthly), rp(PRICES.practice_tutor.monthly)],
    [t("Until the April test", "Sampai tes April"), free, t(`${rp(PRICES.practice.until_test)}, paid once`, `${rp(PRICES.practice.until_test)}, sekali bayar`), t(`${rp(PRICES.practice_tutor.until_test)}, paid once`, `${rp(PRICES.practice_tutor.until_test)}, sekali bayar`)],
  ];
  return (
    <section className="pad band" aria-labelledby="np-compare">
      <div className="w stack">
        <h2 id="np-compare" className="sec serif">{t("Compare plans", "Bandingkan paket")}</h2>
        <div className="scroll" role="region" aria-labelledby="np-compare" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col" style={{ width: "34%" }}><span className="sr-only">{t("Feature", "Fitur")}</span></th>
              <th scope="col" className="serif" style={{ width: "20%" }}>{free}</th>
              <th scope="col" className="serif" style={{ width: "22%" }}>Practice</th>
              <th scope="col" className="serif hot" style={{ width: "24%" }}>Practice + AI Tutor</th>
            </tr></thead>
            <tbody>
              {rows.map(([name, a, b, c]) => (
                <tr key={name}><th scope="row">{name}</th><td>{a}</td><td>{b}</td><td className="hot">{c}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function HowToPay({ t }: { t: T }) {
  const steps: [string, string][] = [
    [t("Choose a plan", "Pilih paket"), t("One month, or once until the April test.", "Satu bulan, atau sekali bayar sampai tes April.")],
    [t("Scan the QRIS code", "Pindai kode QRIS"), t("Pay from any bank or e-wallet app.", "Bayar dari aplikasi bank atau dompet digital apa pun.")],
    [t("Send the screenshot", "Kirim tangkapan layar"), t("Upload the payment receipt on the same page.", "Unggah bukti pembayaran di halaman yang sama.")],
    [t("We switch it on", "Kami aktifkan"), t("We check it and open the plan within 1–2 days, and email you.", "Kami memeriksanya, membuka paket Anda dalam 1–2 hari, lalu mengabari Anda lewat email.")],
  ];
  return (
    <section className="pad" aria-labelledby="np-pay">
      <div className="w stack">
        <h2 id="np-pay" className="sec serif">{t("How paying works", "Cara membayar")}</h2>
        <ol className="steps">
          {steps.map(([h, p], i) => <li key={h}><span className="k serif">{i + 1}</span><strong>{h}</strong><span>{p}</span></li>)}
        </ol>
      </div>
    </section>
  );
}

function Faq({ t }: { t: T }) {
  const qs: [string, string][] = [
    [t("Does the monthly plan renew by itself?", "Apakah paket bulanan diperpanjang otomatis?"),
      t("No. Nothing is charged automatically. When the month ends, you pay again by QRIS if you want to continue.", "Tidak. Tidak ada tagihan otomatis. Saat bulannya berakhir, Anda cukup membayar lagi dengan QRIS jika ingin melanjutkan.")],
    [t("What does “until the April test” cover?", "Apa yang dicakup “sampai tes April”?"),
      t(`One payment covers every month from today until the April test: ${rp(PRICES.practice.until_test)} for Practice, or ${rp(PRICES.practice_tutor.until_test)} with the AI tutor.`, `Satu kali bayar untuk setiap bulan mulai hari ini sampai tes April: ${rp(PRICES.practice.until_test)} untuk Practice, atau ${rp(PRICES.practice_tutor.until_test)} dengan tutor AI.`)],
    [t("Can we move from Practice to Practice + AI Tutor?", "Bisakah kami pindah dari Practice ke Practice + AI Tutor?"),
      t("Yes, at any time. You pay only the difference for the time left, and your plan keeps the same end date. Moving to a cheaper plan starts when your current one ends.", "Bisa, kapan saja. Anda hanya membayar selisihnya untuk sisa waktu, dan tanggal berakhir paket Anda tetap sama. Pindah ke paket yang lebih murah baru berlaku setelah paket Anda saat ini berakhir.")],
    [t("Can I get a refund?", "Apakah pembayaran bisa dikembalikan?"),
      t("No. Payments can't be refunded, so start with the free plan or one month if you're unsure.", "Tidak. Pembayaran tidak dapat dikembalikan, jadi mulailah dengan paket gratis atau satu bulan dulu jika Anda masih ragu.")],
  ];
  return (
    <section className="pad" style={{ paddingTop: 8 }} aria-labelledby="np-faq">
      <div className="faq">
        <h2 id="np-faq" className="sec serif" style={{ marginBottom: 16 }}>{t("Questions parents ask", "Pertanyaan yang sering ditanyakan")}</h2>
        {qs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </div>
    </section>
  );
}

export function PlansPage({ lang: lang0 = "en" }: { lang?: Lang }) {
  const [lang, setLang] = useState<Lang>(lang0);
  const [length, setLength] = useState<Length>("monthly");
  const t: T = (en, id) => (lang === "id" ? id : en);
  const pick = (next: Length) => () => setLength(next);
  return (
    <div className="np" lang={lang}>
      <style>{PLANS_CSS}</style>
      <header className="bar">
        <a className="logo" href={`/join${lang === "id" ? "?lang=id" : ""}`}><b>Next</b>Scholar</a>
        <span className="lang" role="group" aria-label={t("Language", "Bahasa")}>
          <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          <button type="button" aria-pressed={lang === "id"} onClick={() => setLang("id")}>ID</button>
        </span>
      </header>
      <main>
        <section className="hero" aria-labelledby="np-title">
          <span className="eyebrow">{t("Plans", "Paket")}</span>
          <h1 id="np-title" className="serif">{t("Start free. Upgrade when your child is ready.", "Mulai gratis. Tingkatkan saat anak Anda siap.")}</h1>
          <p className="sub">{t("Every plan is paid with QRIS. No card, no automatic renewal, nothing charged without you choosing it.", "Semua paket dibayar dengan QRIS. Tanpa kartu, tanpa perpanjangan otomatis, dan tidak ada tagihan tanpa pilihan Anda.")}</p>
          <div className="seg" role="radiogroup" aria-label={t("How long to pay for", "Lama pembayaran")}>
            <button type="button" role="radio" aria-checked={length === "monthly"} onClick={pick("monthly")}>{t("One month", "Satu bulan")}</button>
            <button type="button" role="radio" aria-checked={length === "until_test"} onClick={pick("until_test")}>
              {t("Until the April test", "Sampai tes April")} <span className="save">{t("save up to Rp 300.000", "hemat hingga Rp 300.000")}</span>
            </button>
          </div>
        </section>
        <Cards t={t} length={length} lang={lang} />
        <Compare t={t} />
        <HowToPay t={t} />
        <Faq t={t} />
      </main>
    </div>
  );
}
