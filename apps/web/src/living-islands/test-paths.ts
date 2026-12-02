/* Where the preview tooling lives, for the tests that read its files (2 Dec 2026). In Alvaro's vault the preview sits
 * at living-islands-next/preview (four folders up); in William's repo it sits at living-islands-next/preview at the
 * repo root. Tests only. */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const here = resolve(__dirname);

export const PREVIEW_DIR =
  [resolve(here, "../../../../preview"), resolve(here, "../../../../living-islands-next/preview")].find((d) => existsSync(resolve(d, "preview.css"))) ??
  resolve(here, "../../../../preview");
