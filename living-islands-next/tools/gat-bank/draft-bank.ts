/* Writes DRAFT GAT questions in content contract v2 (question_bank/src/question_bank/gat_bank.py): a catalogue with types, timed sets and
 * practice sets, one JSON file per question, and one SVG per picture. A config says which types to include and how many of each.
 * Nothing it writes is approved, and nothing here may set another status than "draft". Run it with draft-bank.mjs; see DRAFT_BANK.md. */
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { GAT_FAMILIES, GATGEN_VERSION, INS_NAMES, OV_NAMES, SHADE, cellSVG, check, describeCell, familyById, make, makeRng, patchSVG, pictureSVG, texturePatchSVG, textureSVG, type Cell, type Kind, type Question } from "../../../apps/web/src/living-islands/lib/gatgen";

interface TypeConfig { type: string; test?: number; practice?: number; kinds?: Kind[]; choices?: 5 | 6 | 8; colour?: boolean }
interface Config { name: string; choices: 5 | 6 | 8; colour: boolean; first_seed: number; test?: { sets: number; questions: number; minutes: number }; types: TypeConfig[] }

const TRIES = 1500; // seeds tried for each type; a type that still falls short has too few different puzzles
const LETTERS = "ABCDEFGH";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const fail = (lines: string[]): never => { console.error(lines.join("\n")); process.exit(1); };
const bucket = (d: number) => (d <= 1.5 ? 1 : d <= 3 ? 2 : d <= 5 ? 3 : d <= 6.5 ? 4 : 5);

/* ---------- when are two puzzles the same? ---------- */

/** The same grid with the same answer, whatever the wrong choices are. */
const exactKey = (q: Question) => JSON.stringify([q.kind, q.cells, q.picture, q.texture, q.answerCell, q.type === "odd" ? q.options.map((o) => JSON.stringify(o)).sort() : null]);

/* line pieces: 0-3 spokes up, right, down, left; 4-7 diagonals from up-right clockwise; 8-11 frame top, right, bottom, left */
const turned = (i: number) => i - (i % 4) + ((i + 1) % 4);
const flipped = (i: number) => (i >= 4 && i < 8 ? 11 - i : i % 2 ? i - (i % 4) + (4 - (i % 4)) : i);
const mapSegs = (mask: number, f: (i: number) => number) => { let out = 0; for (let i = 0; i < 12; i++) if ((mask >> i) & 1) out |= 1 << f(i); return out; };

/** Also the same to a learner: other shapes or colours with the same changes, a number row that only starts elsewhere, or a line puzzle that is turned or
 *  mirrored as a whole. */
function nearKeys(q: Question): string[] {
  const grid = q.cells;
  /* join, keep, cancel and the other line rules must not share their given pictures: only the rule would differ */
  return grid && grid.length === 3 && grid[0]![0]!.segs !== undefined ? [nearKey(q), "given:" + lineKey(grid.flatMap((row) => row.slice(0, 2)))] : [nearKey(q)];
}

/** Line pictures, the same when all of them are turned or mirrored together. */
function lineKey(cells: Cell[]): string {
  const views: string[] = [];
  let now = cells.map((c) => c.segs ?? 0);
  for (let turn = 0; turn < 4; turn++) { views.push(now.join(), now.map((m) => mapSegs(m, flipped)).join()); now = now.map((m) => mapSegs(m, turned)); }
  return views.sort()[0]!;
}

/** Right, but too easy to copy: the bottom row repeats a row above it, or a row shows one line picture three times. */
function givesItselfAway(q: Question): boolean {
  const grid = q.cells;
  if (!grid || grid.length !== 3) return false;
  const start = (r: number) => JSON.stringify(grid[r]!.slice(0, 2));
  if (q.type === "instruct" && (start(2) === start(0) || start(2) === start(1))) return true;
  return grid[0]![0]!.segs !== undefined && [0, 1].some((r) => new Set(grid[r]!.map((c) => c.segs)).size === 1);
}

/** Two large shapes side by side run over the edge of their box. */
const cutOff = (q: Question) => [...(q.cells ?? []).flat(), ...q.options].some((c) => c.count === 2 && c.size === 2);

