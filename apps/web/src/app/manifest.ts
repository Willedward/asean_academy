import type { MetadataRoute } from "next";

/* The web app manifest, so a student can add NextScholar to the home screen. It describes the app only:
 * the install prompt and the service worker stay off unless ASEAN_ACADEMY_INSTALL_APP_ENABLED is "true". */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/home",
    name: "NextScholar",
    short_name: "NextScholar",
    description: "Practice for the ASEAN Scholarship test, a few minutes a day.",
    start_url: "/home?source=home-screen",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#fbfaf7",
    theme_color: "#0f3d40",
    lang: "en",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
