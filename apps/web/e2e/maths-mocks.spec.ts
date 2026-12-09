import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const path = process.env.MIXED_E2E_FIXTURE;
test.skip(!path, "Requires disposable local mixed fixture");
const fixture = path
  ? (JSON.parse(readFileSync(path, "utf8")) as {
      id: string;
      email: string;
      mock_answers: Record<string, string>[];
      mock_marks: number;
    })
  : null;

for (const year of [1, 2]) {
  test(`Secondary ${year} island connects to a complete live maths mock`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    if (year === 2) await page.setViewportSize({ width: 390, height: 844 });
    const auth = await page.request.post("/auth/e2e-session", {
      headers: {
        "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
      },
      data: { learner_id: fixture!.id, email: fixture!.email },
    });
    expect(auth.status()).toBe(200);
    await page.goto(`/islands/mixed/${year}`);
    await page.getByRole("link", { name: "Open maths mock" }).click();
    await page.getByRole("button", { name: "Start timed mock" }).click();
    await expect(
      page.getByRole("heading", { name: "Question 1 of 33", exact: true }),
    ).toBeVisible();
    const sid = new URL(page.url()).searchParams.get("session");
    const start = await (
      await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
    ).json();
    const publicText = JSON.stringify(start);
    for (const forbidden of [
      "canonical_answer",
      "canonical_expression",
      '"hints"',
      '"solution"',
      '"difficulty"',
    ])
      expect(publicText).not.toContain(forbidden);
    for (const [index, answers] of fixture!.mock_answers.entries()) {
      await expect(
        page.getByRole("heading", {
          name: `Question ${index + 1} of 33`,
          exact: true,
        }),
      ).toBeVisible();
      for (const [part, answer] of Object.entries(answers))
        await page.locator(`#answer-${part}`).fill(answer);
      if (index === 0) {
        await page.getByRole("checkbox", { name: "Flag to revisit" }).check();
        await page
          .getByRole("button", { name: "Save answer", exact: true })
          .click();
        await expect(page.getByRole("status")).toHaveText("Saved");
        await page.reload();
        await expect(page.locator("#answer-1")).toHaveValue(answers["1"]!);
        await expect(
          page.getByRole("checkbox", { name: "Flag to revisit" }),
        ).toBeChecked();
        const resumed = await (
          await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
        ).json();
        expect(resumed.deadline_at).toBe(start.deadline_at);
      }
      if (index === 20) {
        await page.screenshot({ path: `test-results/maths-mock-${year}.png` });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      if (index < 32)
        await page.getByRole("button", { name: "Save and next" }).click();
    }
    await page
      .getByRole("button", { name: "Finish mock", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Submit mock", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Mock complete" }),
    ).toBeVisible();
    await expect(page.getByLabel("Mock result")).toContainText(
      `${fixture!.mock_marks} / ${fixture!.mock_marks} marks`,
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Mock complete" }),
    ).toBeVisible();
    const result = await (
      await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
    ).json();
    expect(result.items).toEqual([]);
    expect(result.answers).toEqual({});
  });
}
