import { expect, test } from "@playwright/test";

import { answer } from "./support/english";
import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 7a: the English harbour on real data, from the
   map to a finished practice paper. The server marks every answer; this spec
   reads the authored answers from the repository to type right and wrong ones.
   It owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000014",
  email: "living-islands.english.e2e@example.test",
  displayName: "English Tester",
  code: "e2e-living-islands-english-invitation-2026",
};

test("a learner goes from the English harbour through a lesson to a finished practice", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/home");
  await page.waitForURL(/\/login/);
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

  /* the harbour shows the learner's own course, without the word chest or board */
  await page.goto("/home");
  await page.getByRole("tab", { name: /^English/ }).click();
  await expect(page.getByText(/0 of 10 modules done/).first()).toBeVisible();
  await expect(page.getByText(/Word chest/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open harbour board" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/living-islands-harbour.png" });

  /* a stop's card opens the stop; its first lesson opens */
  /* a tap during the flight between subjects is dropped, so tap until the card shows */
  const openStop = page.getByRole("button", { name: "Open", exact: true });
  await expect(async () => {
    await page.getByRole("button", { name: /^Module E1:/ }).click();
    await expect(openStop).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await openStop.click();
  await page.waitForURL(/\/home\/english\/E1$/);
  await page.screenshot({ path: "test-results/living-islands-english-stop.png" });
  await page.getByRole("button", { name: /^Open E1\.1/ }).click();
  await page.waitForURL(/\/home\/english\/lessons\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-english-lesson.png" });

  await page.getByRole("button", { name: "Start practice" }).click();
  await page.waitForURL(/\/home\/english\/practice\/[0-9a-f-]+$/);
  const sessionId = page.url().split("/").at(-1)!;

  /* a wrong answer: the server's feedback, then naming the mistake before moving on */
  await answer(page, sessionId, false);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Not quite").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.getByRole("group", { name: "What went wrong?" }).getByRole("radio").first().check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.screenshot({ path: "test-results/living-islands-english-paper.png" });
  await page.getByRole("button", { name: "Next", exact: true }).click();

  /* a hint, then a reload resumes at the same question */
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(page.getByText(/^Hint/).first()).toBeVisible();
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: title! })).toBeVisible();

  /* every remaining question right, to the end */
  for (let i = 0; i < 30; i += 1) {
    if (await page.getByRole("heading", { name: "Practice finished" }).isVisible()) break;
    await answer(page, sessionId, true);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByText("All right", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("All right", { exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: "Practice finished" })).toBeVisible();
  const total = /(\d+) of (\d+) right/.exec((await page.getByText(/\d+ of \d+ right/).textContent())!)!;
  expect(Number(total[1])).toBe(Number(total[2]) - 1);

  await page.getByRole("button", { name: "Back to harbour" }).click();
  await page.waitForURL(/\/home\?subject=english$/);
  expect(pageErrors).toEqual([]);
});
