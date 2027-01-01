// usage: node tools/night-map/extra.mjs <built html> <outdir> — dark shots of the phone island picture, other islands (via the
// Demo menu targets), the sailing and finale screens
import { chromium } from "playwright-core";
const [html, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, colorScheme: "dark", reducedMotion: "reduce" });
await ctx.addInitScript(() => localStorage.setItem("ns-theme", "dark"));
const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("file://" + html); await p.waitForTimeout(1500);
const app = p.locator("[data-li-app]").locator("xpath=..");
const demo = p.getByRole("button", { name: /^Demo/ }).first();
console.log("demo buttons:", await demo.count());
if (await demo.count()) { await demo.click(); await p.waitForTimeout(600); const t = await p.locator("[role=dialog], [role=menu]").first().innerText().catch(() => ""); console.log(t.slice(0, 3000)); }
await p.screenshot({ path: out + "/demo-menu.png" });
console.log("errors:", errs.join("\n") || "none");
await b.close();
