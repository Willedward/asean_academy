import { expect, test } from "@playwright/test";

test("four-item diagnostic reviewer preview loads its diagrams and can be refreshed", async ({
  page,
}) => {
  const session = await page.request.post("/auth/e2e-session", {
    data: {
      learner_id: "10000000-0000-4000-8000-000000000001",
      email: "academic.e2e@example.test",
    },
    headers: {
      "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
    },
  });
  expect(session.status()).toBe(200);
  await page.goto("/admin/content");
  const batch = "g3-sec1-g1-diagnostic-b001";
  await expect(
    page.getByLabel("Authoring batch").locator(`option[value="${batch}"]`),
  ).toHaveCount(1);
  await page.getByLabel("Authoring batch").selectOption(batch);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page
    .getByRole("button", { name: "Open consolidated reviewer preview" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Consolidated reviewer preview · 4 items",
    }),
  ).toBeVisible();

  const diagrams = page.locator('img[src*="/content-assets/"]');
  await expect(diagrams).toHaveCount(4);
  for (const diagram of await diagrams.all()) {
    // Images load lazily as the reviewer scrolls down the packet.
    await diagram.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        diagram.evaluate((image) => {
          const element = image as HTMLImageElement;
          return element.complete && element.naturalWidth > 0;
        }),
      )
      .toBe(true);
  }
  const [refresh] = await Promise.all([
    page.waitForResponse((response) =>
      response.url().endsWith("/bulk-review-preview"),
    ),
    page
      .getByRole("button", { name: "Refresh consolidated reviewer preview" })
      .click(),
  ]);
  expect(refresh.status()).toBe(200);
  await expect(
    page.getByRole("heading", {
      name: "Consolidated reviewer preview · 4 items",
    }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  // This is a read-only rehearsal; no academic review decisions are submitted.
  await expect(
    page.getByRole("button", { name: "Record 4 reviews" }),
  ).toBeDisabled();
});

test("a whole GAT test opens as one packet, with its pictures inside it", async ({
  page,
}) => {
  const session = await page.request.post("/auth/e2e-session", {
    data: {
      learner_id: "10000000-0000-4000-8000-000000000001",
      email: "academic.e2e@example.test",
    },
    headers: {
      "x-asean-e2e-secret": "asean-academy-local-e2e-secret-2026-only",
    },
  });
  expect(session.status()).toBe(200);
  const pictureRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/content-assets/"))
      pictureRequests.push(request.url());
  });
  await page.goto("/admin/content");
  await page.getByLabel("Authoring batch").selectOption("gat-b001-full-1");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page
    .getByRole("button", { name: "Open consolidated reviewer preview" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Consolidated reviewer preview · 101 items",
    }),
  ).toBeVisible();

  const pictures = page.locator('img[src^="data:image/svg+xml"]');
  expect(await pictures.count()).toBeGreaterThan(150);
  await expect
    .poll(() =>
      pictures.evaluateAll((images) =>
        images.every((image) => {
          const element = image as HTMLImageElement;
          return element.complete && element.naturalWidth > 0;
        }),
      ),
    )
    .toBe(true);
  expect(pictureRequests).toEqual([]);

  const answer = page.getByText(/^Right answer: /).first();
  await expect(answer).toBeHidden();
  await page.getByText(/^Show the right answer/).first().click();
  await expect(answer).toBeVisible();
  // Read-only: nothing is recorded.
  await expect(
    page.getByRole("button", { name: "Record 101 reviews" }),
  ).toBeDisabled();
});
