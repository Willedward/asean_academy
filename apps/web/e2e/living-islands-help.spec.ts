import { expect, test, type Page } from "@playwright/test";

import { correctAnswers, currentQuestion, e2eSecret, isAllNumeric, WRONG_NUMERIC_ANSWER } from "./support/sec3-entry";

/* Living Islands port, slice 9: question reports and the AI maths tutor (the
   synthetic test provider) in practice, and no tutor in a checkpoint. This
   spec owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000016",
  email: "living-islands.help.e2e@example.test",
  displayName: "Help Tester",
  code: "e2e-living-islands-help-invitation-2026",
};

async function startSession(page: Page, data: Record<string, unknown>) {
  const response = await page.request.post("/api/v1/practice-sessions", {
    data,
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
  expect(response.status(), await response.text()).toBeLessThan(300);
  return ((await response.json()) as { session_id: string }).session_id;
}

async function answer(page: Page, sessionId: string, key: string, revision: number) {
  const response = await page.request.post("/api/v1/attempts", {
    data: { session_id: sessionId, question_key: key, question_revision: revision, answers: correctAnswers(key) },
    headers: { "Idempotency-Key": crypto.randomUUID() },
  });
  expect(response.status(), await response.text()).toBe(200);
}

async function report(page: Page, comment: string) {
  await page.getByRole("button", { name: "Report a problem" }).click();
  const sheet = page.getByRole("dialog", { name: "Report a problem with this question" });
  await sheet.getByLabel("The question is unclear or has a typo").check();
  await sheet.getByLabel("What did you notice?").fill(comment);
  await sheet.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thanks! Report sent")).toBeVisible();
  await page.getByRole("button", { name: "Back to the question" }).click();
}

test("a learner reports a question and asks the tutor in practice; a checkpoint has reports but no tutor", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/islands");
  await expect(page).toHaveURL(/\/login\?next=/);
  const signIn = await page.request.post("/auth/e2e-session", {
    data: { learner_id: learner.learner_id, email: learner.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(signIn.status()).toBe(200);
  await page.goto("/onboarding");
  await page.getByLabel("Name shown in the academy").fill(learner.displayName);
  await page.getByLabel("Beta invitation code").fill(learner.code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/diagnostics");

  /* a numeric question in lesson practice */
  const sessionId = await startSession(page, { lesson_key: "n1-lesson-01", mode: "guided_practice" });
  let current = await currentQuestion(page, sessionId);
  while (current.question && !isAllNumeric(current.question.stable_key)) {
    await answer(page, sessionId, current.question.stable_key, current.question.revision);
    current = await currentQuestion(page, sessionId);
  }
  const title = current.question!.title;
  await page.goto(`/islands/practice/${sessionId}`);
  await expect(page.locator("#qAns0")).toBeVisible();

  /* a report is saved on the server for this exact question */
  await report(page, "The second line is hard to read.");
  const saved = (await (await page.request.get("/api/v1/question-reports")).json()) as { reports: { question_key: string; comment: string }[] };
  expect(saved.reports).toEqual([expect.objectContaining({ question_key: current.question!.stable_key, comment: "The second line is hard to read." })]);

  /* the tutor appears after a first wrong try */
  const tutorButton = page.getByRole("button", { name: "AI tutor", exact: true });
  await expect(tutorButton).toHaveCount(0);
  for (const i of Object.keys(correctAnswers(current.question!.stable_key)).keys()) await page.locator(`#qAns${i}`).fill(WRONG_NUMERIC_ANSWER);
  await page.getByRole("button", { name: /^Check/ }).click();
  await expect(page.getByText(/^Not quite\./).first()).toBeVisible();
  await tutorButton.click();
  const tutor = page.getByRole("complementary", { name: "AI tutor" });
  await tutor.getByLabel("Message the tutor").fill("Where do I start?");
  const replied = page.waitForResponse((r) => /\/tutor\/sessions\/[^/]+\/messages$/.test(r.url()));
  await tutor.getByRole("button", { name: "Send", exact: true }).click();
  const reply = (await (await replied).json()) as { message: { blocks: { content: string }[] } };
  await expect(tutor.getByText(reply.message.blocks[0]!.content)).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-tutor.png" });

  /* closing keeps the chat; a provider outage leaves the authored hint working */
  await tutor.getByRole("button", { name: "Close the tutor" }).click();
  await expect(tutor).toHaveCount(0);
  await tutorButton.click();
  await expect(tutor.getByText("Where do I start?")).toBeVisible();
  await page.route("**/api/v1/tutor/sessions/*/messages", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "tutor_provider_unavailable", message: "Unavailable", request_id: "e2e-outage", details: null } }) }));
  await tutor.getByLabel("Message the tutor").fill("And then?");
  await tutor.getByRole("button", { name: "Send", exact: true }).click();
  await expect(tutor.getByRole("alert")).toContainText("The tutor can't answer right now");
  await tutor.getByRole("button", { name: "Close the tutor" }).click();
  await page.getByRole("button", { name: "Hint (1 of 2)" }).click();
  await expect(page.getByText("Hint 1", { exact: true }).first()).toBeVisible();

  /* the learner's own list of reports */
  await page.goto("/islands/reports");
  await expect(page.getByRole("heading", { name: "Your question reports" })).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText("Sent", { exact: true })).toBeVisible();

  /* a checkpoint: report yes, tutor never, even after an answer */
  for (let n = 1; n <= 7; n += 1) {
    const id = n === 1 ? sessionId : await startSession(page, { lesson_key: `n1-lesson-0${n}`, mode: "guided_practice" });
    for (;;) {
      const q = await currentQuestion(page, id);
      if (q.status === "completed" || !q.question) break;
      await answer(page, id, q.question.stable_key, q.question.revision);
    }
  }
  await page.goto("/islands/checkpoints/start/g3-sec1-n1");
  await page.getByRole("button", { name: "Start checkpoint" }).click();
  await page.waitForURL(/\/islands\/checkpoints\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Start checkpoint" }).click();
  await expect(page.getByText("Checkpoint · Q1 of 8")).toBeVisible();
  await expect(tutorButton).toHaveCount(0);
  await report(page, "Checkpoint wording.");
  const checkpointId = new URL(page.url()).pathname.split("/").pop()!;
  const first = await currentQuestion(page, checkpointId);
  await answer(page, checkpointId, first.question!.stable_key, first.question!.revision);
  await page.reload();
  await expect(page.getByText("Checkpoint · Q2 of 8")).toBeVisible();
  await expect(tutorButton).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
