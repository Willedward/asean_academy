"use client";

/* ------------------------------------------------------------------------------------------------
 * Phase 21: billing on the parent dashboard (brand look, EN / ID). Parents pay; children never see prices.
 *   YourPlanCard   the dashboard card: free / full / beta, renews on, method, auto-renew or WhatsApp reminder
 *   BillingPage    "plans"    Choose a plan: free vs full table, "Price to be set", the beta stages
 *                  "checkout" a sample checkout: QRIS first, e-wallets, bank transfer, cards; one discount code;
 *                             "Preview: no payment is taken"; you'd finish on the payment partner's page
 *                  "done"     after the sample checkout
 *                  "cancel"   stops renewing; "no refunds" said plainly before you confirm
 *                  "receipts" sample receipts
 * Rules in billing/plan-rules.ts (tested), state in billing/plan-store.ts. In the app: // NEW (billing API).
 * ---------------------------------------------------------------------------------------------- */
import { useState } from "react";

import type { Lang, Words } from "../parent/parent-data";
import {
  BETA_FREE, FEATURES, METHOD_NAME, addMonth, METHOD_ORDER, PRICE, PRICE_TBC, autoRenews, priceSet, checkCode, firstMonthTotal, reminderDay,
  type CodeResult, type PayMethod, type PlanKind,
} from "../../billing/plan-rules";
import { planStore, usePlan } from "../../billing/plan-store";
import { TickIcon } from "../../components/brand-ui";
import { B, monthNames } from "./signup-parts";

export type BillingView = "home" | "plans" | "checkout" | "done" | "cancel" | "receipts";

const fmt = (d: Date, l: Lang) => `${d.getDate()} ${monthNames(l)[d.getMonth()]} ${d.getFullYear()}`;
const rp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;
export const planName = (w: Words, k: PlanKind) => (k === "free" ? w.t("Free plan", "Paket gratis") : k === "full" ? w.t("Full plan", "Paket lengkap") : w.t("Beta plan", "Paket beta"));
const priceTbc = (w: Words) => w.t(PRICE_TBC.en, PRICE_TBC.id);
const methodName = (w: Words, m: PayMethod) => w.t(METHOD_NAME[m].en, METHOD_NAME[m].id);

const TAG = "inline-flex items-center rounded-full px-[10px] py-[3px] text-[12px] font-bold";
const PREVIEW_NOTE = "flex items-start gap-2 rounded-[12px] border border-dashed border-[#c87a1e] bg-[#fdf1de] px-3 py-2 text-[14px] font-semibold leading-[1.4] text-[#8a5413]";

/** How the plan renews, in one line. U-15: while the price is not set, the beta line instead (no "Renews by itself"). */
function renewLine(w: Words, lang: Lang, method: PayMethod, renewsOn: Date, whatsapp: string): string {
  if (!priceSet()) return w.t(BETA_FREE.line.en, BETA_FREE.line.id);
  if (autoRenews(method)) return w.t(`Renews by itself on ${fmt(renewsOn, lang)}.`, `Diperpanjang otomatis pada ${fmt(renewsOn, lang)}.`);
  const day = fmt(reminderDay(renewsOn), lang);
  return whatsapp
    ? w.t(`We'll send a WhatsApp reminder with a payment link to ${whatsapp} on ${day}.`, `Kami akan mengirim pengingat WhatsApp berisi link pembayaran ke ${whatsapp} pada ${day}.`)
    : w.t(`We'll send a payment link before ${fmt(renewsOn, lang)}. Add a WhatsApp number to get it there.`, `Kami akan mengirim link pembayaran sebelum ${fmt(renewsOn, lang)}. Tambahkan nomor WhatsApp agar dikirim ke sana.`);
}

/* ---------------- the dashboard card ---------------- */

