import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { requireVerifiedSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Staff only", robots: { index: false, follow: false } };

/** Where /admin sends a signed-in account that is not staff, so the person knows why. */
export default async function NotStaffPage() {
  const session = await requireVerifiedSession("/admin");
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-3 px-5">
      <h1 className="m-0 text-3xl font-black">This account isn&apos;t a staff account</h1>
      <p className="m-0 text-slate-600">
        {session?.email ? `You're signed in as ${session.email}. ` : ""}
        Administration is only for NextScholar staff. If you are staff, sign out and sign in with your staff account.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="outline">Sign out</Button>
        </form>
        <Link className="font-semibold underline" href="/learn">Go to learning</Link>
      </div>
    </main>
  );
}