const SPOKES = 0xff, FRAME = 0xf00, LEFT = (1 << 3) | (1 << 6) | (1 << 7) | (1 << 11), RIGHT = (1 << 1) | (1 << 4) | (1 << 5) | (1 << 9);
const LINE_RULES: ((a: number, b: number) => number)[] = [(a, b) => a | b, (a, b) => a & b, (a, b) => a ^ b, (a) => a, (_, b) => b, (a, b) => a & ~b, (a, b) => b & ~a, (a, b) => (a & LEFT) | (b & RIGHT), (a, b) => (b & LEFT) | (a & RIGHT)];
/** A learner may use one rule for the middle and another for the frame, as "Two line rules" asks. No wrong choice may fit the rows that way. */
function wrongLineChoiceFits(q: Question): boolean {
  if (q.cells?.length !== 3 || q.answerCell.segs === undefined) return false;
  const rows = q.cells.map((row) => row.map((c) => c.segs!));
  return LINE_RULES.some((middle) => LINE_RULES.some((frame) => {
    const third = (r: number) => (middle(rows[r]![0]!, rows[r]![1]!) & SPOKES) | (frame(rows[r]![0]!, rows[r]![1]!) & FRAME);
    return third(0) === rows[0]![2] && third(1) === rows[1]![2] && q.options.some((o, i) => i !== q.answerIndex && o.segs === third(2));
  }));
}

function nearKey(q: Question): string {
  const cells = (q.cells ?? q.texture?.cells ?? []).flat();
  if (q.type === "number") { const n = cells.map((c) => c.num!); return JSON.stringify(["number", n.slice(1).map((x, i) => x - n[i]!)]); }
  if (cells.some((c) => c.segs !== undefined)) {
    return q.kind + ":" + lineKey([...cells, q.answerCell]);
  }
  const names = new Map<number, number>(); // shapes in the order they appear; an arrow stays an arrow
  const plain = (c: Cell): unknown => c.patch ? c.patch.map(plain) : c.shape === undefined || c.shape < 0 ? { ...c, pal: undefined } : { ...c, pal: undefined, shape: names.get(c.shape) ?? (names.set(c.shape, names.size), names.size - 1) };
  const options = q.type === "odd" ? [q.answerCell, ...q.options.filter((_, i) => i !== q.answerIndex)] : [];
  return JSON.stringify([q.kind, cells.map(plain), plain(q.answerCell), q.picture, q.texture?.hole, options.map(plain).map((o) => JSON.stringify(o)).sort()]);
}

/* ---------- words ---------- */

function cellText(c: Cell, colour: boolean): string {
  if (c.num !== undefined) return String(c.num);
  if (c.ins !== undefined) return INS_NAMES[c.ins]!;
  if (c.ov) return OV_NAMES[c.ov[0]] + (c.ov[1] >= 0 ? " and " + OV_NAMES[c.ov[1]] : "") + ", " + (c.ov[1] >= 0 ? SHADE[c.ov[2]] : c.ov[2] ? "shaded" : "not shaded");
  if (c.patch) { const [a, b, d, e] = c.patch.map((x) => describeCell(x, colour)); return `top: ${a}, then ${b}; bottom: ${d}, then ${e}`; }
  if (c.segs !== undefined) {
    const part = (from: number, names: string[]) => names.filter((_, i) => (c.segs! >> (from + i)) & 1).join(", ");
    const lines = [["lines from the middle going ", part(0, ["up", "right", "down", "left"])], ["slanted lines going ", part(4, ["up-right", "down-right", "down-left", "up-left"])], ["edges at the ", part(8, ["top", "right", "bottom", "left"])]] as const;
    return lines.filter(([, names]) => names).map(([lead, names]) => lead + names).join("; ") || "only the middle dot";
  }
  if (c.dot !== undefined) return "a small square in the " + ["top", "middle", "bottom"][Math.floor(c.dot / 3)] + " row, " + ["left", "middle", "right"][c.dot % 3] + " column";
  if (c.v !== undefined) return "thick lines " + (c.v === 1 ? "bulge out" : "pinch in") + ", thin lines " + (c.h === 1 ? "bulge out" : c.h === 0 ? "pinch in" : "stay straight");
  return describeCell(c, colour);
}

