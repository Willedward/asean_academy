"use client";

/* ------------------------------------------------------------------------------------------------
 * Billing on the parent dashboard (brand look, EN / ID). Redrawn 24 Dec 2026 to William's real flow: manual QRIS or
 * bank transfer, a unique amount, a screenshot, a founder's check, nothing renews by itself. Children never see prices.
 *   YourPlanCard   the dashboard card: free / free beta / Practice / Practice + AI Tutor, access until, the 7-day
 *                  renewal line, plan ended and back to free, beta ending, a payment being checked or not approved
 *   BillingPage    "plans"    William's plans and prices (screens/billing/plans-view.tsx)
 *                  "checkout" the pay page (screens/billing/pay-view.tsx)
 *                  "done" / "status"  the payment status (screens/billing/status-view.tsx)
 *                  "cancel"   "Stopping a plan": nothing renews, so there is nothing to cancel; no refunds
 *                  "receipts" every payment and its status
 * The old payment-partner version is in living-islands-next/_archive/billing-2026-12-24/.
 * ---------------------------------------------------------------------------------------------- */
import { useState } from "react";

import { today as appToday } from "../../lib/dates";

import type { Lang, Words } from "../parent/parent-data";
import type { PlanKind } from "../../billing/plan-rules";
import { CONTACT_EMAIL, TIER_NAME, accessPhase, betaPhase, rp, type Tier } from "../../billing/pay-rules";
import { planStore, usePlan, type Payment } from "../../billing/plan-store";
import { B } from "./signup-parts";
import { PlansView } from "../billing/plans-view";
import { PayView } from "../billing/pay-view";
import { StatusView } from "../billing/status-view";
import { PreviewNote, StatusTag, TAG, fmtDay, methodName, planLabel, type Choice } from "../billing/billing-parts";

export type BillingView = "home" | "plans" | "checkout" | "done" | "status" | "cancel" | "receipts";

export const planName = (w: Words, k: PlanKind, tier?: Tier) => (k === "free" ? w.t("Free plan", "Paket gratis") : k === "beta" ? w.t("Free beta", "Beta gratis") : tier ? TIER_NAME[tier] : w.t("Paid plan", "Paket berbayar"));

/* ---------------- the dashboard card ---------------- */

