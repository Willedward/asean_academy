import { mkdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const path = process.env.MIXED_E2E_FIXTURE;
test.skip(!path, "Requires disposable local mixed fixture");
const fixture = path
  ? (JSON.parse(readFileSync(path, "utf8")) as {
      id: string;
      email: string;
      mock_answers: Record<string, Record<string, string>[]>;
      mock_marks: Record<string, number>;
    })
  : null;
const shots = process.env.MIXED_E2E_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const shot = (page: Page, name: string, fullPage = false) =>
  shots ? page.screenshot({ path: `${shots}/${name}.png`, fullPage }) : null;

for (const [paper, phone] of [
  [1, false],
  [2, true],
] as const) {
  test(`Practise opens the list and Maths mock ${paper} completes${phone ? " on a phone" : ""}`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const tag = phone ? "phone" : "desk";
    const key = `maths-sec3-mock-0${paper}`;
    const answers = fixture!.mock_answers[key]!;
    const total = answers.length;
    await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 800 });
    const auth = await page.request.post("/auth/e2e-session", {
      headers: {
        "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
      },
      data: { learner_id: fixture!.id, email: fixture!.email },
    });
    expect(auth.status()).toBe(200);
    // Mocks are not part of any island.
    await page.goto(`/islands/mixed/${paper}`);
    await expect(page.getByRole("heading", { name: "Mixed problems", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /maths mock/i })).toHaveCount(0);
    await page.goto("/islands?page=practise");
    const entry = page.getByRole("link", { name: "Open maths mocks" });
    await expect(entry).toBeVisible();
    await entry.scrollIntoViewIfNeeded();
    await shot(page, `${tag}-practise-mock-entry`);
    await entry.click();
    await expect(page.getByRole("heading", { name: "Maths mocks", exact: true })).toBeVisible();
    const papers = page.getByRole("list", { name: "Maths mock papers" }).locator(":scope > li");
    await expect(papers).toHaveCount(4);
    await expect(page.getByText("80 marks · 120 minutes").first()).toBeVisible();
    await shot(page, `${tag}-mock-list`, true);
    await page.getByRole("button", { name: `Start Maths mock ${paper}` }).click();
    await expect(
      page.getByRole("heading", { name: `Question 1 of ${total}`, exact: true }),
    ).toBeVisible();
    const sid = new URL(page.url()).searchParams.get("session");
    const start = await (
      await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
    ).json();
    expect(start.paper_key).toBe(key);
    const publicText = JSON.stringify(start);
    for (const forbidden of [
      "canonical_answer",
      "canonical_expression",
      '"hints"',
      '"solution"',
      '"difficulty"',
    ])
      expect(publicText).not.toContain(forbidden);
    for (const [index, parts] of answers.entries()) {
      await expect(
        page.getByRole("heading", {
          name: `Question ${index + 1} of ${total}`,
          exact: true,
        }),
      ).toBeVisible();
      for (const [part, answer] of Object.entries(parts))
        await page.locator(`#answer-${part}`).fill(answer);
      if (index === 0) {
        await page.getByRole("checkbox", { name: "Flag to revisit" }).check();
        await page
          .getByRole("button", { name: "Save answer", exact: true })
          .click();
        await expect(page.getByRole("status")).toHaveText("Saved");
        await page.reload();
        await expect(page.locator("#answer-1")).toHaveValue(parts["1"]!);
        await expect(
          page.getByRole("checkbox", { name: "Flag to revisit" }),
        ).toBeChecked();
        const resumed = await (
          await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
        ).json();
        expect(resumed.deadline_at).toBe(start.deadline_at);
      }
      if (index === 3) {
        await shot(page, `${tag}-mock-in-progress`);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
      }
      if (index < total - 1)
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
      `${fixture!.mock_marks[key]} / ${fixture!.mock_marks[key]} marks`,
    );
    await shot(page, `${tag}-mock-result`);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Mock complete" }),
    ).toBeVisible();
    const result = await (
      await page.request.get(`/api/v1/maths-mocks/sessions/${sid}`)
    ).json();
    expect(result.items).toEqual([]);
    expect(result.answers).toEqual({});
    // Marks-only history on the paper's card.
    await page.getByRole("link", { name: "Back to maths mocks", exact: true }).click();
    const card = page.getByRole("list", { name: "Maths mock papers" }).locator(":scope > li").filter({ has: page.getByRole("heading", { name: `Maths mock ${paper}: Sec 3 entry` }) });
    await expect(card.getByText("Best 80 / 80")).toBeVisible();
    await expect(card.getByRole("button", { name: /80 \/ 80 marks/ })).toBeVisible();
    await expect(page.getByRole("button", { name: `Start Maths mock ${paper}` })).toBeVisible();
  });
}
