"use client";

/* "Talk to us" for parents (23 Dec 2026): nextscholar.id/bantuan, brand look, Bahasa Indonesia first with EN.
 * WhatsApp a founder, reply hours, 8 common questions, report a problem, what happens next.
 * Targets: "help-parent", "help-parent:en", "help-parent:pay" (opened from the pay status page: the form starts on
 * Payment), "help-parent:pay:en". The number and hours live in support-config.ts. */
import type { Lang } from "../parent/parent-data";
import { H1, LEAD, SeasonFrame } from "../season/season-ui";
import { Faqs, Hours, NextSteps, NumberLine, ReportForm, WhatsAppButton } from "./help-parts";
import { PARENT_FAQ, PARENT_KINDS, WA_TEXT, type Pair, type ReportKind } from "./support-copy";
import { BP } from "../parent/parent-brand";

export function HelpParent({ lang, start, onClose, onAction }: { lang?: Lang; start?: ReportKind; onClose: () => void; onAction: (target: string) => void }) {
  return (
    <SeasonFrame title="Talk to us (parent)" sub="Help for parents. Bahasa first, EN / ID." url="nextscholar.id/bantuan" lang={lang ?? "id"} onClose={onClose}
      tag={(w) => w.t("Help", "Bantuan")}
      notes={[
        "The WhatsApp number is still [WHATSAPP NUMBER]: set it once in screens/support/support-config.ts. Until then the button opens nothing.",
        "Reply hours are a SAMPLE for the founders to confirm.",
        "The report form sends nothing in the preview; it shows a made-up reference number.",
        "Essays: marked by AI only. No promises about results.",
      ]}>
      {(w) => {
        const t = (p: Pair) => w.t(p[0], p[1]);
        return (
          <>
            <header className="flex flex-col gap-3">
              <h1 className={H1}>{w.t("Talk to us", "Hubungi kami")}</h1>
              <p className={LEAD}>{w.t("A question about paying, signing in or your child's practice? Message one of the founders. We're former ASEAN scholars and we read every message ourselves.", "Ada pertanyaan soal pembayaran, cara masuk, atau latihan anak? Kirim pesan ke salah satu pendiri. Kami mantan penerima Beasiswa ASEAN, dan setiap pesan kami baca sendiri.")}</p>
            </header>
            <div className="grid grid-cols-1 items-start gap-5 in-[.pv-desk]:grid-cols-[1fr_360px]">
              <section className={BP.card} aria-labelledby="help-wa">
                <h2 id="help-wa" className="m-0 text-[22px] font-bold leading-[1.25] tracking-[-0.01em] text-[#0f3d40]">{w.t("The quickest way: WhatsApp", "Paling cepat: WhatsApp")}</h2>
                <p>{w.t("Tap the button and WhatsApp opens with a first line already typed. Add your question and your child's first name.", "Tekan tombolnya, WhatsApp akan terbuka dengan kalimat pembuka yang sudah terisi. Tambahkan pertanyaan Anda dan nama depan anak.")}</p>
                <WhatsAppButton t={t} look="brand" text={t(WA_TEXT)} />
                <NumberLine t={t} look="brand" />
              </section>
              <Hours t={t} look="brand" />
            </div>
            <Faqs items={PARENT_FAQ} t={t} look="brand" onGo={onAction} title={w.t("Common questions", "Pertanyaan yang sering ditanyakan")} />
            <ReportForm t={t} look="brand" kinds={PARENT_KINDS} start={start} />
            <NextSteps t={t} look="brand" />
            <p className={BP.fine}>
              {w.t("How we use your family's data, and the beta terms: ", "Cara kami memakai data keluarga Anda, dan ketentuan beta: ")}
              <button type="button" className={`${BP.link} inline! text-[13px]!`} onClick={() => onAction(`privacy-terms:privacy:${w.lang}`)}>{w.t("Privacy and terms", "Privasi dan ketentuan")}</button>
            </p>
          </>
        );
      }}
    </SeasonFrame>
  );
}
