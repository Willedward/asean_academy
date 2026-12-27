"use client";

/* The parent's private payment status page, as William's /pay/status (components/payments/pay-status.tsx and
 * upgrade-plan.tsx), in our brand look, Bahasa first. No sign-in: the private link is the key.
 *   awaiting_approval  "We're checking your payment" (1-2 days)
 *   rejected           the reason, and a new screenshot from the same page
 *   approved           the confirmation (reference, plan, amount, access dates), the child's sign-up link, print;
 *                      the renewal line in the last 7 days; upgrade to Practice + AI Tutor (pay the difference)
 *   approved, ended    the plan ended: back to the free plan, progress kept, pay again
 *   refunded, expired
 *   lost               "Lost your status link?" (a gap in William's flow: // NEW, see the notes)
 * Rules: billing/pay-rules.ts. State: billing/plan-store.ts. */
import { useState } from "react";

import type { Lang, Words } from "../parent/parent-data";
import {
  CONTACT_EMAIL, PRICES, REJECT_CLOSE_DAYS, REVIEW_DAYS, TIER_NAME, accessPhase, addDays, addMonth, daysUntil, makeReference, priceOf, rp,
  sampleCode, statusLink, upgradeQuote, withCode, type PayStatus,
} from "../../billing/pay-rules";
import { SAMPLE_CHILD_EMAIL, SAMPLE_PARENT, planStore, usePlan, type Payment } from "../../billing/plan-store";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";
import { TickIcon } from "../../components/brand-ui";
import { CodeLine, ContactLine, CopyButton, PayInstructions, PreviewNote, ScreenshotPick, StatusTag, fmtDay, methodName, planLabel } from "./billing-parts";

const REASONS = {
  amount: { en: "The amount on the screenshot is different from the amount to pay. Please check the last 3 digits.", id: "Jumlah di screenshot berbeda dengan jumlah yang harus dibayar. Mohon cek 3 angka terakhirnya." },
  blurry: { en: "We can't read the screenshot. Please send one that shows the time and the transaction number.", id: "Screenshot-nya kurang jelas. Mohon kirim yang menunjukkan jam dan nomor transaksinya." },
};

function LostLink({ w, open }: { w: Words; open?: boolean }) {
  return (
    <details className="rounded-[16px] border border-[#e4e1d8] bg-white px-4 py-3" open={open}>
      <summary className="cursor-pointer text-[16px] font-semibold">{w.t("Lost your status link?", "Link status Anda hilang?")}</summary>
      <div className="mt-2 flex flex-col gap-2 text-[15px] leading-[1.55]">
        <p className="m-0">{w.t("First search your WhatsApp and email for \u201cNSP-\u201d. Our messages about a payment carry its reference and the link.", "Coba cari dulu \u201cNSP-\u201d di WhatsApp dan email Anda. Pesan kami soal pembayaran selalu berisi nomor referensi dan link-nya.")}</p>
        <p className="m-0">{w.t(`Still can't find it? Write to ${CONTACT_EMAIL} with your child's email and the day you paid. We send the link again, only to the WhatsApp number you gave when you paid.`, `Masih tidak ketemu? Kirim email ke ${CONTACT_EMAIL} berisi email anak Anda dan tanggal Anda membayar. Link-nya kami kirim ulang, hanya ke nomor WhatsApp yang Anda isi saat membayar.`)}</p>
        <p className={B.fine}>{w.t("We never send a status link to a new number, so nobody else can see your child's plan.", "Link status tidak pernah kami kirim ke nomor baru, supaya orang lain tidak bisa melihat paket anak Anda.")}</p>
      </div>
    </details>
  );
}

