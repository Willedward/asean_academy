// usage: node compare.mjs [names...]   run from a folder holding before/ and after/ with the same file names.
// Writes one side-by-side sheet per shared name to compare/compare-<name>.png. With names, only those (without .png).
// (2 Dec 2026: generic version; the old one expected v36-/ex-/fo- prefixes from the two-looks era.)
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
const S = process.cwd(); const out = `${S}/compare`; mkdirSync(out, { recursive: true });
const pick = process.argv.slice(2);
const names = readdirSync(`${S}/before`).filter((f) => f.endsWith(".png") && existsSync(`${S}/after/${f}`)).map((f) => f.slice(0, -4))
  .filter((n) => !pick.length || pick.includes(n));
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1900, height: 600 } });
for (const n of names) {
  const col = (src, t) => `<figure><figcaption>${t}</figcaption><img src="file://${src}"></figure>`;
  const doc = `<style>body{margin:0;font:600 18px system-ui;background:#fff;display:flex;gap:12px;padding:12px;align-items:flex-start}figure{margin:0;flex:1;min-width:0}img{width:100%;border:1px solid #ddd}figcaption{margin:0 0 6px}</style>`
    + col(`${S}/before/${n}.png`, `Before: ${n}`) + col(`${S}/after/${n}.png`, `After: ${n}`);
  writeFileSync(`${out}/c.html`, doc); await p.goto(`file://${out}/c.html`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/compare-${n}.png`, fullPage: true });
  console.log("sheet", n);
}
await b.close(); console.log("ok", names.length);
