// 16 Dec 2026: screenshots of the essay states, desktop and phone. usage: node scripts/shoot-essay-states.mjs <html> <outdir>
import { chromium } from "playwright-core";
import { resolve } from "node:path";
const [html, out] = process.argv.slice(2);
const L = { mine: "Student: my essays (new)", limit: "Student: month's feedback used (new)", paused: "Student: feedback paused (new)", slow: "Student: feedback didn't arrive (new)", failed: "Student: feedback failed its checks" };
const b = await chromium.launch({ channel: "chrome", headless: true });
for (const [size, vp] of Object.entries({ desk: { width: 1400, height: 1000 }, phone: { width: 390, height: 844 } })) {
  const p = await (await b.newContext({ viewport: vp })).newPage();
  p.setDefaultTimeout(6000); p.on("pageerror", (e) => console.log("ERR", size, String(e)));
  await p.goto("file://" + resolve(html) + "#app"); await p.waitForTimeout(1500);
  for (const [k, label] of Object.entries(L)) {
    await p.getByRole("button", { name: "Open the Demo menu" }).click();
    await p.getByPlaceholder("Search screens").fill(label.replace("Student: ", ""));
    const btn = p.locator("button", { hasText: label }).first();
    if (!(await btn.count())) { console.log("MISS", size, k, (await p.getByRole("button", { name: /demo/i }).allTextContents()).join("|")); continue; }
    await btn.evaluate((x) => x.click()); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${size}-${k}.png` });
  }
}
await b.close();
