import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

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
/* Optional: where to save review screenshots (both widths). */
const shots = process.env.MIXED_E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const shot = (page: Page, name: string, fullPage = false) =>
  shots ? page.screenshot({ path: `${shots}/${name}.png`, fullPage }) : null;

const PRACTICE = 8;
const CHECKPOINT = 6;

/** Read every worked example: reveal each step, then confirm each part. */
async function readLesson(page: Page) {
  for (let guard = 0; guard < 30; guard++) {
    if (await page.getByRole("progressbar", { name: "2 of 2 parts done" }).isVisible().catch(() => false)) break;
    const step = page.getByRole("button", { name: /^Show step/ }).first();
    const gotIt = page.getByRole("button", { name: "Got it", exact: true }).first();
    if (await step.isVisible().catch(() => false)) await step.click({ timeout: 3000 }).catch(() => {});
    else if (await gotIt.isVisible().catch(() => false)) await gotIt.click({ timeout: 3000 }).catch(() => {});
    else break;
  }
}

for (const year of [1, 2]) {
  test(`Secondary ${year} mixed island completes and resumes`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const phone = year === 2;
    const tag = phone ? "phone" : "desk";
    await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 800 });
    const auth = await page.request.post("/auth/e2e-session", {
      headers: {
        "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
      },
      data: { learner_id: fixture!.id, email: fixture!.email },
    });
    expect(auth.status()).toBe(200);
    await page.goto("/islands");
    // The island is drawn on the map at the end of the level's path; the old text card is gone.
    await expect(page.getByText("Worked example and practice ›")).toHaveCount(0);
    const islandLink = page.getByRole("link", {
      name: new RegExp(`Secondary ${year} final island M${year}`),
    });
    if (phone) {
      for (const other of [1, 2]) {
        const link = page.getByRole("link", { name: new RegExp(`final island M${other}`) });
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        await shot(page, `${tag}-map-m${other}`);
      }
    } else {
      await expect(islandLink).toBeVisible();
      await expect(page.locator("[data-mixed-island='1'] .li-badge")).toBeVisible();
      await shot(page, `${tag}-map-m1`);
      await page.getByRole("button", { name: "Level 2 ›" }).click();
      await expect(page.getByRole("link", { name: /final island M2/ })).toBeInViewport();
      await page.waitForTimeout(900);
      await shot(page, `${tag}-map-m2`);
      await page.getByRole("button", { name: "‹ Level 1" }).click();
      await expect(islandLink).toBeInViewport();
      await page.waitForTimeout(900);
    }
    await islandLink.scrollIntoViewIfNeeded();
    await islandLink.click();
    await expect(
      page.getByRole("heading", { name: "Mixed problems", exact: true }),
    ).toBeVisible();
    // The island has the app's navigation and no mock entry: mocks open from Practise only.
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expect(page.getByRole("link", { name: /maths mock/i })).toHaveCount(0);
    await expect(page.getByText(`${CHECKPOINT} mixed questions`)).toBeVisible();
    await shot(page, `${tag}-island`, true);
    await page.getByRole("link", { name: "Start the lesson" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/islands/lessons/mixed${year}-lesson-01`),
    );
    await expect(page.getByRole("heading", { name: year === 1 ? "Sharing, then spending" : "Counters in a bag" })).toBeVisible();
    await readLesson(page);
    await expect(
      page.getByRole("progressbar", { name: "2 of 2 parts done" }),
    ).toBeVisible();
    await shot(page, `${tag}-lesson`);
    await page.reload();
    await expect(
      page.getByRole("progressbar", { name: "2 of 2 parts done" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Start practice" }).click();
    await expect(page).toHaveURL(/\/islands\/practice\//);
    const practiceId = page.url().split("/").pop()!;
    for (let index = 0; index < PRACTICE; index++) {
      const next = await (
        await page.request.get(`/api/v1/practice-sessions/${practiceId}/next`)
      ).json();
      const answers = Object.values(
        fixture!.answers[next.question.stable_key]!,
      );
      await expect(
        page.getByRole("heading", {
          name: `Practice · Q${index + 1} of ${PRACTICE}`,
          exact: true,
        }),
      ).toBeVisible();
      if (index === 1) await shot(page, `${tag}-practice`);
      for (const [part, answer] of answers.entries()) {
        await page.locator(`#qAns${part}`).fill(answer);
        await expect(page.locator(`#qAns${part}`)).toHaveValue(answer);
      }
      await page.getByRole("button", { name: /^Check/ }).click();
      await page
        .getByRole("button", { name: /Next question|See your paper score/ })
        .click();
      if (index < PRACTICE - 1)
        await expect(
          page.getByRole("heading", {
            name: `Practice · Q${index + 2} of ${PRACTICE}`,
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
    for (let index = 0; index < CHECKPOINT; index++) {
      const next = await (
        await page.request.get(`/api/v1/practice-sessions/${checkpointId}/next`)
      ).json();
      await expect(
        page.getByText(`Checkpoint · Q${index + 1} of ${CHECKPOINT}`, { exact: true }),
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
      if (index < CHECKPOINT - 1)
        await expect(
          page.getByText(`Checkpoint · Q${index + 2} of ${CHECKPOINT}`, { exact: true }),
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
    await shot(page, `${tag}-island-mastered`, true);
    await page.goto("/islands");
    await expect(islandLink).toHaveAccessibleName(/Mastered/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
