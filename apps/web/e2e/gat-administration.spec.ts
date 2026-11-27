import { expect, test } from "@playwright/test";

const secret = "asean-academy-local-e2e-secret-2026-only";

for (const [role, learnerId, email] of [
  ["academic", "10000000-0000-4000-8000-000000000001", "academic.e2e@example.test"],
  ["content", "10000000-0000-4000-8000-000000000002", "content.e2e@example.test"],
]) {
  test(`${role} administrator can inspect draft GAT inventory`, async ({ page }) => {
    const response = await page.request.post("/auth/e2e-session", {
      data: { learner_id: learnerId, email },
      headers: { "x-asean-e2e-secret": secret },
    });
    expect(response.status()).toBe(200);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/admin/gat");
    await expect(page.getByRole("heading", { name: "GAT inventory", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "GAT inventory table" })).toBeVisible();
    await expect(page.getByText(/Draft inventory only/)).toBeVisible();
    await page.getByRole("button", { name: "Refresh GAT inventory" }).click();
    await expect(page.getByRole("region", { name: "GAT inventory table" })).toBeVisible();
    const inventory = await page.request.get("/api/v1/admin/gat/inventory");
    expect(inventory.status()).toBe(200);
    expect(inventory.headers()["cache-control"]).toContain("no-store");
    const payload = await inventory.json();
    expect(payload.draft_only).toBe(true);
    expect(payload.release_authorized).toBe(false);
    expect(payload.purposes).toHaveLength(3);
    expect(JSON.stringify(payload)).not.toMatch(/correct_choice|explanation|choice_key/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open administrator navigation" }).click();
    await expect(page.getByRole("link", { name: "GAT inventory", exact: true }).filter({ visible: true })).toBeVisible();
  });
}
