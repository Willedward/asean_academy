// Writes the "// NEW" work list for William into HANDOVER.md (audit F-022, 2 Dec 2026).
// Run before each handover, from preview/:   npm run markers        (or: node scripts/new-markers.mjs)
//   --check   do not write; exit 1 if HANDOVER.md is out of date (for a pre-handover check)
//   --stdout  print the table instead of writing it
//   --tests   also run the tests and write the passing count between the TEST-COUNT lines (takes a few seconds)
// Every `// NEW` comment in apps/web/src/living-islands (.ts, .tsx) becomes one row: file:line, the full comment
// (block comments are followed to their end) and, when the comment is empty, the code on that line. The list goes
// between the NEW-MARKERS:START and NEW-MARKERS:END lines in HANDOVER.md; the counts line between NEW-COUNT lines.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(here, "../../../apps/web/src/living-islands");
const DOC = join(SRC, "HANDOVER.md");
const args = new Set(process.argv.slice(2));

const files = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "node_modules" ? [] : files(p);
  return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
});

const clean = (s) => s.replace(/\s+/g, " ").trim();
/* a table cell: one line, no runs of dashes, at most about 280 characters (the file:line has the rest) */
const cell = (s) => {
  const t = clean(s.replace(/-{4,}|={4,}/g, " "));
  return (t.length > 280 ? t.slice(0, t.lastIndexOf(" ", 277)) + " ..." : t).replace(/\|/g, "\\|").replace(/`/g, "'");
};

const stripStar = (l) => l.replace(/^\s*\/?\*+\s?/, "").replace(/\*+\/\s*$/, "");

/** The comment text after "// NEW" on line i, followed onto the next lines while a block comment is still open. */
function commentAt(lines, i, at) {
  const line = lines[i];
  let text = line.slice(at + "// NEW".length).replace(/^\s*[:.,;-]?\s*/, "");
  const before = line.slice(0, at);
  /* is "// NEW" inside a block comment? (opened on this line, or a " * ..." continuation line) */
  const inBlock = before.lastIndexOf("/*") > before.lastIndexOf("*/") || /^\s*\*/.test(before);
  if (inBlock) {
    if (text.includes("*/")) text = text.slice(0, text.indexOf("*/"));
    else {
      for (let j = i + 1; j < lines.length && j < i + 8; j++) {
        const raw = lines[j];
        if (raw.includes("*/")) { text += " " + stripStar(raw.slice(0, raw.indexOf("*/"))); break; }
        const next = stripStar(raw);
        if (/^\s*$/.test(next)) break;
        text += " " + next;
      }
    }
    if (!clean(text)) {
      // "... // NEW" closing the block with nothing after it: the block's own words are the note
      const block = [];
      for (let j = i; j >= 0 && j > i - 8; j--) {
        const raw = j === i ? before : lines[j];
        block.unshift(stripStar(raw.slice(raw.lastIndexOf("/*") >= 0 ? raw.lastIndexOf("/*") : 0)));
        if (raw.includes("/*")) break;
      }
      text = block.join(" ").replace(/^-+\s*/, "");
    }
  } else {
    /* a run of // comment lines right after it belongs to the same note */
    for (let j = i + 1; j < lines.length && j < i + 6; j++) {
      const m = lines[j].match(/^\s*\/\/\s?(.*)$/);
      if (!m || /\/\/ (NEW|API)\b/.test(lines[j])) break;
      text += " " + m[1];
    }
    /* "code; // NEW" alone: the one-line doc comment above it says what the code is */
    if (!clean(text) && i > 0) {
      const above = lines[i - 1].trim();
      if (/^\/\*\*?.*\*\/$/.test(above) || /^\/\//.test(above)) text = stripStar(above.replace(/^\/\/\s?/, ""));
    }
  }
  return clean(text.replace(/\*\/\s*$/, ""));
}

/** The code on the line, without the comment, cut to a readable length. */
function codeOn(line, at) {
  const code = clean(line.slice(0, at).replace(/\/\*.*$/, "").replace(/^\s*\*.*$/, ""));
  return code.length > 90 ? code.slice(0, 87) + "..." : code;
}

const rows = [];
for (const f of files(SRC).sort()) {
  const rel = relative(SRC, f).split("\\").join("/");
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((line, i) => {
    const at = line.indexOf("// NEW");
    if (at < 0 || /\/\/ NEW[A-Za-z]/.test(line)) return;
    const area = rel.includes("/") ? (rel.startsWith("screens/") ? rel.split("/")[1].replace(/\.tsx?$/, "") : rel.split("/")[0]) : "root";
    rows.push({ area, rel, line: i + 1, note: commentAt(lines, i, at), code: codeOn(line, at) });
  });
}

const byArea = new Map();
for (const r of rows) byArea.set(r.area, [...(byArea.get(r.area) ?? []), r]);
const areas = [...byArea.keys()].sort((a, b) => (a === "root" ? -1 : b === "root" ? 1 : a.localeCompare(b)));
const fileCount = new Set(rows.map((r) => r.rel)).size;
const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Singapore" });

let table = `Generated by \`preview/scripts/new-markers.mjs\` on ${date}: **${rows.length} markers in ${fileCount} files**. Do not edit by hand; run \`npm run markers\` in \`preview/\`.\n`;
table += `Paths are relative to \`apps/web/src/living-islands/\`. "Code" is shown when the comment itself says only "NEW".\n`;
for (const a of areas) {
  const list = byArea.get(a);
  table += `\n### ${a === "root" ? "top level (types, stores)" : a} (${list.length})\n\n| Where | What the API needs to do | Code |\n|---|---|---|\n`;
  for (const r of list) table += `| \`${r.rel}:${r.line}\` | ${cell(r.note) || "(marker only, see code)"} | ${r.note ? "" : "`" + cell(r.code) + "`"} |\n`;
}
const count = `${rows.length} places in ${fileCount} files (generated ${date})`;

if (args.has("--stdout")) { process.stdout.write(table); process.exit(0); }

const doc = readFileSync(DOC, "utf8");
const swap = (text, tag, body) => {
  const re = new RegExp(`(<!-- ${tag}:START -->)[\\s\\S]*?(<!-- ${tag}:END -->)`);
  if (!re.test(text)) { console.error(`HANDOVER.md has no <!-- ${tag}:START --> / <!-- ${tag}:END --> lines`); process.exit(1); }
  return text.replace(re, (_m, a, b) => `${a}${body}${b}`);
};
/* the date is ignored when checking, so --check only fails when the markers themselves changed */
const undate = (s) => s.replace(/(generated|on) \d{1,2} \w{3} \d{4}/g, "$1 DATE");
let next = swap(swap(doc, "NEW-MARKERS", `\n${table}\n`), "NEW-COUNT", count);
if (args.has("--tests")) {
  /* vitest's JSON report; a failing test still reports, but then the count says how many failed */
  let r;
  try { r = JSON.parse(execSync("npx vitest run --config vitest.config.mjs --reporter=json", { cwd: resolve(here, ".."), stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 }).toString()); }
  catch (e) { r = JSON.parse(String(e.stdout || "{}")); }
  if (!r.numTotalTests) { console.error("could not read the test results"); process.exit(1); }
  const tc = r.numFailedTests ? `${r.numPassedTests} of ${r.numTotalTests} tests pass (${r.numFailedTests} FAIL) in ${r.numTotalTestSuites ? r.testResults.length : "?"} files (${date})` : `${r.numPassedTests} tests in ${r.testResults.length} files, all passing (${date})`;
  next = swap(next, "TEST-COUNT", tc);
  console.log("tests:", tc);
}
if (args.has("--check")) {
  if (undate(next) !== undate(doc)) { console.error(`HANDOVER.md is out of date: run npm run markers (${rows.length} markers now)`); process.exit(1); }
  console.log(`HANDOVER.md is up to date (${rows.length} markers in ${fileCount} files)`);
} else {
  writeFileSync(DOC, next);
  console.log(`HANDOVER.md: ${rows.length} // NEW markers in ${fileCount} files, ${areas.length} areas`);
}
