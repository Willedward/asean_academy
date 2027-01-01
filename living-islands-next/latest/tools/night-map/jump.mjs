// usage: node tools/night-map/jump.mjs <built html> <outdir> <theme> <label regex>... — opens "Jump to a screen" entries and shoots each
import { chromium } from "playwright-core";
const [html, out, theme, ...wants] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: theme, reducedMotion: "reduce" });
await ctx.addInitScript((t) => localStorage.setItem("ns-theme", t), theme);
const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
for (const w of wants.length ? wants : ["__list__"]) {
  await p.goto("file://" + html); await p.waitForTimeout(1300);
  await p.getByRole("button", { name: /Jump to a screen/ }).first().click(); await p.waitForTimeout(500);
  if (w === "__list__") { console.log((await p.locator("body").innerText()).split("\n").filter((l) => l.length < 60).join(" | ").slice(0, 5000)); break; }
  const item = p.getByRole("menuitem", { name: new RegExp(w, "i") }).or(p.getByRole("button", { name: new RegExp(w, "i") })).or(p.getByRole("option", { name: new RegExp(w, "i") })).first();
  if (!(await item.count())) { console.log("missing", w); continue; }
  await item.click(); await p.waitForTimeout(2500);
  await p.locator("[data-li-app]").locator("xpath=..").screenshot({ path: `${out}/${theme}-jump-${w.replace(/\W+/g, "_")}.png` }); console.log("shot", w);
}
console.log("errors:", errs.join("\n") || "none");
await b.close();
