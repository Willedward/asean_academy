import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { e2eSecret } from "./support/sec3-entry";
import { waitForOnboardingForm } from "./support/onboarding";

/* Automatic accessibility check (axe-core, WCAG 2.0/2.1 A and AA rules) on the main public, learner,
   parent and administrator pages, at phone and desktop width.

   It fails only on NEW problems: a rule that is not in axe-baseline.json for that page and width, or more
   elements failing a rule than the baseline allows. Fewer is fine; the test then says the baseline can be
   lowered. Rewrite the baseline after fixing (or knowingly accepting) problems with:
     AXE_UPDATE_BASELINE=1 pnpm --filter @asean-academy/web exec playwright test e2e/axe-accessibility.spec.ts
   See docs/reference/ACCESSIBILITY_CHECK.md.

   The visits are read-only for every shared identity (the administrator only opens pages). The only writes are
   the onboarding and practice session of the learner this spec owns; its parent only opens the link form
   (both in services/learning_api/scripts/seed_e2e.py), so the serial specs around it see the same database. */

const learner = {
  learner_id: "30000000-0000-4000-8000-000000000023",
  email: "axe.e2e@example.test",
  displayName: "Axe Tester",
  code: "e2e-axe-accessibility-invitation-2026",
};
const parent = { learner_id: "30000000-0000-4000-8000-000000000024", email: "axe.parent.e2e@example.test" };
const admin = { learner_id: "10000000-0000-4000-8000-000000000001", email: "academic.e2e@example.test" };

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
] as const;
const MAX_TARGETS = 10;

const baselinePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "axe-baseline.json");
const updating = process.env.AXE_UPDATE_BASELINE === "1";

type RuleEntry = { impact: string; help: string; nodes: number; targets: string[] };
type PageEntry = Record<string, RuleEntry>;
type Baseline = { note: string; tags: string[]; pages: Record<string, PageEntry> };

function readBaseline(): Baseline {
  if (!existsSync(baselinePath))
    return { note: "", tags: TAGS, pages: {} };
  return JSON.parse(readFileSync(baselinePath, "utf8")) as Baseline;
}

function writeBaseline(scanned: Record<string, PageEntry>) {
  const current = readBaseline();
  const pages = { ...current.pages, ...scanned };
  const sorted = Object.fromEntries(Object.keys(pages).sort().map((key) => [key, pages[key]!]));
  const next: Baseline = {
    note: "Accessibility problems that already existed when this file was written (axe-core). apps/web/e2e/axe-accessibility.spec.ts fails only on problems not listed here. Rewrite with AXE_UPDATE_BASELINE=1; see docs/reference/ACCESSIBILITY_CHECK.md.",
    tags: TAGS,
    pages: sorted,
  };
  writeFileSync(baselinePath, JSON.stringify(next, null, 2) + "\n");
}

async function signIn(page: Page, who: { learner_id: string; email: string }) {
  const response = await page.request.post("/auth/e2e-session", {
    data: { learner_id: who.learner_id, email: who.email },
    headers: { "x-asean-e2e-secret": e2eSecret },
  });
  expect(response.status()).toBe(200);
}

/** Wait until the page has stopped loading and moving, so the scan sees the finished page. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expect(page.getByText(/^Loading/)).toHaveCount(0, { timeout: 15_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(400);
}

async function scan(page: Page): Promise<PageEntry> {
  const results = await new AxeBuilder({ page })
    .withTags(TAGS)
    // the Next.js development overlay is not part of the product
    .exclude("nextjs-portal")
    .analyze();
  if (process.env.AXE_DEBUG === "1") {
    const heading = await page.locator("h1").first().textContent({ timeout: 1_000 }).catch(() => null);
    const unsure = results.incomplete.map((r) => `${r.id}:${r.nodes.length}`).join(" ");
    console.log(`axe-debug ${new URL(page.url()).pathname} h1=${JSON.stringify(heading)} text=${(await page.locator("body").innerText()).length} incomplete=${unsure}`);
  }
  const entry: PageEntry = {};
  for (const violation of [...results.violations].sort((a, b) => a.id.localeCompare(b.id))) {
    entry[violation.id] = {
      impact: violation.impact ?? "unknown",
      help: violation.help,
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, MAX_TARGETS).map((node) => node.target.map(String).join(" ")),
    };
  }
  return entry;
}

/** Compare one page's scan with the baseline: new rules and higher counts fail, lower counts are a note. */
function compare(key: string, found: PageEntry, baseline: Baseline) {
  const allowed = baseline.pages[key] ?? {};
  const problems: string[] = [];
  const notes: string[] = [];
  for (const [rule, entry] of Object.entries(found)) {
    const was = allowed[rule];
    if (!was)
      problems.push(`${key}: new ${entry.impact} problem "${rule}" (${entry.help}) on ${entry.nodes} element(s): ${entry.targets.join(" | ")}`);
    else if (entry.nodes > was.nodes)
      problems.push(`${key}: "${rule}" now fails on ${entry.nodes} element(s), baseline allows ${was.nodes}: ${entry.targets.join(" | ")}`);
    else if (entry.nodes < was.nodes) notes.push(`${key}: "${rule}" down from ${was.nodes} to ${entry.nodes}`);
  }
  for (const rule of Object.keys(allowed))
    if (!found[rule]) notes.push(`${key}: "${rule}" is fixed (was ${allowed[rule]!.nodes})`);
  return { problems, notes };
}

