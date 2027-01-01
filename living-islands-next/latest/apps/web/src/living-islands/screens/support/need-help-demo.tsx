"use client";

/* The "Need help?" card on its own, for the Demo menu ("need-help-card", "need-help-card:pay", ":en"). The real
 * places are the parent home and the pay status page, which drop in <NeedHelpCard />. */
import type { Lang } from "../parent/parent-data";
import { H2, LEAD, SeasonFrame } from "../season/season-ui";
import { NeedHelpCard } from "./need-help-card";

export function NeedHelpDemo({ lang, about, onClose, onAction }: { lang?: Lang; about: "general" | "pay"; onClose: () => void; onAction: (target: string) => void }) {
  return (
    <SeasonFrame title={`Need help? card (${about === "pay" ? "pay status" : "parent home"})`} sub="The small card other parent pages drop in. EN / ID." url={about === "pay" ? "nextscholar.id/bayar" : "nextscholar.id/orang-tua"} lang={lang ?? "id"} onClose={onClose}
      tag={(w) => w.t("Help", "Bantuan")}
      notes={["Component: NeedHelpCard in screens/support/need-help-card.tsx. Props: w (the page's Words), about (\"general\" or \"pay\"), onOpen(target).", "\"More help\" opens help-parent (or help-parent:pay) in the same language."]}>
      {(w) => (
        <div className="flex max-w-[560px] flex-col gap-4">
          <h1 className={H2}>{about === "pay" ? w.t("Payment status", "Status pembayaran") : w.t("Your parent page", "Halaman orang tua")}</h1>
          <p className={LEAD}>{w.t("The card sits at the bottom of the page.", "Kartu ini ada di bagian bawah halaman.")}</p>
          <NeedHelpCard w={w} about={about} onOpen={onAction} />
        </div>
      )}
    </SeasonFrame>
  );
}
