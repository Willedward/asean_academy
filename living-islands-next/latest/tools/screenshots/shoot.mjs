// usage: node shoot.mjs <built html> <outdir> <prefix>     (or from preview/: npm run shoot -- <html> <outdir> <prefix>)
// Needs Google Chrome. playwright-core is a dev dependency of preview/ (npm install there); living-islands-next/node_modules
// links to preview/node_modules, so this file finds it. Exits 1 if the page threw errors or a step could not be done
// (audit F-098, 2 Dec 2026). The old [look] argument is gone: the Look buttons were removed on 1 Dec (A113).
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const [htmlArg, out, prefix] = process.argv.slice(2);
if (!htmlArg || !out || !prefix) { console.error("usage: node shoot.mjs <built html> <outdir> <prefix>"); process.exit(2); }
const html = resolve(htmlArg);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
const misses = []; // steps that could not be done (a button not found or not clickable)
page.on("pageerror", (e) => errs.push(String(e)));
const miss = (step) => (e) => { misses.push(`${step}: ${String(e).split("\n")[0]}`); };
await page.goto("file://" + html);
await page.waitForTimeout(1500);
const app = page.locator("[data-li-app]").locator("xpath=..");
const shot = async (name) => { await page.waitForTimeout(900); await app.screenshot({ path: `${out}/${prefix}-${name}.png` }); console.log("shot", name); };
const rail = (label) => page.locator('nav[aria-label="Main"]').getByRole("button", { name: new RegExp(`^${label}`) }).first().click();
await shot("map");
await rail("Practise"); await shot("practise");
await rail("Plan"); await shot("plan");
await rail("Me"); await shot("me");
const prog = page.getByRole("tab", { name: /Progress/ }).first();
if (await prog.count()) { await prog.click(); await shot("me-progress"); } else misses.push("me-progress: no Progress tab");
const set = page.getByRole("tab", { name: /Settings/ }).first();
if (await set.count()) { await set.click(); await shot("me-settings"); } else misses.push("me-settings: no Settings tab");
await rail("Map"); await page.waitForTimeout(600);
const cont = page.getByRole("button", { name: /^Continue/ }).first();
if (await cont.count()) { await cont.click(); await page.waitForTimeout(2500);
  await shot("after-continue");
  const stop = page.getByRole("button", { name: /^(Lesson 4|4\b|Start lesson|Open lesson)/ }).first();
  if (await stop.count()) { await stop.click({ timeout: 4000 }).catch(miss("lesson stop")); await page.waitForTimeout(1500);
    const go = page.getByRole("button", { name: /^(Start|Open|Begin|Continue)/ }).first();
    if (await go.count()) await go.click({ timeout: 3000 }).catch(miss("lesson start"));
    await page.waitForTimeout(1800); await shot("lesson"); } else misses.push("lesson: no lesson stop on the island");
} else misses.push("after-continue: no Continue button on the map");
// phone
await page.goto("file://" + html); await page.waitForTimeout(1200);
await page.getByRole("button", { name: /^Phone/ }).first().click(); await page.waitForTimeout(800);
await shot("phone-map");
// the phone tab bar is the second nav "Main" (outside [data-li-app]); the Practise tab's name carries the Review
// badge ("Practise 5 to review today"), so match the start only (fixed 2 Dec 2026)
const tab = page.locator('nav[aria-label="Main"]').last().getByRole("button", { name: /^Practise/ }).first();
if (await tab.count()) { await tab.click(); await shot("phone-practise"); } else misses.push("phone-practise: no Practise tab");
console.log("page errors:", errs.length ? "\n" + errs.join("\n") : "none");
console.log("missed steps:", misses.length ? "\n" + misses.join("\n") : "none");
await browser.close();
if (errs.length || misses.length) process.exit(1);
