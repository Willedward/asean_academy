import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { ForgetTryLessonOnSignOut } from "@/components/try-lesson/forget-on-sign-out";

import "katex/dist/katex.min.css";
import "./globals.css";

const figtree = localFont({
  src: "../beta-kit/fonts/Figtree-latin-wght.woff2",
  display: "swap",
  variable: "--font-figtree",
  weight: "300 900",
});

export const metadata: Metadata = {
  title: { default: "NextScholar", template: "%s · NextScholar" },
  description:
    "Structured mathematics learning for ASEAN Scholarship preparation.",
};

// These pages have no dark colours yet, so stop browsers (Android's
// "dark mode for sites") from darkening them on their own.
export const viewport: Viewport = { colorScheme: "only light" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={figtree.variable} suppressHydrationWarning>
        <ForgetTryLessonOnSignOut />
        {children}
      </body>
    </html>
  );
}
