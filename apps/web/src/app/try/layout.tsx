import "katex/dist/katex.min.css";
import "@/living-islands/components/ns-logo.css";
import "@/components/try-lesson/try-lesson.css";

import type { Metadata, Viewport } from "next";

import { landingFontClasses } from "../join/fonts";

export const metadata: Metadata = {
  title: "Try a free lesson",
  description: "One real NextScholar maths lesson for the ASEAN Scholarship test. About 5 minutes, no account.",
  robots: { index: false, follow: false },
};

/* These pages have dark colours of their own, so the browser may follow the device setting. */
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#0d2224" },
  ],
};

export default function TryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={landingFontClasses}>{children}</div>;
}
