import type { NextConfig } from "next";

import { securityHeaders } from "./security-headers";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR?.trim() || ".next",
  /* The student app moved from /islands to /home (16 Dec 2026); old links and bookmarks still work. */
  /* The service worker must never be cached by the browser, or a fix would take a day to reach phones. */
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders() },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/islands", destination: "/home", permanent: true },
      { source: "/islands/:path*", destination: "/home/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
