import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JoinPage } from "./join-page";
import { joinProps, landingPageEnabled } from "./landing";

export const metadata: Metadata = { title: "Join the NextScholar list" };

/* The public landing page with the waiting list. Off until the founders approve its wording and price. */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; source?: string }>;
}) {
  if (!landingPageEnabled()) notFound();
  return <JoinPage {...joinProps(await searchParams)} />;
}
