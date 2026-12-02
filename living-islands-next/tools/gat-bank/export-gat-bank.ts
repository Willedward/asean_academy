/* Builds the GAT question bank in the same shape as William's maths bank (backend_resources/question_bank):
 * blueprint, batches of 26, one JSON file per question, an SVG per question, review packets, course pools,
 * plus five 2024+ mock forms. Every question is rebuilt from (generator version, kind, seed, settings).
 * Run: node tools/gat-bank/run.mjs <outDir>   (bundles this file with esbuild, then runs it) */
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GAT_FAMILIES, GATGEN_VERSION, OV_NAMES, SHADE, cellSVG, check, describeCell, make, mock, patchSVG, pictureSVG, texturePatchSVG, textureSVG, type Cell, type Kind, type Question } from "../../../apps/web/src/living-islands/lib/gatgen";

const OUT = process.argv[2] ?? "gat-bank-out";
/* choices: default 6 in practice, 6 in mock parts A and B and 8 in C to E. Pass 5 as the 3rd argument for A to E everywhere. */
const FIVE = process.argv[3] === "5";
const GEN_PATH = "apps/web/src/living-islands/lib/gatgen.ts";
const GEN_SHA = createHash("sha256").update(readFileSync(join(__dirname, "../../", GEN_PATH))).digest("hex");
const CREATED = "2026-11-01T00:00:00Z";
const BANK = "g3-gat-v1", CURRICULUM = "asean_scholarship_gat_v1_draft";
const PER_FAMILY = 104, BATCH = 26;
const L = "ABCDEFGH";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const w = (p: string, data: unknown) => { mkdirSync(join(OUT, p, ".."), { recursive: true }); writeFileSync(join(OUT, p), typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n"); };
const bucket = (d: number) => (d <= 1.5 ? 1 : d <= 3 ? 2 : d <= 5 ? 3 : d <= 6.5 ? 4 : 5);
const COLOUR_KINDS: Kind[] = ["1rule", "2rule", "3rule", "series", "seriesmid"];
const FAMILY_CODE: Record<string, string> = Object.fromEntries(GAT_FAMILIES.map((f) => [f.id, "GAT." + f.id.toUpperCase()]));

/* ---------- describing a question in words (option text, alt text) ---------- */
const bits = (n: number) => { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; };
function optionText(q: Question, o: Cell): string {
  if (o.num !== undefined) return String(o.num);
  if (o.ov) return OV_NAMES[o.ov[0]] + (o.ov[1] >= 0 ? " and " + OV_NAMES[o.ov[1]] : "") + ", " + (o.ov[1] >= 0 ? SHADE[o.ov[2]] : o.ov[2] ? "shaded" : "not shaded");
  if (o.patch) return "a 2 by 2 piece: top " + describeCell(o.patch[0]!, q.colour) + " and " + describeCell(o.patch[1]!, q.colour) + "; bottom " + describeCell(o.patch[2]!, q.colour) + " and " + describeCell(o.patch[3]!, q.colour);
  if (o.segs !== undefined) {
    const has = (i: number) => (o.segs! >> i) & 1, names = (ix: number[], n: string[]) => ix.map((i, k) => (has(i) ? n[k] : "")).filter(Boolean);
    const sp = names([0, 1, 2, 3], ["up", "right", "down", "left"]), dg = names([4, 5, 6, 7], ["up-right", "down-right", "down-left", "up-left"]), fr = names([8, 9, 10, 11], ["top", "right", "bottom", "left"]);
    return [sp.length ? "spokes " + sp.join(", ") : "", dg.length ? "diagonals " + dg.join(", ") : "", fr.length ? "frame " + fr.join(", ") : ""].filter(Boolean).join("; ") || "empty";
  }
  if (o.dot !== undefined) return "a small square, " + ["top", "middle", "bottom"][Math.floor(o.dot / 3)] + " row, " + ["left", "middle", "right"][o.dot % 3] + " column";
  if (o.v !== undefined) return "thick lines " + (o.v === 1 ? "bulge out" : "pinch in") + ", thin lines " + (o.h === 1 ? "bulge out" : o.h === 0 ? "pinch in" : "stay straight");
  return describeCell(o, q.colour);
}
const TITLE: Record<string, string> = { instruct: "Which picture fills the gap?", lines: "Which picture fills the gap?", hatch: "Which picture fills the gap?", picture: "Which piece completes the picture?", texture: "Which piece completes the pattern?", odd: "Which is the odd one out?", number: "Which number comes next?", series: "Which picture comes next?", mirror: "Which picture fills the gap?", overlay: "Which picture fills the gap?", motion: "Which picture fills the gap?", attr: "Which picture fills the gap?" };
function instructions(q: Question): string {
  if (q.type === "series" && q.gap) return "Which picture goes in the middle?";
  if (q.type === "2x2") return "Which picture completes the pair?";
  return TITLE[q.type]!;
}
function altText(q: Question): string {
  const n = q.options.length, ch = n + " choices labelled A to " + L[n - 1];
  if (q.type === "texture") return "A repeating pattern of small pictures with a 2 by 2 hole, and " + ch + ".";
  if (q.type === "picture") return "A woven pattern of thick and thin lines with a square piece missing, and " + ch + ".";
  if (q.type === "odd") return n + " pictures labelled A to " + L[n - 1] + "; one is the odd one out.";
  if (q.type === "number") return "A row of numbers, " + q.cells![0]!.slice(0, -1).map((c) => c.num).join(", ") + ", then a gap, and " + ch + ".";
  const g = q.cells!, rows = g.length, cols = g[0]!.length;
  return (rows === 1 ? "A row of " + cols + " pictures" : "A " + rows + " by " + cols + " grid of pictures") + " with " + (q.gap ? "the middle one" : "the last one") + " missing, and " + ch + ".";
}

/* ---------- one SVG per question: the puzzle on top, the choices below ---------- */
const nest = (svg: string, x: number, y: number, size: number) => svg.replace(/^<svg viewBox="([^"]+)" width="[^"]*" height="[^"]*"[^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="$1">`);
function questionSVG(q: Question): string {
  let body = "", W = 0, y = 10;
  if (q.type === "texture") { body += textureSVG(q, 300).replace(/^<svg viewBox="0 0 300 300" width="300" height="300"/, '<svg x="10" y="10" width="300" height="300" viewBox="0 0 300 300"'); W = 320; y = 320; }
  else if (q.type === "picture") { const p = pictureSVG(q, 300).replace(/^<svg([^>]*?)width="300" height="300"/, '<svg$1x="10" y="10" width="300" height="300"'); body += p; W = 320; y = 320; }
  else if (q.type === "odd") { body += `<text x="10" y="30" font-family="Arial" font-size="18" fill="#111">${instructions(q)}</text>`; y = 44; }
  else {
    const g = q.cells!, rows = g.length, cols = g[0]!.length, cs = 100;
    const [gr, gc] = q.gap ?? [rows - 1, cols - 1];
    g.forEach((row, r) => row.forEach((c, k) => {
      const x = 10 + k * cs, yy = 10 + r * cs;
      body += `<rect x="${x}" y="${yy}" width="${cs}" height="${cs}" fill="#fff" stroke="#9aa9a7" stroke-width="2"/>`;
      body += r === gr && k === gc ? `<text x="${x + cs / 2}" y="${yy + cs / 2 + 14}" text-anchor="middle" font-family="Arial" font-size="40" fill="#c87a1e">?</text>` : nest(cellSVG(c, cs), x, yy, cs);
    }));
    W = 20 + cols * cs; y = 20 + rows * cs;
  }
  const os = 96, gapX = 12;
  q.options.forEach((o, k) => {
    const x = 10 + k * (os + gapX);
    body += `<rect x="${x}" y="${y + 6}" width="${os}" height="${os}" rx="8" fill="#fff" stroke="#24403d" stroke-width="2"/>`;
    body += nest(q.type === "picture" ? patchSVG(q, o, os - 12) : q.type === "texture" ? texturePatchSVG(o, os - 12) : cellSVG(o, os - 12), x + 6, y + 12, os - 12);
    body += `<text x="${x + 6}" y="${y + 22}" font-family="Arial" font-weight="700" font-size="13" fill="#24403d">${L[k]}</text>`;
  });
  W = Math.max(W, 20 + q.options.length * (os + gapX));
  const H = y + os + 20;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fbfaf6"/>${body}</svg>\n`;
}

/* ---------- a question in the bank's JSON shape ---------- */
type Pool = "guided_practice" | "independent_practice" | "module_checkpoint" | "retry_review" | "full_mock";
const txt = (text: string) => [{ type: "text", text }];
function toJSON(q: Question, key: string, family: string, pool: Pool, svg: string) {
  const asset_key = key + "-puzzle";
  return {
    schema_version: "1.0.0", revision: 1, stable_key: key, bank_key: BANK, curriculum_version: CURRICULUM, audience_band: "secondary_school",
    family, outcome_code: FAMILY_CODE[family], title: GAT_FAMILIES.find((f) => f.id === family)!.name + " " + key.split("-").pop(),
    difficulty: bucket(q.difficulty), difficulty_raw: q.difficulty, question_type: q.kind, exposure_pool: pool, feedback_timing: pool === "full_mock" ? "after_form" : "after_item",
    status: "draft", ...(q.block ? { mock_part: q.block } : {}), instructions: instructions(q), total_marks: 1,
    generation: { generator: "gatgen", generator_version: GATGEN_VERSION, generator_sha256: GEN_SHA, kind: q.kind, seed: q.seed, settings: { colour: q.colour, options: q.options.length } },
    puzzle: { type: q.type, cells: q.cells, gap: q.gap ?? null, picture: q.picture ?? null, texture: q.texture ?? null, rules: q.rules },
    assets: [{ asset_key, kind: "image", format: "svg", path: `assets/${key}.svg`, alt_text: altText(q), generation_spec: { generator_version: GATGEN_VERSION, kind: q.kind, seed: q.seed, settings: { colour: q.colour, options: q.options.length } }, sha256: sha(svg) }],
    parts: [{
      position: 1, prompt: [{ type: "asset_ref", asset_key }, ...txt(instructions(q))], marks: 1, primary_outcome: FAMILY_CODE[family], secondary_outcomes: [],
      response: {
        type: "single_choice",
        options: q.options.map((o, k) => ({ key: L[k], text: optionText(q, o), cell: o })),
        correct_key: q.answer,
        choice_rationales: Object.fromEntries(q.options.map((_, k) => [L[k], k === q.answerIndex ? q.explanation : q.feedback[k]])),
      },
      hints: q.hints.map((h, i) => ({ stage: i + 1, content: txt(h) })),
      solution: q.solution.map((s, i) => ({ position: i + 1, content: txt(s), mark_type: i === q.solution.length - 1 ? "A" : null, mark_value: i === q.solution.length - 1 ? 1 : 0 })),
    }],
    provenance: { authoring_method: "original_generated", style_references: [], created_at: CREATED, authored_by: "gatgen " + GATGEN_VERSION, reviewed_at: null, reviewed_by: null, review_notes: null },
  };
}

/* ---------- house checks (beyond check()) ---------- */
function houseIssues(j: ReturnType<typeof toJSON>, q: Question): string[] {
  const out = check(q).map((x) => "check: " + x);
  const part = j.parts[0]!, keys = part.response.options.map((o) => o.key);
  if (part.hints.length !== 2) out.push("needs exactly 2 hints");
  part.hints.forEach((h) => { const t = h.content[0]!.text; if (/choice [A-H]\b/.test(t)) out.push("hint names a choice"); if (t.includes(part.response.options[q.answerIndex]!.text) && q.type !== "number") out.push("hint describes the answer"); });
  if (q.type === "number" && part.hints.some((h) => new RegExp(`\\b${q.answerCell.num}\\b`).test(h.content[0]!.text))) out.push("hint states the answer");
  if (new Set(keys).size !== keys.length) out.push("duplicate keys");
  if (keys.some((k) => !part.response.choice_rationales[k]?.trim())) out.push("blank rationale");
  if (new Set(part.response.options.map((o) => o.text)).size !== keys.length) out.push("two options have the same words");
  if (/—/.test(JSON.stringify(j))) out.push("em dash in text");
  return out;
}

/* ---------- build ---------- */
/* a puzzle's identity: the grid and the answer (the same grid with other wrong choices counts as a repeat) */
const sigQ = (q: Question) => JSON.stringify([q.kind, q.cells, q.picture, q.texture, q.answerCell, q.type === "odd" ? q.options.map((o) => JSON.stringify(o)).sort() : null]);
/* types with few different puzzles: complete the picture has only 12 (2 x 3 patterns x 2 line styles), the moving square 72.
 * The bank keeps fewer of these so the mocks still get unseen ones; mocks may repeat a picture puzzle (flagged). */
const TARGET: Record<string, number> = { motion: 48 };
const MOCK_MAY_REPEAT: Kind[] = ["picture"];
const seen = new Set<string>();
const report = { generated: 0, failed_checks: 0, duplicates: 0, kept: 0, by_family: {} as Record<string, { generated: number; kept: number; rejected: number }>, difficulty: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>, answer_letters: {} as Record<string, number>, mock_repeats: 0, mock_swaps: 0 };
const allQuestions: { key: string; family: string; json: ReturnType<typeof toJSON>; batch: string; issues: string[] }[] = [];
const poolsOut: Record<string, unknown> = {};
const shortfalls: Record<string, number> = {};

GAT_FAMILIES.forEach((f, fi) => {
  const fr = { generated: 0, kept: 0, rejected: 0 };
  const cands: Question[] = [];
  const want = 2 * (TARGET[f.id] ?? PER_FAMILY), local = new Set<string>();
  for (let i = 0; i < 1500 && cands.length < want; i++) {
    const kind = f.kinds[i % f.kinds.length]!, seed = 100000 * (fi + 1) + i * 7 + 1;
    const colour = COLOUR_KINDS.includes(kind) && i % 6 === 5;
    let q = make(kind, seed, { colour, options: FIVE ? 5 : 6 });
    if (!q && colour) q = make(kind, seed, { options: FIVE ? 5 : 6 });
    fr.generated++; report.generated++;
    if (!q || check(q).length) { fr.rejected++; report.failed_checks++; continue; }
    const s = sigQ(q);
    if (seen.has(s) || local.has(s)) { fr.rejected++; report.duplicates++; continue; }
    local.add(s); cands.push(q);
  }
  // keep a spread of rule types: round robin over the rule recipe, easy to hard inside each
  const groups = new Map<string, Question[]>();
  cands.forEach((q) => { const k = q.kind + ":" + q.rules.map((r) => r.attr + "." + r.kind).join("+") + (q.colour ? ":c" : ""); groups.set(k, [...(groups.get(k) ?? []), q]); });
  const lists = [...groups.values()], picked: Question[] = [];
  const target = TARGET[f.id] ?? PER_FAMILY;
  for (let round = 0; picked.length < target && lists.some((l) => l.length > round); round++) lists.forEach((l) => { if (picked.length < target && l[round]) picked.push(l[round]!); });
  picked.forEach((q) => seen.add(sigQ(q)));
  if (picked.length < target) shortfalls[f.id] = picked.length; // the type has fewer different puzzles than the target
  // pools: 24 drill (2 lessons of 12), 16 rule check (2 parallel forms of 8), 64 reserve (Today's 5 and retries)
  const byDiff = picked.slice().sort((a, b) => a.difficulty - b.difficulty || a.seed - b.seed);
  const drill: Question[] = [], checkA: Question[] = [], checkB: Question[] = [], reserve: Question[] = [];
  byDiff.forEach((q, i) => { const m = i % 13; if (m < 3) drill.push(q); else if (m < 5 && checkA.length < 8 && checkB.length < 8) (m === 3 ? checkA : checkB).push(q); else reserve.push(q); });
  while (drill.length < 24 && reserve.length) drill.push(reserve.shift()!);
  while (checkA.length < 8 && reserve.length) checkA.push(reserve.shift()!);
  while (checkB.length < 8 && reserve.length) checkB.push(reserve.shift()!);
  while (drill.length > 24) reserve.push(drill.pop()!);
  const code = f.id;
  let n = 0;
  const keyOf = new Map<Question, string>();
  const order: [Question, Pool][] = [...drill.map((q, i) => [q, i % 12 < 4 ? "guided_practice" : "independent_practice"] as [Question, Pool]), ...checkA.map((q) => [q, "module_checkpoint"] as [Question, Pool]), ...checkB.map((q) => [q, "module_checkpoint"] as [Question, Pool]), ...reserve.map((q) => [q, "retry_review"] as [Question, Pool])];
  order.forEach(([q, pool]) => {
    const key = `${code}-${String(++n).padStart(3, "0")}`;
    keyOf.set(q, key);
    const svg = questionSVG(q), json = toJSON(q, key, f.id, pool, svg);
    const batch = `${BANK.replace(/-v1$/, "")}-${code}-b${String(Math.ceil(n / BATCH)).padStart(3, "0")}`;
    allQuestions.push({ key, family: f.id, json, batch, issues: houseIssues(json, q) });
    w(`g3_gat/v1/questions/${key}.json`, json);
    w(`g3_gat/v1/assets/${key}.svg`, svg);
    report.difficulty[json.difficulty]!++; report.answer_letters[q.answer] = (report.answer_letters[q.answer] ?? 0) + 1;
  });
  fr.kept = order.length; report.kept += order.length; report.by_family[f.id] = fr;
  const item = (q: Question, i: number, stage: string) => ({ position: i + 1, question_key: keyOf.get(q)!, stage, weight: 1 });
  poolsOut[f.id] = {
    schema_version: "1.0.0", course_key: "g3-gat", unit_key: "g3-gat-" + f.id, bank_key: BANK,
    pools: [
      { stable_key: `${code}-drill-01`, type: "lesson_practice", lesson_key: `${code}-lesson-01`, expected_question_count: 12, items: drill.slice(0, 12).map((q, i) => item(q, i, i < 4 ? "guided" : "independent")) },
      { stable_key: `${code}-drill-02`, type: "lesson_practice", lesson_key: `${code}-lesson-01`, expected_question_count: 12, items: drill.slice(12).map((q, i) => item(q, i, i < 4 ? "guided" : "independent")) },
      { stable_key: `${code}-rule-check-a`, type: "unit_checkpoint", lesson_key: null, expected_question_count: 8, items: checkA.map((q, i) => item(q, i, "checkpoint")) },
      { stable_key: `${code}-rule-check-b`, type: "unit_checkpoint", lesson_key: null, expected_question_count: 8, items: checkB.map((q, i) => item(q, i, "checkpoint")) },
      { stable_key: `${code}-reserve`, type: "adaptive_reserve", lesson_key: null, expected_question_count: reserve.length, items: reserve.map((q, i) => item(q, i, "adaptive")) },
    ],
  };
  w(`courses/g3_gat/v1/question_pools/${f.id}.json`, poolsOut[f.id]);
});

/* ---------- five 2024+ mock forms (60 questions, 5 parts of 12) ---------- */
const forms: unknown[] = [];
let formSeed = 9001;
for (let fno = 1; fno <= 5; fno++) {
  let qs: Question[] = [];
  // start from the 2024+ blueprint, then swap any puzzle already used (bank or earlier form) for a fresh one of the same kind and settings
  qs = mock(formSeed++, "2024", FIVE ? { options: 5 } : undefined);
  const inForm = new Set<string>();
  qs = qs.map((q) => {
    let cur: Question | null = q, t = 0;
    const bad = (x: Question) => { const s = sigQ(x); return check(x).length > 0 || inForm.has(s) || (!MOCK_MAY_REPEAT.includes(x.kind) && seen.has(s)); };
    while (!cur || bad(cur)) { if (++t > 400) throw new Error("no fresh " + q.kind + " for form " + fno); cur = make(q.kind, 7000000 + fno * 100000 + t * 131 + q.seed % 1000, { colour: q.colour, options: q.options.length }); }
    if (cur !== q) report.mock_swaps++;
    cur.block = q.block; inForm.add(sigQ(cur));
    return cur;
  });
  qs.forEach((q) => { if (seen.has(sigQ(q))) report.mock_repeats++; seen.add(sigQ(q)); });
  const items = qs.map((q, i) => {
    const key = `mock-f${fno}-${String(i + 1).padStart(3, "0")}`, svg = questionSVG(q), json = toJSON(q, key, GAT_FAMILIES.find((f) => f.kinds.includes(q.kind))!.id, "full_mock", svg);
    allQuestions.push({ key, family: "mock", json, batch: `g3-gat-mock-f${fno}`, issues: houseIssues(json, q) });
    w(`g3_gat/v1/questions/${key}.json`, json); w(`g3_gat/v1/assets/${key}.svg`, svg);
    report.difficulty[json.difficulty]!++; report.answer_letters[q.answer] = (report.answer_letters[q.answer] ?? 0) + 1; report.kept++;
    return { position: i + 1, question_key: key, part: q.block, choices: q.options.length };
  });
  const form = { schema_version: "1.0.0", form_key: `g3-gat-mock-2024-f${fno}`, bank_key: BANK, form_type: "mock", format: "2024+", minutes: 60, question_count: 60, parts: ["A", "B", "C", "D", "E"].map((p) => ({ part: p, questions: 12 })), choices_policy: "6 in parts A and B, 8 in parts C to E where the puzzle type allows", tutoring_enabled: false, feedback_timing: "after_form", status: "draft", generation: { generator_version: GATGEN_VERSION, mode: "2024", seed: formSeed - 1 }, items };
  forms.push(form);
  w(`g3_gat/v1/forms/g3-gat-mock-2024-f${fno}.json`, form);
}

/* ---------- batches, review packets, blueprint ---------- */
const batches = new Map<string, typeof allQuestions>();
allQuestions.forEach((x) => batches.set(x.batch, [...(batches.get(x.batch) ?? []), x]));
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
let totalIssues = 0;
batches.forEach((items, id) => {
  const alloc = new Map<string, number>();
  items.forEach((x) => { const k = x.json.outcome_code + "|" + x.json.difficulty; alloc.set(k, (alloc.get(k) ?? 0) + 1); });
  const manifest = {
    schema_version: "1.0.0", batch_id: id, bank_key: BANK, status: "ready_for_review", created_at: CREATED,
    generator: { provider: "nextscholar", model: "gatgen (rule-based, no AI model)", generator_version: GATGEN_VERSION, prompt_version: null },
    source_references: [{ path: "living-islands-next/" + GEN_PATH, sha256: GEN_SHA, role: "generator" }],
    allocation: [...alloc].map(([k, count]) => { const [outcome_code, d] = k.split("|"); return { outcome_code, difficulty: Number(d), count }; }),
    question_keys: items.map((x) => x.key),
  };
  w(`g3_gat/v1/batches/${id}.json`, manifest);
  const dir = `g3_gat/v1/review_packets/${id}`;
  const issues = items.flatMap((x) => x.issues.map((m) => ({ question_key: x.key, severity: "error", message: m })));
  totalIssues += issues.length;
  w(`${dir}/manifest.json`, manifest);
  w(`${dir}/questions.json`, items.map((x) => x.json));
  w(`${dir}/validation.json`, { valid: issues.length === 0, batch_id: id, status: "ready_for_review", expected_question_count: items.length, question_count: items.length, error_count: issues.length, warning_count: 0, issues });
  w(`${dir}/review.csv`, "question_key,title,outcome,difficulty,marks,correct_key,gat_decision,editorial_decision,reviewer_notes\n" + items.map((x) => [x.key, `"${x.json.title}"`, x.json.outcome_code, x.json.difficulty, 1, x.json.parts[0]!.response.correct_key, "pending", "pending", ""].join(",")).join("\n") + "\n");
  w(`${dir}/review.md`, `# Review packet ${id}\n\n${items.length} questions, generated by gatgen ${GATGEN_VERSION}. For each one: check the puzzle has exactly one answer a student could defend, the hints don't give it away, and the words read well. Open index.html to see the pictures.\n\n` + items.map((x) => `## ${x.key}: ${x.json.title}\n\n- Outcome: ${x.json.outcome_code}\n- Difficulty: ${x.json.difficulty} (raw ${x.json.difficulty_raw})\n- Answer: ${x.json.parts[0]!.response.correct_key}\n- Hint 1: ${x.json.parts[0]!.hints[0]!.content[0]!.text}\n- Hint 2: ${x.json.parts[0]!.hints[1]!.content[0]!.text}\n- GAT decision: pending\n- Editorial decision: pending\n- Reviewer notes:\n`).join("\n"));
  const card = (x: (typeof items)[number]) => {
    const p = x.json.parts[0]!, svg = readFileSync(join(OUT, "g3_gat/v1", x.json.assets[0]!.path), "utf8");
    return `<article><h2>${x.key} <small>${esc(x.json.title)} · difficulty ${x.json.difficulty} · answer ${p.response.correct_key}${x.issues.length ? ' · <b class="bad">' + x.issues.length + " issue(s)</b>" : ""}</small></h2><div class="pic">${svg}</div><p class="ins">${esc(x.json.instructions)}</p>
<details><summary>Hints, solution and why-not lines</summary><ol class="h">${p.hints.map((h) => `<li>${esc(h.content[0]!.text)}</li>`).join("")}</ol><p><b>Solution:</b> ${p.solution.map((s) => esc(s.content[0]!.text)).join(" ")}</p><ul>${p.response.options.map((o) => `<li${o.key === p.response.correct_key ? ' class="ok"' : ""}><b>${o.key}</b> ${esc(o.text)}: ${esc(p.response.choice_rationales[o.key]!)}</li>`).join("")}</ul>${x.issues.map((m) => `<p class="bad">${esc(m)}</p>`).join("")}</details></article>`;
  };
  w(`${dir}/index.html`, `<!doctype html><meta charset="utf-8"><title>${id}</title><style>body{font:15px/1.5 Arial,sans-serif;background:#f3f1ea;color:#1d2b29;margin:0;padding:24px}article{background:#fff;border-radius:12px;padding:16px 20px;margin:0 auto 18px;max-width:980px}h2{font-size:17px;margin:0 0 8px}small{font-weight:400;color:#5b6b69}.pic svg{max-width:100%;height:auto}.ok{color:#0b7a55}.bad{color:#b3261e}.ins{font-weight:700}</style><h1>${id}</h1><p>${items.length} questions · gatgen ${GATGEN_VERSION} · decisions go in review.csv</p>${items.map(card).join("\n")}`);
});

const diffDist: Record<string, number> = {};
allQuestions.filter((x) => x.family !== "mock").forEach((x) => { diffDist[x.json.difficulty] = (diffDist[x.json.difficulty] ?? 0) + 1; });
w("g3_gat/v1/blueprint.json", {
  schema_version: "1.0.0", bank_key: BANK, bank_id: "00000000-0000-4000-8000-" + sha(BANK).slice(0, 12), bank_role: "learning", curriculum_version: CURRICULUM, audience_band: "secondary_school", course: "g3-gat",
  status: "draft", question_count: allQuestions.length - 300, mock_form_count: 5, mock_question_count: 300,
  topics: GAT_FAMILIES.map((f) => ({ code: FAMILY_CODE[f.id], family: f.id, title: f.name, kinds: f.kinds, question_count: report.by_family[f.id]!.kept, target: PER_FAMILY })),
  difficulty_distribution: diffDist,
  difficulty_note: "Difficulty comes from the puzzle type and its rules (gatgen difficulty 0 to 10, bucketed 1 to 5), so each family sits in its own band; the maths 20/30/30/15/5 mix holds across the course, not inside one family.",
  defaults: {
    question_type: "single_choice_puzzle", choices: { practice: 6, mock_parts_a_b: 6, mock_parts_c_e: 8 }, hints_per_part: 2,
    hint_policy: { stage_1: "what to look at first (the feature or the first decision)", stage_2: "the next step (one rule, or the setup), never the answer", automatic_mark_penalty: false },
    marking_policy: { marks_per_question: 1, record_hint_usage_separately: true, hints_in_mocks: false },
    regeneration: "Every question can be rebuilt from generation.generator_version + kind + seed + settings; the stored puzzle JSON is the source of truth if the generator changes.",
  },
  pools_per_family: { lesson_practice: "2 x 12 (drill)", unit_checkpoint: "2 parallel forms x 8 (rule check)", adaptive_reserve: "the rest, 64 at full size (Today's 5 and retries)" },
});
cpSync(join(__dirname, "static"), OUT, { recursive: true }); // README, schema, house rules
const finalReport = { ...report, shortfalls, review_issues: totalIssues, batches: batches.size, generator_version: GATGEN_VERSION, generator_sha256: GEN_SHA };
w("generation-report.json", finalReport);
console.log(JSON.stringify(finalReport, null, 1));
