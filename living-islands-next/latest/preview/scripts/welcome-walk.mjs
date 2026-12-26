// usage: node scripts/welcome-walk.mjs <built html> <outdir>
// Clicks through the welcome questions, the first card on Home and the check's first part on a laptop and a phone, and
// saves a screenshot of each screen. Exits 1 on a page error, a missing step or text that spills out sideways.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const [html, out] = process.argv.slice(2).map((p) => resolve(p));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--mute-audio"] });
const bad = [];
for (const [dev, width, height] of [["laptop", 1440, 860], ["phone", 390, 844]]) for (const path of ["new-patterns", "papers-english", "some-maths", "skip"]) {
  if (dev === "phone" && path === "skip") continue;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 }), page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => bad.push(`${dev} ${path}: ${e}`));
  await page.goto("file://" + html + "#app"); await page.waitForTimeout(1200);
  const HARD = path === "new-patterns" ? /Patterns/ : path === "some-maths" ? /Maths/ : /English/;
  let n = 0;
  const shot = async (name) => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${dev}-${path}-${String(++n).padStart(2, "0")}-${name}.png` });
    const wide = await page.evaluate(() => { const r = document.querySelector("[role=dialog] section"); return r ? r.scrollWidth - r.clientWidth : 0; });
    if (wide > 1) bad.push(`${dev} ${path} ${name}: ${wide}px too wide`);
  };
  const btn = (name) => page.getByRole("button", { name, exact: typeof name === "string" }).last().click();
  const radio = (name) => page.getByRole("radio", { name, exact: true }).check({ force: true });
  const demo = async (label) => { await page.getByRole("button", { name: "Open the Demo menu" }).click(); await btn(label); };
  try {
    await demo("Welcome questions"); await shot("name");
    await btn("Next");
    if (path === "skip") {
      for (let i = 0; i < 5; i++) await btn("Skip");
      await shot("egg");
    } else {
      await shot("test");
      await radio(path === "new-patterns" ? "Yes, that's mine" : "I'm in another country"); await shot("test-picked"); await btn("Next");
      await radio(path === "new-patterns" ? "I've never seen the test" : path === "some-maths" ? "I've tried some questions" : "I'm doing full papers"); await shot("feel"); await btn("Next");
      await page.getByRole("radio", { name: HARD }).check({ force: true }); await shot("hardest"); await btn("Next");
      await radio(path === "new-patterns" ? "4" : "3"); await shot("days");
      /* leave halfway: it carries on from the same screen */
      await btn("Back"); if (!(await page.getByRole("radio", { name: HARD }).isChecked())) bad.push(`${dev} ${path}: Back lost the answer`);
      await btn("Next"); await btn("Next");
      await shot("try");
      if (path === "some-maths") await page.getByRole("textbox").last().fill("24");
      else await page.getByRole("radio").nth(path === "new-patterns" ? 0 : 1).check({ force: true }); await btn("Check"); await shot("try-done"); await btn("Next");
      await shot("egg");
    }
    await btn("Hatch the egg"); await page.waitForTimeout(2200); await shot("name-bird"); await btn("That's it"); await shot("plan");
    await btn("See my map"); await page.waitForTimeout(1800); await shot("home");
    if (path === "new-patterns") { await btn(/^Take a look/); await shot("test-look"); await btn("Back to my map"); await page.waitForTimeout(600); await shot("home-after-look"); }
    if (path === "papers-english") {
      await btn(/^Start part 1/); await shot("check-intro"); await btn("Start part 1"); await shot("check-q");
      for (let i = 0; i < 7; i++) await btn("Skip");
      await shot("check-break"); await btn("That's enough for now"); await page.waitForTimeout(600); await shot("home-part-2");
      await btn(/Starting point/); await shot("check-again"); await btn("Do it later");
    }
    if (path === "some-maths") {
      /* after lesson 1 the check comes first on Home, and the parent page says it isn't finished */
      await page.getByRole("button", { name: "Open the Demo menu" }).click(); await page.getByRole("button", { name: "Finish the current lesson", exact: true }).first().click(); /* the first one is Maths */ await page.waitForTimeout(900); await shot("home-after-lesson-1");
      await page.getByRole("button", { name: /^Start part 1/ }).last().waitFor();
    }
    await page.locator('nav[aria-label="Main"]').last().getByRole("button", { name: /^Plan/ }).first().click(); await page.waitForTimeout(900); await shot("plan-page");
    const ch = page.getByRole("button", { name: /^change$|Change|Edit/ }).first(); if (await ch.count()) { await ch.click(); await shot("plan-edit"); }
  } catch (e) { bad.push(`${dev} ${path}: ${String(e).split("\n").slice(0, 3).join(" ")}`); await page.screenshot({ path: `${out}/${dev}-${path}-FAIL.png` }); }
  await ctx.close();
}
await browser.close();
console.log(bad.length ? bad.join("\n") : "all steps done, no page errors"); process.exit(bad.length ? 1 : 0);
