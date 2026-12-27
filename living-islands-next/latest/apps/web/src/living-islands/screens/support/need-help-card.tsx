"use client";

/* The compact "Need help?" card (23 Dec 2026) for parent pages: drop it into the parent home or the pay status page.
 * Brand look, EN / ID through the page's own Words. `about="pay"` words it for a payment and opens the help page with
 * the form on Payment (target "help-parent:pay"). onOpen gets the target to open. */
import { BP } from "../parent/parent-brand";
import type { Words } from "../parent/parent-data";
import { WhatsAppButton } from "./help-parts";
import { REPLY_HOURS } from "./support-config";
import type { Pair } from "./support-copy";

export function NeedHelpCard({ w, about = "general", onOpen }: { w: Words; about?: "general" | "pay"; onOpen: (target: string) => void }) {
  const t = (p: Pair) => w.t(p[0], p[1]), pay = about === "pay";
  const wa: Pair = pay ? ["Hi NextScholar, I'm a parent and I have a question about a payment: ", "Halo NextScholar, saya orang tua murid dan mau bertanya soal pembayaran: "] : ["Hi NextScholar, I'm a parent and I have a question: ", "Halo NextScholar, saya orang tua murid dan mau bertanya: "];
  return (
    <section className={BP.soft} aria-labelledby={`need-help-${about}`}>
      <h2 id={`need-help-${about}`} className={BP.h3}>{w.t("Need help?", "Butuh bantuan?")}</h2>
      <p>{pay
        ? w.t("Payment not showing, or paid twice? Message a founder and send a photo of the receipt.", "Pembayaran belum muncul, atau terbayar dua kali? Kirim pesan ke salah satu pendiri dan lampirkan foto bukti bayarnya.")
        : w.t("A question about your child's account or a payment? Message a founder.", "Ada pertanyaan soal akun anak atau pembayaran? Kirim pesan ke salah satu pendiri.")}</p>
      <p className={BP.fine}>{t(REPLY_HOURS.days)}, {t(REPLY_HOURS.hours)}. {t(REPLY_HOURS.wait)}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <WhatsAppButton t={t} look="brand" text={t(wa)} />
        <button type="button" className={BP.link} onClick={() => onOpen(`help-parent${pay ? ":pay" : ""}:${w.lang}`)}>{w.t("More help", "Bantuan lainnya")}</button>
      </div>
    </section>
  );
}
