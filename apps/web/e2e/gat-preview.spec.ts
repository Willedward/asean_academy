import { expect, test } from "@playwright/test";

const secret = "asean-academy-local-e2e-secret-2026-only";
const learnerId = "10000000-0000-4000-8000-000000000003";
test.skip(
  process.env.E2E_GAT_PREVIEW !== "true",
  "Requires explicitly seeded synthetic GAT preview.",
);

test("GAT synthetic learner can autosave, resume, recover conflict/offline and submit", async ({
  page,
  context,
}) => {
  expect(
    (
      await page.request.post("/auth/e2e-session", {
        data: { learner_id: learnerId, email: "gat.learner@example.test" },
        headers: { "x-asean-e2e-secret": secret },
      })
    ).status(),
  ).toBe(200);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/gat-test");
  await expect(
    page.getByRole("heading", { name: "Synthetic test forms" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start/resume baseline", exact: true })
    .click();
  await page.waitForURL(/\/gat-test\/[a-f0-9-]+$/);
  const sessionId = page.url().split("/").at(-1)!;
  const groups = page.getByRole("group");
  await groups.nth(0).getByRole("radio", { name: "B: Second" }).check();
  await expect(page.getByText("1 of 2 answers saved.")).toBeVisible();
  await page.reload();
  await expect(
    groups.nth(0).getByRole("radio", { name: "B: Second" }),
  ).toBeChecked();

  // Change the server revision behind this tab, exactly as a second device would.
  const change = await page.request.put(
    `/api/v1/test/gat/sessions/${sessionId}/responses/1`,
    {
      data: { choice: "A", expected_revision: 1 },
      headers: { "Idempotency-Key": "second-device" },
    },
  );
  expect(change.status()).toBe(200);
  await groups.nth(1).getByRole("radio", { name: "B: Second" }).check();
  await expect(page.getByText(/The server state changed/)).toBeVisible();
  await page
    .getByRole("button", {
      name: "Discard unconfirmed selection and load saved answers",
    })
    .click();
  await expect(
    groups.nth(0).getByRole("radio", { name: "A: First" }),
  ).toBeChecked();

  await context.setOffline(true);
  await groups.nth(1).getByRole("radio", { name: "B: Second" }).check();
  await expect(
    page.getByRole("button", { name: "Retry same save" }),
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Finish test" }),
  ).toBeDisabled();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Retry same save" }).click();
  await expect(page.getByText("2 of 2 answers saved.")).toBeVisible();
  await page.getByRole("button", { name: "Finish test" }).click();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await expect(page.getByText("Score: 2 / 3 (66.67%)")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Score: 2 / 3 (66.67%)")).toBeVisible();
  const session = await page.request.get(
    `/api/v1/test/gat/sessions/${sessionId}`,
  );
  expect(session.headers()["cache-control"]).toContain("no-store");
  expect(await session.text()).not.toMatch(
    /correct_choice|explanation|provenance/,
  );
  await page
    .getByRole("link", { name: "Test forms and saved sessions" })
    .click();
  await expect(
    page.getByRole("link", { name: "baseline — View result" }),
  ).toBeVisible();
});

test("GAT synthetic sessions cannot be read or changed by another learner", async ({
  page,
}) => {
  await page.request.post("/auth/e2e-session", {
    data: { learner_id: learnerId, email: "gat.learner@example.test" },
    headers: { "x-asean-e2e-secret": secret },
  });
  const created = await page.request.post("/api/v1/test/gat/sessions", {
    data: { form_key: "gat-form-practice" },
    headers: { "Idempotency-Key": "ownership-session" },
  });
  expect(created.status()).toBe(201);
  const sessionId = (await created.json()).session_id;
  await page.request.post("/auth/e2e-session", {
    data: {
      learner_id: "10000000-0000-4000-8000-000000000004",
      email: "gat.other@example.test",
    },
    headers: { "x-asean-e2e-secret": secret },
  });
  expect(
    (await page.request.get(`/api/v1/test/gat/sessions/${sessionId}`)).status(),
  ).toBe(404);
  expect(
    (
      await page.request.post(`/api/v1/test/gat/sessions/${sessionId}/submit`)
    ).status(),
  ).toBe(404);
  expect(
    (
      await page.request.put(
        `/api/v1/test/gat/sessions/${sessionId}/responses/1`,
        {
          data: { choice: "B", expected_revision: 0 },
          headers: { "Idempotency-Key": "outsider" },
        },
      )
    ).status(),
  ).toBe(404);
  expect(
    (await (await page.request.get("/api/v1/test/gat/progress")).json())
      .sessions,
  ).toEqual([]);
});
