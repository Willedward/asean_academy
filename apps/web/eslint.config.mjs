import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  // src/living-islands is the ported prototype: 61 known lint errors, listed in its HANDOVER.md section 7.
  // Lint it with `npm run lint` in living-islands-next/preview until those are fixed, then drop this ignore.
  globalIgnores([".next/**", "coverage/**", "src/lib/api/schema.d.ts", "src/living-islands/**"]),
]);