/** Before 25 Dec (look check): kept for reference; the dashboard now uses billing/your-plan-card. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function YourPlanCardBefore25Dec({ w, lang, child, onGo }: { w: Words; lang: Lang; child: string; whatsapp?: string; onGo: (v: BillingView) => void }) {
  const p = usePlan();
  const today = appToday(), latest = p.payments[0];
  const day = (d: Date) => fmtDay(d, lang);
  const phase = p.kind === "full" ? accessPhase(p.endsOn, today) : "none";
  const beta = betaPhase(p.betaEndsOn, today);
  const tone = p.kind === "free" ? "bg-[#f2f0e9] text-[#4e6667]" : phase === "renew" ? "bg-[#fdf0d5] text-[#7a4a0c]" : "bg-[#e6f0ef] text-[#176f77]";
  const pending = latest && (latest.status === "awaiting_approval" || latest.status === "rejected") ? latest : null;
  return (
    <section className={B.card} aria-label={w.t("Your plan", "Paket Anda")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={B.h2}>{w.t("Your plan", "Paket Anda")}</h2>
        <span className={`${TAG} ${tone}`}>{planName(w, p.kind, p.tier)}</span>
      </div>

      {pending && (
        <div className={`${B.soft} ${pending.status === "rejected" ? "bg-[#fbecea]!" : "bg-[#fdf0d5]!"}`} role="status">
          <p className="flex flex-wrap items-center gap-2"><b>{pending.ref}</b><StatusTag w={w} s={pending.status} /></p>
          <p>{pending.status === "rejected"
            ? w.t("We couldn't confirm this payment yet. Send a new screenshot from the status page.", "Pembayaran ini belum bisa kami pastikan. Kirim screenshot baru dari halaman status.")
            : w.t(`We're checking ${planLabel(w, pending.tier, pending.length)} (${rp(pending.amount)}). It opens within 1–2 days.`, `Kami sedang mengecek ${planLabel(w, pending.tier, pending.length)} (${rp(pending.amount)}). Paket dibuka dalam 1–2 hari.`)}</p>
        </div>
      )}

      {p.kind === "free" && (
        <>
          {beta === "ended" && p.betaEndsOn && <p className="font-semibold">{w.t(`The free beta ended on ${day(p.betaEndsOn)}.`, `Beta gratis berakhir pada ${day(p.betaEndsOn)}.`)}</p>}
          {!pending && latest?.status === "approved" && latest.endsOn && latest.endsOn < today && <p className="font-semibold">{w.t(`${TIER_NAME[latest.tier]} ended after ${day(latest.endsOn)}.`, `${TIER_NAME[latest.tier]} berakhir setelah ${day(latest.endsOn)}.`)}</p>}
          <p>{w.t(`${child} has the readiness check, the first lesson of every unit with its practice, hints, and 5 worked solutions a week. All progress is kept.`, `${child} bisa memakai cek kesiapan, pelajaran pertama di setiap unit beserta latihannya, petunjuk, dan 5 pembahasan soal per minggu. Semua kemajuan belajarnya tetap tersimpan.`)}</p>
        </>
      )}
      {p.kind === "beta" && (
        <>
          <p>{w.t(`${child} is a free beta tester: everything is open.`, `${child} ikut beta gratis: semua fitur terbuka.`)}</p>
          <dl className={B.dl}><dt>{w.t("Free until", "Gratis sampai")}</dt><dd>{p.betaEndsOn ? day(p.betaEndsOn) : w.t("No end date yet", "Belum ada tanggal berakhir")}</dd></dl>
          {beta === "ending" && p.betaEndsOn && <div className={`${B.soft} bg-[#fdf0d5]!`} role="status"><p>{w.t(`The free beta ends on ${day(p.betaEndsOn)}. After that ${child} moves to the free plan unless you choose a paid one. Progress is kept.`, `Beta gratis berakhir pada ${day(p.betaEndsOn)}. Setelah itu ${child} pindah ke paket gratis, kecuali Anda memilih paket berbayar. Kemajuan belajar tetap tersimpan.`)}</p></div>}
        </>
      )}
      {p.kind === "full" && (
        <>
          <dl className={B.dl}>
            <dt>{w.t("Plan", "Paket")}</dt><dd>{planLabel(w, p.tier, p.length)}</dd>
            {p.endsOn && <><dt>{w.t("Access until", "Akses sampai")}</dt><dd>{day(p.endsOn)}</dd></>}
          </dl>
          {phase === "renew" && p.endsOn
            ? <div className={`${B.soft} bg-[#fdf0d5]!`} role="status"><p>{w.t(`Access ends after ${day(p.endsOn)}. Nothing renews by itself, so pay again if ${child} should keep going.`, `Akses berakhir setelah ${day(p.endsOn)}. Tidak ada perpanjangan otomatis, jadi silakan bayar lagi kalau ${child} mau lanjut.`)}</p></div>
            : <p className={B.fine}>{w.t("Paid once by QRIS or bank transfer. Nothing renews by itself. We remind you 7 days before it ends.", "Dibayar sekali lewat QRIS atau transfer bank. Tidak ada perpanjangan otomatis. Kami ingatkan 7 hari sebelum berakhir.")}</p>}
        </>
      )}

      <div className={B.row}>
        {pending
          ? <button className={B.btn} type="button" onClick={() => onGo("status")}>{w.t("See payment status", "Lihat status pembayaran")}</button>
          : p.kind === "full"
            ? <button className={phase === "renew" ? B.btn : B.btnG} type="button" onClick={() => onGo("plans")}>{phase === "renew" ? w.t("Pay again", "Bayar lagi") : w.t("See plans", "Lihat paket")}</button>
            : <button className={B.btn} type="button" onClick={() => onGo("plans")}>{w.t("Choose a plan", "Pilih paket")}</button>}
        {p.payments.length > 0 && <button className={B.btnG} type="button" onClick={() => onGo("receipts")}>{w.t("Payments", "Riwayat pembayaran")}</button>}
      </div>
    </section>
  );
}

/* ---------------- the billing pages ---------------- */

