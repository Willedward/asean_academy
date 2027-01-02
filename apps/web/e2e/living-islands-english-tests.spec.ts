import { expect, test, type Page } from "@playwright/test";

import { answer, rightAnswers } from "./support/english";
import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 7b: an English checkpoint from the harbour, and
   the English readiness check. The server gives one question at a time and
   marks everything; right or wrong only shows at the end. This spec owns the
   learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000015",
  email: "living-islands.english-tests.e2e@example.test",
  displayName: "English Test Taker",
  code: "e2e-living-islands-english-tests-invitation-2026",
};

async function post(page: Page, url: string, data: unknown) {
  const response = await page.request.post(`/api/v1/english/${url}`, {
    data,
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
  expect(response.ok(), `${url}: ${await response.text()}`).toBe(true);
  return response.json();
}

/** Learns a lesson through the API: every practice question right. */
async function learnLesson(page: Page, lessonKey: string) {
  const { session_id } = await post(page, "practice-sessions", {
    lesson_key: lessonKey,
    mode: "guided_practice",
  });
  for (;;) {
    const next = await (
      await page.request.get(`/api/v1/english/practice-sessions/${session_id}/next`)
    ).json();
    if (!next.question) return;
    await post(page, "attempts", {
      session_id,
      question_key: next.question.stable_key,
      question_revision: next.question.revision,
      answers: rightAnswers(next.question.stable_key),
    });
  }
}

/** Answers questions until the result shows; reloads once to prove it resumes. */
async function sit(page: Page, sessions: string, wrongFirst: boolean) {
  const sessionId = page.url().split("/").at(-1)!;
  const count = Number(
    /of (\d+)/.exec((await page.getByText(/^Question \d+ of \d+/).textContent())!)![1],
  );
  for (let n = 1; n <= count; n += 1) {
    await expect(page.getByText(`Question ${n} of ${count}`)).toBeVisible();
    if (n === 2) {
      await page.reload();
      await expect(page.getByText(`Question 2 of ${count}`)).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Hint" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /tutor/i })).toHaveCount(0);
    await answer(page, sessionId, !(wrongFirst && n === 1), sessions);
    if (n === 1)
      await page.screenshot({
        path: `test-results/living-islands-english-${sessions}.png`,
      });
    await page.getByRole("button", { name: "Submit answer" }).click();
    if (n === 1) {
      await expect(page.getByText(`Question 2 of ${count}`)).toBeVisible();
      await expect(page.getByText(/Not quite|All right/)).toHaveCount(0);
    }
  }
}

test("a learner passes an English checkpoint and takes the readiness check", async ({
  page,
}) => {
  test.setTimeout(180_000);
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

  /* Slice 8 uses the live mock actions and essay prompt, never the preview banks. */
  await page.goto("/home/english/mocks");
  await expect(page.getByRole("heading", { name: "Full mocks" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Mock A/i })).toBeVisible();
  await page.goto("/home/english/essays");
  await expect(page.getByRole("heading", { name: "Essay practice" })).toBeVisible();
  await page.getByRole("button", { name: "Write or resume" }).click();
  await page.waitForURL(/\/home\/english\/essays\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("textbox", { name: "Your essay" })).toBeVisible();

  /* the checkpoint stays shut until the server has every lesson as learned */
  await page.goto("/home/english/checkpoints/start/E0");
  await expect(page.getByText(/Learn every lesson at this stop first/)).toBeVisible();

  const map = await (await page.request.get("/api/v1/english/course-map")).json();
  const e0 = map.modules.find((m: { module_code: string }) => m.module_code === "E0");
  for (const lesson of e0.lessons) await learnLesson(page, lesson.stable_key);

  /* from the harbour, take it with one wrong part; the server passes it */
  await page.goto("/home");
  await page.getByRole("tab", { name: /^English/ }).click();
  await page.getByRole("button", { name: "Take the checkpoint" }).first().click();
  await page.waitForURL(/\/home\/english\/checkpoints\/[0-9a-f-]{36}$/);
  await sit(page, "checkpoint-sessions", true);
  await expect(page.getByRole("heading", { name: "Checkpoint passed" })).toBeVisible();
  const score = /(\d+) of (\d+) parts right/.exec(
    (await page.getByText(/\d+ of \d+ parts right/).textContent())!,
  )!;
  expect(Number(score[1])).toBe(Number(score[2]) - 1);

  /* the map follows the server */
  await page.getByRole("button", { name: "Back to harbour" }).click();
  /* back on the harbour, not on the maths map */
  await page.waitForURL(/\/home\?subject=english$/);
  await expect(page.getByText(/1 of 10 modules done/).first()).toBeVisible();

  /* the readiness check: opening the page does not start one */
  await page.getByRole("button", { name: "English check" }).first().click();
  await page.waitForURL(/\/home\/english\/readiness$/);
  await page.screenshot({ path: "test-results/living-islands-english-check.png" });
  await page.getByRole("button", { name: "Start the check" }).click();
  await page.waitForURL(/\/home\/english\/readiness\/[0-9a-f-]{36}$/);
  const session = page.url();
  await sit(page, "diagnostic-sessions", true);
  await expect(page.getByRole("heading", { name: /^\d+ of \d+ parts right$/ })).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-english-result.png" });

  /* a finished check opens on its result, also from the start page */
  await page.goto("/home/english/readiness");
  await page.getByRole("button", { name: "See my result" }).click();
  await page.waitForURL(session);
  await page.getByRole("button", { name: /^Review / }).first().click();
  await page.waitForURL(/\/home\/english\/lessons\//);
  expect(pageErrors).toEqual([]);
});