type Visit = { name: string; open: (page: Page) => Promise<void> };
const goto = (url: string, name = url): Visit => ({
  name,
  open: async (page) => {
    const response = await page.goto(url);
    /* scan the real page: not an error page, and not bounced to sign-in */
    expect(response?.status() ?? 200, `${url} answered`).toBeLessThan(400);
    if (!url.startsWith("/login")) expect(new URL(page.url()).pathname, `${url} stayed put`).not.toBe("/login");
    await expect(page.getByRole("heading", { name: "Page not found" }), `${url} exists`).toHaveCount(0);
  },
});

/** Scan every visit at every width, then fail once with every new problem (or rewrite the baseline). */
async function check(page: Page, role: string, visits: Visit[]) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const baseline = readBaseline();
  const scanned: Record<string, PageEntry> = {};
  const problems: string[] = [];
  const notes: string[] = [];
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const visit of visits) {
      const key = `${role} ${visit.name} @ ${viewport.name}`;
      await visit.open(page);
      await settle(page);
      const found = await scan(page);
      scanned[key] = found;
      const result = compare(key, found, baseline);
      problems.push(...result.problems);
      notes.push(...result.notes);
    }
  }
  if (updating) {
    writeBaseline(scanned);
    console.log(`axe: baseline rewritten for ${Object.keys(scanned).length} ${role} page views`);
    return;
  }
  if (notes.length) {
    const message = `The accessibility baseline can be lowered (AXE_UPDATE_BASELINE=1):\n${notes.join("\n")}`;
    console.log(message);
    test.info().annotations.push({ type: "axe-baseline-can-be-lowered", description: notes.join("\n") });
  }
  expect(problems, `New accessibility problems (fix them, or rewrite axe-baseline.json if accepted):\n${problems.join("\n")}`).toEqual([]);
}

test.describe("automatic accessibility check (axe)", () => {
  test("public pages", async ({ page }) => {
    test.setTimeout(180_000);
    await check(page, "public", [goto("/"), goto("/login"), goto("/register"), goto("/reading-at-home")]);
  });

  test("learner pages", async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto("/home");
    /* let the sign-in redirect settle, or it aborts the next page load */
    await expect(page).toHaveURL(/\/login\?next=/);
    await signIn(page, learner);
    /* the onboarding form, before this spec's own learner joins */
    await check(page, "learner", [goto("/onboarding")]);
    await waitForOnboardingForm(page);
    await page.getByLabel("Name shown in the academy").fill(learner.displayName);
    await page.getByLabel("Beta invitation code").fill(learner.code);
    await page.getByRole("button", { name: "Join the beta course" }).click();
    await page.waitForURL("**/home/readiness");

    /* a practice session of this learner's own, opened from the first lesson */
    await page.goto("/home/lessons/n1-lesson-01");
    await page.getByRole("button", { name: "Start practice" }).click();
    await page.waitForURL(/\/home\/practice\/[0-9a-f-]{36}$/);
    const practiceUrl = new URL(page.url()).pathname;

    await check(page, "learner", [
      goto("/home"),
      goto("/home?subject=english", "/home (English)"),
      goto("/home/readiness"),
      goto("/home/lessons/n1-lesson-01"),
      goto(practiceUrl, "/home/practice/[session]"),
      goto("/home/help"),
      goto("/home/reports"),
      goto("/home/english/mocks"),
      goto("/home/maths/mocks"),
    ]);
  });

  test("parent pages", async ({ page }) => {
    test.setTimeout(180_000);
    await page.goto("/parent");
    await expect(page).toHaveURL(/\/login\?next=%2Fparent/);
    await signIn(page, parent);
    /* the link form a parent sees before linking (this spec's own parent, never linked to anyone) */
    await check(page, "parent", [goto("/parent", "/parent (not linked)")]);
  });

  test("administrator pages", async ({ page }) => {
    test.setTimeout(300_000);
    await signIn(page, admin);
    await check(page, "admin", [
      goto("/admin"),
      goto("/admin/students"),
      goto("/admin/questions"),
      goto("/admin/reports"),
      goto("/admin/content"),
      goto("/admin/tutor-evaluation"),
      goto("/admin/invitations"),
      goto("/admin/audit"),
      goto("/admin/users"),
      goto("/admin/essay-feedback"),
      goto("/admin/operations"),
      goto("/admin/gat"),
      goto("/admin/league"),
      goto("/admin/tutor-usage"),
    ]);
  });
});
