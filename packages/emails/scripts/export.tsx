/**
 * Renders each parent email to an HTML file and a plain-text file with {{fields}} left in, for the Learning API.
 *
 *   pnpm --filter @asean-academy/emails export    write the files
 *   pnpm --filter @asean-academy/emails check     fail if the committed files are out of date (CI)
 *   pnpm --filter @asean-academy/emails preview   also write filled-in previews with made-up data to ./preview
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { render } from "react-email";

import PaymentReceipt, { fields as receiptFields } from "../src/emails/payment-receipt";
import PlanEndingSoon, { fields as endingFields } from "../src/emails/plan-ending-soon";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "../../../services/learning_api/src/learning_api/email_templates");
const PREVIEW = join(here, "../preview");

const templates = [
  { name: "payment_receipt", element: <PaymentReceipt />, fields: receiptFields },
  { name: "plan_ending_soon", element: <PlanEndingSoon />, fields: endingFields },
];

// Made-up data for previews only.
const SAMPLE: Record<string, string> = {
  reference: "NSP-7QK2MA", plan_label: "Monthly · Practice + AI Tutor", amount: "Rp 299.047",
  paid_on_id: "28 Desember 2026", paid_on_en: "28 December 2026",
  access_until_id: "27 Januari 2027", access_until_en: "27 January 2027",
  child_email: "budi.contoh@example.com", signin_url: "https://app.example.test/onboarding?code=ABC123",
  parent_name: "Ibu Rahma", last_day_id: "15 Februari 2027", last_day_en: "15 February 2027",
  renew_url: "https://app.example.test/pay", support_email: "nextscholar1@gmail.com",
};

const HEADER = "<!-- Generated from packages/emails by `pnpm --filter @asean-academy/emails export`. Do not edit. -->\n";
const check = process.argv.includes("--check");
const preview = process.argv.includes("--preview");
let stale = 0;

mkdirSync(OUT, { recursive: true });
for (const template of templates) {
  const html = HEADER + (await render(template.element));
  const text = (await render(template.element, { plainText: true })).trim() + "\n";
  for (const field of template.fields) {
    if (!html.includes(`{{${field}}}`) && !text.includes(`{{${field}}}`))
      throw new Error(`${template.name}: field {{${field}}} is listed but never used`);
  }
  const used = new Set([...html.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]));
  const unknown = [...used].filter((field) => !(template.fields as readonly string[]).includes(field!));
  if (unknown.length) throw new Error(`${template.name}: fields not listed: ${unknown.join(", ")}`);

  for (const [extension, content] of [["html", html], ["txt", text]] as const) {
    const path = join(OUT, `${template.name}.${extension}`);
    if (check) {
      let current = "";
      try { current = readFileSync(path, "utf8"); } catch { /* missing counts as stale */ }
      if (current !== content) {
        stale += 1;
        console.error(`Out of date: ${path}`);
      }
    } else {
      writeFileSync(path, content);
    }
  }
  if (preview) {
    mkdirSync(PREVIEW, { recursive: true });
    const filled = html.replace(/\{\{(\w+)\}\}/g, (_, field: string) => SAMPLE[field] ?? `{{${field}}}`);
    writeFileSync(join(PREVIEW, `${template.name}.html`), filled);
  }
}
if (stale) {
  console.error("Run `pnpm --filter @asean-academy/emails export` and commit the result.");
  process.exit(1);
}
console.log(check ? "Email templates are up to date." : `Wrote ${templates.length * 2} files to ${OUT}`);
