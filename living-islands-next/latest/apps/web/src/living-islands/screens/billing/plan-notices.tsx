"use client";

/* The plan states a family meets over time, on the parent dashboard's "Your plan" card (brand look, Bahasa first):
 * payment waiting, payment not approved, renewal reminder (last 7 days), plan ended and back to free, free beta
 * ending, free beta ended. Target "plan-notice:<state>" (a last ":en" for English). The screen sets the sample plan to
 * that state and puts the old one back on close. Beside the card: the line the child sees in the same state. */
import { useLayoutEffect, useRef } from "react";

import type { Lang } from "../parent/parent-data";
import { addDays, priceOf } from "../../billing/pay-rules";
import { SAMPLE_CHILD_EMAIL, SAMPLE_PARENT, planStore, type PlanState } from "../../billing/plan-store";
import { today as appToday } from "../../lib/dates";
import { B } from "../signup/signup-parts";
import { SeasonFrame } from "../season/season-ui";
import { YourPlanCard } from "./your-plan-card";
import { fmtDay } from "./billing-parts";

export const NOTICES = ["waiting", "rejected", "renew", "ended", "beta-ending", "beta-ended"] as const;
export type Notice = (typeof NOTICES)[number];
export const isNotice = (x?: string): x is Notice => (NOTICES as readonly string[]).includes(x ?? "");

function apply(n: Notice, today: Date) {
  planStore.reset();
  if (n === "waiting" || n === "rejected") {
    const p = planStore.submit({ tier: "practice_tutor", length: "monthly", method: "qris", childEmail: SAMPLE_CHILD_EMAIL, parentName: SAMPLE_PARENT, base: priceOf("practice_tutor", "monthly") }, today);
    planStore.setEnds(addDays(today, 12), today);
    if (n === "rejected") planStore.decide(p.ref, "rejected", today, { en: "The amount on the screenshot is different from the amount to pay.", id: "Jumlah di screenshot berbeda dengan jumlah yang harus dibayar." });
  }
  if (n === "renew") planStore.setEnds(addDays(today, 4), today);
  if (n === "ended") planStore.setEnds(addDays(today, -2), today);
  if (n === "beta-ending") { planStore.setKind("beta"); planStore.setBetaEnds(addDays(today, 5)); }
  if (n === "beta-ended") { planStore.setKind("free"); planStore.setBetaEnds(addDays(today, -1)); }
}

/** What the child sees in the same state (map line or the ask-parent page). */
function childLine(n: Notice, today: Date, l: Lang): string {
  const en = l === "en";
  if (n === "renew") return en ? `Map line: "Your access ends on ${fmtDay(addDays(today, 4), "en")}. Ask your parent to renew so you can keep learning."` : `Baris di peta (bahasa Inggris untuk siswa): "Your access ends on ${fmtDay(addDays(today, 4), "en")}. Ask your parent to renew so you can keep learning."`;
  if (n === "ended" || n === "beta-ended") return en ? "The child is on the free plan: locked parts open \"Ask your parent\" (target ask-parent). Progress is kept." : "Anak memakai paket gratis: bagian yang terkunci membuka \"Ask your parent\" (target ask-parent). Kemajuan tetap tersimpan.";
  if (n === "beta-ending") return en ? "The child sees \"The free beta ends on ...\" with a link to send their parent (target ask-parent:beta-ending)." : "Anak melihat \"The free beta ends on ...\" dengan link untuk dikirim ke orang tua (target ask-parent:beta-ending).";
  return en ? "Nothing changes for the child until a founder approves the payment." : "Tidak ada yang berubah untuk anak sampai pembayaran disetujui.";
}

export function PlanNotices({ arg, lang, onClose, onAction }: { arg?: string; lang?: Lang; onClose: () => void; onAction: (t: string) => string | void }) {
  const n: Notice = isNotice(arg) ? arg : "renew";
  const today = appToday();
  const saved = useRef<PlanState | null>(null);
  useLayoutEffect(() => {
    saved.current = planStore.get();
    apply(n, today);
    return () => { if (saved.current) planStore.restore(saved.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  return (
    <SeasonFrame title="Plan states (parent dashboard card)" sub="Waiting, not approved, renewal, ended, beta ending." url="nextscholar.id/parent" lang={lang ?? "id"} onClose={onClose} pageKey={n}
      tag={(w) => w.t("Your plan", "Paket Anda")}
      notes={["Nothing renews by itself: in the last 7 days of access the parent and the child see a reminder (William's RenewalReminder and isRenewalDue).", "When access ends the child moves to the free plan and keeps all progress.", "Free beta testers keep access through the end date staff set in Admin; the card warns in its last 7 days.", "This demo sets the sample plan and puts it back on close."]}>
      {(w) => (
        <div className="mx-auto grid w-full max-w-[860px] grid-cols-1 gap-4 in-[.pv-desk]:grid-cols-[1fr_280px]">
          <YourPlanCard w={w} lang={w.lang} child="Dimas" onGo={(v) => onAction(v === "plans" ? `plans::${w.lang}` : `pay-status::${w.lang}`)} />
          <aside className={B.soft}><p className="font-semibold">{w.t("What Dimas sees", "Yang dilihat Dimas")}</p><p>{childLine(n, today, w.lang)}</p></aside>
        </div>
      )}
    </SeasonFrame>
  );
}
