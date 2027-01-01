import { expect, test, type Page } from "@playwright/test";

import { answer, rightAnswers } from "./support/english";
import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 8: an essay from draft to self-review, and an
   English mock from locked to finished. The essay is handed in once and
   reviewed by the learner; feedback stays shut until the server opens it. This
   spec owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000019",
  email: "living-islands.writing.e2e@example.test",
  displayName: "Essay Writer",
  code: "e2e-living-islands-writing-invitation-2026",
};
const DEVELOPER_WORDS =
  /fixture|snapshot|rubric revision|AI marking|immutable|pinned|server deadline|alumn|3 days/i;

async function finishCheck(page: Page) {
  const next = await (await page.request.get("/api/v1/english/diagnostics/next")).json();
  const post = async (url: string, data: unknown) => {
    const response = await page.request.post(`/api/v1/english/${url}`, {
      data,
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
    expect(response.ok(), `${url}: ${await response.text()}`).toBe(true);
    return response.json();
  };
  const { session_id } = await post("diagnostic-sessions", {
    expected_purpose: next.purpose,
  });
  for (;;) {
    const step = await (
      await page.request.get(`/api/v1/english/diagnostic-sessions/${session_id}/next`)
    ).json();
    if (!step.question) return;
    await post("diagnostic-attempts", {
      session_id,
      question_key: step.question.stable_key,
      question_revision: step.question.revision,
      answers: rightAnswers(step.question.stable_key),
    });
  }
}

test("a learner hands in and reviews an essay, then takes an English mock", async ({
  page,
}) => {
  test.setTimeout(240_000);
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

  /* from the English harbour to the essay */
  await page.goto("/home?subject=english");
  await page.getByRole("button", { name: "Essay practice" }).click();
  await page.waitForURL(/\/home\/english\/essays$/);
  await page.getByRole("button", { name: "Write or resume" }).click();
  await page.waitForURL(/\/home\/english\/essays\/[0-9a-f-]{36}$/);

  /* it saves as the learner writes, and a reload brings it back */
  const essay =
    "A lesson in teamwork taught me to listen carefully before choosing a solution.";
  const save = page.waitForResponse(
    (r) => r.request().method() === "PATCH" && r.url().includes("/essay-drafts/"),
  );
  await page.getByRole("textbox", { name: "Your essay" }).fill(essay);
  expect((await save).status()).toBe(200);
  await expect(page.locator("#essay-draft-status")).toContainText("Saved");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Your essay" })).toHaveValue(essay);
  await expect(page.locator("main")).not.toContainText(DEVELOPER_WORDS);

  /* check, then hand it in */
  await page.getByRole("button", { name: "Check before handing in" }).click();
  await expect(page.getByRole("region", { name: "Pre-submission checks" })).toBeVisible();
  await page.getByRole("checkbox", { name: /ready to hand in this version/ }).check();
  await page.getByRole("button", { name: "Hand in", exact: true }).click();
  await expect(page.getByText("Version 1 is handed in and saved.")).toBeVisible();

  /* review it against each job */
  const review = page.getByRole("region", { name: "Essay self-review form" });
  await expect(review.getByLabel("Overall reflection")).toBeVisible();
  const bands = await review.locator('input[type="radio"][value="3"]').all();
  expect(bands).toHaveLength(4);
  for (const band of bands) await band.check();
  for (const label of ["Evidence from this essay", "One specific improvement action"])
    for (const field of await review.getByLabel(label).all())
      await field.fill("I will add one more specific example.");
  await review.getByLabel("Overall reflection").fill("Keep the clear focus.");
  await review.getByRole("checkbox", { name: /not an official/ }).check();
  await review.getByRole("button", { name: "Save my review" }).click();
  await expect(page.getByText("Your review is saved.")).toBeVisible();
  await expect(page.getByText("Feedback from NextScholar isn't open yet.")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(DEVELOPER_WORDS);
  await page.screenshot({ path: "test-results/living-islands-essay.png", fullPage: true });

  /* the mocks: shut until the English check is done, and the card says how to open them */
  await page.goto("/home/english/mocks");
  const mockA = page.locator("section").filter({ hasText: "English full mock A" });
  const mockB = page.locator("section").filter({ hasText: "English full mock B" });
  await expect(mockA.getByRole("link", { name: "Open the English check" })).toBeVisible();
  await expect(mockB).toContainText("Finish mock A first");
  await finishCheck(page);
  await page.reload();
  await mockA.getByRole("button").click();
  await page.waitForURL(/\/home\/english\/readiness\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/English mock A/).first()).toBeVisible();

  /* one wrong part, then everything right; a reload resumes */
  const sessionId = page.url().split("/").at(-1)!;
  const total = Number(
    /of (\d+)/.exec((await page.getByText(/^Question \d+ of \d+/).textContent())!)![1],
  );
  for (let n = 1; n <= total; n += 1) {
    await expect(page.getByText(`Question ${n} of ${total}`)).toBeVisible();
    if (n === 2) {
      await page.reload();
      await expect(page.getByText(`Question 2 of ${total}`)).toBeVisible();
    }
    await expect(page.getByRole("button", { name: /tutor|^Hint/i })).toHaveCount(0);
    await answer(page, sessionId, n !== 1, "diagnostic-sessions");
    await page.getByRole("button", { name: "Submit answer" }).click();
  }
  const score = /(\d+) of (\d+) parts right/.exec(
    (await page.getByRole("heading", { name: /^\d+ of \d+ parts right$/ }).textContent())!,
  )!;
  expect(Number(score[1])).toBe(Number(score[2]) - 1);

  /* back on the list: A is done, B has opened */
  await page.getByRole("button", { name: "Back to the mocks" }).click();
  await page.waitForURL(/\/home\/english\/mocks$/);
  await expect(mockA.getByRole("link", { name: "Results and composition" })).toBeVisible();
  await expect(mockB.getByRole("button")).toBeEnabled();
  expect(pageErrors).toEqual([]);
});