/** Everything a learner can see, and never the hidden picture. */
function altText(q: Question): string {
  if (q.picture) {
    const bend = (s: number) => (s === 1 ? "the thick lines bulge out and the thin lines pinch in" : "the thick lines pinch in and the thin lines bulge out"), S = q.picture.S;
    return `Thick lines going up and down cross thin lines going left to right in four places. At the top left, ${bend(S[0]![0]!)}. At the top right, ${bend(S[0]![1]!)}. At the bottom left, ${bend(S[1]![0]!)}. The bottom right is missing.`;
  }
  const grid = q.texture ? q.texture.cells : q.cells!, cols = grid[0]!.length;
  const hidden = (r: number, k: number) => q.texture ? r >= q.texture.hole[0] && r < q.texture.hole[0] + 2 && k >= q.texture.hole[1] && k < q.texture.hole[1] + 2 : r === (q.gap?.[0] ?? grid.length - 1) && k === (q.gap?.[1] ?? cols - 1);
  const row = (cells: Cell[], r: number) => cells.map((c, k) => (hidden(r, k) ? "a gap" : cellText(c, q.colour))).join(" | ");
  if (grid.length === 1) return `A row of ${cols} pictures, left to right: ${row(grid[0]!, 0)}.`;
  return `A grid with ${grid.length} rows of ${cols} pictures. ` + grid.map((cells, r) => `Row ${r + 1}: ${row(cells, r)}.`).join(" ");
}

function prompt(q: Question): string {
  if (q.type === "number") return `Which number comes next? ${q.cells![0]!.slice(0, -1).map((c) => c.num).join(", ")}, ?`;
  if (q.type === "odd") return "Which picture is the odd one out?";
  if (q.type === "texture" || q.type === "picture") return "Which piece completes the picture?";
  if (q.type === "series") return q.gap ? "Which picture goes in the gap?" : "Which picture comes next?";
  if (q.type === "2x2") return "The top pictures go together. Which picture completes the bottom pair the same way?";
  return "Which picture fills the gap?";
}

/** The worked solution, with the generator's letter for the right choice replaced by its place in this question. */
function explanation(q: Question, letter: string): string {
  return q.solution.filter((line) => !/^That is choice [A-H]\.$/.test(line)).map((line) => line.replace(/\s*That is choice [A-H]\.$/, "").replace(/\b([Cc]hoice) [A-H]\b/g, `$1 ${letter}`).replace(/^So [A-H] is\b/, `So ${letter} is`).replace(/\bone shapes\b/g, "one shape")).join("\n");
}

/* ---------- pictures ---------- */

const root = (svg: string) => svg.replace(/^<svg /, '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ aria-hidden="true"/g, "") + "\n";
const nest = (svg: string, x: number, y: number, size: number) => svg.replace(/^<svg viewBox="([^"]+)" width="[^"]*" height="[^"]*"[^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="$1">`);
function puzzleSVG(q: Question): string | null {
  if (q.type === "number" || q.type === "odd") return null;
  if (q.texture) return root(textureSVG(q, 300));
  if (q.picture) return root(pictureSVG(q, 300));
  const g = q.cells!, rows = g.length, cols = g[0]!.length, cs = 100, [gr, gc] = q.gap ?? [rows - 1, cols - 1];
  const body = g.flatMap((row, r) => row.map((c, k) => {
    const x = 2 + k * cs, y = 2 + r * cs;
    return `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" fill="#fff" stroke="#9aa9a7" stroke-width="2"/>` + (r === gr && k === gc ? `<text x="${x + 50}" y="${y + 64}" text-anchor="middle" font-family="Arial" font-size="40" fill="#c87a1e">?</text>` : nest(cellSVG(c, cs), x, y, cs));
  })).join("");
  return root(`<svg viewBox="0 0 ${cols * cs + 4} ${rows * cs + 4}" width="${cols * cs + 4}" height="${rows * cs + 4}">${body}</svg>`);
}
const choiceSVG = (q: Question, o: Cell) => root(q.picture ? patchSVG(q, o, 100) : o.patch ? texturePatchSVG(o, 100) : cellSVG(o, 100));

/* ---------- pick the questions ---------- */

