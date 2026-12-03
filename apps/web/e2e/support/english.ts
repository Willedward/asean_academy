/** The authored English answers, for specs that type right and wrong ones. The app itself never has them. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { expect, type Page } from "@playwright/test";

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

/** Right answers for a question, as the API takes them. */
export function rightAnswers(questionKey: string): Record<string, string | string[]> {
  const authored = bank.get(questionKey);
  if (!authored) throw new Error(`No authored answer: ${questionKey}`);
  return Object.fromEntries(
    authored.parts.map(({ position, response: r }) => [
      String(position),
      r.correct_keys ?? r.correct_key ?? r.canonical_answer!,
    ]),
  );
}

/** Answers the question on screen: every part right, or only the first part wrong. */
export async function answer(
  page: Page,
  sessionId: string,
  right: boolean,
  sessions = "practice-sessions",
) {
  const response = await page.request.get(
    `/api/v1/english/${sessions}/${sessionId}/next`,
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
