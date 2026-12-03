import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";

/* Living Islands port, slice 7a: the English harbour on real data, from the
   map to a finished practice paper. The server marks every answer; this spec
   reads the authored answers from the repository to type right and wrong ones.
   It owns the learner below (services/learning_api/scripts/seed_e2e.py). */
const learner = {
  learner_id: "30000000-0000-4000-8000-000000000014",
  email: "living-islands.english.e2e@example.test",
  displayName: "English Tester",
  code: "e2e-living-islands-english-invitation-2026",
};

type Authored = {
  stable_key: string;
  parts: {
    position: number;
    response: {
      type: string;
      correct_key?: string;
      correct_keys?: string[];
      canonical_answer?: string;
      options?: { key: string }[];
    };
  }[];
};

const bank = new Map<string, Authored>();
function collect(value: unknown) {
  if (Array.isArray(value)) return value.forEach(collect);
  if (!value || typeof value !== "object") return;
  const item = value as Partial<Authored>;
  if (item.stable_key && item.parts?.[0]?.response)
    bank.set(item.stable_key, item as Authored);
  else Object.values(value).forEach(collect);
}
function load(dir: string) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) load(file);
    else if (name.endsWith(".json"))
      collect(JSON.parse(readFileSync(file, "utf8")));
  }
}
load(path.resolve(process.cwd(), "../../backend_resources/english/v1"));

/** Answers the question on screen: every part right, or only the first part wrong. */
async function answer(page: Page, sessionId: string, right: boolean) {
  const response = await page.request.get(
    `/api/v1/english/practice-sessions/${sessionId}/next`,
  );
  const { question } = (await response.json()) as {
    question: { stable_key: string; title: string; question_type: string };
  };
  const authored = bank.get(question.stable_key);
  if (!authored) throw new Error(`No authored answer: ${question.stable_key}`);
  await expect(
    page.getByRole("heading", { level: 1, name: question.title }),
  ).toBeVisible();
  for (const [i, part] of authored.parts.entries()) {
    const { response: r } = part;
    const wrong = !right && i === 0;
    const id = `part-${question.stable_key}-${part.position}`;
    const control = page.locator(`[aria-labelledby="${id}"]`);
    if (r.type === "short_text") {
      await control.fill(wrong ? "zzz" : r.canonical_answer!);
    } else if (question.question_type === "banked_cloze") {
      const other = r.options!.map((o) => o.key).find((k) => k !== r.correct_key);
      await control.selectOption(wrong ? other! : r.correct_key!);
    } else {
      const correct = r.correct_keys ?? [r.correct_key!];
      const keys = r.options!.map((o) => o.key);
      const pick = wrong ? [keys.find((k) => !correct.includes(k))!] : correct;
      for (const key of pick)
        await control.locator("input").nth(keys.indexOf(key)).check();
    }
  }
}

test("a learner goes from the English harbour through a lesson to a finished practice", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/islands");
  /* let the sign-in redirect settle, or it aborts the next page load */
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.waitForURL(/\/login/);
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

  /* the harbour shows the learner's own course, without the word chest or board */
  await page.goto("/islands");
  await page.getByRole("tab", { name: /^English/ }).click();
  await expect(page.getByText(/0 of 10 modules done/).first()).toBeVisible();
  await expect(page.getByText(/Word chest/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open harbour board" })).toHaveCount(0);
  await page.screenshot({ path: "test-results/living-islands-harbour.png" });

  /* a stop's card opens the stop; its first lesson opens */
  /* a tap during the flight between subjects is dropped, so tap until the card shows */
  const openStop = page.getByRole("button", { name: "Open", exact: true });
  await expect(async () => {
    await page.getByRole("button", { name: /^Module E1:/ }).click();
    await expect(openStop).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await openStop.click();
  await page.waitForURL(/\/islands\/english\/E1$/);
  await page.screenshot({ path: "test-results/living-islands-english-stop.png" });
  await page.getByRole("button", { name: /^Open E1\.1/ }).click();
  await page.waitForURL(/\/islands\/english\/lessons\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.screenshot({ path: "test-results/living-islands-english-lesson.png" });

  await page.getByRole("button", { name: "Start practice" }).click();
  await page.waitForURL(/\/islands\/english\/practice\/[0-9a-f-]+$/);
  const sessionId = page.url().split("/").at(-1)!;

  /* a wrong answer: the server's feedback, then naming the mistake before moving on */
  await answer(page, sessionId, false);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Not quite").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  await page.getByRole("group", { name: "What went wrong?" }).getByRole("radio").first().check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.screenshot({ path: "test-results/living-islands-english-paper.png" });
  await page.getByRole("button", { name: "Next", exact: true }).click();

  /* a hint, then a reload resumes at the same question */
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(page.getByText(/^Hint/).first()).toBeVisible();
  const title = await page.getByRole("heading", { level: 1 }).textContent();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: title! })).toBeVisible();

  /* every remaining question right, to the end */
  for (let i = 0; i < 30; i += 1) {
    if (await page.getByRole("heading", { name: "Practice finished" }).isVisible()) break;
    await answer(page, sessionId, true);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByText("All right", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("All right", { exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: "Practice finished" })).toBeVisible();
  const total = /(\d+) of (\d+) right/.exec((await page.getByText(/\d+ of \d+ right/).textContent())!)!;
  expect(Number(total[1])).toBe(Number(total[2]) - 1);

  await page.getByRole("button", { name: "Back to harbour" }).click();
  await page.waitForURL(/\/islands$/);
  expect(pageErrors).toEqual([]);
});
