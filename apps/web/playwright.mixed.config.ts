import { defineConfig } from "@playwright/test";

// Separately started, loopback-only disposable fixture; see the mixed-islands proposal.
export default defineConfig({
  testDir: "./e2e",
  testMatch: ["mixed-islands.spec.ts", "maths-mocks.spec.ts"],
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3105",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