export function BillingPage({ view, w, lang, child, today, onGo, toast }: {
  view: Exclude<BillingView, "home">; w: Words; lang: Lang; child: string; whatsapp?: string; today: Date;
  onGo: (v: BillingView) => void; toast: (t: string) => void;
}) {
  const p = usePlan();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [ref, setRef] = useState<string | null>(null);
  const shown: Payment | null = (ref ? p.payments.find((x) => x.ref === ref) : p.payments[0]) ?? null;
  const back = <button className={`${B.link} self-start`} type="button" onClick={() => onGo("home")}>{w.t("‹ Dashboard", "‹ Dasbor")}</button>;
  return (
    <main className="mx-auto box-border flex w-full max-w-[960px] flex-col gap-[14px] p-4 animate-[li-pvfade_.35s_ease_both] motion-reduce:animate-none in-[.pv-desk]:px-6 in-[.pv-desk]:py-6">
      {back}
      {view === "plans" && <PlansView w={w} kind={p.kind} tier={p.tier} onChoose={(c) => { setChoice(c); onGo("checkout"); }} />}
      {view === "checkout" && <div className="mx-auto w-full max-w-[640px]"><PayView w={w} today={today} initial={choice} method="qris" onDone={(x) => { setRef(x.ref); onGo("status"); }} /></div>}
      {(view === "done" || view === "status") && (
        <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4">
          {shown && (shown.status === "awaiting_approval" || shown.status === "rejected") && (
            <PreviewNote>
              <span className="flex flex-col gap-2">
                <span>For reviewers: what a founder does in Admin › Payments.</span>
                <span className="flex flex-wrap gap-2">
                  {(["approved", "rejected"] as const).map((s) => (
                    <button key={s} type="button" className="min-h-9 cursor-pointer rounded-full border border-dashed border-[#c87a1e] bg-white px-3 text-[13px] font-semibold text-[#8a5413]"
                      onClick={() => planStore.decide(shown.ref, s, today, s === "rejected" ? { en: "We can't read the screenshot. Please send one that shows the time and the transaction number.", id: "Screenshot-nya kurang jelas. Mohon kirim yang menunjukkan jam dan nomor transaksinya." } : undefined)}>
                      {s === "approved" ? "Approve" : "Reject"}
                    </button>
                  ))}
                </span>
              </span>
            </PreviewNote>
          )}
          <StatusView w={w} lang={lang} p={shown} today={today} toast={toast} onPayAgain={() => onGo("plans")} onReupload={(r) => planStore.reupload(r, today)} />
        </div>
      )}
      {view === "cancel" && <Stopping w={w} lang={lang} child={child} onGo={onGo} />}
      {view === "receipts" && <Payments w={w} lang={lang} onOpen={(r) => { setRef(r); onGo("status"); }} />}
    </main>
  );
}

