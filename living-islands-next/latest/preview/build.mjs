// Builds the artifact preview: bundles the Living Islands TSX (React 19) and Tailwind CSS into one HTML page.
// The source under ../apps/web/src/living-islands is exactly what goes into apps/web/src/living-islands later.
//
//   node build.mjs                        the whole preview (reviewer frame, Demo menu): dist/living-islands-next.html
//   LI_OUT=dist-x node build.mjs          the same, into another folder, so two builds can run side by side (phase 35)
//   LI_ENTRY=landing node build.mjs       the landing page only (decision 5, 2 Dec 2026): the interest page full screen,
//   (or node build-landing.mjs)           no reviewer frame, no Demo menu, no sounds, no KaTeX, no Google Fonts:
//                                         dist-landing-page/nextscholar-landing.html
//   LI_INLINE_AUDIO=1 node build.mjs      put the MP3s inside the HTML (one self-contained file that plays music from
//                                         file://). By default they are copied next to the page and fetched on first play.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const here = resolve(".");
const LANDING = process.env.LI_ENTRY === "landing";
const OUT = process.env.LI_OUT || (LANDING ? "dist-landing-page" : "dist");
const FILE = LANDING ? "nextscholar-landing.html" : "living-islands-next.html";
mkdirSync(OUT, { recursive: true });

const js = await build({
  entryPoints: [LANDING ? "entry-landing.tsx" : "entry.tsx"], bundle: true, write: false, format: "iife", minify: true, target: "es2020",
  jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, metafile: LANDING,
  loader: { ".module.css": "local-css", ".css": "css", ".woff2": "dataurl", ".woff": "empty", ".ttf": "empty" },
  alias: {
    "@/living-islands": resolve(here, "../apps/web/src/living-islands"),
    "@/beta-kit": resolve(here, "vendor/beta-kit"),
    "@/lib": resolve(here, "vendor/lib"),
    "@/components": resolve(here, "vendor/components"),
    "next/link": resolve(here, "shims/next-link.tsx"),
    "next/image": resolve(here, "shims/next-image.tsx"),
  },
  outdir: `${OUT}/tmp`, logLevel: "warning",
});
let jsText = "", cssModules = "";
for (const f of js.outputFiles) { if (f.path.endsWith(".js")) jsText += f.text; else if (f.path.endsWith(".css")) cssModules += f.text; }

/* Tailwind. The landing build scans only the files esbuild actually bundled, so its CSS holds only the classes the
   interest page uses (the full preview scans the whole Living Islands folder through preview.css). */
let twIn = "preview.css";
if (LANDING) {
  const rel = (p) => relative(resolve(OUT), resolve(here, p)).split("\\").join("/");
  const srcs = Object.keys(js.metafile.inputs).filter((p) => /\.(tsx?|jsx?)$/.test(p) && !p.includes("node_modules"));
  const LI = "../apps/web/src/living-islands";
  twIn = `${OUT}/landing-input.css`;
  writeFileSync(twIn, [
    `@import "tailwindcss" source(none);`,
    `@import "${rel("vendor/beta-kit/theme.css")}";`,
    /* the plain CSS the interest page needs: .li-final (hides the reviewer chrome), the hornbill wrappers, the page fade */
    `@import "${rel(`${LI}/living-islands.css`)}";`,
    `@import "${rel(`${LI}/screens/parent/parent-anim.css`)}";`,
    ...srcs.map((p) => `@source "${rel(p)}";`),
  ].join("\n"));
}
execSync(`npx @tailwindcss/cli -i "${twIn}" -o "${OUT}/tw.css" --minify`, { stdio: "inherit" });

/* Fonts. Calm islands (1 Dec 2026): Fraunces (OFL, Google Fonts) for display headlines; in the app use next/font/google.
   The files are already the latin subset with only the wght and opsz axes (the headlines use font-optical-sizing).
   The full preview inlines them (one file). The landing page links them as files next to the page (preloaded,
   font-display: swap), so the text paints straight away in the fallback font and the HTML stays small. */
const FONTS = [["Figtree", "vendor/beta-kit/fonts/Figtree-latin-wght.woff2", "300 900", "normal"],
  ["Fraunces", "fonts/fraunces-latin-opsz-normal.woff2", "100 900", "normal"], ["Fraunces", "fonts/fraunces-latin-opsz-italic.woff2", "100 900", "italic"]];
let fontLinks = "";
const faces = FONTS.map(([fam, path, wght, style]) => {
  let url;
  if (LANDING) {
    const name = path.split("/").pop(); mkdirSync(join(OUT, "fonts"), { recursive: true }); copyFileSync(path, join(OUT, "fonts", name)); url = `fonts/${name}`;
    if (style === "normal") fontLinks += `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`;
  } else url = `data:font/woff2;base64,${readFileSync(path).toString("base64")}`;
  return `@font-face{font-family:${fam};src:url(${url}) format("woff2");font-weight:${wght};font-style:${style};font-display:swap}`;
}).join("");
/* F-042: never let Android "dark mode for sites" force-darken the cream pages and the hornbill art.
   Dark mode (21 Dec 2026, design/dark-mode-plan-2026-12.md): the landing page now has a real dark theme, so it declares
   "light dark" (below, in head) and Chrome's auto-dark leaves it alone because the page says it handles dark itself.
   Phase 2 (22 Dec 2026): the app screens have one too (look-dark.css), so the full preview does the same. */