const [configPath, outDir, existingDir] = process.argv.slice(2);
if (!configPath || !outDir) fail(["Usage: node tools/gat-bank/draft-bank.mjs <config.json> <outDir> [existingBankDir]"]);
const config = JSON.parse(readFileSync(configPath!, "utf8")) as Config, bankDir = join(outDir!, "bank");
if (existsSync(bankDir)) fail([`${bankDir} already exists. Choose a new folder.`]);
const problems: string[] = [];
if (!/^[a-z0-9]+$/.test(config.name ?? "")) problems.push('"name" must be lower-case letters and digits: it becomes part of every key.');
for (const t of config.types) {
  if (!GAT_FAMILIES.some((f) => f.id === t.type)) problems.push(`Unknown type "${t.type}". Types: ${GAT_FAMILIES.map((f) => f.id).join(", ")}.`);
  else if (t.kinds?.some((k) => !familyById(t.type).kinds.includes(k))) problems.push(`"${t.type}" has only these kinds: ${familyById(t.type).kinds.join(", ")}.`);
}
if (new Set(config.types.map((t) => t.type)).size !== config.types.length) problems.push("List each type once.");
const slots = config.test ? config.test.sets * config.test.questions : 0, asked = config.types.reduce((n, t) => n + (t.test ?? 0), 0);
if (slots !== asked) problems.push(`The test sets need ${slots} questions, but the types add up to ${asked}.`);
if (problems.length) fail(problems);

/* questions already in the bank are rebuilt from their recipe, so a new batch never repeats them */
const exact = new Set<string>(), near = new Set<string>();
const old = existingDir ? JSON.parse(readFileSync(join(existingDir, "catalogue.json"), "utf8")) : { types: [], sets: [] };
if (existingDir) for (const file of readdirSync(join(existingDir, "questions"))) {
  const g = JSON.parse(readFileSync(join(existingDir, "questions", file), "utf8")).provenance.generator;
  if (!g || g.name !== "gatgen") continue;
  if (g.version !== GATGEN_VERSION) fail([`${file} was made by gatgen ${g.version}, so ${GATGEN_VERSION} cannot check it for repeats.`]);
  const q = make(g.kind, g.seed, { colour: g.settings.colour, options: g.settings.choices });
  if (q) { exact.add(exactKey(q)); nearKeys(q).forEach((k) => near.add(k)); }
}

/** Neighbouring seeds start the generator almost alike and give the same rule again and again, so the seeds are spread out. */
const seedAt = (i: number) => parseInt(sha(`gat-draft:${config.first_seed + i}`).slice(0, 7), 16);

const recipe = (q: Question) => q.kind + ":" + q.rules.map((r) => r.attr + "." + r.kind).join("+");
interface Pick { q: Question; type: string }
const report: Record<string, unknown>[] = [], test: Pick[] = [], practice: Pick[] = [];
for (const t of config.types) {
  const family = familyById(t.type), kinds = t.kinds ?? family.kinds, choices = t.choices ?? config.choices, colour = t.colour ?? config.colour;
  const need = (t.test ?? 0) + (t.practice ?? 0), found: Question[] = [], mine = new Set<string>(), mineNear = new Set<string>();
  const n = { refused: 0, repeats: 0, near: 0 };
  for (let i = 0; i < TRIES; i++) {
    const q = make(kinds[i % kinds.length]!, seedAt(i), { colour, options: choices });
    const words = q ? q.options.map((o) => cellText(o, q.colour)) : [];
    if (!q || check(q).length || cutOff(q) || givesItselfAway(q) || wrongLineChoiceFits(q) || q.options.length !== choices || new Set(words).size !== words.length || (q.type === "number" && q.cells![0]!.slice(0, -1).some((c) => c.num === q.answerCell.num))) { n.refused++; continue; }
    const e = exactKey(q);
    if (exact.has(e) || mine.has(e)) { n.repeats++; continue; }
    mine.add(e);
    if (nearKeys(q).some((k) => near.has(k) || mineNear.has(k))) { n.near++; continue; }
    nearKeys(q).forEach((k) => mineNear.add(k)); found.push(q);
  }
  /* a spread of rules: take turns between the different recipes */
  const groups = new Map<string, Question[]>();
  for (const q of found) { const k = recipe(q); groups.set(k, [...(groups.get(k) ?? []), q]); }
  const picked: Question[] = [];
  for (let round = 0; picked.length < need && round < found.length; round++) for (const g of groups.values()) if (g[round] && picked.length < need) picked.push(g[round]!);
  /* only the questions used block later types, so one type's leftovers do not */
  picked.forEach((q) => { exact.add(exactKey(q)); nearKeys(q).forEach((k) => near.add(k)); });
  const levels = picked.map((q) => bucket(q.difficulty));
  report.push({ type: t.type, name: family.name, asked: need, different_puzzles: found.length, rules: groups.size, refused: n.refused, repeats: n.repeats, near_repeats: n.near, difficulty: [...new Set(levels)].sort().join(",") });
  if (picked.length < need) problems.push(`"${family.name}" (${t.type}): asked for ${need}, but only ${found.length} different puzzles exist with these settings.`);
  /* test and practice get the same spread of difficulty */
  const byLevel = [...picked].sort((a, b) => a.difficulty - b.difficulty || a.seed - b.seed);
  let given = 0;
  byLevel.forEach((q, i) => { const due = Math.round(((i + 1) * (t.test ?? 0)) / need); if (given < due) { given++; test.push({ q, type: t.type }); } else practice.push({ q, type: t.type }); });
}
console.table(report);
if (problems.length) fail(["Nothing was written.", ...problems]);

