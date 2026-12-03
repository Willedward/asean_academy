import { expect, test } from "@playwright/test";

const secret = "asean-academy-local-e2e-secret-2026-only";
const learner = "40000000-0000-4000-8000-000000000001";
const peer = "40000000-0000-4000-8000-000000000002";
const base = "/api/v1/test/engagement";
test.skip(
  process.env.E2E_ENGAGEMENT_PREVIEW !== "true",
  "Requires the local engagement fixture.",
);

test("private XP survives opt-out and only opted-in aliases appear in standings", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/engagement-test");
  await expect(page).toHaveURL(/\/login\?next=/);
  expect((await page.request.get(`${base}/progress`)).status()).toBe(401);

  const signIn = async (target: typeof page, id: string, email: string) => {
    const response = await target.request.post(
      new URL("/auth/e2e-session", page.url()).href,
      {
        data: { learner_id: id, email },
        headers: { "x-asean-e2e-secret": secret },
      },
    );
    expect(response.status()).toBe(200);
  };
  await signIn(page, learner, "league.learner@example.test");
  await page.goto("/engagement-test");
  const privateProgress = page.getByRole("region", {
    name: "Private XP and streak",
  });
  await expect(privateProgress.getByText("10", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Activity counted today.", { exact: false }),
  ).toBeVisible();
  const join = page.getByRole("button", { name: "Opt in to league" });
  await expect(join).toBeVisible();
  expect((await page.request.get(`${base}/standings`)).status()).toBe(403);
  await join.focus();
  await page.keyboard.press("Enter");
  const table = page.getByRole("table", {
    name: "Synthetic weekly league standings",
  });
  await expect(table.getByRole("row")).toHaveCount(3);
  const myRow = table.getByRole("row", { name: /\(you\)/ });
  await expect(myRow.getByRole("cell").last()).toHaveText("0");
  const alias = (await myRow.getByRole("rowheader").innerText()).replace(
    " (you)",
    "",
  );
  const board = await page.request.get(`${base}/standings`);
  expect(board.headers()["cache-control"]).toContain("no-store");
  expect(await board.text()).not.toMatch(
    /@example\.test|student_id|source_key|policy_key/,
  );
  await page.reload();
  await expect(myRow).toBeVisible();

  const peerPage = await browser.newPage();
  try {
    await signIn(peerPage, peer, "league.peer@example.test");
    const peerBoard = async () =>
      (
        await (
          await peerPage.request.get(
            new URL(`${base}/standings`, page.url()).href,
          )
        ).json()
      ).entries;
    expect(await peerBoard()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ alias, is_you: false }),
      ]),
    );

    // Commit the preference on the server, then drop the response to the browser.
    await page.route(
      `**${base}/opt-in`,
      async (route) => {
        expect((await route.fetch()).status()).toBe(200);
        await route.abort();
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Opt out of league" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Refresh to check your saved state.",
    );
    await expect(table).toHaveCount(0);
    await page
      .getByRole("button", { name: "Refresh progress and standings" })
      .click();
    await expect(join).toBeVisible();
    await expect(
      privateProgress.getByText("10", { exact: true }),
    ).toBeVisible();
    expect(await peerBoard()).toEqual([
      expect.objectContaining({ is_you: true }),
    ]);
  } finally {
    await peerPage.close();
  }
});