function Upgrade({ w, p, today }: { w: Words; p: Payment; today: Date }) {
  const [open, setOpen] = useState(false), [tutor, setTutor] = useState(false), [shot, setShot] = useState(false), [tried, setTried] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const left = p.endsOn ? Math.max(1, daysUntil(p.endsOn, today) + 1) : 30;
  const months = p.length === "until_test" && p.endsOn ? Math.max(1, Math.ceil(left / 30)) : 0;
  const base = upgradeQuote(p.length, left, months), code = sampleCode(`up-${p.ref}`), amount = withCode(base, code);
  if (sent) return (
    <section className={B.card} role="status">
      <h2 className={B.h2}>{w.t("Your upgrade is being checked", "Upgrade Anda sedang dicek")}</h2>
      <p>{w.t(`We received the upgrade payment ${sent} and will open it within ${REVIEW_DAYS.en}.`, `Pembayaran upgrade ${sent} sudah kami terima dan akan kami buka dalam ${REVIEW_DAYS.id}.`)}</p>
    </section>
  );
  return (
    <section className={B.card} aria-labelledby="st-up">
      <h2 className={B.h2} id="st-up">{w.t("Upgrade to Practice + AI Tutor", "Upgrade ke Practice + AI Tutor")}</h2>
      <p>{w.t(`You pay only the difference for the time left. Access still ends after ${p.endsOn ? fmtDay(p.endsOn, "en") : ""}.`, `Anda cukup bayar selisihnya untuk sisa waktu. Akses tetap berakhir setelah ${p.endsOn ? fmtDay(p.endsOn, "id") : ""}.`)}</p>
      <button type="button" role="radio" aria-checked={open} className={B.pick} onClick={() => setOpen(true)}>
        <b>{w.t(`${TIER_NAME.practice_tutor}, ${p.length === "monthly" ? "this month" : "until the test"} · pay ${rp(base)}`, `${TIER_NAME.practice_tutor}, ${p.length === "monthly" ? "bulan ini" : "sampai tes"} · bayar ${rp(base)}`)}</b>
        <small>{months ? w.t(`${rp(PRICES.practice_tutor.perMonth - PRICES.practice.perMonth)} for each of the ${months} months left.`, `${rp(PRICES.practice_tutor.perMonth - PRICES.practice.perMonth)} untuk tiap bulan dari ${months} bulan tersisa.`) : w.t(`${left} days left this month.`, `Sisa ${left} hari bulan ini.`)}</small>
      </button>
      {open && <>
        <PayInstructions w={w} method={p.method === "bank_transfer" ? "bank_transfer" : "qris"} amount={amount} />
        <label className="flex items-start gap-3 text-[15px] leading-[1.45]">
          <input type="checkbox" className="mt-1 size-5 flex-none" checked={tutor} onChange={(e) => setTutor(e.target.checked)} />
          <span>{w.t("I understand that the AI tutor can make mistakes, and that my child's messages to it are sent to Google (Gemini).", "Saya paham bahwa tutor AI bisa keliru, dan pesan anak saya ke tutor AI dikirim ke Google (Gemini).")}</span>
        </label>
        <ScreenshotPick w={w} label={w.t("Screenshot or receipt of your payment (JPEG, PNG or WebP, up to 2 MB)", "Screenshot atau bukti bayar (JPEG, PNG, atau WebP, maks. 2 MB)")} onFile={setShot} />
        {tried && (!tutor || !shot) && <p className={B.err} role="alert">{!tutor ? w.t("Tick the AI tutor box.", "Centang kotak tutor AI.") : w.t("Add the screenshot of your payment.", "Tambahkan screenshot bukti bayar Anda.")}</p>}
        <button type="button" className={B.btnWide} onClick={() => { setTried(true); if (tutor && shot) setSent(makeReference(`up-${p.ref}-${today.getTime()}`)); }}>{w.t("I've paid the difference", "Saya sudah bayar selisihnya")}</button>
        <p className={B.fine}>{w.t(`Payments can't be refunded. We check it and open the new plan within ${REVIEW_DAYS.en}.`, `Pembayaran tidak bisa dikembalikan. Kami cek dan buka paket barunya dalam ${REVIEW_DAYS.id}.`)}</p>
      </>}
    </section>
  );
}

