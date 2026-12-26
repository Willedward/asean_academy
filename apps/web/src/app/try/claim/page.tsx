import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TryLessonClaim } from "@/components/try-lesson/try-lesson-claim";
import { cleanClaimCode } from "@/lib/api/try-lesson";
import { tryLessonEnabled } from "@/lib/features/try-lesson";

export const metadata: Metadata = { title: "Save your free lesson" };
export const dynamic = "force-dynamic";

/* A signed-in student adds the free lesson to their progress. Signed-out visitors are sent to sign in first. */
export default async function TryClaimPage({ searchParams }: PageProps<"/try/claim">) {
  if (!tryLessonEnabled()) notFound();
  const query = await searchParams;
  const lang = query.lang === "id" ? "id" : "en";
  return <TryLessonClaim lang={lang} code={cleanClaimCode(typeof query.code === "string" ? query.code : null)} />;
}
