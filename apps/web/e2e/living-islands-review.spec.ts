import { expect, test } from "@playwright/test";

import { authoredQuestion, correctAnswers, currentQuestion, e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 3b: the Try again list on the real review queue.
   seed_e2e.py gives this learner one N1 Give up that fell due an hour ago (the
   API uses database time, so the seed is the only way to a due review). This
   spec owns the learner below. */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000013",
  email: "living-islands.review.e2e@example.test",
  displayName: "Review Tester",
  code: "e2e-living-islands-review-invitation-2026",
};
const dueKey = "n1-l1-01";

type QueueItem = { question_key: string; state: string; step: number; interval_days: number | null; due_in_days: number | null; reason: string | null };

test("a due review shows on Try again with its reason and step, is answered in the new UI and comes back later", async ({ page }) => {
  test.setTimeout(150_000);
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

  /* the map's Up next card offers the review; it opens the Try again list */
  await page.goto("/home");
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Review (1)" }).first().click();

  const title = authoredQuestion(dueKey).title;
  await expect(page.getByRole("heading", { name: "Review", level: 1 })).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: title });
  await expect(row).toBeVisible();
  await expect(row).toContainText("You used Show me how");
  await expect(row).toContainText("Today");
  await expect(row.getByRole("img", { name: "Step 1 of 3" })).toBeVisible();
  /* no XP claim or badge on the list until the engagement slice (the rail keeps its own XP chip) */
  await expect(page.getByText(/double XP/)).toHaveCount(0);
  await expect(page.getByText("Review master badge")).toHaveCount(0);
  await page.screenshot({ path: "test-results/living-islands-review-list.png" });

  /* Start review opens a retry paper for that lesson in the new UI */
  await page.getByRole("button", { name: "Start review" }).first().click();
  await page.waitForURL(/\/home\/practice\/[0-9a-f-]{36}$/);
  const sessionId = new URL(page.url()).pathname.split("/").pop()!;
  const next = await currentQuestion(page, sessionId);
  expect(next.session.mode).toBe("retry_review");
  expect(next.question?.stable_key).toBe(dueKey);

  const answers = Object.entries(correctAnswers(dueKey)).sort(([a], [b]) => Number(a) - Number(b)).map(([, v]) => v);
  for (let i = 0; i < answers.length; i += 1) await page.locator(`input#qAns${i}`).fill(answers[i]!);
  await page.getByRole("button", { name: /^Check/ }).click();
  await page.getByRole("button", { name: /Next question|See your paper score/ }).click();
  await page.getByRole("button", { name: "Back to the island" }).click();
  await page.waitForURL(/\/home$/);

  /* the server moved it up a step: due again in 7 days, nothing due today */
  const queue = (await (await page.request.get("/api/v1/review-queue")).json()) as { counts: { due: number }; items: QueueItem[] };
  expect(queue.counts.due).toBe(0);
  const item = queue.items.find((i) => i.question_key === dueKey);
  expect(item).toMatchObject({ state: "scheduled", step: 2, interval_days: 7, due_in_days: 7, reason: "clean_correct" });
  await expect(page.getByRole("button", { name: /^Review \(/ })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
