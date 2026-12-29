import { defineConfig, devices } from "@playwright/test";
import { execFileSync } from "node:child_process";

import { INTROS_OFF_KEY } from "./src/living-islands/lib/intro-seen";

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl)
  throw new Error("Set E2E_DATABASE_URL to a prepared disposable database.");

export const e2eSecret = "asean-academy-local-e2e-secret-2026-only";

export default defineConfig({
  metadata: {
    contract: "local-browser-candidate-v1",
    candidate_sha: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    repository_clean: !execFileSync(
      "git",
      ["status", "--porcelain", "--untracked-files=all"],
      { encoding: "utf8" },
    ).trim(),
  },
  testDir: "./e2e",
  fullyParallel: false,
  timeout: 60_000,
  workers: 1,
  // The serial journeys intentionally share a one-shot database, so a retry would
  // start from mutated state and hide the original failure location.
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    // The welcome and the tutor tip cover what the journeys press; living-islands-intro.spec.ts turns them on.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:3100",
          localStorage: [{ name: INTROS_OFF_KEY, value: "1" }],
        },
      ],
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command:
        "uv run --project ../../services/learning_api --locked uvicorn learning_api.main:app --host 127.0.0.1 --port 8100",
      port: 8100,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ASEAN_ACADEMY_ALLOW_DRAFT_CONTENT: "true",
        ASEAN_ACADEMY_CORS_ORIGINS: "http://127.0.0.1:3100",
        ASEAN_ACADEMY_DATABASE_URL: databaseUrl,
        ASEAN_ACADEMY_DEVELOPMENT_LEARNER_ID: "",
        ASEAN_ACADEMY_E2E_AUTH_SECRET: e2eSecret,
        ASEAN_ACADEMY_ENV: "test",
        ASEAN_ACADEMY_ESSAY_JOB_TEST_PREVIEW_ENABLED:
          process.env.E2E_ESSAY_JOB_PREVIEW === "true" ? "true" : "false",
        ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED:
          process.env.E2E_ENGAGEMENT_PREVIEW === "true" ? "true" : "false",
        // Opens nothing until zz-living-islands-gat-live.spec.ts publishes its synthetic sets.
        ASEAN_ACADEMY_GAT_ENABLED: "true",
        ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED:
          process.env.E2E_GAT_PREVIEW === "true" ? "true" : "false",
        ASEAN_ACADEMY_REPOSITORY_ROOT: "../..",
        ASEAN_ACADEMY_TUTOR_AUDIENCE: "everyone",
        // The browser tests use up the allowance; keep it small so they stay quick.
        ASEAN_ACADEMY_TUTOR_DAILY_MESSAGE_LIMIT: "10",
        ASEAN_ACADEMY_TUTOR_ENABLED: "true",
        // The 5-second spam rule has unit tests; browser tests send faster than a learner.
        ASEAN_ACADEMY_TUTOR_MIN_SECONDS_BETWEEN_MESSAGES: "0",
        ASEAN_ACADEMY_TUTOR_PROVIDER: "synthetic",
      },
    },
    {
      command: "corepack pnpm dev --hostname 127.0.0.1 --port 3100",
      port: 3100,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ASEAN_ACADEMY_BETA_LEARNING_UI: "true",
        // "default" also forwards the old pages; most journeys still test those directly.
        ASEAN_ACADEMY_LIVING_ISLANDS_UI:
          process.env.E2E_LIVING_ISLANDS_UI ?? "true",
        ASEAN_ACADEMY_E2E_AUTH_SECRET: e2eSecret,
        ASEAN_ACADEMY_ENV: "test",
        ASEAN_ACADEMY_ESSAY_JOB_TEST_PREVIEW_ENABLED:
          process.env.E2E_ESSAY_JOB_PREVIEW === "true" ? "true" : "false",
        ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED:
          process.env.E2E_ENGAGEMENT_PREVIEW === "true" ? "true" : "false",
        ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED:
          process.env.E2E_GAT_PREVIEW === "true" ? "true" : "false",
        LEARNING_API_URL: "http://127.0.0.1:8100",
        NEXT_DIST_DIR: ".next-e2e",
        NEXT_PUBLIC_USE_API_FIXTURES: "false",
      },
    },
  ],
});
