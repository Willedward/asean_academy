import type { Metadata } from "next";

import { ReadingAtHomePage } from "@/living-islands/screens/misc/reading/reading-page";

export const metadata: Metadata = {
  title: "Reading at home · NextScholar",
  description: "A guide for parents: what to read, where to find it free, and how to encourage reading without forcing it.",
};

/* The public "Reading at home" guide for parents. Always public: it has no prices or sign-up, and the parent page links to it. */
export default async function ReadingAtHome({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  return <ReadingAtHomePage lang={lang === "id" ? "id" : "en"} />;
}
