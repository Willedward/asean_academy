"use client";

/* The pieces the plans, pay and payment status pages share (brand look, Bahasa first with EN). They follow William's
 * components/payments/pay-form.tsx: the exact amount with its own Copy button, QRIS or bank transfer, the overseas
 * details, the screenshot upload. Rules: billing/pay-rules.ts. */
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { Lang, Words } from "../parent/parent-data";
import {
  HOLD_DAYS, IMAGE_TYPES, PRICES, REVIEW_DAYS, TIERS, TIER_NAME, amountDigits, checkImage, rp, splitAmount,
  type ImageProblem, type Length, type PayMethod, type PayStatus, type Tier,
} from "../../billing/pay-rules";
import { B, monthNames } from "../signup/signup-parts";

export const fmtDay = (d: Date, l: Lang) => `${d.getDate()} ${monthNames(l)[d.getMonth()]} ${d.getFullYear()}`;
export const TAG = "inline-flex items-center rounded-full px-[10px] py-[3px] text-[12px] font-bold";
export const PREVIEW = "flex items-start gap-2 rounded-[12px] border border-dashed border-[#c87a1e] bg-[#fdf1de] px-3 py-2 text-[14px] font-semibold leading-[1.4] text-[#8a5413]";

export function PreviewNote({ children }: { children: ReactNode }) {
  return <div className={PREVIEW} role="note">{children}</div>;
}

/** Copies for real; says "Copied" for 2 seconds. */
export function CopyButton({ w, text, label, wide }: { w: Words; text: string; label: string; wide?: boolean }) {
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <button className={wide ? B.btnGWide : B.btnG} type="button" aria-live="polite"
      onClick={() => { void navigator.clipboard?.writeText(text).catch(() => {}); setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 2000); }}>
      {done ? w.t("Copied", "Tersalin") : label}
    </button>
  );
}

export const planLabel = (w: Words, tier: Tier, length: Length) =>
  `${TIER_NAME[tier]}, ${length === "monthly" ? w.t("one month", "satu bulan") : w.t("until the April test", "sampai tes April")}`;

export const statusName = (w: Words, s: PayStatus) => ({
  awaiting_approval: w.t("Being checked", "Sedang dicek"),
  approved: w.t("Approved", "Disetujui"),
  rejected: w.t("Not approved", "Tidak disetujui"),
  refunded: w.t("Refunded", "Dikembalikan"),
  expired: w.t("Closed", "Ditutup"),
})[s];
export const STATUS_TONE: Record<PayStatus, string> = {
  awaiting_approval: "bg-[#fdf0d5] text-[#7a4a0c]",
  approved: "bg-[#e6f0ef] text-[#176f77]",
  rejected: "bg-[#fbecea] text-[#a3291d]",
  refunded: "bg-[#f2f0e9] text-[#4e6667]",
  expired: "bg-[#f2f0e9] text-[#4e6667]",
};
/** An approved plan's time: "ending" in its last 7 days, "ended" after (look check 25 Dec 2026, PARA-06). */
export type PlanTime = "ending" | "ended";
const TIME_TAG: Record<PlanTime, { tone: string; en: string; id: string }> = {
  ending: { tone: "bg-[#fdf0d5] text-[#7a4a0c]", en: "Ending soon", id: "Segera berakhir" },
  ended: { tone: "bg-[#f2f0e9] text-[#4e6667]", en: "Ended", id: "Berakhir" },
};
export function StatusTag({ w, s, time }: { w: Words; s: PayStatus; time?: PlanTime }) {
  if (s === "approved" && time) return <span className={`${TAG} ${TIME_TAG[time].tone}`}>{w.t(TIME_TAG[time].en, TIME_TAG[time].id)}</span>;
  return <span className={`${TAG} ${STATUS_TONE[s]}`}>{statusName(w, s)}</span>;
}

/** The amount with its 3-digit code spelled out, e.g. "Rp 549.000 + unique code 404" (PARA-08). The code's purpose is
 * the one ExactAmount already gives: it lets us match the payment. */