export function YourPlanCard({ w, lang, child, whatsapp, onGo }: { w: Words; lang: Lang; child: string; whatsapp: string; onGo: (v: BillingView) => void }) {
  const p = usePlan();
  return (
    <section className={B.card} aria-label={w.t("Your plan", "Paket Anda")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={B.h2}>{w.t("Your plan", "Paket Anda")}</h2>
        <span className={`${TAG} ${p.kind === "free" ? "bg-[#f2f0e9] text-[#4e6667]" : p.cancelled ? "bg-[#fff1ea] text-[#8a3418]" : "bg-[#e6f0ef] text-[#176f77]"}`}>{planName(w, p.kind)}{p.cancelled ? w.t(" · cancelled", " · dibatalkan") : ""}</span>
      </div>
      {p.kind === "free" && (
        <p>{w.t(`${child} has the readiness check and report, the first lesson of every maths unit with its practice, hints on every question and 5 worked solutions a week.`, `${child} bisa memakai cek kesiapan beserta laporannya, pelajaran pertama di setiap unit matematika beserta latihannya, petunjuk di setiap soal, dan 5 pembahasan soal per minggu.`)}</p>
      )}
      {p.kind === "beta" && (
        <p>{w.t(`Everything is open for ${child} while the beta runs. The public launch is in mid-January 2027.`, `Semua fitur terbuka untuk ${child} selama beta. Peluncuran umum pada pertengahan Januari 2027.`)}</p>
      )}
      {p.kind === "beta" && !priceSet() && <div className={B.soft}><p>{w.t(BETA_FREE.line.en, BETA_FREE.line.id)}</p></div>}
      {p.kind !== "free" && (
        <dl className={B.dl}>
          <dt>{w.t("Price", "Harga")}</dt><dd>{priceSet() ? <>{priceTbc(w)}{w.t(" · monthly", " · bulanan")}</> : w.t(BETA_FREE.short.en, BETA_FREE.short.id)}</dd>
          {p.kind === "full" && <>
            {(p.cancelled || priceSet()) && <><dt>{p.cancelled ? w.t("Ends on", "Berakhir") : w.t("Renews on", "Diperpanjang")}</dt><dd>{fmt(p.renewsOn, lang)}</dd></>}
            <dt>{w.t("Pays with", "Bayar dengan")}</dt><dd>{methodName(w, p.method)}</dd>
          </>}
        </dl>
      )}
      {p.kind === "full" && (
        <div className={B.soft}>
          <p>{p.cancelled
            ? w.t(`It won't renew. ${child} keeps the full plan until ${fmt(p.renewsOn, lang)}, then moves to the free plan.`, `Paket tidak diperpanjang. ${child} tetap memakai paket lengkap sampai ${fmt(p.renewsOn, lang)}, lalu pindah ke paket gratis.`)
            : renewLine(w, lang, p.method, p.renewsOn, whatsapp)}</p>
        </div>
      )}
      <div className={B.row}>
        {p.kind !== "full" && <button className={B.btn} type="button" onClick={() => onGo("plans")}>{w.t("Choose a plan", "Pilih paket")}</button>}
        {p.kind === "full" && <button className={B.btnG} type="button" onClick={() => onGo("plans")}>{w.t("See plans", "Lihat paket")}</button>}
        {p.kind === "full" && !p.cancelled && <button className={B.btnG} type="button" onClick={() => onGo("cancel")}>{w.t("Cancel plan", "Batalkan paket")}</button>}
        {p.kind === "full" && p.cancelled && <button className={B.btn} type="button" onClick={() => planStore.resume()}>{w.t("Keep my plan", "Tetap berlangganan")}</button>}
        {p.receipts.length > 0 && <button className={B.btnG} type="button" onClick={() => onGo("receipts")}>{w.t("Receipts", "Kuitansi")}</button>}
      </div>
    </section>
  );
}

/* ---------------- the billing pages ---------------- */

export function BillingPage({ view, w, lang, child, whatsapp, today, onGo, toast }: {
  view: Exclude<BillingView, "home">; w: Words; lang: Lang; child: string; whatsapp: string; today: Date;
  onGo: (v: BillingView) => void; toast: (t: string) => void;
}) {
  const back = <button className={`${B.link} self-start`} type="button" onClick={() => onGo("home")}>{w.t("‹ Dashboard", "‹ Dasbor")}</button>;
  return (
    <main className="mx-auto box-border flex w-full max-w-[760px] flex-col gap-[14px] p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
      {back}
      {view === "plans" && <Plans w={w} child={child} onGo={onGo} />}
      {view === "checkout" && <Checkout w={w} lang={lang} whatsapp={whatsapp} today={today} onGo={onGo} />}
      {view === "done" && <Done w={w} lang={lang} child={child} whatsapp={whatsapp} onGo={onGo} />}
      {view === "cancel" && <Cancel w={w} lang={lang} child={child} onGo={onGo} toast={toast} />}
      {view === "receipts" && <Receipts w={w} lang={lang} toast={toast} />}
    </main>
  );
}

function Plans({ w, child, onGo }: { w: Words; child: string; onGo: (v: BillingView) => void }) {
  const p = usePlan();
  const cell = "border-b border-[#e4e1d8] px-3 py-[10px] text-left align-top text-[14px] font-bold text-[#0f3d40]";
  const tick = <span className="inline-flex" role="img" aria-label={w.t("Included", "Termasuk")}><TickIcon /></span>;
  const no = <span className="font-bold text-[#7f9292]" aria-label={w.t("Not included", "Tidak termasuk")}>–</span>;
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className={B.eye}>{w.t("Plans", "Paket")}</span>
        <h1 className={B.h1}>{w.t("Choose a plan", "Pilih paket")}</h1>
        <p className="m-0 text-[15px] leading-[1.5] text-[#4e6667]">{w.t(`Start free. Move ${child} to the full plan when you're ready. Monthly, cancel any time.`, `Mulai gratis. Pindahkan ${child} ke paket lengkap kapan pun Anda siap. Bulanan, bisa dibatalkan kapan saja.`)}</p>
      </div>
      <section className={`${B.card} min-w-0 max-w-full overflow-x-auto p-0!`}>
        <table className="w-full border-collapse">
          <caption className="sr-only">{w.t("Free plan and full plan compared", "Perbandingan paket gratis dan paket lengkap")}</caption>
          <thead>
            <tr>
              <th className={`${cell} w-[52%] text-[13px] font-bold text-[#4e6667]`} scope="col">{w.t("What's included", "Yang termasuk")}</th>
              <th className={`${cell} font-bold`} scope="col">{w.t("Free", "Gratis")}{p.kind === "free" && <span className={`${TAG} ml-1 bg-[#f2f0e9] text-[#4e6667]`}>{w.t("Now", "Sekarang")}</span>}</th>
              <th className={`${cell} bg-[#e6f0ef] font-bold`} scope="col">{w.t("Full plan", "Paket lengkap")}{p.kind !== "free" && <span className={`${TAG} ml-1 bg-[#e6f0ef] text-[#176f77]`}>{w.t("Now", "Sekarang")}</span>}</th>
            </tr>
          </thead>
          <tbody>
            {FEATURES.map((f) => (
              <tr key={f.en}>
                <th className={`${cell} font-bold`} scope="row">{w.t(f.en, f.id)}</th>
                <td className={cell}>{f.free === true ? tick : f.free === false ? no : <span className="text-[14px]">{w.t(f.free.en, f.free.id)}</span>}</td>
                <td className={`${cell} bg-[#e6f0ef]`}>{f.en === "Worked solutions" ? <span className="text-[14px]">{w.t("No limit", "Tanpa batas")}</span> : tick}</td>
              </tr>
            ))}
            <tr>
              <th className={`${cell} border-b-0 font-bold`} scope="row">{w.t("Price a month", "Harga per bulan")}</th>
              <td className={`${cell} border-b-0 font-bold`}>{w.t("Free", "Gratis")}</td>
              <td className={`${cell} border-b-0 bg-[#e6f0ef] font-bold`}>{priceTbc(w)}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <div className={B.soft}>
        <p><b>{w.t("The beta, then launch.", "Beta, lalu peluncuran.")}</b> {w.t("First a small free beta, then a bigger paid beta that costs less than launch, then the public launch in mid-January 2027 at the normal price.", "Pertama beta kecil gratis, lalu beta berbayar yang lebih besar dengan harga lebih murah dari peluncuran, lalu peluncuran umum pada pertengahan Januari 2027 dengan harga normal.")}</p>
      </div>
      <div className={B.row}>
        {p.kind === "full" && !p.cancelled
          ? <span className="text-[15px] font-bold text-[#176f77]">{w.t(`${child} is on the full plan.`, `${child} memakai paket lengkap.`)}</span>
          : <button className={B.btn} type="button" onClick={() => onGo("checkout")}>{w.t("Choose the full plan", "Pilih paket lengkap")}</button>}
        <button className={B.btnG} type="button" onClick={() => onGo("home")}>{p.kind === "free" ? w.t("Stay on free", "Tetap gratis") : w.t("Back", "Kembali")}</button>
      </div>
      <p className={B.fine}>{w.t("No refunds. A monthly plan can be cancelled any time: it stops renewing and runs to the end of the month you paid for.", "Tidak ada pengembalian dana. Paket bulanan bisa dibatalkan kapan saja: paket tidak diperpanjang dan tetap berjalan sampai akhir bulan yang sudah dibayar.")}</p>
    </>
  );
}