/* ---------- deal the test questions into sets: each type spread out, then the same average difficulty ---------- */

const sets: Pick[][] = Array.from({ length: config.test?.sets ?? 0 }, () => []);
const load = (s: Pick[]) => s.reduce((n, p) => n + p.q.difficulty, 0);
for (const p of [...test].sort((a, b) => a.type.localeCompare(b.type) || b.q.difficulty - a.q.difficulty || a.q.seed - b.q.seed)) {
  const ofType = (s: Pick[]) => s.filter((x) => x.type === p.type).length;
  const ofRecipe = (s: Pick[]) => s.filter((x) => recipe(x.q) === recipe(p.q)).length;
  sets.filter((s) => s.length < config.test!.questions).sort((a, b) => ofType(a) - ofType(b) || ofRecipe(a) - ofRecipe(b) || load(a) - load(b))[0]!.push(p);
}

/* ---------- write ---------- */

const random = makeRng(config.first_seed + 20261204);
const shuffled = <T,>(list: T[]): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
/** Where the right choice goes: every place equally often, never the same place three times running. */
function places(list: Pick[]): number[] {
  const turns = new Map<number, number>(), plan = list.map((p) => { const n = p.q.options.length, i = turns.get(n) ?? 0; turns.set(n, i + 1); return { n, place: i % n }; });
  for (let attempt = 0; attempt < 2000; attempt++) {
    const bySize = new Map<number, number[]>();
    for (const n of turns.keys()) bySize.set(n, shuffled(plan.filter((p) => p.n === n).map((p) => p.place)));
    const out = list.map((p) => bySize.get(p.q.options.length)!.pop()!);
    if (!out.some((x, i) => i > 1 && x === out[i - 1] && x === out[i - 2])) return out;
  }
  throw new Error("Could not spread the right choices.");
}
const write = (path: string, data: string) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, data); };
const json = (data: unknown) => JSON.stringify(data, null, 2) + "\n";
const cards: string[] = [];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function writeQuestion({ q, type }: Pick, pool: "test" | "practice", place: number, setKey: string) {
  const settings = { colour: q.colour, choices: q.options.length };
  const key = `gat-${config.name}-${sha(JSON.stringify([q.kind, q.seed, settings])).slice(0, 10)}`;
  const options = [...q.options], right = LETTERS[place]!;
  [options[place], options[q.answerIndex]] = [options[q.answerIndex]!, options[place]!];
  const asset = (name: string, svg: string) => { write(join(bankDir, "assets", key, `${name}.svg`), svg); return { asset_key: name, sha256: sha(svg) }; };
  const puzzle = puzzleSVG(q), choices = options.map((o, i) => ({ key: LETTERS[i]!, text: cellText(o, q.colour), picture: o.num !== undefined ? null : asset(`choice-${LETTERS[i]!.toLowerCase()}`, choiceSVG(q, o)) }));
  const picture = puzzle ? { ...asset("puzzle", puzzle), alt_text: altText(q) } : null;
  write(join(bankDir, "questions", `${key}.json`), json({
    stable_key: key, revision: 1, status: "draft", pool, type_key: `gat-type-${type}`, difficulty: bucket(q.difficulty), prompt: prompt(q), picture, choices, correct_choice: right, explanation: explanation(q, right), marks: 1,
    provenance: { author: `gatgen ${GATGEN_VERSION}`, rights: "original", source_reference: "apps/web/src/living-islands/lib/gatgen.ts", generator: { name: "gatgen", version: GATGEN_VERSION, kind: q.kind, seed: q.seed, settings: { ...settings, right_choice: right } } },
  }));
  cards.push(`<article><h2>${esc(familyById(type).name)} <small>${setKey} · difficulty ${bucket(q.difficulty)} · ${key}</small></h2><p>${esc(prompt(q))}</p>${puzzle ?? ""}<ol>${options.map((o, i) => `<li${i === place ? ' class="ok"' : ""}><b>${LETTERS[i]}</b> ${o.num !== undefined ? o.num : choiceSVG(q, o)}<small>${esc(choices[i]!.text)}</small></li>`).join("")}</ol><p>${esc(explanation(q, right)).replace(/\n/g, "<br>")}</p></article>`);
  return { question_key: key, question_revision: 1 };
}
function writeSet(list: Pick[], pool: "test" | "practice", key: string, more: object) {
  const at = places(list);
  return { stable_key: key, revision: 1, status: "draft", pool, ...more, items: list.map((p, i) => writeQuestion(p, pool, at[i]!, key)) };
}