export function CodeLine({ w, base, code }: { w: Words; base: number; code: number }) {
  const c = String(code).padStart(3, "0");
  return <span className="block text-[13px] font-medium text-[#4e6667]">{w.t(`${rp(base)} + your 3-digit code ${c}, so we can match your payment`, `${rp(base)} + kode unik ${c}, supaya pembayaran Anda mudah kami cocokkan`)}</span>;
}

/* ---------------- step 1: the plan ---------------- */

export interface Choice { tier: Tier; length: Length }
/** The four paid plans as radio cards. */
export function PlanPicker({ w, choice, onPick }: { w: Words; choice: Choice | null; onPick: (c: Choice) => void }) {
  const opts: Choice[] = TIERS.flatMap((tier) => (["monthly", "until_test"] as const).map((length) => ({ tier, length })));
  return (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label={w.t("Plan", "Paket")}>
      {opts.map((o) => {
        const on = choice?.tier === o.tier && choice.length === o.length;
        return (
          <button key={`${o.tier}-${o.length}`} type="button" role="radio" aria-checked={on} className={B.pick} onClick={() => onPick(o)}>
            <b className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>{planLabel(w, o.tier, o.length)}</span>
              <span className="tabular-nums">{rp(PRICES[o.tier][o.length])}</span>
            </b>
            <small>{o.length === "monthly"
              ? w.t("One month of access from the day we approve your payment.", "Akses satu bulan sejak pembayaran Anda kami setujui.")
              : w.t("Paid once. Access until the April test.", "Sekali bayar. Akses sampai tes April.")}</small>
            {o.tier === "practice_tutor" && <small>{w.t("Includes the AI tutor, up to 50 messages a day.", "Termasuk tutor AI, hingga 50 pesan per hari.")}</small>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- step 2: how to pay ---------------- */

/** The exact amount, the last 3 digits marked, with its own Copy button. */
export function ExactAmount({ w, amount, typed }: { w: Words; amount: number; typed?: boolean }) {
  const { head, tail } = splitAmount(amount);
  return (
    <div className={B.soft}>
      <p>{typed ? w.t("Type exactly this amount", "Ketik tepat sejumlah ini") : w.t("Transfer exactly this amount", "Transfer tepat sejumlah ini")}</p>
      <p className="text-[34px]! font-bold! leading-tight! tracking-[-0.01em] tabular-nums" data-li-amount>
        {head}<span className="rounded-[6px] bg-[#fdf0d5] px-[3px] text-[#7a4a0c]">{tail}</span>
      </p>
      <div className={B.row}><CopyButton w={w} label={w.t("Copy amount", "Salin jumlah")} text={amountDigits(amount)} /></div>
      <p className="font-semibold">{w.t("Please pay this exact amount, including the last 3 digits, so we can match your payment.", "Mohon bayar tepat sejumlah ini, termasuk 3 angka terakhir, supaya pembayaran Anda mudah kami cocokkan.")}</p>
      <p className={B.fine}>{w.t(`The last 3 digits are your own code. We keep this amount for you for ${HOLD_DAYS} days, even if you reload the page.`, `3 angka terakhir adalah kode unik Anda. Jumlah ini kami simpan untuk Anda selama ${HOLD_DAYS} hari, walaupun halaman dimuat ulang.`)}</p>
    </div>
  );
}

/** Sample bank details (staff set the real ones in Admin › Payments). // NEW: PaymentOptions.bank */
export const SAMPLE_BANK = { bank: "BCA", number: "1234567890", holder: "NextScholar (contoh)", note: { en: "Sample details. The real account shows here.", id: "Contoh saja. Rekening asli tampil di sini." } };

export function BankDetails({ w }: { w: Words }) {
  return (
    <dl className={B.dl}>
      <dt>{w.t("Bank", "Bank")}</dt><dd>{SAMPLE_BANK.bank}</dd>
      <dt>{w.t("Account number", "Nomor rekening")}</dt>
      <dd className="flex flex-wrap items-center gap-2"><span className="text-[20px] font-bold tracking-[0.02em] tabular-nums">{SAMPLE_BANK.number}</span><CopyButton w={w} label={w.t("Copy account number", "Salin nomor rekening")} text={SAMPLE_BANK.number} /></dd>
      <dt>{w.t("Account holder", "Atas nama")}</dt><dd>{SAMPLE_BANK.holder}</dd>
      <dt>{w.t("Note", "Catatan")}</dt><dd className="font-medium!">{w.t(SAMPLE_BANK.note.en, SAMPLE_BANK.note.id)}</dd>
    </dl>
  );
}

/** A drawn stand-in for the QRIS image staff upload (not a working code). */
export function QrisSample({ w }: { w: Words }) {
  const n = 21, cells: [number, number][] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const finder = (a: number, b: number) => a >= 0 && a < 7 && b >= 0 && b < 7;
    if (finder(x, y) || finder(x - 14, y) || finder(x, y - 14)) continue;
    if ((x * 7 + y * 13 + x * y) % 5 < 2) cells.push([x, y]);
  }
  const eye = (x: number, y: number) => <g key={`${x}-${y}`}><rect x={x} y={y} width={7} height={7} fill="#0f3d40" /><rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" /><rect x={x + 2} y={y + 2} width={3} height={3} fill="#0f3d40" /></g>;
  return (
    <figure className="m-0 mx-auto flex w-full max-w-[300px] flex-col items-center gap-2 rounded-[16px] border border-[#e4e1d8] bg-white p-4">
      <span className="text-[15px] font-bold tracking-[0.08em] text-[#0f3d40]">QRIS</span>
      <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="w-full max-w-[220px]" role="img" aria-label={w.t("Sample QRIS code (not a real code)", "Contoh kode QRIS (bukan kode asli)")}>
        <rect x={-1} y={-1} width={n + 2} height={n + 2} fill="#fff" />
        {cells.map(([x, y]) => <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="#0f3d40" />)}
        {eye(0, 0)}{eye(14, 0)}{eye(0, 14)}
      </svg>
      <figcaption className="text-center text-[13px] font-semibold text-[#4e6667]">NextScholar · {w.t("sample, not a real code", "contoh, bukan kode asli")}</figcaption>
    </figure>
  );
}

/** Step 2 as William's PayInstructions: the bank account or the QRIS code, the exact amount, three steps. */
export function PayInstructions({ w, method, amount }: { w: Words; method: "qris" | "bank_transfer"; amount: number }) {
  const review = w.t(REVIEW_DAYS.en, REVIEW_DAYS.id);
  if (method === "bank_transfer") return (
    <>
      <BankDetails w={w} />
      <ExactAmount w={w} amount={amount} />
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
        <li>{w.t("Open your bank app and transfer to the account above.", "Buka aplikasi bank Anda, lalu transfer ke rekening di atas.")}</li>
        <li>{w.t("Type the exact amount above, then send.", "Ketik jumlah persis seperti di atas, lalu kirim.")}</li>
        <li>{w.t("Take a screenshot of the success screen and upload it below.", "Screenshot bukti transfernya, lalu unggah di bawah.")}</li>
      </ol>
      <p className={B.fine}>{w.t(`We check it and open the plan within ${review}.`, `Kami cek dan buka paketnya dalam ${review}.`)}</p>
    </>
  );
  return (
    <>
      <QrisSample w={w} />
      <ExactAmount w={w} amount={amount} typed />
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-[15px] leading-[1.5]">
        <li>{w.t("Open your bank or e-wallet app and scan the code.", "Buka aplikasi bank atau e-wallet Anda, lalu scan kodenya.")}</li>
        <li>{w.t("Type the amount above, then pay.", "Ketik jumlah di atas, lalu bayar.")}</li>
        <li>{w.t("Take a screenshot of the success screen. It should show the time and the transaction number.", "Screenshot bukti bayarnya. Pastikan jam dan nomor transaksinya kelihatan.")}</li>
      </ol>
      <p className={B.fine}>{w.t(`We check it and open the plan within ${review}.`, `Kami cek dan buka paketnya dalam ${review}.`)}</p>
    </>
  );
}

/** Sample overseas details (staff write them in Admin; plain text). // NEW: PaymentOptions.overseas_details */
const OVERSEAS = "Wise (contoh)\nNama: NextScholar\nEmail Wise: nextscholar1@gmail.com";

export function Overseas({ w, amount, on, setOn }: { w: Words; amount: number; on: boolean; setOn: (v: boolean) => void }) {
  return (
    <details className={B.soft}>
      <summary className="cursor-pointer text-[15px] font-semibold">{w.t("Paying from outside Indonesia?", "Bayar dari luar Indonesia?")}</summary>
      <p>{w.t("Many Thai and other bank apps can scan QRIS directly. Try that first.", "Banyak aplikasi bank di Thailand dan negara lain bisa langsung scan QRIS. Coba itu dulu.")}</p>
      <p>{w.t("Otherwise, pay with these details:", "Kalau tidak bisa, bayar ke sini:")}</p>
      <p className="whitespace-pre-line rounded-[12px] bg-white p-3 font-semibold [overflow-wrap:anywhere]">{OVERSEAS}</p>
      <p>{w.t(`Prices are in Indonesian rupiah. Send ${rp(amount)}; your bank app or Wise converts it from your currency.`, `Harga dalam rupiah. Kirim ${rp(amount)}; aplikasi bank atau Wise akan menghitung dari mata uang Anda.`)}</p>
      <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
        <input type="checkbox" className="mt-1 size-5 flex-none" checked={on} onChange={(e) => setOn(e.target.checked)} />
        <span>{w.t("I paid with these details instead. I'll upload the transfer receipt below.", "Saya bayar lewat cara ini. Bukti transfernya saya unggah di bawah.")}</span>
      </label>
    </details>
  );
}

export const methodName = (w: Words, m: PayMethod) => (m === "qris" ? "QRIS" : m === "bank_transfer" ? w.t("Bank transfer", "Transfer bank") : w.t("Overseas transfer", "Transfer dari luar negeri"));

/* ---------------- the screenshot ---------------- */

/** Picks a screenshot and shows it on this device only (the preview never sends it). */
export function ScreenshotPick({ w, label, onFile }: { w: Words; label: string; onFile: (ok: boolean) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<ImageProblem>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <div className="flex flex-col gap-2">
      <label className={B.fld}>{label}
        <input className={B.input} type="file" accept={IMAGE_TYPES.join(",")}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (url) URL.revokeObjectURL(url);
            if (!f) { setUrl(null); setName(""); setProblem(null); onFile(false); return; }
            const p = checkImage(f);
            setProblem(p); setName(f.name);
            setUrl(p ? null : URL.createObjectURL(f));
            onFile(!p);
          }} />
      </label>
      {problem && <p className={B.err} role="alert">{problem === "type" ? w.t("Choose a JPEG, PNG or WebP image.", "Pilih gambar JPEG, PNG, atau WebP.") : w.t("The image must be 2 MB or smaller.", "Ukuran gambar maksimal 2 MB.")}</p>}
      {url && (
        <figure className="m-0 flex items-center gap-3 rounded-[12px] border border-[#e4e1d8] bg-white p-2">
          <img src={url} alt={w.t("Your screenshot", "Screenshot Anda")} className="h-20 w-16 flex-none rounded-[8px] object-cover" />
          <figcaption className="min-w-0 text-[14px] font-semibold [overflow-wrap:anywhere]">{name}<span className="block text-[13px] font-medium text-[#4e6667]">{w.t("Shown on this device only. The preview sends nothing.", "Hanya tampil di perangkat ini. Pratinjau tidak mengirim apa pun.")}</span></figcaption>
        </figure>
      )}
    </div>
  );
}

/** "Questions or problems" at the foot of every money page. */
export function ContactLine({ w }: { w: Words }) {
  return <p className={B.fine}>{w.t("Questions or problems: ", "Ada pertanyaan atau kendala: ")}<b className="font-semibold">nextscholar1@gmail.com</b></p>;
}
