import { expect, test, type Page } from "@playwright/test";

import {
  correctAnswers,
  currentQuestion,
  e2eSecret,
  isAllNumeric,
  WRONG_NUMERIC_ANSWER,
  type NextQuestion,
} from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 3a: a practice paper in the new UI on a real
   session. The server serves one question at a time and marks every Check;
   hints, the worked solution and resume come from it. This spec owns the
   learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000009",
  email: "living-islands.practice.e2e@example.test",
  displayName: "Practice Tester",
  code: "e2e-living-islands-practice-invitation-2026",
};

const checkButton = (page: Page) => page.getByRole("button", { name: /^Check/ });

/** Fill every open answer box, in part order, from position-keyed answers. */
async function fill(page: Page, answers: Record<string, string>) {
  const values = Object.entries(answers).sort(([a], [b]) => Number(a) - Number(b)).map(([, v]) => v);
  for (let i = 0; i < values.length; i += 1) {
    const box = page.locator(`input#qAns${i}`);
    if (await box.count()) await box.fill(values[i]!);
  }
}

function wrongFor(key: string): Record<string, string> {
  return Object.fromEntries(Object.keys(correctAnswers(key)).map((p) => [p, WRONG_NUMERIC_ANSWER]));
}

async function onQuestion(page: Page, sessionId: string): Promise<NextQuestion> {
  const next = await currentQuestion(page, sessionId);
  expect(next.status).toBe("active");
  await expect(page.getByLabel(`Question ${next.position} of ${next.session.question_count}`)).toBeVisible();
  return next;
}

async function answerRight(page: Page, key: string) {
  await fill(page, correctAnswers(key));
  await checkButton(page).click();
  await expect(page.getByRole("button", { name: /Next question|See your paper score/ })).toBeVisible();
}

test("a learner works through a practice paper in the new UI: wrong, hint, right, show me how, resume, finish", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/home");
  /* let the redirect to sign-in finish before navigating again */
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

  /* Start practice on the lesson opens the paper in the new UI */
  await page.goto("/home/lessons/n1-lesson-01");
  await page.getByRole("button", { name: "Start practice" }).click();
  await page.waitForURL(/\/home\/practice\/[0-9a-f-]{36}$/);
  const sessionId = new URL(page.url()).pathname.split("/").pop()!;
  await expect(page.getByText("Loading", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/\bXP\b/)).toHaveCount(0);

  let wrongDone = false, hintDone = false, solutionDone = false, resumeDone = false;
  for (let guard = 0; guard < 30; guard += 1) {
    const next = await currentQuestion(page, sessionId);
    if (next.status === "completed" || !next.question) break;
    const key = next.question.stable_key;
    await onQuestion(page, sessionId);
    /* no difficulty or topic while answering (William, 7 Dec 2026) */
    await expect(page.getByLabel(/^Difficulty \d of 5$/)).toHaveCount(0);
    await expect(page.getByText(/^Earlier lesson · /)).toHaveCount(0);
    const numeric = isAllNumeric(key);

    if (!wrongDone && numeric) {
      /* a wrong answer is marked wrong by the server */
      await fill(page, wrongFor(key));
      await checkButton(page).click();
      await expect(page.getByText(/^Not quite\./).first()).toBeVisible();
      /* a hint, then the right answer */
      await page.getByRole("button", { name: "Hint (1 of 2)" }).click();
      await expect(page.getByText("Hint 1", { exact: true }).first()).toBeVisible();
      hintDone = true;
      await answerRight(page, key);
      wrongDone = true;
    } else if (!solutionDone && numeric) {
      /* two wrong tries unlock Show me how; a reload resumes the same question with it still unlocked */
      /* with both hints open in between, as a learner might */
      await fill(page, wrongFor(key));
      await checkButton(page).click();
      await expect(page.getByText(/^Not quite\. Check your working/).first()).toBeVisible();
      await expect(page.getByText("Opens after 1 more wrong try")).toBeVisible();
      await page.getByRole("button", { name: "Hint (1 of 2)" }).click();
      await page.getByRole("button", { name: "Hint (2 of 2)" }).click();
      await fill(page, wrongFor(key));
      await checkButton(page).click();
      await expect(page.getByText(/^Not quite\. Try again or take a hint/).first()).toBeVisible();
      /* it opens straight away, without a reload, and a reload keeps it open */
      await expect(page.getByRole("button", { name: "Show me how" })).toBeEnabled();
      await page.reload();
      const resumed = await onQuestion(page, sessionId);
      expect(resumed.question?.stable_key).toBe(key);
      resumeDone = true;
      /* with the tutor open, the result bar after Show me how must not cover its message box */
      await page.getByRole("button", { name: "AI tutor" }).click();
      await page.getByRole("button", { name: "Show me how" }).click();
      await expect(page.getByText("Worked solution").first()).toBeVisible();
      await page.getByLabel("Message the tutor").click({ trial: true, timeout: 5_000 });
      solutionDone = true;
    } else {
      await answerRight(page, key);
    }
    await page.getByRole("button", { name: /Next question|See your paper score/ }).click();
  }

  expect({ wrongDone, hintDone, solutionDone, resumeDone }).toEqual({ wrongDone: true, hintDone: true, solutionDone: true, resumeDone: true });
  /* the paper score, then back to the map */
  /* the session's own summary: "9 of 10 right", with the marks in the Accuracy tile (#854) */
  await expect(page.getByRole("heading", { name: /^\d+ of \d+ right$/ })).toBeVisible();
  await expect(page.getByText(/\d+ of \d+ marks/).first()).toBeVisible();
  await expect(page.getByText(/Review · (Tomorrow|In \d+ days)/).first()).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-practice.png" });
  await page.getByRole("button", { name: "Back to the island" }).click();
  await page.waitForURL(/\/home$/);
  expect(pageErrors).toEqual([]);
});
