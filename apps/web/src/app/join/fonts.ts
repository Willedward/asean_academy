import localFont from "next/font/local";

/* The landing page fonts, shared by /join and the home page when the landing page is on. */
export const fraunces = localFont({
  src: [
    {
      path: "../../living-islands/fonts/fraunces-latin-opsz-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../../living-islands/fonts/fraunces-latin-opsz-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  display: "swap",
  fallback: ["Georgia", "serif"],
  variable: "--font-display",
});

/** Handwriting for the founders' letter signatures only (Caveat, SIL Open Font Licence). */
export const caveat = localFont({
  src: [{ path: "../../living-islands/fonts/caveat-latin.woff2", weight: "400 700", style: "normal" }],
  display: "swap",
  fallback: ["cursive"],
  variable: "--font-hand",
});

export const landingFontClasses = `${fraunces.variable} ${caveat.variable}`;
