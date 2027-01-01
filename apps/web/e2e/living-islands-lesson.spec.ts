import { expect, test } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 2: a maths lesson in the new UI on real data.
   Section progress and "Check yourself" are saved and marked by the server.
   This spec owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000008",
  email: "living-islands.lesson.e2e@example.test",
  displayName: "Lesson Tester",
  code: "e2e-living-islands-lesson-invitation-2026",
};

test("a learner opens a lesson from the map, saves progress, checks an answer and starts practice", async ({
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

  /* from the map: Continue flies into Island 1, the first stop's card starts the lesson in the new UI */
  await page.goto("/home");
  await page.getByRole("button", { name: /Continue/ }).first().click();
  await page.getByRole("button", { name: /^Lesson 1:/ }).click();
  await page.getByRole("button", { name: "Start lesson" }).click();
  await page.waitForURL(/\/home\/lessons\/n1-lesson-01$/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);

  /* Got it is saved on the server and survives a reload */
  await page.getByRole("button", { name: "Got it" }).first().click();
  await expect(page.getByRole("button", { name: "Mark as not done" }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Mark as not done" }).first()).toBeVisible();

  /* Check yourself is marked on the server: a wrong answer, then the right one with the server's feedback */
  /* the lesson has several checks: use the first one ("how many primes between 20 and 40?") */
  const checks = page.getByRole("button", { name: "Check", exact: true });
  const checksBefore = await checks.count();
  const answer = page.getByRole("textbox").first();
  await answer.fill("5");
  await checks.first().click();
  /* wait for the server's verdict in the answer's own status line */
  await expect(page.getByRole("status").filter({ hasText: /Not quite|Not yet/i }).first()).toBeVisible();
  await expect(checks.first()).toBeEnabled();
  await answer.fill("4");
  await checks.first().click();
  /* a correct answer closes that check, so one Check button fewer */
  await expect(checks).toHaveCount(checksBefore - 1);

  /* no preview-only controls on real data */
  await expect(page.getByRole("button", { name: "Pretend I finished it" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "AI tutor" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/living-islands-lesson.png" });

  /* "Ask about this lesson": the real tutor, told which part is being read */
  await page.getByRole("button", { name: "Ask about this lesson" }).click();
  const chat = page.getByRole("complementary", { name: "AI tutor" });
  const sent = page.waitForRequest((r) => /\/tutor\/sessions\/[^/]+\/messages$/.test(r.url()));
  const replied = page.waitForResponse((r) => /\/tutor\/sessions\/[^/]+\/messages$/.test(r.url()));
  await chat.getByRole("button", { name: "Give me another example" }).click();
  expect((await sent).postDataJSON()).toEqual(expect.objectContaining({ message: "Give me another example", revealed_recall_section_keys: expect.any(Array) }));
  const reply = (await (await replied).json()) as { message: { blocks: { content: string }[]; scope: string } };
  expect(reply.message.scope).toBe("this_lesson");
  await expect(chat.getByText(reply.message.blocks[0]!.content)).toBeVisible();
  await chat.getByRole("button", { name: "Close the tutor" }).click();

  /* Start practice creates a real session and opens the paper in the new UI (slice 3a) */
  await page.getByRole("button", { name: "Start practice" }).click();
  await page.waitForURL(/\/home\/practice\/[0-9a-f-]+$/);

  expect(pageErrors).toEqual([]);
});
