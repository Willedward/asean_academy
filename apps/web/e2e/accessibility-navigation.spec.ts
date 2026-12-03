import { expect, test } from "@playwright/test";

const secret = "asean-academy-local-e2e-secret-2026-only";

test("admin mobile menu closes across the desktop breakpoint", async ({ page }) => {
  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: "10000000-0000-4000-8000-000000000001", email: "academic.e2e@example.test" },
    headers: { "x-asean-e2e-secret": secret },
  });
  expect(response.status()).toBe(200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await page.getByRole("button", { name: "Open administrator navigation" }).click();
  await expect(page.getByRole("button", { name: "Close administrator navigation" })).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 1440, height: 844 });
  await expect(page.getByRole("button", { name: "Open administrator navigation", includeHidden: true })).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Open administrator navigation" })).toHaveAttribute("aria-expanded", "false");
});