export function StatusView({ w, lang, p, today, onPayAgain, onReupload, toast, onHome, onPlans }: {
  w: Words; lang: Lang; p: Payment | null; today: Date;
  onPayAgain: () => void; onReupload: (ref: string) => void; toast: (t: string) => void;
  /** The next step after an approved payment (the parent home), and the way back from a lost link. Hidden when not given. */
  onHome?: () => void; onPlans?: () => void;
}) {
  const [shot, setShot] = useState(false), [tried, setTried] = useState(false);
  const d = (x?: Date) => (x ? fmtDay(x, lang) : "");
  if (!p) return (
    <div className="flex flex-col gap-4">
      <h1 className={B.h1}>{w.t("This status link is incomplete", "Link status ini tidak lengkap")}</h1>
      <p className={B.err} role="alert">{w.t("Open the full link you saved. Can't find it? Here is how to get it again.", "Buka link lengkap yang Anda simpan. Tidak ketemu? Begini cara mendapatkannya lagi.")}</p>
      <LostLink w={w} open />
      <div className={B.row}>
        <a className={B.btn} href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(w.t("New status link", "Link status baru"))}`}>{w.t("Email us for a new link", "Minta link baru lewat email")}</a>
        {onPlans && <button type="button" className={B.btnG} onClick={onPlans}>{w.t("See plans", "Lihat paket")}</button>}
      </div>
      <ContactLine w={w} />
    </div>
  );
  const phase = p.status === "approved" ? accessPhase(p.endsOn ?? null, today) : "none";
  const time = phase === "ended" ? "ended" as const : phase === "renew" ? "ending" as const : undefined;
  const link = statusLink(p.token);
  /* PARA-07, PARB-04: one filled "Pay again" with the plan's price wherever paying again applies */
  const payAgain = <button type="button" className={B.btn} onClick={onPayAgain}>{w.t(`Pay again · ${rp(priceOf(p.tier, p.length))}`, `Bayar lagi · ${rp(priceOf(p.tier, p.length))}`)}</button>;
  /* PARA-05: the title says the state */
  const title = p.status === "awaiting_approval" ? w.t("We're checking your payment", "Pembayaran Anda sedang kami cek")
    : p.status === "rejected" ? w.t("We couldn't confirm your payment", "Pembayaran Anda belum bisa kami pastikan")
    : p.status === "refunded" ? w.t("Payment refunded", "Pembayaran sudah dikembalikan")
    : p.status === "expired" ? w.t("This payment is closed", "Pembayaran ini sudah ditutup")
    : phase === "ended" ? w.t("This plan has ended", "Paket ini sudah berakhir")
    : phase === "renew" ? w.t("Your plan ends soon", "Paket Anda segera berakhir")
    : w.t("Payment approved", "Pembayaran disetujui");
  const amount = <dd className="tabular-nums">{rp(p.amount)}{p.code > 0 && <CodeLine w={w} base={p.base} code={p.code} />}</dd>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2"><span className={B.eye}>{p.ref}</span><StatusTag w={w} s={p.status} time={time} /></span>
        <h1 className={`${B.h1} flex items-center gap-2`}>
          {p.status === "approved" && phase !== "ended" && phase !== "renew" && <span aria-hidden className="grid size-8 flex-none place-items-center rounded-full bg-[#e6f0ef] text-[#17796f]"><TickIcon className="size-5" /></span>}
          {title}
        </h1>
      </div>

      {p.status === "approved" && phase !== "ended" && phase !== "renew" && (
        <section className={`${B.card} border-[#b9d9d4]!`} role="status" aria-label={w.t("What happens now", "Langkah berikutnya")}>
          <p className="font-semibold">{w.t(`The plan is open now${p.endsOn ? `, until ${d(p.endsOn)}` : ""}. Your child signs in with ${p.childEmail}.`, `Paketnya sudah terbuka${p.endsOn ? ` sampai ${d(p.endsOn)}` : ""}. Anak Anda masuk dengan ${p.childEmail}.`)}</p>
          {onHome && <div className={B.row}><button type="button" className={B.btn} onClick={onHome}>{w.t("Go to parent home", "Ke beranda orang tua")}</button></div>}
        </section>
      )}

      {p.status === "awaiting_approval" && (
        <section className={B.card} role="status" aria-label={w.t("Payment details", "Rincian pembayaran")}>
          <p>{w.t(`We match your screenshot with our bank account by hand and open the plan within ${REVIEW_DAYS.en}. Come back to this page to see the result.`, `Screenshot Anda kami cocokkan manual dengan rekening kami, lalu paketnya kami buka dalam ${REVIEW_DAYS.id}. Kembali ke halaman ini untuk melihat hasilnya.`)}</p>
          <dl className={B.dl}>
            <dt>{w.t("Plan", "Paket")}</dt><dd>{planLabel(w, p.tier, p.length)}</dd>
            <dt>{w.t("Amount", "Jumlah")}</dt>{amount}
            <dt>{w.t("Paid with", "Dibayar lewat")}</dt><dd>{methodName(w, p.method)}</dd>
            <dt>{w.t("Sent on", "Dikirim")}</dt><dd>{d(p.submitted)}</dd>
            <dt>{w.t("For", "Untuk")}</dt><dd>{p.childEmail}</dd>
          </dl>
          <p className={B.fine}>{w.t("Paid twice by mistake, or the wrong child's email? Write to us with this reference. We fix the email or send the money back.", "Tidak sengaja bayar dua kali, atau email anaknya salah? Hubungi kami dengan nomor referensi ini. Email akan kami perbaiki atau uangnya kami kembalikan.")}</p>
        </section>
      )}

      {p.status === "rejected" && (
        <section className={B.card} aria-labelledby="st-again">
          <h2 className={B.h2} id="st-again">{w.t("Send a new screenshot", "Kirim screenshot baru")}</h2>
          {p.reason && <p className={B.err}>{w.t(p.reason.en, p.reason.id)}</p>}
          <p>{w.t(`Send a new screenshot here. If nothing comes within ${REJECT_CLOSE_DAYS} days, this payment closes.`, `Kirim screenshot baru di sini. Kalau dalam ${REJECT_CLOSE_DAYS} hari tidak ada kiriman baru, pembayaran ini ditutup.`)}</p>
          <ScreenshotPick w={w} label={w.t("Send a new screenshot (JPEG, PNG or WebP, up to 2 MB)", "Kirim screenshot baru (JPEG, PNG, atau WebP, maks. 2 MB)")} onFile={setShot} />
          {tried && !shot && <p className={B.err} role="alert">{w.t("Add the new screenshot.", "Tambahkan screenshot barunya.")}</p>}
          <button type="button" className={B.btnWide} onClick={() => { setTried(true); if (shot) onReupload(p.ref); }}>{w.t("Send new screenshot", "Kirim screenshot baru")}</button>
        </section>
      )}

      {p.status === "approved" && phase === "ended" && (
        <section className={`${B.card} border-[#f0c4b4]!`} role="status">
          <p>{w.t(`Access ended after ${d(p.endsOn)}. Your child is back on the free plan, and all their progress is kept.`, `Akses berakhir setelah ${d(p.endsOn)}. Anak Anda kembali ke paket gratis, dan semua kemajuan belajarnya tetap tersimpan.`)}</p>
          <div className={B.row}>{payAgain}</div>
        </section>
      )}
      {p.status === "approved" && phase === "renew" && p.endsOn && (
        <section className={`${B.card} border-[#e8c98f]! bg-[#fdf0d5]!`} role="status">
          <p className="font-semibold">{w.t(`Access ends after ${d(p.endsOn)} (${daysUntil(p.endsOn, today)} days left). Nothing renews by itself.`, `Akses berakhir setelah ${d(p.endsOn)} (${daysUntil(p.endsOn, today)} hari lagi). Tidak ada perpanjangan otomatis.`)}</p>
          <div className={B.row}>{payAgain}{onHome && <button type="button" className={B.btnG} onClick={onHome}>{w.t("Go to parent home", "Ke beranda orang tua")}</button>}</div>
        </section>
      )}
      {p.status === "approved" && (
        <section className={B.card} aria-labelledby="st-ok">
          <h2 className={B.h2} id="st-ok">{w.t("Payment confirmation", "Konfirmasi pembayaran")}</h2>
          <dl className={B.dl}>
            <dt>{w.t("Reference", "Referensi")}</dt><dd className="font-mono">{p.ref}</dd>
            <dt>{w.t("Confirmed on", "Dikonfirmasi")}</dt><dd>{d(p.decided)}</dd>
            <dt>{w.t("Plan", "Paket")}</dt><dd>{planLabel(w, p.tier, p.length)}</dd>
            <dt>{w.t("Amount paid", "Jumlah dibayar")}</dt>{amount}
            <dt>{w.t("Paid by", "Dibayar oleh")}</dt><dd>{p.parentName}</dd>
            <dt>{w.t("For", "Untuk")}</dt><dd>{p.childEmail}</dd>
            {p.endsOn && <><dt>{w.t("Access", "Akses")}</dt><dd>{w.t(`${d(p.startsOn)} to ${d(p.endsOn)}`, `${d(p.startsOn)} sampai ${d(p.endsOn)}`)}</dd></>}
          </dl>
          {p.onboarding ? (
            <div className={B.soft}>
              <p>{w.t(`Send this link to your child. They open it and sign in with Google using ${p.childEmail}.`, `Kirim link ini ke anak Anda. Anak membukanya lalu masuk dengan Google memakai ${p.childEmail}.`)}</p>
              <div className={B.row}><CopyButton w={w} label={w.t("Copy sign-up link", "Salin link pendaftaran")} text={`https://nextscholar.id/onboarding?code=${p.onboarding}`} /></div>
            </div>
          ) : <p>{w.t(`Your child signs in with Google using ${p.childEmail}.`, `Anak Anda masuk dengan Google memakai ${p.childEmail}.`)}</p>}
          <p className={B.fine}>{w.t("This confirms we received your payment. It is not a tax invoice.", "Ini bukti bahwa pembayaran Anda sudah kami terima. Ini bukan faktur pajak.")}</p>
          <div className={B.row}><button type="button" className={B.btnG} onClick={() => window.print()}>{w.t("Print or save", "Cetak atau simpan")}</button></div>
        </section>
      )}
      {p.status === "approved" && phase !== "ended" && p.tier === "practice" && <Upgrade w={w} p={p} today={today} />}

      {p.status === "refunded" && (
        <section className={B.card}>
          <p>{w.t("We refunded this payment, and the access it gave has ended. Your child keeps the free plan and their progress.", "Pembayaran ini sudah kami kembalikan, dan akses dari pembayaran ini sudah berakhir. Anak Anda tetap bisa memakai paket gratis, dan kemajuan belajarnya tetap tersimpan.")}</p>
        </section>
      )}
      {p.status === "expired" && (
        <section className={B.card}>
          <p>{w.t(`We couldn't confirm it and no new screenshot came. If you paid, write to ${CONTACT_EMAIL} with your reference ${p.ref}.`, `Pembayaran ini belum bisa kami pastikan dan tidak ada screenshot baru. Kalau Anda sudah bayar, kirim email ke ${CONTACT_EMAIL} dengan nomor referensi ${p.ref}.`)}</p>
          <div className={B.row}>{payAgain}</div>
        </section>
      )}

      <section className={B.soft} aria-label={w.t("Save this link", "Simpan link ini")}>
        <p>{w.t("Save this page's link. It is the only way to check your payment, and only you have it.", "Simpan link halaman ini. Hanya lewat link ini Anda bisa mengecek pembayaran, dan hanya Anda yang punya.")}</p>
        <p className="font-mono text-[13px]! [overflow-wrap:anywhere]">{link}#…</p>
        <div className={B.row}><CopyButton w={w} label={w.t("Copy my status link", "Salin link status saya")} text={`https://${link}`} /></div>
      </section>
      <LostLink w={w} />
      <ContactLine w={w} />
    </div>
  );
}

