import type { Metadata } from "next";
import localFont from "next/font/local";

import { SignedInPageGuard } from "@/components/signed-in-page-guard";
import { getVerifiedSession } from "@/lib/auth/session";

/* Signed-in pages: never in search results (robots.txt also asks bots to stay out). */
export const metadata: Metadata = { robots: { index: false, follow: false } };

const figtree = localFont({
  src: "../../beta-kit/fonts/Figtree-latin-wght.woff2",
  display: "swap",
  variable: "--font-figtree",
  weight: "300 900",
});

export default async function LearnerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Only pages drawn for a signed-in learner need guarding (the public /pay page does not).
  const signedIn = Boolean(await getVerifiedSession());
  return (
    <div className={figtree.variable}>
      {signedIn ? <SignedInPageGuard /> : null}
      {children}
    </div>
  );
}
