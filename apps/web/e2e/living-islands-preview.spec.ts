import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";

/* Living Islands port, slice 0: the new screens run inside the real app,
   behind the flag, sign-in and enrolment, on sample data. Later slices replace
   this with journeys on real data. This spec owns the learner below
   (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000007",
  email: "living-islands.e2e@example.test",
  displayName: "Living Islands Learner",
  code: "e2e-living-islands-invitation-2026",
};

test("an enrolled learner opens the Living Islands preview without page errors", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/islands");
  await expect(page).toHaveURL(/\/login\?next=/);

  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: learner.learner_id, email: learner.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(response.status()).toBe(200);

  /* Signed in but not enrolled: the app asks for the invitation first. */
  await page.goto("/islands");
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Name shown in the academy").fill(learner.displayName);
  await page.getByLabel("Beta invitation code").fill(learner.code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/diagnostics");

  await page.goto("/islands");
  await expect(page.getByRole("note")).toContainText("Preview on sample data");
  /* The student screens only draw in the browser, after StudentSession starts. */
  await expect(page.locator("[data-look]").first()).toBeVisible();
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
  await page.screenshot({ path: "test-results/living-islands-preview.png" });
});
