import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Page } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* GAT for enrolled learners: practice by type, a timed set, its result, then a different set.
   Named to run last: it publishes synthetic sets in the disposable database, and from then on every
   enrolled learner in it has GAT. */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000020",
  email: "living-islands.gat-live.e2e@example.test",
  displayName: "GAT Learner",
  code: "e2e-living-islands-gat-live-invitation-2026",
};
const repository = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

async function fitsThePhone(page: Page) {
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(wide).toBeLessThanOrEqual(0);
}

test("a learner practises one type, takes a timed set across a reload, and gets a different set next time", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  /* nothing the browser receives during a test may carry an answer */
  const bodies: string[] = [];
  page.on("response", async (response) => {
    if (/\/api\/v1\/gat\/test-sessions/.test(response.url()))
      bodies.push(await response.text().catch(() => ""));
  });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/home");
  await expect(page).toHaveURL(/\/login\?next=/);
  const signIn = await page.request.post("/auth/e2e-session", {
    data: { learner_id: learner.learner_id, email: learner.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(signIn.status()).toBe(200);
  await page.goto("/onboarding");
  await waitForOnboardingForm(page);
  await page.getByLabel("Name shown in the academy").fill(learner.displayName);
  await page.getByLabel("Beta invitation code").fill(learner.code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/home/readiness");

  /* the setting is on, but nothing is published yet */
  const before = await page.request.get("/api/v1/gat/availability");
  expect((await before.json()).available).toBe(false);
  execFileSync(
    "uv",
    [
      "run",
      "--project",
      "services/learning_api",
      "--locked",
      "python",
      "services/learning_api/scripts/seed_gat_live.py",
    ],
    {
      cwd: repository,
      env: { ...process.env, TEST_DATABASE_URL: process.env.E2E_DATABASE_URL },
      stdio: "pipe",
    },
  );

  await page.goto("/home/gat");
  await expect(page.getByRole("region", { name: "Practise one type" })).toBeVisible();
  await expect(page.getByText("Made-up test questions", { exact: false })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Your tests" })).toHaveCount(0);
  await fitsThePhone(page);
  await page.screenshot({ path: "test-results/gat-live-home.png" });

  /* practice: pictures, the answer only after answering, and the keyboard all the way */
  await page.getByRole("button", { name: "Practise Shape patterns" }).click();
  await page.waitForURL(/\/home\/gat\/practice\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Question 1 of 2" })).toBeVisible();
  const puzzle = page.getByRole("img", { name: /synthetic test picture/i });
  await expect(puzzle).toBeVisible();
  expect(
    await puzzle.evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await expect(page.getByText("Private synthetic explanation", { exact: false })).toHaveCount(0);
  await fitsThePhone(page);
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Check" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Private synthetic explanation", { exact: false })).toBeVisible();
  await page.screenshot({ path: "test-results/gat-live-practice.png", fullPage: true });
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByRole("heading", { name: "Question 2 of 2" })).toBeFocused();
  await page.getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByRole("button", { name: "See how I did" }).click();
  await expect(page.getByRole("heading", { name: /^\d of 2 right$/ })).toBeVisible();
  await page.getByRole("button", { name: "Back to GAT" }).last().click();
  await page.waitForURL("**/home/gat");

  /* the timed set */
  const first = page.getByRole("region", { name: "Synthetic test 1" });
  await expect(first.getByText("2 questions · 10 minutes")).toBeVisible();
  await first.getByRole("button", { name: "Start" }).click();
  await page.waitForURL(/\/home\/gat\/[0-9a-f-]{36}$/);
  const url = page.url();
  await expect(page.getByRole("timer")).toHaveText(/^\d+:\d\d$/);
  const firstPrompt = await page.getByText(/^Synthetic question gat-/).innerText();
  await fitsThePhone(page);
  await page.getByRole("radio").first().focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("1 of 2 answers saved")).toBeVisible();
  /* saving must not drop the keyboard's place */
  await expect(page.getByRole("radio").first()).toBeFocused();
  await page.screenshot({ path: "test-results/gat-live-test.png", fullPage: true });

  await page.reload();
  await expect(page.getByRole("radio").first()).toBeChecked();
  /* leaving and coming back resumes the same test */
  await page.getByRole("button", { name: "Leave the test" }).click();
  await page.waitForURL("**/home/gat");
  await first.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(url);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio").first().check();
  await expect(page.getByText("2 of 2 answers saved")).toBeVisible();
  await page.getByRole("button", { name: "Finish the test" }).click();
  await page.getByRole("button", { name: "Hand in" }).click();
  await expect(page.getByRole("heading", { name: "1 of 2 marks" })).toBeVisible();
  /* one question of each type: a score by type would show which answer was right */
  await expect(page.getByRole("region", { name: "By question type" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "1 of 2 marks" })).toBeVisible();

  /* the next test is a different set */
  await page.getByRole("button", { name: "Back to GAT tests" }).last().click();
  await page.waitForURL("**/home/gat");
  const second = page.getByRole("region", { name: "Synthetic test 2" });
  await expect(second).toContainText("1 of 2 tests taken");
  await second.getByRole("button", { name: "Start" }).click();
  await page.waitForURL(/\/home\/gat\/[0-9a-f-]{36}$/);
  expect(page.url()).not.toBe(url);
  await expect(page.getByText(/^Synthetic question gat-/)).not.toHaveText(firstPrompt);

  expect(bodies.length).toBeGreaterThan(3);
  for (const body of bodies)
    expect(body).not.toMatch(/correct_choice|explanation|Private synthetic|provenance/);
  expect(pageErrors).toEqual([]);
});