function Checkout({ w, lang, whatsapp, today, onGo }: { w: Words; lang: Lang; whatsapp: string; today: Date; onGo: (v: BillingView) => void }) {
  const [method, setMethod] = useState<PayMethod>("qris");
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<CodeResult | null>(null);
  const total = firstMonthTotal(PRICE, applied);
  const renews = addMonth(today);
  const pay = () => {
    const note = applied?.ok ? { en: applied.lines.map((l) => l.en).join(" "), id: applied.lines.map((l) => l.id).join(" ") } : undefined;
    planStore.checkout(method, today, note);
    onGo("done");
  };
  const pick = (m: PayMethod) => ({ role: "radio" as const, "aria-checked": method === m, onClick: () => setMethod(m) });
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className={B.eye}>{w.t("Full plan · monthly", "Paket lengkap · bulanan")}</span>
        <h1 className={B.h1}>{w.t("Choose how to pay", "Pilih cara bayar")}</h1>
      </div>
      <div className={PREVIEW_NOTE} role="note">{w.t("Preview: no payment is taken. In the app you finish on our payment partner's page.", "Pratinjau: tidak ada pembayaran yang diambil. Di aplikasi, Anda menyelesaikannya di halaman mitra pembayaran kami.")}</div>
      <section className={B.card}>
        <div role="radiogroup" aria-label={w.t("Payment method", "Metode pembayaran")} className="flex flex-col gap-2">
          {METHOD_ORDER.map((m, i) => (
            <button key={m} type="button" {...pick(m)} className={B.pick}>
              <b className="flex flex-wrap items-center gap-2">{methodName(w, m)}{i === 0 && <span className={`${TAG} bg-[#0f3d40] text-white`}>{w.t("Quickest", "Paling cepat")}</span>}</b>
              <small>{m === "qris" ? w.t("Scan the code with any bank or e-wallet app.", "Pindai kodenya dengan aplikasi bank atau dompet digital apa saja.")
                : m === "ewallet" ? (priceSet() ? w.t("Link your e-wallet once. Renews by itself.", "Hubungkan dompet digital sekali. Diperpanjang otomatis.") : w.t("Link your e-wallet once.", "Hubungkan dompet digital sekali."))
                : m === "va" ? w.t("BCA, BNI, BRI or Mandiri. You get a virtual account number to pay into.", "BCA, BNI, BRI, atau Mandiri. Anda mendapat nomor virtual account untuk transfer.")
                : priceSet() ? w.t("Visa, Mastercard or JCB. Renews by itself.", "Visa, Mastercard, atau JCB. Diperpanjang otomatis.") : w.t("Visa, Mastercard or JCB.", "Visa, Mastercard, atau JCB.")}</small>
            </button>
          ))}
        </div>
        <div className={B.soft}><p>{!priceSet() ? w.t(BETA_FREE.line.en, BETA_FREE.line.id) : autoRenews(method)
          ? w.t(`Renews by itself each month, next on ${fmt(renews, lang)}. Cancel any time.`, `Diperpanjang otomatis setiap bulan, berikutnya ${fmt(renews, lang)}. Bisa dibatalkan kapan saja.`)
          : w.t(`This method can't renew by itself, so before each month ends we send ${whatsapp ? `a WhatsApp message to ${whatsapp}` : "you a message"} with a payment link.`, `Metode ini tidak bisa diperpanjang otomatis, jadi sebelum bulan berakhir kami mengirim ${whatsapp ? `pesan WhatsApp ke ${whatsapp}` : "pesan"} berisi link pembayaran.`)}</p></div>
      </section>
      <section className={B.card}>
        <label className={B.fld}>{w.t("Discount code (optional)", "Kode diskon (opsional)")}
          <span className="flex gap-2">
            <input className={B.input} value={code} onChange={(e) => { setCode(e.target.value); setApplied(null); }} placeholder={w.t("Discount code (from a webinar or creator)", "Kode diskon (dari webinar atau kreator)")} autoComplete="off" spellCheck={false}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setApplied(checkCode(code)); } }} />
            <button className={`${B.btnG} flex-none`} type="button" onClick={() => setApplied(checkCode(code))}>{w.t("Apply", "Pakai")}</button>
          </span>
        </label>
        {applied && !applied.ok && applied.error && <p className={B.err} role="alert">{w.t(applied.error.en, applied.error.id)}</p>}
        {applied?.ok && <ul className="m-0 flex list-none flex-col gap-1 p-0" role="status">{applied.lines.map((l) => <li key={l.en} className={B.ok}>✓ {w.t(l.en, l.id)}</li>)}</ul>}
        <p className={B.fine}>{w.t("One code per payment. A creator code takes 10% off one month. A webinar ticket (Rp 100.000) is credited in full, and the first 10 webinar buyers also get 20% off the first month.", "Satu kode per pembayaran. Kode kreator memberi diskon 10% untuk satu bulan. Tiket webinar (Rp 100.000) dikreditkan penuh, dan 10 pembeli webinar pertama juga mendapat diskon 20% untuk bulan pertama.")}</p>
      </section>
      <section className={B.card}>
        <dl className={B.dl}>
          <dt>{w.t("Full plan, first month", "Paket lengkap, bulan pertama")}</dt><dd>{priceTbc(w)}</dd>
          {applied?.ok && applied.pctOff > 0 && <><dt>{w.t("Discount", "Diskon")}</dt><dd>{applied.pctOff}%</dd></>}
          {applied?.ok && applied.credit > 0 && <><dt>{w.t("Webinar ticket", "Tiket webinar")}</dt><dd>− {rp(applied.credit)}</dd></>}
          <dt>{w.t("You pay today", "Dibayar hari ini")}</dt><dd className="font-bold!">{total === null ? priceTbc(w) : rp(total)}</dd>
        </dl>
        <button className={B.btnWide} type="button" onClick={pay}>{method === "qris" ? w.t("Pay with QRIS", "Bayar dengan QRIS") : w.t("Continue to payment", "Lanjut ke pembayaran")}</button>
        <p className={B.fine}>{w.t("No refunds. Cancel any time: the plan stops renewing and runs to the end of the month you paid for.", "Tidak ada pengembalian dana. Batalkan kapan saja: paket tidak diperpanjang dan tetap berjalan sampai akhir bulan yang sudah dibayar.")}</p>
      </section>
    </>
  );
}

