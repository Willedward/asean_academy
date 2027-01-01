import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { mentoringEnabled } from "@/lib/features/mentoring";
import { StudentMentoring } from "@/mentor/student/student-mentoring";

export const metadata: Metadata = { title: "My mentor" };
/* The switch and the sign-in are checked on every request, never at build time. */
export const dynamic = "force-dynamic";

/** The child's side of mentoring: the next session, homework from the mentor, and the weekly live hour. */
export default async function MyMentorPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  if (!mentoringEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/mentor");
  if (!learner) return null;
  const { lang } = await searchParams;
  return <StudentMentoring startLang={lang === "id" ? "id" : "en"} />;
}
