/* Writes apps/web/src/living-islands/night-map.css: the night version of every map drawing (25 Dec 2026).
 *
 *   node scripts/build-night-css.mjs            write the file again (after new map art with new colours)
 *   node scripts/build-night-css.mjs --check    only check it is up to date (night-map.test.ts runs this too)
 *
 * In dark mode the maps used to stay bright (dark-mode-plan section 8). Now every colour the map art uses gets its own
 * moonlit colour: the sea turns deep navy-teal, land and props turn cooler and darker, outlines darker. It is not a filter
 * or a tint: each colour is mapped on its own, so the islands stay recognisable. Picked by hand for the main colours
 * (HAND below), worked out for the rest (moon() below).
 *
 * How it reaches the art: the drawings are SVG strings whose colours are fill="#..." attributes. A CSS rule beats an
 * attribute, so  [fill="#a8e0d7" i] { fill: #123f4a }  recolours the sea without touching the art. The rules sit in an
 * @scope: from the map containers (.li-scene, .li-island, .li-sea-bg, .li-phmap) down to, but not into, what must keep its
 * day colours: labels, stop badges, the gold trail and route, hornbills, GAT pictures, small icons, and anything classed
 * li-keep. Everything needs <html data-theme="dark">, so light mode never matches a rule. A browser without @scope
 * (Safari before 17.4) simply shows the bright day map, as before.
 *
 * The night drawings (moon, lanterns, fireflies, the glow on the next lesson) are React: components/night-lights.tsx.
 * Their show/hide and animation rules are in HEAD below, so the whole night look is this one stylesheet.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pv = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LI = resolve(pv, "../apps/web/src/living-islands");
const FILE = join(LI, "night-map.css");
const CHECK = process.argv.includes("--check");

/** Every file that holds map art or draws it. */
export const SOURCES = [
  ...readdirSync(join(LI, "art")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.startsWith("hornbill") && !f.startsWith("flying-hornbill")).map((f) => `art/${f}`),
  "components/region-art.tsx", "screens/island-view.tsx", "screens/phone-map.tsx", "screens/sail.tsx",
];
/** Every colour written as a fill, stroke or stop colour in those files (lower case). */
export function artColours() {
  const re = /(?:fill|stroke|stop-color|stopColor)(?:=|:\s?)\\?["']?(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b/g;
  const set = new Set();
  for (const f of SOURCES) for (const m of readFileSync(join(LI, f), "utf8").matchAll(re)) set.add(norm(m[1]));
  /* PAL in region-art.ts is used through C.sea, C.sand ... in the components */
  const pal = /export const PAL = (\{[^}]*\})/.exec(readFileSync(join(LI, "art/region-art.ts"), "utf8"));
  if (pal) for (const v of Object.values(JSON.parse(pal[1]))) set.add(norm(v));
  return [...set].sort();
}
const norm = (h) => { h = h.toLowerCase(); return h.length === 4 ? "#" + [...h.slice(1)].map((x) => x + x).join("") : h; };

/* ---------- colour maths (OKLCH), same as build-dark-css.mjs ---------- */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toLch(hex) {
  const [R, G, B] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, q = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(a, q), H: Math.atan2(q, a) };
}
function toHex({ L, C, H }) {
  for (let c = C; ; c -= 0.004) {
    const a = Math.max(c, 0) * Math.cos(H), b = Math.max(c, 0) * Math.sin(H);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (c <= 0 || rgb.every((v) => v > -0.001 && v < 1.001)) return "#" + rgb.map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("");
  }
}

