// usage: node tools/night-map/survey.mjs <built html> <outdir> <theme light|dark> [prefix]
// Shoots every screen with map art: world map (3 subjects), island view, phone map (3 subjects), Plan.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const [html, out, theme = "dark", prefix = theme] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chrome", headless: true });
const errs = [], miss = [];
async function run(phone) {
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e)));
  await p.goto("file://" + html); await p.waitForTimeout(1500);
  const dev = phone ? "phone" : "laptop";
  if (phone) { await p.getByRole("button", { name: /^Phone/ }).first().click(); await p.waitForTimeout(800); }
  const app = p.locator("[data-li-app]").locator("xpath=..");
  const shot = async (n) => { await p.waitForTimeout(900); await app.screenshot({ path: `${out}/${prefix}-${dev}-${n}.png` }); };
  await shot("map-maths");
  for (const [n, re] of [["map-english", /^English/], ["map-gat", /^(GAT|Patterns)/]]) {
    const t = p.getByRole("tab", { name: re }).first();
    if (await t.count()) { await t.click().catch(() => miss.push(dev + " " + n)); await shot(n); } else miss.push(dev + " " + n + " no tab");
  }
  const m = p.getByRole("tab", { name: /^Maths/ }).first(); if (await m.count()) await m.click();
  await p.waitForTimeout(500);
  const cont = p.getByRole("button", { name: /^Continue/ }).first();
  if (await cont.count()) { await cont.click(); await p.waitForTimeout(2800); await shot("island"); } else miss.push(dev + " island");
  await ctx.close();
}
await run(false); await run(true);
console.log("errors:", errs.length ? errs.join("\n") : "none"); console.log("missed:", miss.join(", ") || "none");
await b.close();
