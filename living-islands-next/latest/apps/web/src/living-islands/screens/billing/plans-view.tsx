"use client";

/* The plans with William's real prices (his /plans of 16 Dec 2026), in our brand look, Bahasa first.
 *   PlansView   the content: one month / until the April test, three plans, the comparison, how paying works, FAQ.
 *               Used by the public page (PlansPage, target "plans") and the parent dashboard (billing:plans).
 * No card, no automatic renewal, no beta plan here. Prices and rows: billing/pay-rules.ts, billing/plan-rules.ts. */
import { useState, type ReactNode } from "react";

import type { Lang, Words } from "../parent/parent-data";
import { COMPARE, type Cell, type PlanKind } from "../../billing/plan-rules";
import { PRICES, REVIEW_DAYS, TIER_NAME, rp, type Length, type Tier } from "../../billing/pay-rules";
import { TickIcon } from "../../components/brand-ui";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";
import { TAG, type Choice } from "./billing-parts";

const SEG = "min-h-11 flex-1 cursor-pointer rounded-full border-0 bg-transparent px-4 py-2 text-[15px] font-semibold text-[#4e6667] aria-checked:bg-[#0f3d40] aria-checked:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

function Items({ items }: { items: (string | [string, string])[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-[1.45]">
      {items.map((x) => typeof x === "string"
        ? <li key={x} className="flex items-start gap-2"><TickIcon className="mt-[3px] flex-none text-[#1b7f88]" /><span>{x}</span></li>
        : <li key={x[0]} className="flex items-start gap-2 text-[#4e6667]"><span aria-hidden className="mt-[5px] size-[14px] flex-none rounded-full border-2 border-dashed border-[#7f9292]" /><span>{x[0]} <i className="not-italic font-semibold">({x[1]})</i></span></li>)}
    </ul>
  );
}

export function PlansView({ w, kind, tier, onChoose, onFree }: {
  w: Words; kind?: PlanKind; tier?: Tier;
  onChoose: (c: Choice) => void; onFree?: () => void;
}) {
  const [length, setLength] = useState<Length>("monthly");
  const bundle = length === "until_test";
  const later = w.t("coming later", "menyusul"), qna = w.t("Group Q&A with alumni", "Tanya jawab grup dengan alumni");
  const per = w.t("/ month", "/ bulan");
  const note = (t: Tier) => bundle
    ? w.t("Paid once, covers you until the April test", "Sekali bayar, berlaku sampai tes April")
    : w.t("Paid each month by QRIS or bank transfer", "Dibayar per bulan lewat QRIS atau transfer bank");
  const now = (on: boolean) => on && <span className={`${TAG} bg-[#e6f0ef] text-[#176f77]`}>{w.t("Your plan", "Paket Anda")}</span>;
  const card = (id: string, title: string, lead: string, price: ReactNode, sub: string, cta: ReactNode, list: ReactNode, hot = false) => (
    <article aria-labelledby={id} className={`${B.card} ${hot ? "border-2! border-[#0f3d40]!" : ""} gap-4!`}>
      <div className="flex flex-col gap-1">
        <h2 id={id} className={`${B.h2} flex flex-wrap items-center gap-2`}>{title}</h2>
        <p className="text-[#4e6667]!">{lead}</p>
      </div>
      <div className="flex flex-col gap-1">
        <span className="flex items-baseline gap-1"><b className="text-[30px] font-bold leading-none tracking-[-0.01em] tabular-nums">{price}</b></span>
        <span className="text-[13px] font-semibold text-[#4e6667]">{sub}</span>
      </div>
      {cta}
      {list}
    </article>
  );
  const paidCta = (t: Tier) => {
    const mine = kind === "full" && tier === t;
    return <button type="button" className={t === "practice_tutor" ? B.btnWide : B.btnGWide} onClick={() => onChoose({ tier: t, length })}>
      {mine ? w.t("Pay again for this plan", "Bayar lagi untuk paket ini") : w.t(`Choose ${TIER_NAME[t]}`, `Pilih ${TIER_NAME[t]}`)}
    </button>;
  };
  const cell = (c: Cell) => c === true ? <span role="img" aria-label={w.t("Included", "Termasuk")} className="inline-flex"><TickIcon /></span>
    : c === false ? <span className="font-bold text-[#7f9292]" aria-label={w.t("Not included", "Tidak termasuk")}>–</span>
    : <span>{w.t(c.en, c.id)}</span>;
  const th = "border-b border-[#e4e1d8] px-3 py-[10px] text-left align-top text-[14px]";
  const steps: [string, string][] = [
    [w.t("Choose a plan", "Pilih paket"), w.t("One month, or once until the April test.", "Satu bulan, atau sekali bayar sampai tes April.")],
    [w.t("Pay the exact amount", "Bayar sesuai jumlah"), w.t("Scan the QRIS code or transfer from any bank or e-wallet app. The amount ends in your own 3-digit code.", "Scan QRIS atau transfer dari aplikasi bank atau e-wallet apa saja. Jumlahnya diakhiri 3 angka kode unik Anda.")],
    [w.t("Send the screenshot", "Kirim screenshot"), w.t("Upload the payment receipt on the same page.", "Unggah bukti bayarnya di halaman yang sama.")],
    [w.t("We switch it on", "Kami aktifkan"), w.t(`We check it and open the plan within ${REVIEW_DAYS.en}. Your status link shows the result.`, `Kami cek dan buka paketnya dalam ${REVIEW_DAYS.id}. Hasilnya bisa dilihat di link status Anda.`)],
  ];
  const faq: [string, string][] = [
    [w.t("Does the monthly plan renew by itself?", "Apakah paket bulanan diperpanjang otomatis?"),
      w.t("No. Nothing is charged automatically. In the last 7 days we remind you, and you pay again if you want to continue.", "Tidak. Tidak ada tagihan otomatis. Di 7 hari terakhir kami ingatkan, lalu Anda bayar lagi kalau mau lanjut.")],
    [w.t("What does \u201cuntil the April test\u201d cover?", "Apa maksudnya \u201csampai tes April\u201d?"),
      w.t(`One payment covers every month from today until the April test: ${rp(PRICES.practice.until_test)} for Practice, or ${rp(PRICES.practice_tutor.until_test)} with the AI tutor.`, `Sekali bayar untuk semua bulan dari sekarang sampai tes April: ${rp(PRICES.practice.until_test)} untuk Practice, atau ${rp(PRICES.practice_tutor.until_test)} dengan tutor AI.`)],
    [w.t("Can we move from Practice to Practice + AI Tutor?", "Bisa pindah dari Practice ke Practice + AI Tutor?"),
      w.t("Yes, at any time, from your payment status page. You pay only the difference for the time left, and the end date stays the same.", "Bisa, kapan saja, dari halaman status pembayaran Anda. Anda cukup bayar selisihnya untuk sisa waktu, dan tanggal berakhirnya tetap sama.")],
    [w.t("Can I get a refund?", "Apakah uangnya bisa dikembalikan?"),
      w.t("No. Payments can't be refunded, so start with the free plan or one month if you're unsure.", "Tidak. Pembayaran tidak bisa dikembalikan, jadi kalau masih ragu, mulai dari paket gratis atau satu bulan dulu.")],
    [w.t("Do I need an account to pay?", "Perlu akun untuk bayar?"),
      w.t("No. You pay on a public page with your child's email. After we approve it, your child signs in with Google using that email.", "Tidak. Anda bayar di halaman umum dengan email anak Anda. Setelah kami setujui, anak Anda masuk dengan Google memakai email itu.")],
  ];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className={B.eye}>{w.t("Plans", "Paket")}</span>
        <h1 className={B.h1}>{w.t("Start free. Upgrade when your child is ready.", "Mulai gratis. Upgrade saat anak Anda siap.")}</h1>
        <p className="m-0 max-w-[60ch] text-[16px] leading-[1.55] text-[#4e6667]">{w.t("Pay with QRIS or bank transfer. No card, no automatic renewal, nothing charged unless you choose it.", "Bayar lewat QRIS atau transfer bank. Tanpa kartu, tanpa perpanjangan otomatis, dan tidak ada tagihan kalau bukan Anda yang memilih.")}</p>
        <div role="radiogroup" aria-label={w.t("How long to pay for", "Lama pembayaran")} className="mt-1 flex max-w-[520px] gap-1 rounded-full border border-[#e4e1d8] bg-white p-1">
          <button type="button" role="radio" aria-checked={!bundle} className={SEG} onClick={() => setLength("monthly")}>{w.t("One month", "Satu bulan")}</button>
          <button type="button" role="radio" aria-checked={bundle} className={SEG} onClick={() => setLength("until_test")}>
            {w.t("Until the April test", "Sampai tes April")}
          </button>
        </div>
      </div>

      <section aria-label={w.t("Plans", "Paket")} className="grid grid-cols-1 gap-4 in-[.pv-desk]:grid-cols-3">
        {card("pl-free", w.t("Free", "Gratis"), w.t("See where your child stands and try the first lessons.", "Lihat posisi anak Anda dan coba pelajaran pertamanya."),
          "Rp 0", w.t("Free, for as long as you like", "Gratis, selama yang Anda mau"),
          kind === "free" ? <span className="text-[15px] font-bold text-[#176f77]">{w.t("Your plan now", "Paket Anda sekarang")}</span> : onFree ? <button type="button" className={B.btnGWide} onClick={onFree}>{w.t("Start free", "Mulai gratis")}</button> : null,
          <Items items={[w.t("Readiness check and report", "Cek kesiapan beserta laporannya"), w.t("The first lesson of every unit, with its practice", "Pelajaran pertama di setiap unit, beserta latihannya"), w.t("Hints on every question", "Petunjuk di setiap soal"), w.t("5 worked solutions a week", "5 pembahasan soal per minggu")]} />)}
        {card("pl-practice", "Practice", w.t("The full course: every lesson, mock and GAT test.", "Kursus lengkap: semua pelajaran, tes simulasi, dan tes GAT."),
          <>{rp(PRICES.practice[length])}{!bundle && <span className="ml-1 text-[15px] font-semibold text-[#4e6667]">{per}</span>}</>, note("practice"),
          <>{now(kind === "full" && tier === "practice")}{paidCta("practice")}</>,
          <Items items={[w.t("Everything in Free, plus:", "Semua isi paket Gratis, ditambah:"), w.t("All maths lessons and practice", "Semua pelajaran dan latihan matematika"), w.t("English practice", "Latihan bahasa Inggris"), w.t("Unlimited worked solutions", "Pembahasan soal tanpa batas"), w.t("Checkpoints and full mock tests", "Checkpoint dan tes simulasi lengkap"), w.t("GAT full practice test and short tests", "Tes latihan GAT lengkap dan tes singkat"), w.t("Full study planner to test day", "Rencana belajar lengkap sampai hari tes"), [qna, later]]} />)}
        {card("pl-tutor", "Practice + AI Tutor", w.t("Everything in Practice, with help the moment your child is stuck.", "Semua isi Practice, plus bantuan begitu anak Anda kesulitan."),
          <>{rp(PRICES.practice_tutor[length])}{!bundle && <span className="ml-1 text-[15px] font-semibold text-[#4e6667]">{per}</span>}</>, note("practice_tutor"),
          <>{now(kind === "full" && tier === "practice_tutor")}{paidCta("practice_tutor")}</>,
          <Items items={[w.t("Everything in Practice, plus:", "Semua isi Practice, ditambah:"), w.t("AI tutor on every question, up to 50 messages a day", "Tutor AI di setiap soal, hingga 50 pesan per hari"), w.t("\u201cAsk about this lesson\u201d chat beside the notes", "Chat \u201cTanya soal pelajaran ini\u201d di samping materi"), w.t("Instant feedback on 15 essays a month", "Masukan instan untuk 15 esai per bulan"), [qna, later]]} />, true)}
      </section>

      <section className={`${B.card} min-w-0 max-w-full overflow-x-auto p-0!`} aria-labelledby="pl-compare">
        <h2 id="pl-compare" className={`${B.h2} px-5 pt-5`}>{w.t("Compare plans", "Bandingkan paket")}</h2>
        <table className="w-full min-w-[560px] border-collapse">
          <thead><tr>
            <th scope="col" className={`${th} w-[34%]`}><span className="sr-only">{w.t("Feature", "Fitur")}</span></th>
            <th scope="col" className={`${th} font-bold`}>{w.t("Free", "Gratis")}</th>
            <th scope="col" className={`${th} font-bold`}>Practice</th>
            <th scope="col" className={`${th} bg-[#e6f0ef] font-bold`}>Practice + AI Tutor</th>
          </tr></thead>
          <tbody>
            {COMPARE.map((r) => (
              <tr key={r.en}><th scope="row" className={`${th} font-semibold`}>{w.t(r.en, r.id)}</th><td className={th}>{cell(r.free)}</td><td className={th}>{cell(r.practice)}</td><td className={`${th} bg-[#e6f0ef]`}>{cell(r.tutor)}</td></tr>
            ))}
            <tr><th scope="row" className={`${th} font-semibold`}>{w.t("One month", "Satu bulan")}</th><td className={th}>{w.t("Free", "Gratis")}</td><td className={`${th} font-bold`}>{rp(PRICES.practice.monthly)}</td><td className={`${th} bg-[#e6f0ef] font-bold`}>{rp(PRICES.practice_tutor.monthly)}</td></tr>
            <tr><th scope="row" className={`${th} border-b-0 font-semibold`}>{w.t("Until the April test", "Sampai tes April")}</th><td className={`${th} border-b-0`}>{w.t("Free", "Gratis")}</td><td className={`${th} border-b-0 font-bold`}>{w.t(`${rp(PRICES.practice.until_test)}, paid once`, `${rp(PRICES.practice.until_test)}, sekali bayar`)}</td><td className={`${th} border-b-0 bg-[#e6f0ef] font-bold`}>{w.t(`${rp(PRICES.practice_tutor.until_test)}, paid once`, `${rp(PRICES.practice_tutor.until_test)}, sekali bayar`)}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="pl-how">
        <h2 id="pl-how" className={B.h2}>{w.t("How paying works", "Cara membayar")}</h2>
        <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 in-[.pv-desk]:grid-cols-4">
          {steps.map(([h, p], i) => (
            <li key={h} className={`${B.soft} gap-1!`}>
              <span className="flex size-8 items-center justify-center rounded-full bg-[#0f3d40] text-[15px] font-bold text-white" aria-hidden>{i + 1}</span>
              <b className="text-[16px]">{h}</b><span className="text-[14px] leading-[1.45] text-[#4e6667]">{p}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="pl-faq">
        <h2 id="pl-faq" className={B.h2}>{w.t("Questions parents ask", "Pertanyaan yang sering ditanyakan")}</h2>
        {faq.map(([q, a]) => (
          <details key={q} className="rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3">
            <summary className="cursor-pointer text-[16px] font-semibold">{q}</summary>
            <p className="m-0 mt-2 text-[15px] leading-[1.55] text-[#4e6667]">{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}

/** The public plans page, nextscholar.id/plans (target "plans", "plans:en"). Bahasa first. */
export function PlansPage({ lang, onClose, onAction }: { lang?: Lang; onClose: () => void; onAction: (t: string) => string | void }) {
  return (
    <SeasonFrame title="Plans and prices (public page)" sub="William's real prices. Bahasa first, EN switch." url="nextscholar.id/plans" lang={lang ?? "id"} onClose={onClose}
      tag={(w) => w.t("Plans", "Paket")}
      notes={["Prices and plan names are William's (plans-page.tsx, 16 Dec 2026): Practice Rp 299.000 a month or Rp 996.000 until the April test; Practice + AI Tutor Rp 549.000 or Rp 1.900.000.", "A paid button opens the pay page with that plan picked. \"Start free\" goes to the sign-up list.", "No card, no automatic renewal, no beta plan on this page. No savings line on the until-the-test switch (audit PAY: from mid-January it costs more than paying monthly)."]}>
      {(w) => <PlansView w={w} onChoose={(c) => onAction(`pay:${c.tier}-${c.length}:${w.lang}`)} onFree={() => onAction(`interest::${w.lang}`)} />}
    </SeasonFrame>
  );
}
