import type { Metadata } from "next";

import { AdminInvitationsPanel } from "@/components/admin-invitations-panel";
import { requireAcademicAdministrator } from "@/lib/auth/admin";

export const metadata: Metadata = { title: "Admin · Invitations" };

export default async function AdminInvitationsPage() {
  if (!(await requireAcademicAdministrator())) return null;
  return (
    <>
      <h1 className="text-3xl font-extrabold">Student invitations</h1>
      <p>Create invitations and manage access to the beta.</p>
      <AdminInvitationsPanel />
    </>
  );
}