/* ---------------- the public page and its demo states ---------------- */

export const STATUS_DEMOS = ["awaiting", "rejected", "approved", "approved-new", "renew", "ended", "upgrade", "refunded", "expired", "lost"] as const;
export type StatusDemo = (typeof STATUS_DEMOS)[number];

/** A sample payment in each state, dated around `today`. */
export function demoPayment(s: StatusDemo, today: Date): Payment | null {
  if (s === "lost") return null;
  const tier = s === "upgrade" ? "practice" : "practice_tutor", length = "monthly" as const;
  const base = priceOf(tier, length), code = sampleCode(`demo-${s}`);
  const status: PayStatus = s === "awaiting" ? "awaiting_approval" : s === "rejected" ? "rejected" : s === "refunded" ? "refunded" : s === "expired" ? "expired" : "approved";
  const start = s === "renew" ? addDays(today, -26) : s === "ended" ? addDays(today, -40) : addDays(today, -3);
  const endsOn = addDays(addMonth(start), -1);
  return {
    ref: makeReference(`demo-${s}`), token: `tok-demo-${s}`, tier, length, method: "qris", base, code, amount: withCode(base, code), status,
    submitted: addDays(start, -1), decided: status === "awaiting_approval" ? undefined : start,
    startsOn: status === "approved" ? start : undefined, endsOn: status === "approved" ? endsOn : undefined,
    reason: s === "rejected" ? REASONS.amount : undefined, childEmail: SAMPLE_CHILD_EMAIL, parentName: SAMPLE_PARENT,
    onboarding: s === "approved-new" ? "JOIN-7QK4" : undefined,
  };
}
const isDemo = (x?: string): x is StatusDemo => (STATUS_DEMOS as readonly string[]).includes(x ?? "");