function Done({ w, lang, child, whatsapp, onGo }: { w: Words; lang: Lang; child: string; whatsapp: string; onGo: (v: BillingView) => void }) {
  const p = usePlan(), r = p.receipts[0];
  return (
    <section className={B.card} role="status">
      <span className={B.eye}>{w.t("Sample payment", "Contoh pembayaran")}</span>
      <h1 className={B.h1}>{w.t(`${child} is on the full plan`, `${child} memakai paket lengkap`)}</h1>
      <div className={PREVIEW_NOTE}>{w.t("Preview: no payment was taken.", "Pratinjau: tidak ada pembayaran yang diambil.")}</div>
      <p>{w.t("Every lesson, checkpoint, the AI tutor and the full planner are open now.", "Semua pelajaran, checkpoint, tutor AI, dan perencana lengkap sudah terbuka.")}</p>
      <p>{renewLine(w, lang, p.method, p.renewsOn, whatsapp)}</p>
      {r && <p className={B.fine}>{w.t("Receipt", "Kuitansi")} {r.id} · {fmt(r.date, lang)} · {methodName(w, r.method)}</p>}
      <div className={B.row}>
        <button className={B.btn} type="button" onClick={() => onGo("home")}>{w.t("Back to the dashboard", "Kembali ke dasbor")}</button>
        <button className={B.btnG} type="button" onClick={() => onGo("receipts")}>{w.t("Receipts", "Kuitansi")}</button>
      </div>
    </section>
  );
}

