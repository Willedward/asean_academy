import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PlansPage } from "@/living-islands/screens/misc/plans/plans-page";

export const metadata: Metadata = { title: "Plans and prices · NextScholar" };

/* The public plans page. On and off with the landing page (/join): ASEAN_ACADEMY_WAITLIST_ENABLED. */
export default async function Plans({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (process.env.ASEAN_ACADEMY_WAITLIST_ENABLED?.trim().toLowerCase() !== "true") notFound();
  const { lang } = await searchParams;
  return <PlansPage lang={lang === "id" ? "id" : "en"} />;
}
