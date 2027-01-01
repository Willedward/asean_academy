import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 10: the timed GAT test on the synthetic routes.
   Real learners never see it. This spec owns the enrolled learner below
   (seed_e2e.py); the forms come from seed_gat_preview.py. */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000018",
  email: "living-islands.gat.e2e@example.test",
  displayName: "GAT Tester",
  code: "e2e-living-islands-gat-invitation-2026",
};
const api = "/api/v1/test/gat/sessions";
test.skip(
  process.env.E2E_GAT_PREVIEW !== "true",
  "Requires explicitly seeded synthetic GAT preview.",
);

test("a timed GAT test keeps its deadline and answers across a reload, recovers, and shows the server's result", async ({
  page,
  context,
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

  /* from the map: the lighthouse on the GAT atoll */
  await page.goto("/home");
  await expect(page.locator("[data-look]").first()).toBeVisible();
  await page.getByRole("tab", { name: /GAT/ }).click();
  /* a tap during the flight between subjects is dropped, so tap until the card shows */
  const startMock = page.getByRole("button", { name: "Open the timed tests" });
  await expect(async () => {
    await page.getByRole("button", { name: "Lighthouse: mock tests" }).click();
    await expect(startMock).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await startMock.click();
  await page.waitForURL("**/home/gat");
  await expect(page.getByText("It is not a real GAT score.", { exact: false })).toBeVisible();
  /* opening the list starts nothing */
  await expect(page.getByRole("region", { name: "Your tests" })).toHaveCount(0);

  const baseline = page.getByRole("region", { name: "Synthetic baseline" });
  await baseline.getByRole("button", { name: "Start" }).click();
  await page.waitForURL(/\/home\/gat\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1)!;
  const deadline = async () =>
    (await (await page.request.get(`${api}/${id}`)).json()).deadline_at;
  const before = await deadline();
  await expect(page.getByRole("timer")).toHaveText(/^\d+:\d\d$/);

  await page.getByRole("radio", { name: "B Second" }).check();
  await expect(page.getByText("1 of 2 answers saved")).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-gat.png" });

  /* a reload brings the answer back and gives no extra time */
  await page.reload();
  await expect(page.getByRole("radio", { name: "B Second" })).toBeChecked();
  expect(await deadline()).toBe(before);

  /* a second device changes the answer behind this tab */
  const revision = (await (await page.request.get(`${api}/${id}`)).json())
    .response_revision;
  const change = await page.request.put(`${api}/${id}/responses/1`, {
    data: { choice: "A", expected_revision: revision },
    headers: { "Idempotency-Key": "islands-second-device" },
  });
  expect(change.status()).toBe(200);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: "B Second" }).check();
  await expect(page.getByText("Your saved answers have changed.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Load saved answers" }).click();
  await page.getByRole("button", { name: "Question 1, answered" }).click();
  await expect(page.getByRole("radio", { name: "A First" })).toBeChecked();

  /* offline: the choice waits, the test can't be handed in or left, and saving again works */
  await page.getByRole("button", { name: "Question 2, not answered" }).click();
  await context.setOffline(true);
  await page.getByRole("radio", { name: "B Second" }).check();
  const again = page.getByRole("button", { name: "Save again" });
  await expect(again).toBeEnabled();
  await expect(page.getByRole("button", { name: "Finish the test" })).toBeDisabled();
  await page.getByRole("button", { name: "Leave the test" }).click();
  await expect(page.getByText("Finish saving before you leave", { exact: false })).toBeVisible();
  await context.setOffline(false);
  await again.click();
  await expect(page.getByText("2 of 2 answers saved")).toBeVisible();

  await page.getByRole("button", { name: "Finish the test" }).click();
  await page.getByRole("button", { name: "Hand in" }).click();
  await expect(page.getByRole("heading", { name: "2 of 3 marks" })).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-gat-result.png" });
  await page.reload();
  await expect(page.getByRole("heading", { name: "2 of 3 marks" })).toBeVisible();

  /* one first test per learner: the list now offers its result */
  await page.getByRole("button", { name: "Back to GAT tests" }).last().click();
  await page.waitForURL("**/home/gat");
  await expect(baseline.getByRole("button", { name: "See result" })).toBeVisible();
  expect(pageErrors).toEqual([]);
});
