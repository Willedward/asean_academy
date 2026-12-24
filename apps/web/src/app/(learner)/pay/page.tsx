import type { Metadata } from "next";

import { PayForm } from "@/components/payments/pay-form";
import { choiceFrom } from "@/lib/api/payments";

export const metadata: Metadata = { title: "Subscribe", robots: { index: false } };

/* Public: parents pay without an account. The plans page links here with ?plan=...&length=... */
export default async function PayPage({ searchParams }: { searchParams: Promise<{ plan?: string; length?: string; lang?: string }> }) {
  const { plan, length, lang } = await searchParams;
  return <PayForm choice={choiceFrom(plan, length)} lang={lang === "id" ? "id" : "en"} />;
}
