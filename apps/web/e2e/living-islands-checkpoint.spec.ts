import { expect, test, type Page } from "@playwright/test";

import { correctAnswers, e2eSecret, WRONG_NUMERIC_ANSWER, isAllNumeric } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 4: an island checkpoint in the new UI on a real
   session. The server marks each answer and decides pass or fail. N1's
   lessons are made proficient through the API (the lesson and practice
   journeys cover that UI), then the checkpoint runs in the browser.
   This spec owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000011",
  email: "living-islands.checkpoint.e2e@example.test",
  displayName: "Checkpoint Tester",
  code: "e2e-living-islands-checkpoint-invitation-2026",
};
const n1Lessons = ["n1-lesson-01", "n1-lesson-02", "n1-lesson-03", "n1-lesson-04", "n1-lesson-05", "n1-lesson-06", "n1-lesson-07"];

type Next = { status: string; question: { stable_key: string; revision: number } | null };

async function next(page: Page, sessionId: string): Promise<Next> {
  const response = await page.request.get(`/api/v1/practice-sessions/${sessionId}/next`);
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as Next;
}

/** Answers every question of a lesson's guided practice correctly through the API. */
async function makeProficient(page: Page, lessonKey: string) {
  const created = await page.request.post("/api/v1/practice-sessions", {
    data: { lesson_key: lessonKey, mode: "guided_practice" },
    headers: { "Idempotency-Key": `li-checkpoint-${lessonKey}-${Date.now()}` },
  });
  expect(created.status(), await created.text()).toBeLessThan(300);
  const { session_id } = (await created.json()) as { session_id: string };
  for (;;) {
    const current = await next(page, session_id);
    if (current.status === "completed" || !current.question) break;
    const attempt = await page.request.post("/api/v1/attempts", {
      data: { session_id, question_key: current.question.stable_key, question_revision: current.question.revision, answers: correctAnswers(current.question.stable_key) },
      headers: { "Idempotency-Key": `li-checkpoint-${current.question.stable_key}-${Date.now()}` },
    });
    expect(attempt.status(), await attempt.text()).toBe(200);
  }
}

/** Fills the checkpoint's answer boxes (one per part, in position order) and locks the answer in. */
async function lockIn(page: Page, answers: Record<string, string>) {
  const positions = Object.keys(answers).map(Number).sort((a, b) => a - b);
  for (const [k, position] of positions.entries()) await page.locator(`#cpAns${k}`).fill(answers[String(position)]!);
  await page.getByRole("button", { name: /^Lock in/ }).click();
}

test("a learner takes an island checkpoint from the map, passes it on the server and sees the island done", async ({ page }) => {
  test.setTimeout(4 * 60_000);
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

  /* every N1 lesson to Learned (proficient) through the API */
  for (const lessonKey of n1Lessons) await makeProficient(page, lessonKey);

  /* from the map: the Up next card offers the checkpoint, the island's flag opens it */
  await page.goto("/home");
  await expect(page.getByText("Checkpoint · Island 1").first()).toBeVisible();
  await page.getByRole("button", { name: "Take the checkpoint" }).first().click();
  await page.getByRole("button", { name: "Checkpoint", exact: true }).click();
  await page.getByRole("dialog", { name: "Checkpoint" }).getByRole("button", { name: "Start checkpoint" }).click();
  await page.waitForURL(/\/home\/checkpoints\/[0-9a-f-]{36}$/);
  const sessionId = new URL(page.url()).pathname.split("/").pop()!;

  await expect(page.getByRole("heading", { name: "Ready for the checkpoint?" })).toBeVisible();
  await expect(page.getByText("8 questions", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Start checkpoint" }).click();

  /* one wrong answer (still a pass: 7 of 8 with a 70% pass mark); a reload mid-way resumes without the intro */
  let answered = 0;
  let wrongUsed = false;
  for (;;) {
    const current = await next(page, sessionId);
    if (current.status === "completed" || !current.question) break;
    const key = current.question.stable_key;
    await expect(page.getByText(`Checkpoint · Q${answered + 1} of 8`)).toBeVisible();
    const wrong: boolean = !wrongUsed && isAllNumeric(key);
    const answers = wrong ? Object.fromEntries(Object.keys(correctAnswers(key)).map((p) => [p, WRONG_NUMERIC_ANSWER])) : correctAnswers(key);
    wrongUsed ||= wrong;
    await lockIn(page, answers);
    answered += 1;
    if (answered < 8) await expect(page.getByText(`Checkpoint · Q${answered + 1} of 8`)).toBeVisible();
    else break; /* the last answer: wait for the result below, not for another question */
    if (answered === 3) {
      await page.reload();
      await expect(page.getByText("Checkpoint · Q4 of 8")).toBeVisible();
    }
  }
  expect(wrongUsed).toBe(true);

  /* the server's outcome: passed, with the score from the session */
  await expect(page.getByRole("heading", { name: "Passed" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("7 / 8").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "See my answers" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/living-islands-checkpoint-passed.png" });
  await page.getByRole("button", { name: "Celebrate and sail on" }).click();
  await expect(page.getByText("Island 1 mastered")).toBeVisible();
  await page.getByRole("button", { name: "Sail on", exact: true }).click();

  /* back on the refreshed map, Island 1 is done */
  await page.waitForURL(/\/home$/);
  await expect(page.getByText("1 of 19 islands done", { exact: false }).first()).toBeVisible();
  const progress = (await (await page.request.get("/api/v1/progress")).json()) as { checkpoints: { unit_key: string; state: string }[] };
  expect(progress.checkpoints.find((c) => c.unit_key === "g3-sec1-n1")?.state).toBe("passed");
  expect(pageErrors).toEqual([]);
});