/* ---------- the night palette ---------- */
/** Picked by hand (the one-island test of 25 Dec, design/night-map-test-2026-12-25). */
export const HAND = {
  /* sea and shallows */
  "#a8e0d7": "#123f4a", "#93d5ca": "#0d3340", "#7cc4dc": "#0f3550", "#8fd6cf": "#103e48", "#c9efe8": "#1d5e66", "#cfeee9": "#1c5961",
  "#d9f4ee": "#1f6168", "#7fd0e0": "#1b5f72", "#a5ded4": "#185461", "#a6e8d6": "#1a5a62", "#bff0e0": "#1f6168", "#d6efe9": "#1f5d64",
  /* outlines and ink */
  "#0a2a2c": "#04161a", "#0f3d40": "#06222a", "#0a3a3f": "#05202a",
  /* white is mostly foam, sails and highlights: moonlit grey-blue */
  "#ffffff": "#b7c9cc", "#fffaf0": "#d0cbbc", "#eef7f5": "#9fb6bd",
  /* sand, wood, grass, leaves */
  "#f6e3b4": "#a99a78", "#c79f55": "#5e4c2e", "#d9b978": "#8a7752", "#f9ecc9": "#c4b48c", "#efe4cc": "#8f8670", "#efe6d2": "#8f8670",
  "#9bd49a": "#4c8466", "#6fb57a": "#3b6e57", "#5fae7a": "#3a7458", "#6d4724": "#3f2c1c", "#9a6a3a": "#644630", "#3f8a5c": "#2c5f48",
  "#b6e2a6": "#5a8c6c",
  /* rocks */
  "#c9bfae": "#5e6266", "#a2977f": "#454a4e", "#d9cfb6": "#7d7a70", "#cfc3a6": "#6b6656",
  /* warm accents stay warm but dimmer; the gold and lantern yellows stay as they are (they are the lights) */
  "#ff9f7a": "#c0765e", "#e07a5f": "#a85a46", "#d9703f": "#9c4f2e", "#1b7f88": "#1f6d76", "#0f565d": "#0f4a52", "#2fb5a5": "#2a8f86",
  "#9bdccf": "#3f7f80", "#7fd0c6": "#3a8580", "#f2a93b": "#f2a93b", "#ffd98a": "#ffd98a", "#ffe08a": "#ffe08a", "#b9750f": "#b9750f",
  "#8a8f86": "#5b6260",
};
const deg = (r) => ((r * 180) / Math.PI + 360) % 360;
/** Any other colour: darker, a little less colourful, nudged toward moonlight blue. Pale sea colours become deep water. */
export function moon(hex) {
  if (HAND[hex]) return HAND[hex];
  const { L, C, H } = toLch(hex), h = deg(H);
  const toward = (target, k) => { let d = ((target - h + 540) % 360) - 180; return ((h + d * k) * Math.PI) / 180; };
  if (h > 150 && h < 235 && C < 0.12 && L > 0.7) return toHex({ L: 0.28 + (L - 0.7) * 0.55, C: C * 0.6, H: toward(215, 0.3) });
  if (L < 0.35) return toHex({ L: L * 0.62, C: C * 0.7, H });
  return toHex({ L: 0.12 + L * 0.58, C: C * 0.62, H: toward(230, 0.12) });
}

/* in some places a colour means something else: white is a wave on the sea, a cloud in the sky, mist over a locked stop */
const CONTEXT = [
  [":is(.wave, .li-wave, .li-foam)", { "#ffffff": "#6fa9ae", "#fff": "#6fa9ae" }],
  [".cloud", { "#ffffff": "#5f7488", "#fff": "#5f7488" }],
  [":is(.fogin, .li-mist)", { "#ffffff": "#7d96a3", "#fff": "#7d96a3", "#eef7f5": "#6c8692" }],
  [".li-shadow", { "#ffffff": "#2c6a70" }],
];

const ROOTS = ".li-scene, .li-island, .li-sea-bg, .li-phmap";
const LIMITS = [
  ".li-label", ".li-badge", ".li-lip", ".li-stop", ".li-trail", ".li-trail-glow", ".li-route", ".li-route-ahead", ".li-route-done",
  ".li-badge-svg", ".li-flag-done", ".flag", ".pulse", ".li-ph-pulse", ".li-hb", ".li-rest", ".li-rest-inner", ".li-keep", ".li-night",
  "svg.li-fig", "text", 'svg[viewBox="0 0 200 210"]', 'svg[viewBox="40 20 140 150"]', 'svg[viewBox="40 20 140 140"]', 'svg[viewBox="0 0 24 24"]',
].join(", ");