function Stopping({ w, lang, child, onGo }: { w: Words; lang: Lang; child: string; onGo: (v: BillingView) => void }) {
  const p = usePlan();
  return (
    <section className={`${B.card} mx-auto w-full max-w-[640px]`}>
      <span className={B.eye}>{w.t("Stopping a plan", "Menghentikan paket")}</span>
      <h1 className={B.h1}>{w.t("There is nothing to cancel", "Tidak ada yang perlu dibatalkan")}</h1>
      <ul className="m-0 flex flex-col gap-2 pl-5 text-[15px] leading-[1.5] text-[#0f3d40]">
        <li>{w.t("Every plan is paid once. Nothing renews or is charged by itself.", "Setiap paket dibayar sekali. Tidak ada perpanjangan atau tagihan otomatis.")}</li>
        <li>{p.kind === "full" && p.endsOn
          ? w.t(`${child} keeps ${TIER_NAME[p.tier]} until ${fmtDay(p.endsOn, lang)}. If you don't pay again, ${child} moves to the free plan and keeps all progress.`, `${child} tetap memakai ${TIER_NAME[p.tier]} sampai ${fmtDay(p.endsOn, lang)}. Kalau Anda tidak membayar lagi, ${child} pindah ke paket gratis dan semua kemajuan belajarnya tetap tersimpan.`)
          : w.t(`${child} is not on a paid plan, so there is nothing to stop.`, `${child} tidak memakai paket berbayar, jadi tidak ada yang perlu dihentikan.`)}</li>
        <li><b>{w.t("Payments can't be refunded.", "Pembayaran tidak bisa dikembalikan.")}</b> {w.t(`Paid twice by mistake, or for the wrong email? Write to ${CONTACT_EMAIL} with the reference.`, `Tidak sengaja bayar dua kali, atau emailnya salah? Kirim email ke ${CONTACT_EMAIL} dengan nomor referensinya.`)}</li>
      </ul>
      <div className={B.row}><button className={B.btnG} type="button" onClick={() => onGo("home")}>{w.t("Back to the dashboard", "Kembali ke dasbor")}</button></div>
    </section>
  );
}

function Payments({ w, lang, onOpen }: { w: Words; lang: Lang; onOpen: (ref: string) => void }) {
  const p = usePlan();
  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-[14px]">
      <div className="flex flex-col gap-1">
        <span className={B.eye}>{w.t("Billing", "Tagihan")}</span>
        <h1 className={B.h1}>{w.t("Your payments", "Riwayat pembayaran")}</h1>
        <p className={B.fine}>{w.t("Each payment has its own status page and confirmation. Sample payments.", "Setiap pembayaran punya halaman status dan konfirmasinya sendiri. Contoh pembayaran.")}</p>
      </div>
      {p.payments.length === 0 && <section className={B.card}><p>{w.t("No payments yet.", "Belum ada pembayaran.")}</p></section>}
      {p.payments.map((x) => (
        <section key={x.ref} className={B.card}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="font-mono text-[15px] font-bold text-[#0f3d40]">{x.ref}</b>
            <StatusTag w={w} s={x.status} />
          </div>
          <dl className={B.dl}>
            <dt>{w.t("Plan", "Paket")}</dt><dd>{planLabel(w, x.tier, x.length)}{x.upgradeOf ? w.t(" (upgrade)", " (upgrade)") : ""}</dd>
            <dt>{w.t("Amount", "Jumlah")}</dt><dd className="tabular-nums">{rp(x.amount)}</dd>
            <dt>{w.t("Paid with", "Dibayar lewat")}</dt><dd>{methodName(w, x.method)}</dd>
            <dt>{w.t("Sent on", "Dikirim")}</dt><dd>{fmtDay(x.submitted, lang)}</dd>
            {x.endsOn && <><dt>{w.t("Access", "Akses")}</dt><dd>{w.t(`until ${fmtDay(x.endsOn, lang)}`, `sampai ${fmtDay(x.endsOn, lang)}`)}</dd></>}
          </dl>
          <div className={B.row}><button className={B.btnG} type="button" onClick={() => onOpen(x.ref)}>{x.status === "approved" ? w.t("Open confirmation", "Buka konfirmasi") : w.t("Open status", "Buka status")}</button></div>
        </section>
      ))}
    </div>
  );
}

/* 25 Dec 2026 look check: prices, days left, no "access until" while a payment waits, "Not approved" badge. */
export { YourPlanCard } from "../billing/your-plan-card";
