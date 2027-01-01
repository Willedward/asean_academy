// The landing-only build (decision 5, 2 Dec 2026): same as `LI_ENTRY=landing node build.mjs`.
// Writes dist-landing-page/nextscholar-landing.html (or LI_OUT=<folder>). See the notes at the top of build.mjs.
process.env.LI_ENTRY = "landing";
await import("./build.mjs");
