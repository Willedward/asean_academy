import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { requireVerifiedSession } from "@/lib/auth/session";
import { mentoringEnabled } from "@/lib/features/mentoring";
import { MentorApp } from "@/mentor/mentor-app";

export const metadata: Metadata = { title: "Mentor" };

/* The alumni mentor's app: sessions, students, reports, free times, profile, live hour and pay. */
export default async function MentorPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!mentoringEnabled()) notFound();
  await requireVerifiedSession("/mentor");
  const { lang } = await searchParams;
  return (
    <Suspense fallback={null}>
      <MentorApp startLang={lang === "id" ? "id" : lang === "en" ? "en" : undefined} />
    </Suspense>
  );
}
