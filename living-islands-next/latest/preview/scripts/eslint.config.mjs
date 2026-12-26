// ESLint for the Living Islands source (audit F-071, 2 Dec 2026). Run: npm run lint (from preview/).
// A stand-in for William's apps/web config (eslint-config-next core-web-vitals + typescript), which pulls in all of
// Next; this keeps the parts that matter for a drop-in: the TypeScript parser, typescript-eslint's recommended rules
// and the React hooks rules (rules-of-hooks, exhaustive-deps and the React Compiler checks that Next 16 turns on).
// Paths are relative to living-islands-next/, where the lint script runs.
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "preview/**", "tools/**", "_archive/**", "**/*.json"] },
  { files: ["apps/web/src/living-islands/**/*.{ts,tsx}"], extends: [tseslint.configs.recommended] },
  { files: ["apps/web/src/living-islands/**/*.{ts,tsx}"], ...reactHooks.configs.flat.recommended },
  {
    files: ["apps/web/src/living-islands/**/*.{ts,tsx}"],
    rules: {
      // allow the `_unused` naming convention the code already uses
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
    },
  },
);
