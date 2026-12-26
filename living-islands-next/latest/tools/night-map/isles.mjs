// usage: node tools/night-map/isles.mjs <built html> <outdir> <theme> — opens done islands from the world map and shoots each
import { chromium } from "playwright-core";
const [html, out, theme = "dark"] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: theme, reducedMotion: "reduce" });
await ctx.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
for (const name of ["Numbers", "Ratio"]) {
  await p.goto("file://" + html); await p.waitForTimeout(1300);
  const btn = p.locator("button[aria-label]").filter({ has: p.locator("xpath=self::*[contains(@aria-label, '" + name + "')]") }).first();
  console.log(name, await btn.count(), await btn.getAttribute("aria-label").catch(() => null));
  await btn.click({ timeout: 4000 }).catch((e) => console.log("click fail", String(e).slice(0, 80))); await p.waitForTimeout(900);
  console.log(" buttons:", (await p.locator("button:visible").allInnerTexts()).filter((t) => t && t.length < 40).join(" | ").slice(0, 600));
  const open = p.getByRole("button", { name: /(Open|Visit|Go to|Zoom|Enter).*island|^Open|^Visit/i }).first();
  console.log(" open:", await open.count(), await open.innerText().catch(() => ""));
  if (await open.count()) { await open.click(); await p.waitForTimeout(2600); }
  await p.locator("[data-li-app]").locator("xpath=..").screenshot({ path: `${out}/${theme}-isle-${name}.png` });
}
console.log("errors:", errs.join("\n") || "none");
await b.close();