if (existingDir) cpSync(existingDir, bankDir, { recursive: true });
const lastRotation = Math.max(0, ...old.sets.map((s: { rotation?: number | null }) => s.rotation ?? 0));
const newSets = sets.map((s, i) => {
  const number = lastRotation + i + 1;
  /* easy to hard, with the types mixed inside a level */
  const list = shuffled(s).sort((a, b) => bucket(a.q.difficulty) - bucket(b.q.difficulty));
  return writeSet(list, "test", `gat-${config.name}-set-${number}`, { title: `GAT test ${number}`, instructions: "Choose one answer for each question. A question with no answer scores 0.", rotation: number, duration_seconds: config.test!.minutes * 60 });
});
for (const t of config.types) {
  const list = practice.filter((p) => p.type === t.type);
  if (list.length) newSets.push(writeSet(list, "practice", `gat-${config.name}-practice-${t.type}`, { title: `Practice: ${familyById(t.type).name}`, instructions: "Choose one answer, then check it." }));
}
const types = new Map<string, { key: string; name: string }>(old.types.map((t: { key: string; name: string }) => [t.key, t]));
for (const t of config.types) types.set(`gat-type-${t.type}`, { key: `gat-type-${t.type}`, name: familyById(t.type).name });
write(join(bankDir, "catalogue.json"), json({ schema_version: "2.0.0", subject: "GAT", types: [...types.values()], sets: [...old.sets, ...newSets] }));

const summary = { generator: GATGEN_VERSION, config, questions: test.length + practice.length, test_sets: sets.map((s, i) => ({ set: newSets[i]!.stable_key, questions: s.length, average_difficulty: Math.round((100 * load(s)) / s.length) / 100 })), types: report };
write(join(outDir!, "report.json"), json(summary));
write(join(outDir!, "look.html"), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Draft GAT questions</title><style>body{font:16px/1.5 Arial,sans-serif;max-width:900px;margin:auto;padding:16px;background:#f3f1ea}article{background:#fff;border-radius:12px;padding:12px 18px;margin:0 0 16px}h2{font-size:18px;margin:0}small{display:block;font-weight:400;color:#555;font-size:12px}ol{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:10px}li{border:2px solid #ddd;border-radius:10px;padding:8px;width:130px}.ok{border-color:#17796f;background:#e5f2ee}svg{max-width:100%;height:auto}</style><h1>Draft GAT questions, not reviewed</h1><p>${summary.questions} questions. The green choice is marked as right. Check that it is, and that no other choice could be.</p>${cards.join("\n")}`);
console.log(`Wrote ${summary.questions} draft questions: ${sets.length} test sets and ${newSets.length - sets.length} practice sets.`);
console.table(summary.test_sets);