const css = faces + `:root{--font-figtree:Figtree;--font-display:Fraunces,Georgia,serif;color-scheme:light}` + readFileSync(`${OUT}/tw.css`, "utf8") + cssModules;
/* the landing's mode script (lib/theme-boot.js): sets <html data-theme> before the first paint, so dark never flashes cream */
const themeBoot = `<script>${readFileSync("../apps/web/src/living-islands/lib/theme-boot.js", "utf8").replace(/<\/script/g, "<\\/script")}</script>`;

/* F-014: the public files the code asks for (assetUrl() reads this map). By default the MP3s are copied next to the page
   and the map points at them, so the 7 MB of music is fetched on first play instead of blocking the first paint
   (needs the page served over http; from file:// the music stays silent). LI_INLINE_AUDIO=1 inlines them as before,
   but after the app script, so the page still paints first. The landing build has no sounds. */
const INLINE = process.env.LI_INLINE_AUDIO === "1";
const assets = {};
const walk = (d) => readdirSync(d).forEach((n) => {
  const p = join(d, n); if (statSync(p).isDirectory()) return walk(p);
  const key = p.split("apps/web/public/")[1];
  if (INLINE) assets["/" + key] = "data:" + (p.endsWith(".mp3") ? "audio/mpeg" : "application/octet-stream") + ";base64," + readFileSync(p).toString("base64");
  else { mkdirSync(dirname(join(OUT, key)), { recursive: true }); copyFileSync(p, join(OUT, key)); assets["/" + key] = key; }
});
if (!LANDING) walk("../apps/web/public");
const assetScript = LANDING ? "" : `<script>window.__LI_ASSETS=${JSON.stringify(assets)};</script>`;

/* The browser tab icon (25 Dec 2026): William's brand mark, brand/exports/svg/symbol-small-16px.svg (stroke 11 for small
   sizes). In a dark browser it switches to the brand's reversed colours (symbol-reversed.svg), so it stays visible. */
const FAVICON_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><style>.a{stroke:#0F3D40}.b{stroke:#C87A1E}@media (prefers-color-scheme:dark){.a{stroke:#FBFAF7}.b{stroke:#E3A44B}}</style><path class='a' d='M12 44 L44 12' stroke-width='11' stroke-linecap='round'/><path class='b' d='M32 52 L52 32' stroke-width='11' stroke-linecap='round'/></svg>`;
const FAVICON = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(FAVICON_SVG)}">`;

/* F-003: a real document (no quirks mode; phones lay it out at device width; screen readers know the language) */
const head = (title, desc, extra = "") => `<!doctype html>
<html lang="en"${LANDING ? ' data-page="landing"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<meta name="claude:search" content="Clickable preview of the NextScholar student app and its landing page. Open a screen from the Demo menu: an illustrated island map, maths, English and GAT lessons, timed mocks, AI essay feedback, parent and admin pages. Bright picture-book style with a hornbill guide. Sample data only.">
<meta name="description" content="${desc}">
${extra}`;
/* F-088: the map's idle loops pause while the tab is hidden (see components/frame-anim.css) */
const hiddenFlag = `<script>document.addEventListener("visibilitychange",function(){document.documentElement.classList.toggle("li-hidden",document.hidden)});</script>`;
const appScript = `<script>${jsText.replace(/<\/script/g, "<\\/script")}</script>`;

let html;
if (LANDING) {
  const TITLE = process.env.LI_TITLE || "NextScholar: get your child ready for the ASEAN Scholarship";
  html = `${head(TITLE, "Maths, English, GAT and interview practice made by former ASEAN scholars, as a game your child wants to open. Join the list for the early version.", `<meta name="theme-color" content="#fffaf0">${FAVICON}${fontLinks}`)}
${themeBoot}
<style>${css}
html,body{margin:0;height:100%;background:#fffaf0}
html[data-theme=dark],html[data-theme=dark] body{background:#0b2b2d;color-scheme:dark}
</style>
</head>
<body>
<div id="li-root"></div>
${appScript}
</body>
</html>`;
} else {
  const TITLE = process.env.LI_TITLE || "Living Islands Next";
  /* F-089 (partly): the Fredoka stylesheet no longer blocks the first paint (it swaps in when it arrives).
     Font clean-up (2 Dec 2026): only Fredoka 500/600 is requested now (map drawing and celebrations); the old rounded
     body font is no longer used anywhere. Self-hosting Fredoka is still to do. */
  const gf = "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&display=swap";
  html = `${head(TITLE, "Living Islands rebuilt in the NextScholar app's own stack (React, TypeScript, Tailwind).", `${FAVICON}<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${gf}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="${gf}"></noscript>`)}
${themeBoot}
<style>${css}
body{background:#efe9dc;margin:0}
html[data-theme=dark],html[data-theme=dark] body{background:#071f21;color-scheme:dark}
.li-preview-page{max-width:1240px;margin:0 auto;padding:4px max(16px,env(safe-area-inset-left,0px)) 40px max(16px,env(safe-area-inset-right,0px));font-family:var(--font-ns)}
</style>
${hiddenFlag}
</head>
<body>
<div class="li-preview-page">
  <!-- 10 Dec 2026: the intro line moved into the preview bar's "About" pop-up (preview/preview-bar.tsx) -->
  <div id="li-root"></div>
</div>
${INLINE ? "" : assetScript}
${appScript}
${INLINE ? assetScript : ""}
</body>
</html>`;
}
writeFileSync(`${OUT}/${FILE}`, html);
const kb = Buffer.byteLength(html) / 1e3;
console.log("built", `${OUT}/${FILE}`, kb > 1000 ? (kb / 1e3).toFixed(2) + " MB" : kb.toFixed(0) + " kB");
