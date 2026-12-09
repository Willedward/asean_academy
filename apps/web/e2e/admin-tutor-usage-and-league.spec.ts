import { expect, test } from "@playwright/test";

const secret = "asean-academy-local-e2e-secret-2026-only";

test("staff can read tutor usage and see the league switch", async ({ page }) => {
  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: "10000000-0000-4000-8000-000000000001", email: "academic.e2e@example.test" },
    headers: { "x-asean-e2e-secret": secret },
  });
  expect(response.status()).toBe(200);

  await page.goto("/admin/tutor-usage");
  await expect(page.getByRole("heading", { name: "Tutor usage", exact: true })).toBeVisible();
  await expect(page.getByTestId("usage-Tokens used")).toBeVisible();
  await page.getByLabel("Period").selectOption("week");
  await expect(page.getByRole("heading", { name: "Tokens per week" })).toBeVisible();
  const csv = await page.request.get("/api/v1/admin/ai-usage/csv?grain=day");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toMatch(/^section,period_start,student_id/);

  await page.goto("/admin/league");
  await expect(page.getByTestId("league-state")).toHaveText(/open|closed/);
});

test("a student cannot read tutor usage", async ({ page }) => {
  await page.request.post("/auth/e2e-session", {
    data: { learner_id: "20000000-0000-4000-8000-000000000001", email: "student.a.e2e@example.test" },
    headers: { "x-asean-e2e-secret": secret },
  });
  const usage = await page.request.get("/api/v1/admin/ai-usage");
  expect([401, 403]).toContain(usage.status());
});
