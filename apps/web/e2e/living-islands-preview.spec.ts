import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 1: the map runs on the signed-in learner's own
   profile and course progress, behind the flag, sign-in and enrolment.
   Lessons still open the current lesson pages until slice 2. This spec owns
   the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000007",
  email: "living-islands.e2e@example.test",
  displayName: "Island Tester",
  code: "e2e-living-islands-invitation-2026",
};

test("an enrolled learner's map shows their own progress and opens their real first lesson", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/home");
  await expect(page).toHaveURL(/\/login\?next=/);

  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: learner.learner_id, email: learner.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(response.status()).toBe(200);

  /* Signed in but not enrolled: the app asks for the invitation first. */
  await page.goto("/home");
  await expect(page).toHaveURL(/\/onboarding/);
  await waitForOnboardingForm(page);
  await page.getByLabel("Name shown in the academy").fill(learner.displayName);
  await page.getByLabel("Beta invitation code").fill(learner.code);
  await expect(page.getByLabel("Name shown in the academy")).toHaveValue(learner.displayName);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/home/readiness");

  await page.goto("/home");
  /* the map is drawn in the browser only, after StudentSession starts */
  await expect(page.locator("[data-look]").first()).toBeVisible();
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
  /* no sample student, no preview chrome */
  await expect(page.getByText("Preview on sample data")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open the Demo menu" })).toHaveCount(0);
  await expect(page.getByText("Dimas")).toHaveCount(0);
  /* a new learner: nothing done yet, on the first island */
  await expect(page.getByText("0 of 19 islands done", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Island 1 · Numbers and their operations").first()).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-map.png" });

  /* Continue flies into the island; its first lesson opens the real lesson page */
  await page.getByRole("button", { name: /Continue/ }).first().click();
  await expect(page.getByText("0 of 7 lessons done")).toBeVisible();
  const firstLesson = page.getByRole("button", { name: /^Lesson 1:/ });
  await expect(firstLesson).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-island.png" });
  await firstLesson.click();
  /* the stop's card shows the lesson's skill meter and a Start button */
  await page.getByRole("button", { name: "Start lesson" }).click();
  await page.waitForURL(/\/lessons\/n1-lesson-01$/, { timeout: 15_000 });

  expect(pageErrors).toEqual([]);
});