const HEAD = `/* GENERATED by preview/scripts/build-night-css.mjs (night map, 25 Dec 2026). Do not edit by hand: change the script and run it.
 * The night version of every map drawing. Everything here needs <html data-theme="dark">, so light mode never sees it. */

/* the night drawings (components/night-lights.tsx) only show in dark mode */
.li-night { display: none; }
:root[data-theme=dark] .li-night { display: inline; }
@keyframes li-n-tw { 0%, 100% { opacity: .25 } 50% { opacity: .95 } }
@keyframes li-n-fly { 0%, 100% { transform: translate(0, 0); opacity: .2 } 30% { opacity: 1 } 50% { transform: translate(10px, -14px) } 80% { opacity: .4 } }
@keyframes li-n-flick { 0%, 100% { opacity: .95 } 45% { opacity: .78 } 60% { opacity: 1 } }
@keyframes li-n-pulse { 0%, 100% { opacity: .75; transform: scale(1) } 50% { opacity: 1; transform: scale(1.08) } }
@keyframes li-n-glint { 0%, 100% { transform: scaleX(1) } 50% { transform: scaleX(.6) } }
.li-night .n-tw { animation: li-n-tw 3.2s ease-in-out infinite; }
.li-night .n-fly { animation: li-n-fly 5s ease-in-out infinite; transform-box: fill-box; }
.li-night .n-flick { animation: li-n-flick 2.6s ease-in-out infinite; }
.li-night .n-pulse { animation: li-n-pulse 2.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.li-night .n-glint { animation: li-n-glint 2.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) { .li-night * { animation: none !important; } }
.li-lite .li-night * { animation: none !important; }

/* the sea behind the drawings */
:root[data-theme=dark] :is(.li-island, .li-sea-bg, [data-li-app] div).bg-\\[\\#a8e0d7\\] { background-color: #123f4a; }
:root[data-theme=dark] .li-phmap[style*="rgb(168, 224, 215)"] { background: #123f4a !important; }
:root[data-theme=dark] .li-phmap[style*="rgb(124, 196, 220)"] { background: #0f3550 !important; }
:root[data-theme=dark] .li-phmap[style*="rgb(143, 214, 207)"] { background: #103e48 !important; }
:root[data-theme=dark] .li-phmap[style*="rgb(147, 208, 198)"] { background: #123f4a !important; }
:root[data-theme=dark] .li-phmap[style*="rgb(108, 182, 207)"] { background: #0f3550 !important; }
:root[data-theme=dark] .li-phmap[style*="rgb(124, 201, 193)"] { background: #103e48 !important; }
/* the sea's own text (region names on the maths map) */
:root[data-theme=dark] .li-region-name text { fill: #a9c3c2; }
/* the evening tint for a finished daily goal: at night it is already evening */
:root[data-theme=dark] svg.scene > g:has(#duskG) { display: none; }
/* the seven "This week" islets (calm-ui.tsx Islet): night islands too, on the dark card */
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [fill="#f1efe8"] { fill: #1f4a4c; }
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [stroke="#cfcabd"] { stroke: #5b7e7f; }
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [fill="#fbf3df"] { fill: #3a3320; }
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [stroke="#c98a1e"] { stroke: #f2b866; }
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [fill="#e9d3a0"] { fill: #a99a78; }
:root[data-theme=dark] svg[viewBox="0 0 28 18"] [fill="#7fc6a4"] { fill: #4c8466; }
/* lit windows: the landmarks you have reached glow warm (locked ones stay dark under their mist) */
:root[data-theme=dark] :is(.li-island-art, .mini:is(.is-done, .is-cur) .li-isle, .li-isle:not(.is-lock), .li-place:not(.is-lock)) .li-prop-main { filter: drop-shadow(0 0 6px rgb(255 217 138 / .75)) drop-shadow(0 0 18px rgb(242 169 59 / .35)); }
:root[data-theme=dark] .li-lite :is(.li-island-art, .li-isle, .li-place) .li-prop-main { filter: drop-shadow(0 0 6px rgb(255 217 138 / .6)); }
`;

function build() {
  const cols = artColours();
  const map = Object.fromEntries(cols.map((c) => [c, moon(c)]));
  const rule = (sel, hex, to) => ["fill", "stroke", "stop-color"].map((a) => `  :root[data-theme=dark] :scope ${sel}[${a}="${hex}" i] { ${a}: ${to}; }`).join("\n");
  const short = (h) => (/^#(.)\1(.)\2(.)\3$/.test(h) ? `#${h[1]}${h[3]}${h[5]}` : null);
  let body = "";
  for (const c of cols) { body += rule("", c, map[c]) + "\n"; const s = short(c); if (s) body += rule("", s, map[c]) + "\n"; }
  for (const [ctx, m] of CONTEXT) for (const [c, to] of Object.entries(m)) body += rule(ctx + " ", c, to) + "\n";
  return `${HEAD}\n/* ${cols.length} map colours, each with its night colour */\n@scope (${ROOTS}) to (${LIMITS}) {\n${body}}\n`;
}

const css = build();
if (CHECK) {
  if (!existsSync(FILE) || readFileSync(FILE, "utf8") !== css) { console.error("night-map.css is out of date: run node scripts/build-night-css.mjs"); process.exit(1); }
  console.log("night-map.css is up to date");
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(FILE, css);
  console.log(`wrote ${FILE} (${css.length} bytes)`);
}
