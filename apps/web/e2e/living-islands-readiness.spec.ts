import { expect, test } from "@playwright/test";

import { apiGet, correctAnswers, e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Living Islands port, slice 5: the readiness check in the new UI on the real
   diagnostic. Answers save as the learner moves on, a reload resumes, the
   server marks the check and the report comes from its result. This spec owns
   the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000010",
  email: "living-islands.readiness.e2e@example.test",
  displayName: "Readiness Tester",
  code: "e2e-living-islands-readiness-invitation-2026",
};

type Session = {
  session_id: string;
  items: {
    position: number;
    question: { stable_key: string; parts: { position: number }[] };
  }[];
};

test("a learner takes the readiness check in the new UI, resumes after a reload and sees the server's report", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const signedIn = await page.request.post("/auth/e2e-session", {
    data: { learner_id: learner.learner_id, email: learner.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(signedIn.status()).toBe(200);
  await page.goto("/onboarding");
  await waitForOnboardingForm(page);
  await page.getByLabel("Name shown in the academy").fill(learner.displayName);
  await page.getByLabel("Beta invitation code").fill(learner.code);
  await page.getByRole("button", { name: "Join the beta course" }).click();
  await page.waitForURL("**/home/readiness");

  /* the map's readiness link opens the new front door; starting is a button */
  await page.goto("/home/readiness");
  await expect(
    page.getByRole("heading", { name: "First, let's see where you start" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start the check" }).click();
  await page.waitForURL(/\/home\/readiness\/[0-9a-f-]+$/);
  const sessionId = page.url().split("/").pop()!;
  const session = await apiGet<Session>(
    page,
    `/api/v1/diagnostics/sessions/${sessionId}`,
  );
  const total = session.items.length;
  const items = [...session.items].sort((a, b) => a.position - b.position);

  /* answer the first two questions in the UI; each saves when the learner moves on */
  for (const k of [0, 1]) {
    await expect(
      page.getByText(`Readiness check · Q${k + 1} of ${total}`),
    ).toBeVisible();
    /* no topic or level while answering (William, 7 Dec 2026); the report names them */
    await expect(page.getByText(/^Level \d · /)).toHaveCount(0);
    const answers = correctAnswers(items[k]!.question.stable_key);
    const parts = [...items[k]!.question.parts].sort(
      (a, b) => a.position - b.position,
    );
    for (const [j, p] of parts.entries())
      await page.locator(`#rcAns${j}`).fill(answers[String(p.position)]!);
    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "PUT" &&
        r.url().endsWith(`/responses/${items[k]!.position}`),
    );
    await page.getByRole("button", { name: "Save and next" }).click();
    expect((await saved).status()).toBe(200);
  }

  /* a reload resumes at question 3 */
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Welcome back! Pick up where you left off" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resume at question 3" }),
  ).toBeVisible();

  /* the rest are saved through the API (the same calls the screen makes) */
  for (const item of items.slice(2)) {
    const response = await page.request.put(
      `/api/v1/diagnostics/sessions/${sessionId}/responses/${item.position}`,
      {
        headers: { "Idempotency-Key": `e2e-li-readiness-${item.position}` },
        data: { answers: correctAnswers(item.question.stable_key) },
      },
    );
    expect(response.status()).toBe(200);
  }

  await page.reload();
  await page
    .getByRole("button", { name: `Resume at question ${total}` })
    .click();
  await page.getByRole("button", { name: "Review and submit" }).click();
  await expect(page.getByText("Every question is answered.")).toBeVisible();
  await page.getByRole("button", { name: "Submit my answers" }).click();

  /* the report is the server's: every answer was right */
  await expect(page.getByText("Your readiness · Mathematics")).toBeVisible({
    timeout: 20_000,
  });
  const result = await apiGet<{ band: string; percentage: number }>(
    page,
    `/api/v1/diagnostics/sessions/${sessionId}/result`,
  );
  expect(result.band).toBe("ahead");
  await page.screenshot({ path: "test-results/living-islands-readiness.png" });

  /* back to the map; the front door now opens the report */
  await page.getByRole("button", { name: "Back to my map" }).first().click();
  await page.waitForURL(/\/home$/);
  await page.goto("/home/readiness");
  await page.waitForURL(new RegExp(`/home/readiness/${sessionId}$`));
  await expect(page.getByText("Your readiness · Mathematics")).toBeVisible();

  expect(pageErrors).toEqual([]);
});
