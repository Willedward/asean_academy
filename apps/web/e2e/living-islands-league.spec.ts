import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 11: the league on the synthetic engagement routes.
   Real learners never see it. This spec owns the enrolled learner below
   (seed_e2e.py), who gets a league from seed_engagement_preview.py. */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000017",
  email: "living-islands.league.e2e@example.test",
  displayName: "League Tester",
  code: "e2e-living-islands-league-invitation-2026",
};
const standings = "/api/v1/test/engagement/standings";
test.skip(
  process.env.E2E_ENGAGEMENT_PREVIEW !== "true",
  "Requires the local engagement fixture.",
);

test("the league is off until the learner joins, shows only made-up names, and leaving removes them", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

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

  await page.goto("/home");
  /* the streak is the learner's own count: nothing practised yet */
  const chip = page.getByRole("button", { name: "0 days streak" });
  await chip.click();
  await expect(page.getByText("Practise today to start a streak.")).toBeVisible();
  await page.getByRole("button", { name: "League", exact: true }).click();
  const join = page.getByRole("button", { name: "Join the league" });
  await expect(join).toBeVisible();
  const table = page.getByRole("table", { name: "This week's league" });
  await expect(table).toHaveCount(0);
  expect((await page.request.get(standings)).status()).toBe(403);

  await join.click();
  const me = table.getByRole("row", { name: /\(you\)/ });
  await expect(me).toBeVisible();
  await expect(me.getByRole("rowheader")).toHaveText(/^Hornbill [0-9A-F]{12} \(you\)$/);
  for (const name of await table.getByRole("rowheader").allInnerTexts())
    expect(name).toMatch(/^Hornbill [0-9A-F]{12}( \(you\))?$/);
  await expect(table).not.toContainText(learner.displayName);
  await page.screenshot({ path: "test-results/living-islands-league.png" });

  /* the choice is on the server: it survives a reload */
  await page.reload();
  await page.getByRole("button", { name: "League", exact: true }).click();
  await expect(me).toBeVisible();

  await page.getByRole("button", { name: "Leave the league" }).click();
  await expect(join).toBeVisible();
  await expect(table).toHaveCount(0);
  expect((await page.request.get(standings)).status()).toBe(403);
  expect(pageErrors).toEqual([]);
});
