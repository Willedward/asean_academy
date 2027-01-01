import type { Viewport } from "next";
import localFont from "next/font/local";

const fraunces = localFont({
  src: [
    { path: "../../living-islands/fonts/fraunces-latin-opsz-normal.woff2", weight: "100 900", style: "normal" },
    { path: "../../living-islands/fonts/fraunces-latin-opsz-italic.woff2", weight: "100 900", style: "italic" },
  ],
  display: "swap",
  fallback: ["Georgia", "serif"],
  variable: "--font-display",
});

// The mentor app has its own dark colours, so browsers may follow the device.
export const viewport: Viewport = { colorScheme: "light dark", themeColor: "#fffaf0" };

export default function MentorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={fraunces.variable}>{children}</div>;
}
