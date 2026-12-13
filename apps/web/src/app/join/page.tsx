import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JoinPage } from "./join-page";

export const metadata: Metadata = { title: "Join the NextScholar list" };

/* The public landing page with the waiting list. Off until the founders approve its wording and price. */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; source?: string }>;
}) {
  if (process.env.ASEAN_ACADEMY_WAITLIST_ENABLED?.trim().toLowerCase() !== "true") notFound();
  const { lang, source } = await searchParams;
  return (
    <JoinPage
      lang={lang === "id" ? "id" : "en"}
      source={source && /^[a-z0-9-]{1,40}$/.test(source) ? source : undefined}
    />
  );
}
