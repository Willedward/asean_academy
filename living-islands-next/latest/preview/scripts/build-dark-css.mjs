/* Writes apps/web/src/living-islands/look-dark.css: the dark theme of the app screens (dark mode phase 2, 22 Dec 2026).
 *
 *   npm run dark             write the file again (after adding or changing any colour class or .css rule)
 *   npm run dark -- --check  only check it is up to date (part of npm run verify)
 *
 * Why generated: the screens use about 600 different colour classes. Instead of renaming them (decision 7) or listing them
 * by hand, this compiles the real CSS, takes every rule that sets a colour, and writes the same rule again for
 * <html data-theme="dark"> with the colours moved to the dark palette. Same selectors, same order, same layers, so hover,
 * pressed and look.css rules win in dark exactly where they win in light. Light mode never matches any of these rules.
 *
 * The one trick: --dk. A colour is written as  color-mix(in srgb, DARK var(--dk), LIGHT).  --dk is 100% on <html>, and 0% on
 * a surface that keeps its own colour (amber and teal buttons, dark bands, drawings), so everything on that surface keeps its
 * light-mode colours too: ink text on an amber button stays ink. Hand-written corrections live in dark-extra.css.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss"; // comes with vitest

const pv = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LI = resolve(pv, "../apps/web/src/living-islands");
const FILE = join(LI, "look-dark.css");
const CHECK = process.argv.includes("--check");

/* ---------- colour maths (OKLCH) ---------- */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toLch([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => lin(v / 255));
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
const hexRgb = (h) => { h = h.slice(1); if (h.length < 6) h = [...h].map((x) => x + x).join(""); return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 }; };

/* ---------- the dark palette (same values as the landing, landing-dark.ts) ---------- */
export const P = { page: "#0b2b2d", card: "#12393b", field: "#0d3033", raise: "#1a4447", pill: "#1f5f64", line: "#2a5658", outline: "#8fb1b0", shade: "#020d0e", ink: "#eaf2f1", muted: "#a9c3c2", link: "#7fd0c6", coral: "#f0a58f", gold: "#f6d79a" };
const FIXED = {
  surface: { "#ffffff": P.card, "#fffaf0": P.page, "#fbfaf7": P.page, "#fdfcf8": P.raise, "#f3f1ea": P.raise, "#ece9e0": "#204a4c", "#e6f0ef": "#1a4648", "#718484": "#08211f", "#93a2a0": "#0a2527",
    /* look check 25 Dec 2026 (PARB-01): status tints keep their colour at night, so "being checked" (amber) and
     * "not approved" or an error (red) still look different from each other and from a plain card */
    "#fdf0d5": "#3a3120", "#fdebc8": "#3a3120", "#fdecc4": "#3a3120", "#fff6dc": "#3a3120", "#fdf1de": "#3a3120", "#fff3d6": "#3a3120",
    "#fbecea": "#3d2624", "#fdecea": "#3d2624", "#fde4dc": "#3d2624", "#fbe9e3": "#3d2624", "#fbeeec": "#3d2624" },
  text: { "#0f3d40": P.ink, "#0a2a2c": P.ink, "#4e6667": P.muted, "#1b7f88": P.link, "#17796f": P.link, "#b5462d": P.coral },
  line: { "#e4e1d8": P.line, "#efe4cc": P.line, "#0f3d40": P.outline, "#0a2a2c": P.outline },
};
/** role: surface | text | line. Returns { dark, lock }: lock = this surface keeps its colour, so what sits on it does too. */
function map(role, rgb, alpha) {
  const hex = "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const { L, C, H } = toLch(rgb);
  if (role === "surface") {
    if (alpha < 0.25) return L < 0.5 ? { dark: "#ffffff" } : { dark: hex };           // faint wash: ink wash becomes a white wash
    if (alpha < 0.7) return { dark: L > 0.9 ? P.card : hex };                          // scrims stay
    if (FIXED.surface[hex]) return { dark: FIXED.surface[hex] };
    if (L > 0.985) return { dark: P.card };                                             // paper whites
    if (L < 0.42) return { dark: C < 0.075 ? P.pill : hex, lock: true };                // ink pills and dark bands, lifted a little
    if (L > 0.86) return { dark: C < (H > 0.9 && H < 1.95 ? 0.047 : 0.022) ? toHex({ L: 0.36, C: 0.032, H: 3.45 }) : toHex({ L: 0.345 + (0.98 - L) * 0.45, C: Math.min(0.055, C * 0.9 + 0.012), H }) };
    return { dark: hex, lock: true };                                                   // amber, teal, mint, coral fills
  }
  if (role === "text") {
    if (FIXED.text[hex]) return { dark: FIXED.text[hex] };
    if (L > 0.78) return { dark: hex };
    return { dark: C < 0.03 ? (L < 0.42 ? P.ink : P.muted) : toHex({ L: 0.83, C: Math.min(C, 0.11), H }) };
  }
  if (FIXED.line[hex]) return { dark: FIXED.line[hex] };
  if (L > 0.8) return { dark: alpha < 0.5 ? hex : C < 0.035 ? P.line : toHex({ L: 0.47, C: Math.min(C, 0.07), H }) };
  if (L < 0.42) return { dark: P.outline };
  return { dark: hex };
}

