import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Local disposable fixture exported from test_mixed_islands.py. Never a hosted learner.
const fixturePath = process.env.MIXED_E2E_FIXTURE;
test.skip(!fixturePath, "Requires the disposable mixed-island API fixture");
const fixture = fixturePath
  ? (JSON.parse(readFileSync(fixturePath, "utf8")) as {
      id: string;
      email: string;
      answers: Record<string, Record<string, string>>;
    })
  : null;

for (const year of [1, 2]) {
  test(`Secondary ${year} mixed island completes and resumes`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    if (year === 2) await page.setViewportSize({ width: 390, height: 844 });
    const auth = await page.request.post("/auth/e2e-session", {
      headers: {
        "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
      },
      data: { learner_id: fixture!.id, email: fixture!.email },
    });
    expect(auth.status()).toBe(200);
    await page.goto("/islands");
    const islandLink = page.getByRole("link", {
      name: new RegExp(`Secondary ${year} · Final island`),
    });
    await expect(islandLink).toBeVisible();
    await islandLink.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/mixed-map-${year}.png` });
    await islandLink.click();
    await expect(
      page.getByRole("heading", { name: "Mixed problems", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Open lesson and practice" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/islands/lessons/mixed${year}-lesson-01`),
    );
    await page.getByRole("button", { name: "Show step 2 of 3" }).click();
    await page.getByRole("button", { name: "Show step 3 of 3" }).click();
    if (
      await page.getByRole("button", { name: "Got it", exact: true }).count()
    ) {
      await page.getByRole("button", { name: "Got it", exact: true }).click();
    }
    await expect(
      page.getByRole("progressbar", { name: "1 of 1 parts done" }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("progressbar", { name: "1 of 1 parts done" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start practice" }).click();
    await expect(page).toHaveURL(/\/islands\/practice\//);
    const practiceId = page.url().split("/").pop()!;
    for (let index = 0; index < 4; index++) {
      const next = await (
        await page.request.get(`/api/v1/practice-sessions/${practiceId}/next`)
      ).json();
      const answers = Object.values(
        fixture!.answers[next.question.stable_key]!,
      );
      await expect(
        page.getByRole("heading", {
          name: `Practice · Q${index + 1} of 4`,
          exact: true,
        }),
      ).toBeVisible();
      for (const [part, answer] of answers.entries()) {
        await page.locator(`#qAns${part}`).fill(answer);
        await expect(page.locator(`#qAns${part}`)).toHaveValue(answer);
      }
      await page.getByRole("button", { name: /^Check/ }).click();
      await page
        .getByRole("button", { name: /Next question|See your paper score/ })
        .click();
      if (index < 3)
        await expect(
          page.getByRole("heading", {
            name: `Practice · Q${index + 2} of 4`,
            exact: true,
          }),
        ).toBeVisible();
      if (index === 0) await page.reload();
    }
    await page
      .getByRole("button", { name: "Back to the island", exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`/islands/mixed/${year}$`));
    await page
      .getByRole("link", { name: "Start checkpoint", exact: true })
      .click();
    await expect(page).toHaveURL(/\/islands\/checkpoints\/[0-9a-f-]+$/);
    await page
      .getByRole("button", { name: "Start checkpoint", exact: true })
      .click();
    const checkpointId = page.url().split("/").pop()!;
    for (let index = 0; index < 4; index++) {
      const next = await (
        await page.request.get(`/api/v1/practice-sessions/${checkpointId}/next`)
      ).json();
      await expect(
        page.getByText(`Checkpoint · Q${index + 1} of 4`, { exact: true }),
      ).toBeVisible();
      const answers = Object.values(
        fixture!.answers[next.question.stable_key]!,
      );
      for (const [part, answer] of answers.entries())
        await page.locator(`#cpAns${part}`).fill(answer);
      const submitted = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/v1/attempts") &&
          response.request().method() === "POST",
      );
      await page.getByRole("button", { name: /^Lock in/ }).click();
      expect((await (await submitted).json()).correct).toBe(true);
      if (index < 3)
        await expect(
          page.getByText(`Checkpoint · Q${index + 2} of 4`, { exact: true }),
        ).toBeVisible();
      if (index === 0) await page.reload();
    }
    await expect(
      page.getByRole("heading", { name: "Passed", exact: true }),
    ).toBeVisible();
    await page.goto(`/islands/mixed/${year}`);
    await expect(page.getByRole("status")).toHaveText(
      "Mixed problems mastered",
    );
    await page.screenshot({
      path: `test-results/mixed-secondary-${year}.png`,
      fullPage: true,
    });
  });
}
