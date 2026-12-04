// Writes DRAFT GAT questions in content contract v2: node tools/gat-bank/draft-bank.mjs <config.json> <outDir> [existingBankDir]
// See DRAFT_BANK.md. Needs `npm ci` in living-islands-next/preview (for esbuild).
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../../preview/node_modules/esbuild/lib/main.js";
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, ".draft-bank.cjs");
await build({ entryPoints: [join(here, "draft-bank.ts")], bundle: true, platform: "node", format: "cjs", outfile: out, logLevel: "warning" });
try { execFileSync(process.execPath, [out, ...process.argv.slice(2)], { stdio: "inherit" }); } catch { process.exitCode = 1; }
