import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR?.trim() || ".next",
  /* The student app moved from /islands to /home (16 Dec 2026); old links and bookmarks still work. */
  async redirects() {
    return [
      { source: "/islands", destination: "/home", permanent: true },
      { source: "/islands/:path*", destination: "/home/:path*", permanent: true },
    ];
  },
};

export default nextConfig;