/* ---------- compile the light CSS ---------- */
const tmp = mkdtempSync(join(tmpdir(), "ns-dark-"));
const input = join(pv, ".dark-input.css");
const only = readFileSync(join(LI, "index.css"), "utf8").replace(/@import "\.\/(look-dark|dark-extra)\.css";/g, "").replace(/"\.\//g, `"../apps/web/src/living-islands/`);
writeFileSync(input, readFileSync(join(pv, "preview.css"), "utf8").replace(/@import "\.\.\/apps\/web\/src\/living-islands\/index\.css";/, only.replace(/\/\*[\s\S]*?\*\//g, "")));
execFileSync("npx", ["@tailwindcss/cli", "-i", ".dark-input.css", "-o", join(tmp, "app.css")], { cwd: pv, stdio: "pipe" });
renameSync(input, join(tmp, "input.css"));
const root = postcss.parse(readFileSync(join(tmp, "app.css"), "utf8"));

const vars = { };
root.walkDecls(/^--(color-|calm-|li-study-line$|li-chart-)/, (d) => { if (!(d.prop in vars)) vars[d.prop] = d.value; });

const NAMED = { white: "#ffffff", black: "#000000" };
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^()]*\)|\bwhite\b|\bblack\b/g;
function parse(c) {
  if (NAMED[c]) return hexRgb(NAMED[c]);
  if (c[0] === "#") return hexRgb(c);
  const n = c.replace(/^rgba?\(|\)$/g, "").split(/[\s,/]+/).filter(Boolean);
  if (n.length < 3 || n.some((x) => /[a-z]/i.test(x))) return null;
  const a = n[3] === undefined ? 1 : n[3].endsWith("%") ? parseFloat(n[3]) / 100 : +n[3];
  return { rgb: n.slice(0, 3).map(Number), a };
}
const inline = (v, n = 0) => (n > 4 ? v : v.replace(/var\((--(?:color-|calm-|li-study-line\b|li-chart-)[\w-]*)(?:,[^()]*)?\)/g, (m, k) => (vars[k] ? inline(vars[k], n + 1) : m)));
/** One colour as "dark in dark, light where --dk is 0%". */
const mix = (dark, light) => (dark.toLowerCase() === light.toLowerCase() ? light : `color-mix(in srgb, ${dark} var(--dk), ${light})`);
const withA = (hex, a) => (a >= 0.999 ? hex : hex + Math.round(a * 255).toString(16).padStart(2, "0"));

function recolour(value, role, outside) {
  let lock = false, solid = false;
  let v = inline(value);
  /* Tailwind's opacity form: color-mix(in oklab, COLOUR 40%, transparent): the alpha decides the role of a surface */
  v = v.replace(/color-mix\(in (?:oklab|srgb|oklch|lab), (#[0-9a-fA-F]{3,8}|white|black) ([\d.]+)%, transparent\)/g, (m, c, p) => { const q = parse(c); return `rgb(${q.rgb.join(" ")} / ${((p / 100) * q.a).toFixed(3)})`; });
  v = v.replace(COLOR, (c) => {
    const q = parse(c); if (!q) return c;
    if (q.a === 0) return c;
    const light = withA("#" + q.rgb.map((x) => Math.round(x).toString(16).padStart(2, "0")).join(""), q.a);
    const r = map(role, q.rgb, q.a);
    if (r.lock) { lock = true; } else if (q.a >= 0.7) solid = true;
    let d = withA(r.dark, q.a);
    if (role === "surface" && q.a < 0.25 && r.dark === "#ffffff" && light.slice(0, 7) !== "#ffffff") d = withA("#ffffff", Math.min(q.a * 1.3, 0.14));
    if (outside) return d === light ? light : `var(--dk-out, ${light})`;
    if (r.lock) return d; // a surface that keeps its own colour is not mixed (it sets --dk itself)
    return mix(d, light);
  });
  return { v, lock: lock && !solid, solid };
}
/* shadows: a hard lip (0 4px 0 ink) turns near black, a ring (0 0 0 2px) follows the lines, soft shadows get deeper */
function recolourShadow(value) {
  return inline(value).split(/,(?![^(]*\))/).map((part) => {
    const nums = part.replace(COLOR, "").match(/-?[\d.]+(?:px|rem)?(?=\s|$)/g) ?? [];
    const n = nums.map(parseFloat), ring = !n[0] && !n[1] && !n[2] && n[3];
    return part.replace(COLOR, (c) => {
      const q = parse(c); if (!q || !q.a) return c;
      const L = toLch(q.rgb).L, light = withA("#" + q.rgb.map((x) => Math.round(x).toString(16).padStart(2, "0")).join(""), q.a);
      if (ring || L > 0.8) return mix(withA(map("line", q.rgb, q.a).dark, q.a), light);
      if (L < 0.42) return mix(withA(q.a < 0.6 ? "#000000" : P.shade, q.a < 0.6 ? Math.min(0.6, q.a * 2.2) : q.a), light);
      return light;
    });
  }).join(",");
}
const roleOf = (p) => /^(background|background-color|background-image|--tw-gradient-(from|via|to))$/.test(p) ? "surface"
  : /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|text-decoration|accent-color|-webkit-text-stroke)$/.test(p) ? "text"
  : /^(border|outline|--tw-ring-color|column-rule)/.test(p) && !/(width|style|radius|offset|collapse|spacing)/.test(p) ? "line"
  : /^(box-shadow|--tw-shadow|--tw-inset-shadow)$/.test(p) ? "shadow" : null;

const SCOPE = ":where(:root[data-theme=dark])";
let count = 0;
function convert(rule, layered) {
  const out = rule.clone({ nodes: [] }); let any = false, hasColor = false;
  if (rule.nodes.some((n) => n.type === "decl" && n.prop === "color")) hasColor = true;
  rule.each((n) => {
    if (n.type === "decl") {
      const role = roleOf(n.prop); if (!role) return;
      if (role === "surface" && !/#|rgb|var\(--(color|calm|li-)|white|black|transparent|none|inherit/.test(n.value)) return;
      any = true;
      if (role === "shadow") return void out.append(n.clone({ value: recolourShadow(n.value) }));
      const { v, lock, solid } = recolour(n.value, role, n.prop.startsWith("outline"));
      out.append(n.clone({ value: v }));
      if (role !== "surface") return;
      const plain = layered && rule.parent.type === "atrule" && rule.parent.name === "layer" && !rule.selector.includes(":") ;
      if (lock) {
        out.append({ prop: "--dk", value: "0%" });
        if (plain && !hasColor) { const c = v.match(/#[0-9a-f]{6}/i); if (c && toLch(hexRgb(c[0]).rgb).L > 0.62) out.append({ prop: "color", value: "#0f3d40" }); }
      } else if (solid && (!layered || /disabled/.test(rule.selector)) && !/data-tile="dark"/.test(rule.selector)) out.append({ prop: "--dk", value: "100%" });
    } else if (n.type === "rule" || n.type === "atrule") {
      const k = n.type === "atrule" && !n.nodes ? null : convert(n, layered);
      if (k) { any = true; out.append(k); }
    }
  });
  return any ? (count++, out) : null;
}
function walk(parent, layered) {
  const list = [];
  parent.each((n) => {
    if (n.type === "rule") {
      if (/(^|,)\s*(:root|:host|html|body|\*|::)/.test(n.selector)) return;
      const c = convert(n, layered); if (!c) return;
      c.selectors = c.selectors.map((s) => `${SCOPE} ${s}`); list.push(c);
    } else if (n.type === "atrule" && /^(media|supports|container)$/.test(n.name) && n.nodes) {
      if (/prefers-color-scheme|print/.test(n.params)) return;
      const inner = walk(n, layered); if (inner.length) { const a = n.clone({ nodes: [] }); a.append(inner); list.push(a); }
    }
  });
  return list;
}
const utilities = [], plain = [];
root.each((n) => {
  if (n.type === "atrule" && n.name === "layer" && n.params === "utilities" && n.nodes) utilities.push(...walk(n, true));
});
const top = postcss.root(); root.each((n) => { if (n.type === "rule" || (n.type === "atrule" && /^(media|supports)$/.test(n.name))) top.append(n.clone()); });
plain.push(...walk(top, false));

/* the tokens themselves, for anything that reads var(--color-ns-*) directly (inline styles) */
const tokens = Object.entries(vars).filter(([k, v]) => /^--color-ns-/.test(k) && /^#[0-9a-f]{3,8}$/i.test(v)).map(([k, v]) => {
  const role = /ink|muted|strong|danger|success|brand$|teal/.test(k) ? "text" : /line|border/.test(k) ? "line" : "surface";
  const { rgb, a } = parse(v); return `  ${k}: color-mix(in srgb, ${map(role, rgb, a).dark} var(--dk), ${v});`;
});

const outRoot = postcss.root();
const layer = postcss.atRule({ name: "layer", params: "utilities", nodes: [] }); layer.append(utilities); outRoot.append(layer); outRoot.append(plain);
const css = `/* GENERATED by preview/scripts/build-dark-css.mjs (npm run dark). Do not edit: change the script or dark-extra.css.
 * The dark theme of the app screens (22 Dec 2026, design/dark-mode-plan-2026-12.md). Only matches <html data-theme="dark">. */
:root[data-theme=dark] {
  color-scheme: dark;
  --dk: 100%;
  --dk-out: ${P.ink};
}
${outRoot.toString().split("\n").map((l) => l.trim()).filter(Boolean).join("\n")}
`;
if (process.env.DARK_TOKENS) console.log(tokens.join("\n"));
if (CHECK) {
  if (!existsSync(FILE) || readFileSync(FILE, "utf8") !== css) { console.error("look-dark.css is out of date. Run: npm run dark"); process.exit(1); }
  console.log("look-dark.css is up to date");
} else { writeFileSync(FILE, css); console.log("wrote look-dark.css", (css.length / 1e3).toFixed(0) + " kB,", count, "rules"); }
