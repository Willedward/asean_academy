import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import "katex/dist/katex.min.css";
import "./globals.css";

import { ParentAnalytics } from "@/components/analytics/parent-analytics";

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
        {children}
        <ParentAnalytics />
      </body>
    </html>
  );
}
