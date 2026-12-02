import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    // src/living-islands has its own test setup (aliases for the preview); run it from living-islands-next/preview.
    exclude: ["e2e/**", "node_modules/**", ".next/**", "src/living-islands/**"],
    setupFiles: ["./src/test/setup.ts"],
  },
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
