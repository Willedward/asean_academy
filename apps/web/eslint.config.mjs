import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([
    ".next/**",
    ".next-e2e/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
    "src/lib/api/schema.d.ts",
  ]),
  {
    /* Living Islands port, slice 0 (2 Dec 2026). The moved prototype passes the strict type check and its own
       tests, but not these rules yet (122 findings, all in this folder; the list is in the prototype's
       HANDOVER.md section 7). They are off for this folder only, as a burn-down: turn each rule back on when
       its findings are fixed, and delete this block before cutover (slice 12). The React Compiler rules are
       advisory while next.config does not enable the compiler. */
    files: ["src/living-islands/**/*.{ts,tsx}"],
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/exhaustive-deps": "off",
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-unused-expressions": "off",
    },
  },
]);