function Cancel({ w, lang, child, onGo, toast }: { w: Words; lang: Lang; child: string; onGo: (v: BillingView) => void; toast: (t: string) => void }) {
  const p = usePlan();
  if (p.kind !== "full" || p.cancelled) return (
    <section className={B.card}>
      <h1 className={B.h1}>{w.t("Nothing to cancel", "Tidak ada yang perlu dibatalkan")}</h1>
      <p>{p.kind === "free" ? w.t(`${child} is on the free plan. There is no payment to stop.`, `${child} memakai paket gratis. Tidak ada pembayaran yang perlu dihentikan.`)
        : p.kind === "beta" ? w.t("The beta doesn't renew, so there is nothing to stop.", "Beta tidak diperpanjang, jadi tidak ada yang perlu dihentikan.")
        : w.t(`Already cancelled. The full plan ends on ${fmt(p.renewsOn, lang)}.`, `Sudah dibatalkan. Paket lengkap berakhir pada ${fmt(p.renewsOn, lang)}.`)}</p>
      <div className={B.row}><button className={B.btnG} type="button" onClick={() => onGo("home")}>{w.t("Back to the dashboard", "Kembali ke dasbor")}</button></div>
    </section>
  );
  return (
    <section className={`${B.card} border-[#f0c4b4]!`}>
      <span className={B.eye}>{w.t("Cancel plan", "Batalkan paket")}</span>
      <h1 className={B.h1}>{w.t("Stop renewing the full plan?", "Hentikan perpanjangan paket lengkap?")}</h1>
      <ul className="m-0 flex flex-col gap-2 pl-5 text-[15px] leading-[1.5] text-[#4e6667]">
        <li>{w.t(`It stops renewing. Nothing more is charged after today.`, `Paket tidak diperpanjang. Tidak ada tagihan lagi setelah hari ini.`)}</li>
        <li>{w.t(`${child} keeps the full plan until ${fmt(p.renewsOn, lang)}, then moves to the free plan. Progress is kept.`, `${child} tetap memakai paket lengkap sampai ${fmt(p.renewsOn, lang)}, lalu pindah ke paket gratis. Kemajuan belajar tetap tersimpan.`)}</li>
        <li><b>{w.t("No refunds: the month already paid for is not paid back.", "Tidak ada pengembalian dana: bulan yang sudah dibayar tidak dikembalikan.")}</b></li>
      </ul>
      <div className={B.row}>
        <button className={B.btnRed} type="button" onClick={() => { planStore.cancel(); toast(w.t(`Cancelled. The full plan ends on ${fmt(p.renewsOn, lang)}.`, `Dibatalkan. Paket lengkap berakhir pada ${fmt(p.renewsOn, lang)}.`)); onGo("home"); }}>{w.t("Yes, stop renewing", "Ya, hentikan")}</button>
        <button className={B.btnG} type="button" onClick={() => onGo("home")}>{w.t("Keep my plan", "Tetap berlangganan")}</button>
      </div>
    </section>
  );
}

