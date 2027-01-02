import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";

import "./admin-calm.css";

import { AdminShell } from "@/beta-kit/live/admin-shell";
import { Button } from "@/components/ui/button";
import { requireAdministrator } from "@/lib/auth/admin";
import { betaLearningUiEnabled } from "@/lib/features/beta-learning-ui";
import { mentoringEnabled } from "@/lib/features/mentoring";

/* Staff pages: never in search results. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

const fraunces = localFont({
  src: [
    { path: "../../living-islands/fonts/fraunces-latin-opsz-normal.woff2", weight: "100 900", style: "normal" },
    { path: "../../living-islands/fonts/fraunces-latin-opsz-italic.woff2", weight: "100 900", style: "italic" },
  ],
  display: "swap",
  fallback: ["Georgia", "serif"],
  variable: "--font-display",
});

function Unavailable() {
  return (
    <main className="mx-auto max-w-2xl p-10">
      <h1 className="text-3xl font-bold">
        Administrator access requires Supabase configuration.
      </h1>
      <Link href="/learn">Return to learning</Link>
    </main>
  );
}

function EstablishedAdminLayout({
  administrator,
  children,
}: {
  administrator: NonNullable<Awaited<ReturnType<typeof requireAdministrator>>>;
  children: React.ReactNode;
}) {
  const academic = administrator.profile.role === "academic_admin";
  const links: [string, string][] = [
    ["/admin", "Overview"],
    ["/admin/questions", "Question analytics"],
    ["/admin/reports", "Reports inbox"],
    ["/admin/content", "Content review"],
    ["/admin/gat", "GAT inventory"],
    ["/admin/tutor-evaluation", "Tutor evaluation"],
    ["/admin/essay-marking", "Essay marking"],
    ["/admin/feedback-judging", "Feedback judging"],
    ...(mentoringEnabled() && academic ? ([["/admin/mentoring", "Mentoring"]] as [string, string][]) : []),
    ["/admin/league", "League"],
    ...(academic
      ? ([
          // Family details and free access (security audit M1, Jan 2027).
          ["/admin/students", "Students"],
          ["/admin/tutor-usage", "Tutor usage"],
          ["/admin/invitations", "Invitations"],
          ["/admin/waitlist", "Waiting list"],
          ["/admin/deletion-requests", "Deletion requests"],
          ["/admin/audit", "Audit history"],
          ["/admin/users", "Users & roles"],
          ["/admin/payments", "Payments"],
          ["/admin/essay-feedback", "Essay feedback gate"],
          ["/admin/operations", "System status"],
        ] as [string, string][])
      : []),
  ];
  return (
    <>
      <a
        href="#main-content"
        className="fixed top-3 left-3 z-50 -translate-y-20 rounded-full bg-teal-900 px-4 py-2 text-sm font-bold text-white no-underline transition-transform focus:translate-y-0 focus-visible:outline-2"
      >
        Skip to content
      </a>
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <Link href="/admin" className="text-xl font-extrabold">
            ASEAN Academy · Administration
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/learn" className="underline">
              Learner view
            </Link>
            <span className="text-sm">{administrator.profile.email}</span>
            <form action="/auth/signout" method="post">
              <Button variant="outline">Sign out</Button>
            </form>
          </div>
        </div>
        <nav
          aria-label="Administrator navigation"
          className="mx-auto flex max-w-7xl flex-wrap gap-2 px-6 pb-4"
        >
          {links.map(([href, title]) => (
            <Link
              key={href}
              href={href}
              className="rounded-lg px-3 py-2 font-semibold text-teal-800 hover:bg-teal-50 focus-visible:outline-2"
            >
              {title}
            </Link>
          ))}
        </nav>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl space-y-6 px-6 py-8 outline-none"
      >
        {children}
      </main>
    </>
  );
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const administrator = await requireAdministrator();
  if (!administrator) return <Unavailable />;

  if (!betaLearningUiEnabled()) {
    return (
      <EstablishedAdminLayout administrator={administrator}>
        {children}
      </EstablishedAdminLayout>
    );
  }

  const displayName =
    administrator.profile.display_name?.trim() ||
    administrator.profile.email.split("@")[0] ||
    "Administrator";

  return (
    <AdminShell
      fontClass={fraunces.variable}
      identity={{
        displayName,
        email: administrator.profile.email,
        role: administrator.profile.role as "content_admin" | "academic_admin",
        mentoring: mentoringEnabled(),
      }}
    >
      {children}
    </AdminShell>
  );
}