/** The founder's buttons in Admin › Payments, for reviewers (the parent never sees these). */
function ReviewerAdmin({ p, today }: { p: Payment; today: Date }) {
  const b = "min-h-9 cursor-pointer rounded-full border border-dashed border-[#c87a1e] bg-white px-3 text-[13px] font-semibold text-[#8a5413]";
  return (
    <PreviewNote>
      <span className="flex flex-col gap-2">
        <span>For reviewers: what a founder does in Admin › Payments.</span>
        <span className="flex flex-wrap gap-2">
          <button type="button" className={b} onClick={() => planStore.decide(p.ref, "approved", today)}>Approve</button>
          <button type="button" className={b} onClick={() => planStore.decide(p.ref, "rejected", today, REASONS.blurry)}>Reject</button>
          <button type="button" className={b} onClick={() => planStore.decide(p.ref, "refunded", today)}>Refund</button>
          <button type="button" className={b} onClick={() => planStore.decide(p.ref, "expired", today)}>30 days, no reply</button>
        </span>
      </span>
    </PreviewNote>
  );
}

/** Targets: "pay-status" (the newest payment), "pay-status:<NSP-ref>", "pay-status:<demo>" (STATUS_DEMOS); a last ":en" for English. */
export function PayStatusPage({ arg, lang, today, onClose, onAction }: { arg?: string; lang?: Lang; today: Date; onClose: () => void; onAction: (t: string) => string | void }) {
  const s = usePlan();
  const [demo, setDemo] = useState<Payment | null>(() => (isDemo(arg) ? demoPayment(arg, today) : null));
  const [toast, setToast] = useState("");
  const live = isDemo(arg) ? null : (arg ? s.payments.find((x) => x.ref === arg) : s.payments[0]) ?? null;
  const p = isDemo(arg) ? demo : live;
  return (
    <SeasonFrame title="Payment status (private link)" sub="William's /pay/status. Bahasa first." url="nextscholar.id/pay/status#t=…" lang={lang ?? "id"} onClose={onClose} pageKey={`${p?.ref}-${p?.status}`}
      tag={(w) => w.t("Your payment", "Pembayaran Anda")}
      notes={["The private token sits after # in the link, so no server log sees it. The link is the only way back to the payment.", "Waiting: a founder checks the screenshot against the bank app within 1-2 days. Rejected: the parent sends a new screenshot here; with no reply for 30 days it closes (expired).", "Approved: confirmation, sign-up link for a new child, print. The last 7 days show \"Pay again to renew\". Practice families can upgrade here and pay only the difference.", "\"Lost your status link?\" is new: William's flow has no way back apart from email, and payment emails are off by default."]}>
      {(w) => (
        <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
          {toast && <p className={B.soft} role="status">{toast}</p>}
          {live && !isDemo(arg) && <ReviewerAdmin p={live} today={today} />}
          <StatusView w={w} lang={w.lang} p={p} today={today} toast={setToast}
            onPayAgain={() => onAction(`pay:${p ? `${p.tier}-${p.length}` : ""}:${w.lang}`)}
            onHome={() => onAction(`parent-home:home:${w.lang}`)} onPlans={() => onAction(`plans::${w.lang}`)}
            onReupload={(ref) => (isDemo(arg) ? setDemo((x) => (x ? { ...x, status: "awaiting_approval", reason: undefined, submitted: today } : x)) : planStore.reupload(ref, today))} />
        </div>
      )}
    </SeasonFrame>
  );
}
