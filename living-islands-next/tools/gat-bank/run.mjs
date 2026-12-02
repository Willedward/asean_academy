// Bundles export-gat-bank.ts with esbuild and runs it: node tools/gat-bank/run.mjs <outDir>
import { build } from "../../preview/node_modules/esbuild/lib/main.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, ".export.cjs");
await build({ entryPoints: [join(here, "export-gat-bank.ts")], bundle: true, platform: "node", format: "cjs", outfile: out, logLevel: "warning", define: { __dirname: JSON.stringify(here) } });
execFileSync(process.execPath, [out, process.argv[2] ?? "gat-bank-out", process.argv[3] ?? ""], { stdio: "inherit" });
