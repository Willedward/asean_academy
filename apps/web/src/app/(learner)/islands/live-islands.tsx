"use client";

import localFont from "next/font/local";
import dynamic from "next/dynamic";

import type { LiveLearner } from "@/living-islands/live/live-learner";

import "@/living-islands/index.css";

const fraunces = localFont({
  src: [
    { path: "./fonts/fraunces-latin-opsz-normal.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/fraunces-latin-opsz-italic.woff2", weight: "100 900", style: "italic" },
  ],
  display: "swap",
  variable: "--font-display",
});

/* The Living Islands stores are module-level (HANDOVER F-024), so the app only
   renders in the browser: one learner per tab, nothing shared on the server. */
const LivingIslands = dynamic(
  () =>
    import("@/living-islands/preview/living-islands-preview").then(
      (m) => m.LivingIslandsPreview,
    ),
  {
    ssr: false,
    loading: () => (
      <p className="p-8 text-center font-ns text-ns-ink">Loading your islands…</p>
    ),
  },
);

export function LiveIslands({ live }: { live: LiveLearner }) {
  return (
    <div className={fraunces.variable}>
      <LivingIslands live={live} />
    </div>
  );
}
