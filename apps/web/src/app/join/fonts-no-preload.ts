import localFont from "next/font/local";

/* The same faces without preloading, for the root error and not-found pages. Those two sit in the root layout, so a
 * preloading font there made every page download both faces (150 KB), even pages with no Fraunces at all. Kept in its
 * own file: importing it from fonts.ts would bring the preloading font along with it. The faces still load as soon
 * as one of those pages is actually shown. */
export const frauncesNoPreload = localFont({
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
  preload: false,
});
