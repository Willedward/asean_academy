import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 6: Me, Plan and the week row on the learner's own
   data. The hornbill's name and the test month are saved on the server.
   This spec owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000012",
  email: "living-islands.me.e2e@example.test",
  displayName: "Me Tester",
  code: "e2e-living-islands-me-invitation-2026",
};

test("Me shows the learner's own progress and keeps saved preferences; Plan opens", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/home");
  /* let the sign-in redirect settle, or it aborts the next page load */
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
  await expect(page.locator("[data-look]").first()).toBeVisible();

  /* nothing that isn't there yet: no League or Group button, no XP or levels */
  await expect(page.getByRole("button", { name: "League", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Group", exact: true })).toHaveCount(0);
  await expect(page.getByText(/\bXP\b|Level 1, /)).toHaveCount(0);

  /* Me from the rail: only the tabs that read the API */
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Profile" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Badges" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "League" })).toHaveCount(0);

  /* nothing covers the title, the tabs or a button, on any tab or size (the readiness card once sat under the tabs) */
  for (const size of [{ width: 1280, height: 720 }, { width: 1512, height: 860 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const name of ["Profile", "Progress", "Readiness", "Settings"]) {
      await page.getByRole("tab", { name }).click();
      const panel = page.getByRole("tabpanel");
      for (const button of await panel.getByRole("button", { disabled: false }).all())
        await button.click({ trial: true, timeout: 5_000 });
      const covered = await page.evaluate(() => {
        const title = document.querySelector("h1")!, box = title.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + 12, box.top + box.height / 2);
        return box.top >= 0 && !!top && !title.contains(top) && !top.contains(title);
      });
      expect(covered, `${name} covers the title at ${size.width}px`).toBe(false);
      /* and nothing runs out of its card (the Settings account card once did) */
      const spilling = await panel.locator(":scope > div").evaluateAll((cards) =>
        cards.filter((c) => c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2).map((c) => c.textContent?.slice(0, 40)));
      expect(spilling, `${name} at ${size.width}px`).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  /* Progress: the learner's own lessons, all not started yet */
  await page.getByRole("tab", { name: "Progress" }).click();
  await expect(page.getByText("N1 · Numbers and their operations")).toBeVisible();
  await expect(page.getByText("0 of 7 done", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Days practised")).toBeVisible();

  /* Settings: the real email; save the hornbill's name and the test month */
  await page.getByRole("tab", { name: "Settings" }).click();
  await expect(page.getByLabel("Google account")).toHaveValue(learner.email);
  await page.getByLabel("Hornbill's name").fill("Kenari");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByLabel("Selection test").selectOption("March 2027");
  await expect(page.getByText("Saved.")).toBeVisible();

  /* both survive a reload, because they come back from the server */
  await page.reload();
  await expect(page.locator("[data-look]").first()).toBeVisible();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Kenari" })).toBeVisible();
  await page.getByRole("tab", { name: "Settings" }).click();
  await expect(page.getByLabel("Hornbill's name")).toHaveValue("Kenari");
  await expect(page.getByLabel("Selection test")).toHaveValue("March 2027");

  /* the study plan: real dates, nothing the app doesn't have, and it is still there after a lesson and a reload */
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Make your study plan" })).toBeVisible();
  const planPage = page.getByRole("region", { name: "Plan", exact: true });
  await expect(planPage).not.toContainText(/freeze|Today's 5|puzzle|Recheck|GAT/i);
  await page.getByRole("radio", { name: /^7/ }).click();
  await page.getByRole("radio", { name: /^More English/ }).click();
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { name: "This week's plan" })).toBeVisible();
  const today = (await (await page.request.get("/api/v1/me")).json()).clock.local_date as string;
  const [, month, day] = today.split("-").map(Number);
  const monthName = new Date(2026, month! - 1, 1).toLocaleString("en-GB", { month: "long" });
  await expect(planPage).toContainText(`${day} ${monthName}`);
  await expect(planPage).not.toContainText(/freeze|Today's 5|puzzle|Recheck|GAT/i);
  await page.screenshot({ path: "test-results/living-islands-plan.png" });
  await planPage.getByRole("button", { name: "Start" }).first().click();
  await page.waitForURL(/\/home\/lessons\//);
  await expect(page.getByText(/Video/)).toHaveCount(0);
  await page.goto("/home");
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await page.getByRole("button", { name: "Plan", exact: true }).click();
    await expect(page.getByRole("heading", { name: "This week's plan" })).toBeVisible();
    await expect(planPage).toContainText("More English mix");
  }
  /* Escape goes back to the map */
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-current", "page");

  expect(pageErrors).toEqual([]);
});
