import type { Metadata } from "next";

import { AdminAiUsage } from "@/components/admin-ai-usage";
import { requireAcademicAdministrator } from "@/lib/auth/admin";

export const metadata: Metadata = { title: "Admin · Tutor usage" };

export default async function AdminTutorUsagePage() {
  if (!(await requireAcademicAdministrator())) return null;
  return (
    <>
      <h1 className="text-3xl font-extrabold">Tutor usage</h1>
      <p>
        AI tokens and estimated cost by day, week or month, and per student. Costs are the app&apos;s own
        estimate from token counts; check the provider&apos;s billing page for the real bill.
      </p>
      <AdminAiUsage />
    </>
  );
}
