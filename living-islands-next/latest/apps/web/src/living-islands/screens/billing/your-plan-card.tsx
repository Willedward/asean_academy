"use client";

/* The parent dashboard's "Your plan" card, moved here from signup/parent-billing.tsx for the look check of 25 Dec 2026
 * (PARB-02, PARB-03, PARB-04): the not-approved card's button says "Send a new screenshot" and its badge "Not
 * approved"; waiting and refused payments don't show "access until"; "Pay again" and "Choose a plan" show the price
 * (PRICES in billing/pay-rules.ts); the renewal line counts the days left. signup/parent-billing.tsx should re-export
 * this one so the dashboard uses it too. */
import type { Lang, Words } from "../parent/parent-data";
import type { PlanKind } from "../../billing/plan-rules";
import { PRICES, TIER_NAME, accessPhase, betaPhase, daysUntil, priceOf, rp, type Tier } from "../../billing/pay-rules";
import { usePlan } from "../../billing/plan-store";
import { today as appToday } from "../../lib/dates";
import type { BillingView } from "../signup/parent-billing";
import { B } from "../signup/signup-parts";
import { StatusTag, TAG, fmtDay, planLabel } from "./billing-parts";

/** The lowest price on the plans page, for "Choose a plan · from ...". */
const FROM = Math.min(...Object.values(PRICES).flatMap((x) => [x.monthly, x.until_test]));

const planName = (w: Words, k: PlanKind, tier?: Tier) => (k === "free" ? w.t("Free plan", "Paket gratis") : k === "beta" ? w.t("Free beta", "Beta gratis") : tier ? TIER_NAME[tier] : w.t("Paid plan", "Paket berbayar"));

export function YourPlanCard({ w, lang, child, onGo }: { w: Words; lang: Lang; child: string; whatsapp?: string; onGo: (v: BillingView) => void }) {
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
            {/* PARB-03: no "access until" while a payment waits or was refused */}
            {pending
              ? <><dt>{w.t("Access", "Akses")}</dt><dd>{w.t("Starts once we approve the payment", "Mulai setelah pembayaran disetujui")}</dd></>
              : p.endsOn && <><dt>{w.t("Access until", "Akses sampai")}</dt><dd>{day(p.endsOn)}{phase === "renew" && <span className="font-semibold text-[#7a4a0c]">{w.t(` (${daysUntil(p.endsOn, today)} days left)`, ` (${daysUntil(p.endsOn, today)} hari lagi)`)}</span>}</dd></>}
          </dl>
          {phase === "renew" && p.endsOn
            ? <div className={`${B.soft} bg-[#fdf0d5]!`} role="status"><p>{w.t(`Access ends after ${day(p.endsOn)}. Nothing renews by itself, so pay again if ${child} should keep going.`, `Akses berakhir setelah ${day(p.endsOn)}. Tidak ada perpanjangan otomatis, jadi silakan bayar lagi kalau ${child} mau lanjut.`)}</p></div>
            : !pending && <p className={B.fine}>{w.t("Paid once by QRIS or bank transfer. Nothing renews by itself. We remind you 7 days before it ends.", "Dibayar sekali lewat QRIS atau transfer bank. Tidak ada perpanjangan otomatis. Kami ingatkan 7 hari sebelum berakhir.")}</p>}
        </>
      )}

      <div className={B.row}>
        {pending
          ? pending.status === "rejected"
            /* PARB-02: the button does what the text asks; the new screenshot is sent from the status page */
            ? <button className={B.btn} type="button" onClick={() => onGo("status")}>{w.t("Send a new screenshot", "Kirim bukti baru")}</button>
            : <button className={B.btn} type="button" onClick={() => onGo("status")}>{w.t("See payment status", "Lihat status pembayaran")}</button>
          : p.kind === "full"
            ? <button className={phase === "renew" ? B.btn : B.btnG} type="button" onClick={() => onGo("plans")}>{phase === "renew" ? w.t(`Pay again · ${rp(priceOf(p.tier, p.length))}`, `Bayar lagi · ${rp(priceOf(p.tier, p.length))}`) : w.t("See plans", "Lihat paket")}</button>
            : <button className={B.btn} type="button" onClick={() => onGo("plans")}>{w.t(`Choose a plan · from ${rp(FROM)}`, `Pilih paket · mulai ${rp(FROM)}`)}</button>}
        {p.payments.length > 0 && <button className={B.btnG} type="button" onClick={() => onGo("receipts")}>{w.t("Payments", "Riwayat pembayaran")}</button>}
      </div>
    </section>
  );
}
