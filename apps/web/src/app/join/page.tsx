import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { JoinPage } from "./join-page";
import { guessDevice, joinProps, landingPageEnabled } from "./landing";

/* The same page as the home page, so search engines are pointed at "/" instead of listing both. */
export const metadata: Metadata = { title: "Join the NextScholar list", alternates: { canonical: "/" } };

/* The public landing page with the waiting list. Off until the founders approve its wording and price. */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; source?: string }>;
}) {
  if (!landingPageEnabled()) notFound();
  return <JoinPage {...joinProps(await searchParams)} initialDevice={guessDevice(await headers())} />;
}