function Receipts({ w, lang, toast }: { w: Words; lang: Lang; toast: (t: string) => void }) {
  const p = usePlan();
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className={B.eye}>{w.t("Billing", "Tagihan")}</span>
        <h1 className={B.h1}>{w.t("Receipts", "Kuitansi")}</h1>
        <p className={B.fine}>{w.t("Sample receipts. Amounts show once prices are set.", "Contoh kuitansi. Jumlah tampil setelah harga ditetapkan.")}</p>
      </div>
      {p.receipts.length === 0 && <section className={B.card}><p>{w.t("No receipts yet.", "Belum ada kuitansi.")}</p></section>}
      {p.receipts.map((r) => (
        <section key={r.id} className={B.card}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <b className="text-[16px] font-bold text-[#0f3d40]">{fmt(r.date, lang)}</b>
            <span className={`${TAG} bg-[#f2f0e9] text-[#4e6667]`}>{w.t("Sample", "Contoh")}</span>
          </div>
          <dl className={B.dl}>
            <dt>{w.t("Receipt", "Kuitansi")}</dt><dd className="font-mono">{r.id}</dd>
            <dt>{w.t("Plan", "Paket")}</dt><dd>{planName(w, r.plan)}{w.t(", one month", ", satu bulan")}</dd>
            <dt>{w.t("Paid with", "Dibayar dengan")}</dt><dd>{methodName(w, r.method)}</dd>
            {r.note && <><dt>{w.t("Discount", "Diskon")}</dt><dd>{w.t(r.note.en, r.note.id)}</dd></>}
            <dt>{w.t("Amount", "Jumlah")}</dt><dd>{priceTbc(w)}</dd>
          </dl>
          <div className={B.row}><button className={B.btnG} type="button" onClick={() => toast(w.t("Sample: in the app this downloads a PDF receipt.", "Contoh: di aplikasi ini mengunduh kuitansi PDF."))}>{w.t("Download PDF", "Unduh PDF")}</button></div>
        </section>
      ))}
    </>
  );
}
