import type { Metadata } from "next";

import { AdminLeagueSwitch } from "@/components/admin-league-switch";

export const metadata: Metadata = { title: "Admin · League" };

export default function AdminLeaguePage() {
  return (
    <>
      <h1 className="text-3xl font-extrabold">League</h1>
      <p>Open or close the weekly league for students. It takes effect straight away, with no redeploy.</p>
      <AdminLeagueSwitch />
    </>
  );
}
