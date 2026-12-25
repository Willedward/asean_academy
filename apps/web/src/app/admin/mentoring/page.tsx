import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminMentoringPanel } from "@/components/admin-mentoring-panel";
import { mentoringEnabled } from "@/lib/features/mentoring";

export const metadata: Metadata = { title: "Admin · Mentoring" };

export default function AdminMentoringPage() {
  if (!mentoringEnabled()) notFound();
  return (
    <>
      <h1 className="text-3xl font-extrabold">Mentoring</h1>
      <p>Alumni mentors, their steps, packs, sessions, worries and the weekly live hour. Ratings from families stay on this page; mentors never see them.</p>
      <AdminMentoringPanel />
    </>
  );
}
