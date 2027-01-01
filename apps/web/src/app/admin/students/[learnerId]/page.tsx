import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminAiUsage } from "@/components/admin-ai-usage";
import { StudentPanel } from "@/components/admin-dashboard";
import { requireAcademicAdministrator } from "@/lib/auth/admin";

export const metadata: Metadata = { title: "Admin · Student detail" };

export default async function StudentPage({
  params,
}: {
  params: Promise<{ learnerId: string }>;
}) {
  const { learnerId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) notFound();

  const administrator = await requireAcademicAdministrator();
  if (!administrator) return null;

  return (
    <>
      <h1 className="text-3xl font-extrabold">Student detail</h1>
      <StudentPanel
        academic={administrator.profile.role === "academic_admin"}
        learnerId={learnerId}
      >
        <section aria-labelledby="student-ai-usage" className="mt-10">
          <h2 id="student-ai-usage" className="mb-3 text-2xl font-bold">AI tutor usage</h2>
          <AdminAiUsage studentId={learnerId} />
        </section>
      </StudentPanel>
    </>
  );
}
