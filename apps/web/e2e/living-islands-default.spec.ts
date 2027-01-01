import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

test.skip(
  process.env.E2E_LIVING_ISLANDS_UI !== "default",
  "Runs only with the new design as the default.",
);

test("every old way in opens the new design", async ({ page }) => {
  await page.goto("/learn");
  await expect(page).toHaveURL(/\/login\?next=/);
  const signIn = await page.request.post("/auth/e2e-session", {
    data: {
      learner_id: "30000000-0000-4000-8000-000000000012",
      email: "living-islands.me.e2e@example.test",
    },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(signIn.status()).toBe(200);
  await page.goto("/onboarding");
  await waitForOnboardingForm(page);
  await page.getByLabel("Name shown in the academy").fill("Default Tester");
  await page
    .getByLabel("Beta invitation code")
    .fill("e2e-living-islands-me-invitation-2026");
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/home/readiness");

  for (const old of ["/learn", "/courses/g3-sec1-math", "/progress", "/english"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("[data-look]").first()).toBeVisible();
  }
  await page.goto("/diagnostics");
  await expect(page).toHaveURL(/\/home\/readiness$/);
  await page.goto("/lessons/n1-lesson-01");
  await expect(page).toHaveURL(/\/home\/lessons\/n1-lesson-01$/);
});
