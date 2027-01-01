import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Parent accounts: the child shares a one-time code, the parent links with their own sign-in, sees progress,
   changes a consent switch, downloads the data and requests deletion; staff see the request.
   This spec owns the child and parent below (services/learning_api/scripts/seed_e2e.py). */
const child = {
  learner_id: "30000000-0000-4000-8000-000000000021",
  email: "living-islands.parent-child.e2e@example.test",
  code: "e2e-living-islands-parent-child-invitation-2026",
};
const parent = { learner_id: "30000000-0000-4000-8000-000000000022", email: "parent.e2e@example.test" };
const staff = { learner_id: "10000000-0000-4000-8000-000000000001", email: "academic.e2e@example.test" };

async function signIn(page: import("@playwright/test").Page, who: { learner_id: string; email: string }) {
  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: who.learner_id, email: who.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(response.status()).toBe(200);
}

test("a parent links with the child's code, manages consent and requests deletion", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(page, child);
  await page.goto("/onboarding");
  await waitForOnboardingForm(page);
  await page.getByLabel("Name shown in the academy").fill("Dimas Parent Test");
  await page.getByLabel("Beta invitation code").fill(child.code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/home/readiness");

  /* the child shares a code from Me > Settings */
  await page.goto("/home");
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await page.getByRole("tab", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Share a code" }).click();
  const code = (await page.getByText(/NS-[A-Z2-9]{4}-[A-Z2-9]{4}/).first().textContent())!.match(/NS-[A-Z2-9]{4}-[A-Z2-9]{4}/)![0];

  /* the parent signs in as themselves and links */
  await page.context().clearCookies();
  await page.goto("/parent");
  await expect(page).toHaveURL(/\/login\?next=%2Fparent/);
  await signIn(page, parent);
  await page.goto("/parent");
  await page.getByLabel("Your name").fill("Ibu Rahma");
  await page.getByLabel("Your child's code").fill(code);
  await page.getByRole("button", { name: "Link", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dimas Parent Test" })).toBeVisible();
  await expect(page.getByText("Lessons started")).toBeVisible();

  /* learning data stays on; the AI tutor switch turns on and stays on after a reload */
  const tutor = page.getByRole("switch", { name: "AI tutor" });
  await expect(tutor).toHaveAttribute("aria-checked", "false");
  await tutor.click();
  await expect(tutor).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.getByRole("switch", { name: "AI tutor" })).toHaveAttribute("aria-checked", "true");

  /* the data download is a JSON file */
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download everything we keep" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.json$/);

  /* a parent asks for deletion; nothing is deleted yet */
  await expect(page.getByRole("button", { name: /^Delete/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Request deletion of this account" }).click();
  await page.getByRole("button", { name: "Send the request" }).click();
  await expect(page.getByText("Your deletion request has been sent.")).toBeVisible();

  /* staff see it */
  await page.context().clearCookies();
  await signIn(page, staff);
  const requests = await (await page.request.get("/api/v1/admin/deletion-requests")).json();
  expect(requests.requests.some((r: { student_email: string; status: string }) => r.student_email === child.email && r.status === "open")).toBe(true);
});
