/* ------------------------------------------------------------------------------------------------
 * NextScholar GAT-style question generator (prototype gatgen_v3.js, v3, 31 Oct 2026), ported to TypeScript.
 * Makes ORIGINAL 3x3 "fill the missing cell" puzzles with 6 options (A to F), plus 2x2 "A is to B" pairs,
 * line overlays (Join, Keep, Cancel), the moving square and "complete the picture".
 * Follows plans/gat-question-design-guide.md (rules R01-R30, ladder, wrong-answer recipe).
 *
 * Every puzzle comes from a seed: the same seed always gives the same puzzle (same random numbers as the
 * prototype, so seeds match). The functions are pure: the settings for the question being built are passed
 * along instead of kept in a shared variable. Pictures are SVG strings (render them with an inline <svg>).
 * ---------------------------------------------------------------------------------------------- */

/* ---------------- types ---------------- */

export type Attr = "shape" | "size" | "fill" | "count" | "rot";
/** The kind of puzzle make() builds. */
export type Kind = "1rule" | "2rule" | "3rule" | "motion" | "2x2" | "2x2two" | "picture" | "join" | "keep" | "cancel"
  /* added in v4 (1 Nov 2026): next in the row, fill the middle, odd one out, number series, mirror grid */
  | "series" | "seriesmid" | "odd" | "number" | "mirror"
  /* v5 (2 Nov 2026): complete the pattern (a repeating texture with a 2 x 2 hole) */
  | "texture"
  /* v5: the five types still missing from the study pack */
  | "instruct" | "addsub" | "hatch" | "mixop" | "halfjoin";
/** The mock formats: "2024" = 100 questions in 60 minutes, 5 parts of 20 (Alvaro, 1 Dec 2026, from a recent
 *  candidate: "100 questions 60 minutes"; it was 60 in 60 from 2 Nov). The only format students see.
 *  "classic" = 48 in 20 minutes, 4 parts of 12 (before 2020). Parked since 1 Dec 2026: no screen offers it any more. */
export type MockMode = "2024" | "classic";

/** One picture in a grid or one option. Which fields are set depends on the puzzle type. */
export interface Cell {
  /* attribute puzzles and 2x2: shape index (-1 = arrow), size 0-2, fill 0-2, count 1-9, rot in 45 degree steps */
  shape?: number; size?: number; fill?: number; count?: number; rot?: number;
  /** 1 = colour mode: fill picks from COLOURS instead of greys. */
  pal?: number;
  /** overlay puzzles: bit mask of the 12 line pieces. */
  segs?: number;
  /** moving square: slot 0-8 and its fill. */
  dot?: number; dfill?: number;
  /** complete the picture options: how the thick (v) and thin (h) lines bend at the gap (2 = straight). */
  v?: number; h?: number;
  /** number series: the number shown in the box. */
  num?: number;
  /** complete the pattern: the 4 small pictures of a 2 x 2 piece (top-left, top-right, bottom-left, bottom-right). */
  patch?: Cell[];
  /** instruction cell: 0 turn a quarter clockwise, 1 a quarter anticlockwise, 2 flip left to right, 3 swap black and white. */
  ins?: number;
  /** overlap shading: shape a, shape b (-1 = none), and what is shaded: 0 nothing, 1 the overlap, 2 the parts not shared, 3 both shapes. */
  ov?: [number, number, number];
}

export interface Rule {
  attr: string;
  kind: string;
  value?: number;
  set?: number[];
  step?: number;
  /** 2x2 change: [feature, from, to] for fill/size, [feature, step] for rot/count. */
  detail?: [string, number, number?];
}

export interface Settings { colour: boolean; nOpt: 5 | 6 | 8 }
/** Choices shown: 5 (A to E, as a 2015 candidate reported), 6 or 8. 5 is made by dropping one wrong choice from 6. */
export type Choices = 5 | 6 | 8;
export interface PictureSpec { S: number[][]; styleH: "double" | "dashed" }

export interface Question {
  type: "attr" | "overlay" | "motion" | "2x2" | "picture" | "series" | "odd" | "number" | "mirror" | "texture" | "instruct" | "lines" | "hatch";
  /** 3x3 or 2x2 grid; the last cell is the hidden one. Null for "complete the picture". */
  cells: Cell[][] | null;
  answerCell: Cell;
  options: Cell[];
  /** Letter of the right option (A to H). */
  answer: string;
  answerIndex: number;
  /** Why each option is right or wrong (shown after answering), same order as options. */
  feedback: string[];
  rules: Rule[];
  explanation: string;
  /** First-guess difficulty, 0 to 10. */
  difficulty: number;
  colour: boolean;
  kind: Kind;
  seed: number;
  settings: Settings;
  picture?: PictureSpec;
  /** 2024+ mocks: the part (A to E). */
  block?: string;
  /** complete the pattern: the whole repeating pattern (small pictures) and the top-left of the 2 x 2 hole. */
  texture?: { cells: Cell[][]; hole: [number, number] };
  /** Where the hidden cell is [row, column]. Missing = the last cell. */
  gap?: [number, number];
  /** Two hints like the maths bank: 1 = what to look at first, 2 = the next step. Neither gives the answer. */
  hints: [string, string];
  /** Worked solution, one step per line, ending with the answer. */
  solution: string[];
}

type Built = Omit<Question, "kind" | "seed" | "settings" | "hints" | "solution">;

/* ---------------- the 9 rule families the student learns (prototype PT_FAM) ---------------- */

export interface GatFamily {
  id: string;
  name: string;
  /** Puzzle kinds this family uses (a drill cycles through them). */
  kinds: Kind[];
  tag: "" | "Start" | "Hard";
  short: string;
  /** The steps shown in the lesson. */
  how: string[];
}

/** Hard rules first, the order of the prototype's GAT home. */
export const GAT_FAMILIES: GatFamily[] = [
  { id: "cancel", name: "Cancel the shared part", kinds: ["cancel"], tag: "Hard", short: "Lines in both pictures cancel out.",
    how: ["Put the first two pictures on top of each other.", "Any line that is in BOTH disappears.", "Lines in only one of them stay."] },
  { id: "mixop", name: "Two line rules", kinds: ["mixop"], tag: "Hard", short: "Spokes follow one rule, the frame another.",
    how: ["Split each picture into the spokes in the middle and the frame around the edge.", "Find the rule for the spokes (join, keep or cancel), then the rule for the frame.", "Apply each rule to its own part."] },
  { id: "addsub", name: "Add then take away", kinds: ["addsub"], tag: "", short: "One line is added, then one is taken away.",
    how: ["Compare the first and second picture: which line appears?", "Compare the second and third: which line goes?", "Do the same two steps to the bottom row."] },
  { id: "halfjoin", name: "Half and half", kinds: ["halfjoin"], tag: "", short: "Left half of one picture, right half of the other.",
    how: ["Split each picture down the middle.", "Check which picture the third one takes its left half from, and which its right half.", "Build the bottom answer the same way."] },
  { id: "hatch", name: "Overlap shading", kinds: ["hatch"], tag: "", short: "Two shapes on top of each other: which part is shaded?",
    how: ["The third picture puts the first two shapes on top of each other.", "Look at which part is shaded: where they overlap, where they don't, or all of it.", "Shade the bottom pair the same way."] },
  { id: "instruct", name: "Instruction picture", kinds: ["instruct"], tag: "", short: "The middle picture tells you what to do.",
    how: ["The middle picture in each row is an instruction.", "Work out what each instruction does from the rows above.", "Do that instruction to the bottom-left picture."] },
  { id: "keep", name: "Keep the shared part", kinds: ["keep"], tag: "Hard", short: "Only lines in both pictures stay.",
    how: ["Put the first two pictures on top of each other.", "Keep only the lines that are in BOTH.", "Everything else goes."] },
  { id: "three", name: "Three rules at once", kinds: ["3rule"], tag: "Hard", short: "Shape, size and shading all follow rules.",
    how: ["Check one feature at a time: shape, then size, then shading (or count, or direction).", "Find the rule for each one along the rows.", "The answer must obey all three."] },
  { id: "two", name: "Two rules at once", kinds: ["2rule"], tag: "Hard", short: "Two features change at the same time.",
    how: ["Pick one feature and find its rule along the rows.", "Then do the same for the second feature.", "Choose the option that fits both."] },
  { id: "join", name: "Join", kinds: ["join"], tag: "", short: "The third picture has every line from the first two.",
    how: ["Put the first two pictures on top of each other.", "Keep every line from both.", "That is the third picture."] },
  { id: "motion", name: "Moving square", kinds: ["motion"], tag: "", short: "Row = how high, column = how far right.",
    how: ["Look down the first column: the row sets how high the square sits.", "Look along a row: the column sets how far right.", "Combine the bottom row and right column."] },
  { id: "number", name: "Number series", kinds: ["number"], tag: "", short: "Find the rule that links the numbers.",
    how: ["Write the gap between each pair of numbers.", "Look for a pattern in the gaps: the same, growing, or taking turns.", "If the gaps don't help, try times, squares, or adding the two before."] },
  { id: "mirror", name: "Mirror grid", kinds: ["mirror"], tag: "", short: "The right column is the left one in a mirror.",
    how: ["Compare the left and right pictures in each row.", "A mirror swaps left and right, but up stays up.", "Flip the bottom-left picture the same way."] },
  { id: "odd", name: "Odd one out", kinds: ["odd"], tag: "", short: "All but one picture share something.",
    how: ["Check one feature at a time: shape, size, shading, number, direction.", "Find the feature that all the pictures but one share.", "The one that breaks it is the odd one out."] },
  { id: "middle", name: "Fill the middle", kinds: ["seriesmid"], tag: "", short: "The missing picture sits in the middle of the row.",
    how: ["Look at the pictures on both sides of the gap.", "Find what changes each step, or what takes turns.", "Work forwards from the left and check backwards from the right."] },
  { id: "one", name: "One rule", kinds: ["1rule"], tag: "Start", short: "Count, size, shading or turning.",
    how: ["Look along the top row: what is the one thing that changes?", "Check the same change happens in row 2.", "Apply it to row 3."] },
  { id: "ab", name: "A is to B", kinds: ["2x2", "2x2two"], tag: "Start", short: "2 x 2: copy the change from the top row.",
    how: ["See what changes from the top-left picture to the top-right one.", "Do the same change to the bottom-left picture.", "Watch out for options with no change at all."] },
  { id: "picture", name: "Complete the picture", kinds: ["picture", "texture"], tag: "Start", short: "Follow the lines into the gap.",
    how: ["Follow each line into the gap from all sides.", "Where the thick lines bulge, the thin lines pinch (and the other way round).", "Pick the piece where every line bends the right way."] },
  { id: "series", name: "Next in the row", kinds: ["series"], tag: "Start", short: "A row of pictures changes step by step.",
    how: ["Compare each picture with the one before it.", "Find what changes each step: count, turning, shading, size or shape.", "Do one more step for the gap."] },
];

export function familyById(id: string): GatFamily {
  return GAT_FAMILIES.find((f) => f.id === id) ?? GAT_FAMILIES[0]!;
}
export function familyOfKind(k: Kind): GatFamily {
  return GAT_FAMILIES.find((f) => f.kinds.includes(k)) ?? GAT_FAMILIES[0]!;
}

/* ---------------- random numbers (seeded, so a question can be rebuilt from its seed) ---------------- */

export interface Rng {
  (): number;
  int(a: number, b: number): number;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
}

export function makeRng(seed: number): Rng {
  let s = (seed >>> 0) || 1;
  const r = (() => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }) as Rng;
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = <T,>(arr: readonly T[]) => arr[Math.floor(r() * arr.length)]!;
  r.shuffle = <T,>(arr: readonly T[]) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]!; a[i] = a[j]!; a[j] = t; }
    return a;
  };
  return r;
}

/* ---------------- the things a cell can vary in ---------------- */

const SHAPES = ["circle", "square", "triangle", "pentagon", "hexagon", "diamond"];
const FILLS = ["#ffffff", "#a3a3a3", "#1f1f1f"]; // white, grey, black (no hue, colour-blind safe)
const FILL_NAMES = ["white", "grey", "black"];
const SIZES = [0.42, 0.62, 0.84]; // three clearly different sizes
const SIZE_NAMES = ["small", "medium", "large"];
const ATTRS: Attr[] = ["shape", "size", "fill", "count", "rot"];
// colour mode (2024+ reports mention colour rules). Okabe-Ito colours: safe for colour-blind students,
// and also different in lightness, so they still separate in greyscale.
const COLOURS = ["#F0E442", "#56B4E9", "#D55E00"];
const RANGE: Record<Attr, number> = { shape: SHAPES.length, size: 3, fill: 3, count: 9, rot: 8 }; // count 1..9; rot in 45-degree steps

// Plain names used in explanations (student-facing)
const RULE_TEXT: Record<string, Record<string, string>> = {
  shape: { dist3: "each row has the same three shapes in a new order", rowconst: "the shape stays the same along each row" },
  size: { prog: "the shapes get {dir} along each row", dist3: "each row has one small, one medium and one large" },
  fill: { prog: "the shading goes {dir} along each row", dist3: "each row has one white, one grey and one black" },
  count: { prog: "the number of shapes goes {dir} by {step} along each row", dist3: "each row has the same three counts in a new order" },
  rot: { prog: "the arrow turns {deg} degrees {cw} each step along a row" },
};

/* ---------------- small helpers ---------------- */

const range = (n: number) => { const a: number[] = []; for (let i = 0; i < n; i++) a.push(i); return a; };
const each = (f: (i: number, j: number) => void) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) f(i, j); };
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clone = (o: Cell): Cell => ({ ...o });
const sig = (o: unknown) => JSON.stringify(o);
const at = <T,>(g: T[][], i: number, j: number): T => g[i]![j]!;
const val = (c: Cell, a: Attr): number => c[a]!;
const put = (c: Cell, a: Attr, v: number) => { c[a] = v; };
const grid3 = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
const emptyCells = (): Cell[][] => [[{}, {}, {}], [{}, {}, {}], [{}, {}, {}]];

/* ---------------- rule families for attribute puzzles ---------------- */
// Each rule fills a 3x3 table of values for one attribute.
function ruleTable(attr: Attr, kind: string, r: Rng): { table: number[][]; info: Rule } {
  const t = grid3(), info: Rule = { attr, kind };
  const set = (i: number, j: number, v: number) => { t[i]![j] = v; };
  if (kind === "const") { const v = constValue(attr, r); each((i, j) => set(i, j, v)); info.value = v; }
  else if (kind === "rowconst") { const vals = r.shuffle(range(RANGE.shape)).slice(0, 3); each((i, j) => set(i, j, vals[i]!)); }
  else if (kind === "dist3") {
    const s = attr === "count" ? r.shuffle([1, 2, 3, 4, 5, 6]).slice(0, 3) : r.shuffle(range(RANGE[attr])).slice(0, 3);
    const shift = r.pick([1, 2]); // rows are shifted copies (a Latin square)
    each((i, j) => set(i, j, s[(j + i * shift) % 3]!));
    info.set = s;
  } else if (kind === "prog") {
    if (attr === "count") {
      const step = r.pick([1, 1, 2]) * r.pick([1, -1]);
      for (let i = 0; i < 3; i++) { const base = step > 0 ? r.int(1, 9 - 2 * step) : r.int(1 - 2 * step, 9); for (let j = 0; j < 3; j++) set(i, j, base + step * j); }
      info.step = step;
    } else if (attr === "rot") {
      const st = r.pick([1, 2]) * r.pick([1, -1]); // 45 or 90 degrees, either direction
      for (let i = 0; i < 3; i++) { const b = r.int(0, 7); for (let j = 0; j < 3; j++) set(i, j, mod(b + st * j, 8)); }
      info.step = st;
    } else { // size or fill: 0,1,2 or 2,1,0 along each row
      const up = r() < 0.5;
      each((i, j) => set(i, j, up ? j : 2 - j));
      info.step = up ? 1 : -1;
    }
  }
  return { table: t, info };
}
function constValue(attr: Attr, r: Rng): number {
  if (attr === "shape") return r.int(0, SHAPES.length - 1);
  if (attr === "size") return r.pick([1, 2]);
  if (attr === "fill") return r.int(0, 2);
  if (attr === "count") return 1;
  return 0;
}

/* ---------------- recipes: which rules a question uses (sets the difficulty) ---------------- */
// Each recipe = list of [attr, kind]; anything not listed is held constant.
type Recipe = [Attr, string][];
const RECIPES: Record<1 | 2 | 3, Recipe[]> = {
  1: [
    [["size", "prog"]], [["fill", "prog"]], [["count", "prog"]], [["shape", "dist3"]], [["fill", "dist3"]], [["rot", "prog"]], [["count", "dist3"]],
  ],
  2: [
    [["shape", "dist3"], ["fill", "dist3"]], [["shape", "dist3"], ["size", "prog"]], [["count", "prog"], ["fill", "dist3"]],
    [["shape", "rowconst"], ["count", "prog"]], [["size", "dist3"], ["fill", "prog"]], [["rot", "prog"], ["fill", "dist3"]], [["count", "dist3"], ["shape", "dist3"]],
  ],
  3: [
    [["shape", "dist3"], ["fill", "dist3"], ["size", "prog"]], [["count", "prog"], ["fill", "dist3"], ["shape", "dist3"]],
    [["size", "dist3"], ["fill", "prog"], ["shape", "dist3"]], [["rot", "prog"], ["fill", "dist3"], ["size", "dist3"]],
  ],
};

/* ---------------- build an attribute puzzle ---------------- */
function buildAttr(nRules: 1 | 2 | 3, r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 200; tries++) {
    const book = cfg.colour ? RECIPES[nRules].filter((rc) => rc.some((p) => p[0] === "fill")) : RECIPES[nRules];
    const recipe = r.pick(book); // colour items always use colour as one of the rules
    const used: Partial<Record<Attr, string>> = {}, rules: Rule[] = [];
    recipe.forEach((p) => { used[p[0]] = p[1]; });
    if (cfg.colour && used.fill === "prog") used.fill = "dist3"; // colours have no light-to-dark order
    if (used.rot) { used.shape = "arrow"; if (!used.count) used.count = "const"; }
    const cells = emptyCells();
    ATTRS.forEach((a) => {
      if (a === "shape" && used.shape === "arrow") { each((i, j) => { at(cells, i, j).shape = -1; }); return; } // -1 = arrow glyph
      if (a === "rot" && !used.rot) { each((i, j) => { at(cells, i, j).rot = 0; }); return; }
      const kind = used[a] || "const";
      const rt = ruleTable(a, kind, r);
      each((i, j) => put(at(cells, i, j), a, at(rt.table, i, j)));
      if (kind !== "const") rules.push(rt.info);
    });
    // keep arrows readable: with turning, only 1 or 2 arrows
    if (used.rot && val(at(cells, 0, 0), "count") > 2) continue;
    if (cfg.colour) each((i, j) => { at(cells, i, j).pal = 1; });
    if (!validGrid(cells)) continue;
    const opts = attrOptions(cells, rules, r, cfg);
    if (!opts) continue;
    const q = finish("attr", cells, opts, rules, r, cfg);
    if (ambiguity(q)) continue;
    return q;
  }
  return null;
}
function validGrid(cells: Cell[][]): boolean {
  // every cell must differ from its row neighbours (otherwise the row shows nothing)
  for (let i = 0; i < 3; i++) if (sig(at(cells, i, 0)) === sig(at(cells, i, 1)) && sig(at(cells, i, 1)) === sig(at(cells, i, 2))) return false;
  return true;
}

// Wrong answers, built so the right one can't be spotted from the options alone:
// vary two attributes, one with 2 values and one with 3 values -> 2 x 3 = 6 options,
// every value appears equally often (the I-RAVEN fix for the "most common value" shortcut).
function attrOptions(cells: Cell[][], rules: Rule[], r: Rng, cfg: Settings): Cell[] | null {
  const ans = at(cells, 2, 2);
  const ruled = rules.map((x) => x.attr as Attr);
  const pool = ATTRS.filter((a) => !(a === "shape" && ans.shape === -1) && !(a === "rot" && ans.shape !== -1));
  // prefer attributes that carry a rule, then fill with others
  const order = r.shuffle(ruled.filter((a) => pool.indexOf(a) >= 0)).concat(r.shuffle(pool.filter((a) => ruled.indexOf(a) < 0)));
  if (order.length < 2) return null;
  const A = order[0]!, B = order[1]!, out: Cell[] = [];
  if (cfg.nOpt === 8) { // 8 options = 2 x 2 x 2 over three features
    if (order.length < 3) return null;
    const C = order[2]!, a1 = altValues(A, val(ans, A), cells, 1, r), b1 = altValues(B, val(ans, B), cells, 1, r), c1 = altValues(C, val(ans, C), cells, 1, r);
    if (!a1 || !b1 || !c1) return null;
    [val(ans, A), a1[0]!].forEach((a) => { [val(ans, B), b1[0]!].forEach((b) => { [val(ans, C), c1[0]!].forEach((c) => { const o = clone(ans); put(o, A, a); put(o, B, b); put(o, C, c); out.push(o); }); }); });
  } else {
    const altA = altValues(A, val(ans, A), cells, 1, r), altB = altValues(B, val(ans, B), cells, 2, r);
    if (!altA || !altB) return null;
    const vA = [val(ans, A)].concat(altA), vB = [val(ans, B)].concat(altB);
    vA.forEach((a) => { vB.forEach((b) => { const o = clone(ans); put(o, A, a); put(o, B, b); out.push(o); }); });
  }
  // all options must look different
  const seen: Record<string, 1> = {};
  for (const o of out) { const s = sig(o); if (seen[s]) return null; seen[s] = 1; }
  return out; // out[0] is the answer
}
// alternative values: prefer ones that already appear in the grid (they look familiar = good traps)
function altValues(attr: Attr, v: number, cells: Cell[][], n: number, r: Rng): number[] | null {
  const inGrid: number[] = [];
  each((i, j) => { const x = val(at(cells, i, j), attr); if (x !== v && inGrid.indexOf(x) < 0 && !(i === 2 && j === 2)) inGrid.push(x); });
  const all: number[] = [];
  if (attr === "count") { for (let c = 1; c <= 9; c++) if (c !== v && Math.abs(c - v) <= 3) all.push(c); }
  else if (attr === "rot") { [1, 2, 4, 6, 7].forEach((d) => { all.push(mod(v + d, 8)); }); }
  else for (let x = 0; x < RANGE[attr]; x++) if (x !== v) all.push(x);
  const cand = r.shuffle(inGrid).concat(r.shuffle(all.filter((x) => inGrid.indexOf(x) < 0)));
  if (cand.length < n) return null;
  return cand.slice(0, n);
}

/* ---------------- overlay puzzles: Join (OR), Keep the shared part (AND), Cancel the shared part (XOR) ---------------- */
// A cell is a set of up to 12 line pieces: 4 straight spokes, 4 diagonal spokes, 4 sides of a frame.
const SEGS: [number, number, number, number][] = [
  [50, 50, 50, 12], [50, 50, 88, 50], [50, 50, 50, 88], [50, 50, 12, 50], // spokes N E S W
  [50, 50, 77, 23], [50, 50, 77, 77], [50, 50, 23, 77], [50, 50, 23, 23], // diagonals NE SE SW NW
  [16, 16, 84, 16], [84, 16, 84, 84], [84, 84, 16, 84], [16, 84, 16, 16], // frame top right bottom left
];
type OpName = "join" | "keep" | "cancel";
const OPS: Record<OpName, { f: (a: number, b: number) => number; name: string; text: string }> = {
  join: { f: (a, b) => a | b, name: "Join", text: "the third picture keeps every line from the first two (Join)" },
  keep: { f: (a, b) => a & b, name: "Keep the shared part", text: "the third picture keeps only the lines that are in both of the first two (Keep the shared part)" },
  cancel: { f: (a, b) => a ^ b, name: "Cancel the shared part", text: "lines that appear in both of the first two cancel out; the rest stay (Cancel the shared part)" },
};
const OP_NAMES: OpName[] = ["join", "keep", "cancel"];
function bits(n: number): number { let c = 0; while (n) { c += n & 1; n >>>= 1; } return c; }
function randSet(r: Rng, lo: number, hi: number): number { const k = r.int(lo, hi), idx = r.shuffle(range(12)).slice(0, k); let m = 0; idx.forEach((i) => { m |= 1 << i; }); return m; }
function buildOverlay(opName: OpName, r: Rng, cfg: Settings): Built | null {
  const op = OPS[opName];
  for (let tries = 0; tries < 500; tries++) {
    const cells: Cell[][] = [];
    let ok = true;
    for (let i = 0; i < 3; i++) {
      const a = randSet(r, 3, 6), b = randSet(r, 3, 6), c = op.f(a, b);
      const or = a | b, and = a & b, xor = a ^ b;
      // the three operations must give three different answers, so only one rule fits the row
      if (bits(c) < 2 || c === a || c === b || or === and || or === xor || and === xor || bits(and) < 1) { ok = false; break; }
      cells.push([{ segs: a }, { segs: b }, { segs: c }]);
    }
    if (!ok) continue;
    const A = at(cells, 2, 0).segs!, B = at(cells, 2, 1).segs!, ans = at(cells, 2, 2).segs!;
    const otherNames = OP_NAMES.filter((n) => n !== opName);
    const others = otherNames.map((n) => OPS[n].f(A, B));
    const cand = [ans], tg = ["Right."];
    const opWord: Record<OpName, string> = { join: "You joined everything (Join). ", keep: "You kept only the shared lines (Keep). ", cancel: "You cancelled the shared lines (Cancel). " };
    // traps: the other two operations ("half done"), a copy of a picture in the row,
    // one line off the answer, and one line off a wrong answer (so the answer is not the "average" option)
    const pool = others.concat(r.shuffle([A, B]));
    const poolTag = otherNames.map((n) => opWord[n] + "Check the row again: which rule do the first two rows follow?").concat(["This copies a picture already in the row.", "This copies a picture already in the row."]);
    pool.forEach((v, pi) => { if (cand.length < 5 && bits(v) >= 1 && cand.indexOf(v) < 0) { cand.push(v); tg.push(poolTag[pi]!); } });
    const flips = r.shuffle(range(12));
    for (let k = 0; k < flips.length && cand.length < 6; k++) {
      const base = k % 2 === 0 ? ans : others[0]!, v = base ^ (1 << flips[k]!);
      if (bits(v) >= 1 && cand.indexOf(v) < 0) { cand.push(v); tg.push(k % 2 === 0 ? "Close: one line is added or missing. Check each line one by one." : "One line off a wrong rule. Check which rule the rows follow."); }
    }
    if (cand.length < 6) continue;
    if (optionsOnlyBiasOverlay(cand)) continue;
    const opts = cand.map((s) => ({ segs: s }));
    return finish("overlay", cells, opts, [{ attr: "lines", kind: opName }], r, cfg, tg);
  }
  return null;
}
// reject if the right answer is the "majority vote" of the options (guessable without the grid)
function optionsOnlyBiasOverlay(cand: number[]): boolean {
  let maj = 0;
  for (let s = 0; s < 12; s++) { let n = 0; cand.forEach((c) => { if (c & (1 << s)) n++; }); if (n * 2 > cand.length) maj |= 1 << s; }
  let best = -1, bestIdx: number[] = [];
  cand.forEach((c, i) => { const score = 12 - bits(c ^ maj); if (score > best) { best = score; bestIdx = [i]; } else if (score === best) bestIdx.push(i); });
  return bestIdx.length === 1 && bestIdx[0] === 0;
}

/* ---------------- motion puzzle (R26-style): a small square moves; row sets how high, column sets how far right ---------------- */
function buildMotion(r: Rng, cfg: Settings): Built {
  const rowPos = r.shuffle([0, 1, 2]), colPos = r.shuffle([0, 1, 2]), fill = r.pick([1, 2]);
  const cells: Cell[][] = [[], [], []];
  each((i, j) => { cells[i]![j] = { dot: rowPos[i]! * 3 + colPos[j]!, dfill: fill }; });
  const ans = at(cells, 2, 2).dot!, cand = [ans];
  // traps: same row wrong column, same column wrong row, and two others
  [rowPos[2]! * 3 + colPos[0]!, rowPos[2]! * 3 + colPos[1]!, rowPos[0]! * 3 + colPos[2]!, rowPos[1]! * 3 + colPos[2]!].concat(r.shuffle(range(9))).forEach((d) => { if (cand.length < 6 && cand.indexOf(d) < 0) cand.push(d); });
  const opts = cand.map((d) => ({ dot: d, dfill: fill }));
  const tg = cand.map((d, k) => {
    if (!k) return "Right.";
    const rr = Math.floor(d / 3) === rowPos[2], cc = d % 3 === colPos[2];
    return rr ? "Right height, wrong side: the column sets how far right." : cc ? "Right side, wrong height: the row sets how high." : "Both the height and the side are off.";
  });
  return finish("motion", cells, opts, [{ attr: "position", kind: "motion" }], r, cfg, tg);
}

/* ---------------- 2x2 analogy (easy start): A is to B as C is to ? ---------------- */
// Row 1 shows a change; row 2 must show the same change. Changed features start the same in both rows,
// so there is only one way to read the change (no "same step or same result?" confusion).
const CHANGES: Attr[] = ["fill", "size", "rot", "count"];
type Change = [string, number, number?];
function build2x2(nChanges: number, r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 300; tries++) {
    const useArrow = r() < 0.3;
    const pool = CHANGES.filter((a) => (useArrow ? a !== "count" : a !== "rot"));
    const ch = r.shuffle(pool).slice(0, nChanges);
    const X: Cell = { shape: useArrow ? -1 : r.int(0, SHAPES.length - 1), size: r.int(0, 2), fill: r.int(0, 2), count: useArrow ? 1 : r.pick([1, 1, 2, 3]), rot: useArrow ? r.int(0, 7) : 0 };
    const FX = clone(X), changes: Change[] = [];
    ch.forEach((a) => {
      if (a === "fill" || a === "size") { const to = r.pick([0, 1, 2].filter((v) => v !== X[a])); FX[a] = to; changes.push([a, X[a]!, to]); }
      if (a === "rot") { const st = r.pick([2, -2, 4]); FX.rot = mod(X.rot! + st, 8); changes.push(["rot", st]); }
      if (a === "count") { const c2 = r.pick([X.count! + 1, X.count! + 2]); FX.count = c2; changes.push(["count", c2 - X.count!]); }
    });
    // row 2 starts with a different picture but the same values for the features that change
    const Y = clone(X);
    if (!useArrow) Y.shape = r.pick(range(SHAPES.length).filter((v) => v !== X.shape));
    const unchanged = (["fill", "size"] as const).filter((a) => ch.indexOf(a) < 0);
    unchanged.forEach((a) => { if (r() < 0.6) Y[a] = r.pick([0, 1, 2].filter((v) => v !== X[a])); });
    if (useArrow && ch.indexOf("rot") < 0) Y.rot = mod(X.rot! + 2, 8);
    if (sig(Y) === sig(X)) continue;
    const FY = clone(Y);
    changes.forEach((c) => {
      if (c[0] === "fill" || c[0] === "size") FY[c[0]] = c[2];
      if (c[0] === "rot") FY.rot = mod(Y.rot! + c[1], 8);
      if (c[0] === "count") FY.count = Y.count! + c[1];
    });
    const cells = [[X, FX], [Y, FY]];
    // options: 2 x 3 mix over a changed feature and one more feature
    const A = ch[0]!, B = r.pick((["fill", "size", useArrow ? "rot" : "shape"] as Attr[]).filter((a) => a !== A));
    const altA = altSimple(A, val(FY, A), X[A], 1, r), altB = altSimple(B, val(FY, B), Y[B] !== FY[B] ? Y[B] : X[B], 2, r);
    if (!altA || !altB) continue;
    const out: Cell[] = [];
    [val(FY, A)].concat(altA).forEach((a) => { [val(FY, B)].concat(altB).forEach((b) => { const o = clone(FY); put(o, A, a); put(o, B, b); out.push(o); }); });
    if (new Set(out.map(sig)).size !== 6) continue;
    const rules: Rule[] = changes.map((c) => ({ attr: c[0], kind: "change", detail: c }));
    return finish("2x2", cells, out, rules, r, cfg);
  }
  return null;
}
// wrong values: the "no change" value first (classic trap), then others
function altSimple(a: Attr, v: number, trap: number | undefined, n: number, r: Rng): number[] | null {
  const c: number[] = [];
  if (trap !== v && trap !== undefined) c.push(trap);
  const all = a === "rot" ? [2, 4, 6, 1, 7].map((d) => mod(v + d, 8)) : a === "count" ? [v - 1, v + 1, v + 2].filter((x) => x >= 1 && x <= 9) : range(RANGE[a]);
  r.shuffle(all).forEach((x) => { if (x !== v && c.indexOf(x) < 0) c.push(x); });
  return c.length >= n ? c.slice(0, n) : null;
}

/* ---------------- complete the picture (R30 "lines bend opposite ways") ---------------- */
// A woven picture: two thick up-down pairs and two thin across pairs. Where they cross, one pair bulges out
// and the other pinches in. The pattern of which way they bend follows a rule (like a chessboard, or row by row).
function buildPicture(r: Rng, cfg: Settings): Built {
  const k = r.int(0, 1), mode = r.pick(["chess", "rows", "cols"] as const);
  const S = [[0, 0], [0, 0]];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) S[i]![j] = (mode === "chess" ? (i + j) % 2 : mode === "rows" ? i % 2 : j % 2) ^ k;
  const styleH = r.pick(["double", "dashed"] as const);
  const s11 = at(S, 1, 1);
  const ans = { v: s11, h: 1 - s11 }; // 1 = bulging out at the hidden crossing
  const vVals = [ans.v, 1 - ans.v], hVals = [ans.h, 1 - ans.h, 2]; // 2 = straight (does not bend)
  const out: Cell[] = [];
  vVals.forEach((v) => { hVals.forEach((h) => { out.push({ v, h }); }); });
  const tg = out.map((o, i) => {
    if (!i) return "Right.";
    const t: string[] = [];
    if (o.v !== ans.v) t.push("the thick lines bend the wrong way");
    if (o.h === 2) t.push("the thin lines should bend, not stay straight"); else if (o.h !== ans.h) t.push("the thin lines bend the wrong way");
    return "Not quite: " + t.join(", and ") + ".";
  });
  const q = finish("picture", null, out, [{ attr: "bend", kind: mode }], r, cfg, tg);
  q.picture = { S, styleH };
  return q;
}
function halfWidth(states: number[], at2: number): number { // smooth width along a line, through its two crossings
  const pts = [[0, 19], [75, states[0] ? 31 : 9], [225, states[1] ? 31 : 9], [300, 19]] as [number, number][];
  for (let i = 0; i < 3; i++) {
    const p = pts[i]!, p1 = pts[i + 1]!;
    if (at2 >= p[0] && at2 <= p1[0]) { const t = (at2 - p[0]) / (p1[0] - p[0]), e = (1 - Math.cos(Math.PI * t)) / 2; return p[1] + (p1[1] - p[1]) * e; }
  }
  return 17;
}
function pictureLines(P: PictureSpec, override?: Cell): string {
  const S = P.S;
  let g = "";
  const stateV = (i: number, j: number) => (override && i === 1 && j === 1 ? override.v! : at(S, i, j));
  const stateH = (i: number, j: number) => (override && i === 1 && j === 1 ? override.h! : 1 - at(S, i, j));
  // across pairs (thin)
  [75, 225].forEach((yc, i) => {
    [-1, 1].forEach((sgn) => {
      let d = "";
      for (let x = 0; x <= 300; x += 5) {
        const straight = override && override.h === 2 && i === 1 && x > 150; // "does not bend": keeps the width it had at the gap's edge
        const w = halfWidth([stateH(i, 0), stateH(i, 1)], straight ? 150 : x);
        d += (x ? "L" : "M") + x + " " + (yc + sgn * w).toFixed(1);
      }
      if (P.styleH === "double") g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="6"/><path d="' + d + '" fill="none" stroke="#fff" stroke-width="2.6"/>';
      else g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="3" stroke-dasharray="7 5"/>';
    });
  });
  // up-down pairs (thick)
  [75, 225].forEach((xc, j) => {
    [-1, 1].forEach((sgn) => {
      let d = "";
      for (let y = 0; y <= 300; y += 5) { const w = halfWidth([stateV(0, j), stateV(1, j)], y); d += (y ? "L" : "M") + (xc + sgn * w).toFixed(1) + " " + y; }
      g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="5.5"/>';
    });
  });
  return g;
}
/** The whole woven picture with the dashed gap and "?" (size in px). */
export function pictureSVG(q: Question, size = 270): string {
  const g = pictureLines(q.picture!) + '<rect x="152" y="152" width="146" height="146" fill="#fff" stroke="#c87a1e" stroke-width="3" stroke-dasharray="8 6"/><text x="225" y="240" text-anchor="middle" font-size="44" fill="#c87a1e" font-family="Arial">?</text>';
  return '<svg viewBox="0 0 300 300" width="' + size + '" height="' + size + '" aria-hidden="true"><rect width="300" height="300" fill="#fff"/>' + g + "</svg>";
}
/** One option for "complete the picture": the gap filled with that option's bends. */
export function patchSVG(q: Question, opt: Cell, size = 84): string {
  return '<svg viewBox="152 152 146 146" width="' + size + '" height="' + size + '" aria-hidden="true"><rect x="152" y="152" width="146" height="146" fill="#fff"/>' + pictureLines(q.picture!, opt) + "</svg>";
}

/* ---------------- solver: tries the simple rules a student might see, to catch puzzles with two possible answers ---------------- */
function predictAttr(t: number[][], attr: Attr): Record<number, 1> {
  const P: Record<number, 1> = {}, known = (i: number, j: number) => !(i === 2 && j === 2);
  const md = attr === "rot" ? 8 : 0, norm = (x: number) => (md ? mod(x, md) : x);
  const g = (i: number, j: number) => at(t, i, j);
  const all: number[] = [];
  each((i, j) => { if (known(i, j)) all.push(g(i, j)); });
  if (all.every((x) => x === all[0])) P[all[0]!] = 1; // same everywhere
  if (g(0, 0) === g(0, 1) && g(0, 1) === g(0, 2) && g(1, 0) === g(1, 1) && g(1, 1) === g(1, 2) && g(2, 0) === g(2, 1)) P[g(2, 0)] = 1; // same along rows
  const cc = [0, 1].every((j) => g(0, j) === g(1, j) && g(1, j) === g(2, j)) && g(0, 2) === g(1, 2); if (cc) P[g(0, 2)] = 1; // same down columns
  const d = norm(g(0, 1) - g(0, 0)); // steady step along rows
  if (norm(g(0, 2) - g(0, 1)) === d && norm(g(1, 1) - g(1, 0)) === d && norm(g(1, 2) - g(1, 1)) === d && norm(g(2, 1) - g(2, 0)) === d) P[norm(g(2, 1) + d)] = 1;
  const e = norm(g(1, 0) - g(0, 0)); // steady step down columns
  if (norm(g(2, 0) - g(1, 0)) === e && norm(g(1, 1) - g(0, 1)) === e && norm(g(2, 1) - g(1, 1)) === e && norm(g(1, 2) - g(0, 2)) === e) P[norm(g(1, 2) + e)] = 1;
  const r0 = t[0]!, r1 = t[1]!;
  const s0 = r0.slice().sort().join(), s1 = r1.slice().sort().join(); // same three in each row
  if (s0 === s1 && new Set(r0).size === 3) { const miss = r0.filter((x) => x !== g(2, 0) && x !== g(2, 1)); if (miss.length === 1 && g(2, 0) !== g(2, 1)) P[miss[0]!] = 1; }
  const col0 = [g(0, 0), g(1, 0), g(2, 0)];
  const c0 = col0.slice().sort().join(), c1 = [g(0, 1), g(1, 1), g(2, 1)].sort().join(); // same three in each column
  if (c0 === c1 && new Set(col0).size === 3) { const m2 = col0.filter((x) => x !== g(0, 2) && x !== g(1, 2)); if (m2.length === 1 && g(0, 2) !== g(1, 2)) P[m2[0]!] = 1; }
  return P;
}
/** Null when the attribute puzzle has exactly one answer that a simple rule explains, otherwise the problem. */
export function ambiguity(q: Pick<Question, "type" | "cells" | "options" | "answerIndex">): string | null {
  if (q.type !== "attr" || !q.cells) return null;
  const cells = q.cells;
  const preds = {} as Record<Attr, Record<number, 1>>;
  ATTRS.forEach((a) => { const t = cells.map((row) => row.map((c) => val(c, a))); preds[a] = predictAttr(t, a); });
  const fits = q.options.map((o) => ATTRS.every((a) => preds[a][val(o, a)] === 1));
  if (!fits[q.answerIndex]) return "answer not explained by a simple rule";
  if (fits.filter(Boolean).length > 1) return "more than one option fits a simple rule";
  return null;
}

/* ---------------- shuffle options, attach explanation and difficulty ---------------- */
const LETTERS = "ABCDEFGH";
function finish(type: Built["type"], cells: Cell[][] | null, opts: Cell[], rules: Rule[], r: Rng, cfg: Settings, tags?: string[]): Built {
  const tg = tags || diffTags(cells, opts, cfg);
  const order = r.shuffle(range(opts.length));
  const shuffled = order.map((k) => opts[k]!);
  const answerIndex = order.indexOf(0);
  return {
    type, cells, answerCell: cells ? at(cells, cells.length - 1, cells[0]!.length - 1) : opts[0]!, options: shuffled, answer: LETTERS[answerIndex]!, answerIndex,
    feedback: order.map((k) => tg[k]!), // why each option is right or wrong (shown after answering)
    rules, explanation: explain(type, rules, cfg), difficulty: difficultyOf(type, rules), colour: !!cfg.colour,
  };
}
// Wrong-answer feedback for picture-feature options: name exactly what is wrong (diagnostic, per the 2025 research)
const FEATURE_NAMES: Record<Attr, string> = { shape: "shape", size: "size", fill: "shading", count: "number of shapes", rot: "direction" };
function diffTags(cells: Cell[][] | null, opts: Cell[], _cfg: Settings): string[] {
  const ans = opts[0]!;
  return opts.map((o, k) => {
    if (k === 0) return "Right.";
    if (o.segs !== undefined) {
      const extra = bits(o.segs & ~ans.segs!), miss = bits(ans.segs! & ~o.segs);
      const a = extra ? extra + (extra === 1 ? " line too many" : " lines too many") : "", b = miss ? "missing " + miss + (miss === 1 ? " line" : " lines") : "";
      return "Close, but this one has " + [a, b].filter(Boolean).join(" and is ") + ".";
    }
    if (o.dot !== undefined) {
      const p = POS9[o.dot]!, w = POS9[ans.dot!]!, bad: string[] = [];
      if (p[1] !== w[1]) bad.push("sits at the wrong height");
      if (p[0] !== w[0]) bad.push("is the wrong distance from the left");
      if (o.dfill !== ans.dfill) bad.push("has the wrong shading");
      return "The small square " + bad.join(" and ") + ".";
    }
    if (o.v !== undefined) {
      const bad: string[] = [];
      if (o.v !== ans.v) bad.push("the thick lines bend the wrong way");
      if (o.h !== ans.h) bad.push("the thin lines bend the wrong way");
      return "Here " + bad.join(" and ") + ".";
    }
    const d = ATTRS.filter((a) => o[a] !== ans[a]).map((a) => (a === "fill" && ans.pal ? "colour" : FEATURE_NAMES[a]));
    let copy = false;
    if (cells) cells.forEach((row) => { row.forEach((c) => { if (c !== at(cells, cells.length - 1, row.length - 1) && sig(c) === sig(o)) copy = true; }); });
    let t = d.length === 1 ? "Close: everything is right except the " + d[0] + "." : "Two things are off here: the " + d.join(" and the ") + ".";
    if (d.length === 3) t = "Three things are off: the " + d.join(", the ") + ".";
    return copy ? t + " It copies a picture already in the grid, a common trap." : t;
  });
}
function explain(type: Built["type"], rules: Rule[], cfg: Settings): string {
  if (type === "picture") return "Follow the lines into the gap. Where the thick lines bulge out, the thin lines pinch in (and the other way round), and the bulges follow a " + ({ chess: "chessboard pattern (corners opposite each other match)", rows: "row pattern (each row of crossings matches)", cols: "column pattern (each column of crossings matches)" } as Record<string, string>)[rules[0]!.kind] + ".";
  if (type === "2x2") return "What happens from left to right on top happens again below: " + rules.map((x) => {
    const c = x.detail!;
    if (c[0] === "fill") return "the shading changes from " + FILL_NAMES[c[1]] + " to " + FILL_NAMES[c[2]!];
    if (c[0] === "size") return "the size changes from " + SIZE_NAMES[c[1]] + " to " + SIZE_NAMES[c[2]!];
    if (c[0] === "rot") return "the arrow turns " + (Math.abs(c[1]) * 45) + " degrees " + (c[1] > 0 ? "clockwise" : "anticlockwise");
    return "the number of shapes goes up by " + c[1];
  }).join(", and ") + ".";
  if (type === "overlay") return "Look along each row: " + OPS[rules[0]!.kind as OpName].text + ".";
  if (type === "motion") return "The small square moves: the row tells you how high it sits, the column tells you how far right. Bottom row + right column gives the answer.";
  const parts = rules.map((x) => {
    let t = (RULE_TEXT[x.attr] || {})[x.kind] || "";
    const step = x.step ?? 0;
    if (x.attr === "size") t = t.replace("{dir}", step > 0 ? "bigger" : "smaller");
    if (x.attr === "fill") t = t.replace("{dir}", step > 0 ? "darker" : "lighter");
    if (x.attr === "fill" && cfg.colour) t = "each row has one yellow, one blue and one orange";
    if (x.attr === "count") t = t.replace("{dir}", step > 0 ? "up" : "down").replace("{step}", String(Math.abs(x.step || 1)));
    if (x.attr === "rot") t = t.replace("{deg}", String(Math.abs(step) * 45)).replace("{cw}", step > 0 ? "clockwise" : "anticlockwise");
    return t;
  }).filter(Boolean);
  return (parts.length === 2 ? "Two things at once: " : parts.length === 3 ? "Three things at once: " : "") + parts.join("; and ") + ".";
}
// first-guess difficulty (0 to 10), from the guide: each extra rule ~ +2.5, turning +1, overlays harder
function difficultyOf(type: Built["type"], rules: Rule[]): number {
  if (type === "motion") return 3;
  if (type === "2x2") return rules.length === 1 ? 0.5 : 2;
  if (type === "picture") return rules[0]!.kind === "chess" ? 2.5 : 2;
  if (type === "overlay") return ({ join: 5, keep: 6.5, cancel: 8 } as Record<string, number>)[rules[0]!.kind]!;
  let d = 1 + 2.5 * (rules.length - 1);
  rules.forEach((x) => { if (x.attr === "rot") d += 1; if (x.kind === "prog" && x.attr === "count" && Math.abs(x.step ?? 0) === 2) d += 0.5; });
  return Math.min(10, d);
}

/* ---------------- public: make one question, or a whole mock ---------------- */

/** One question of a kind from a seed (null in the rare case no valid puzzle was found for that seed). */
export function make(kind: Kind, seed: number, settings?: { colour?: boolean; options?: number } | null): Question | null {
  const r = makeRng(seed);
  const cfg: Settings = { colour: !!(settings && settings.colour), nOpt: settings && settings.options === 8 ? 8 : settings && settings.options === 5 ? 5 : 6 };
  let q: Built | null = null;
  if (kind === "1rule") q = buildAttr(1, r, cfg);
  else if (kind === "2rule") q = buildAttr(2, r, cfg);
  else if (kind === "3rule") q = buildAttr(3, r, cfg);
  else if (kind === "motion") q = buildMotion(r, cfg);
  else if (kind === "2x2") q = build2x2(1, r, cfg);
  else if (kind === "2x2two") q = build2x2(2, r, cfg);
  else if (kind === "picture") q = buildPicture(r, cfg);
  else if (kind === "join" || kind === "keep" || kind === "cancel") q = buildOverlay(kind, r, cfg);
  else if (kind === "series") q = buildSeries(false, r, cfg);
  else if (kind === "seriesmid") q = buildSeries(true, r, cfg);
  else if (kind === "odd") q = buildOdd(r, cfg);
  else if (kind === "number") q = buildNumber(r, cfg);
  else if (kind === "mirror") q = buildMirror(r, cfg);
  else if (kind === "texture") q = buildTexture(r, cfg);
  else if (kind === "instruct") q = buildInstruct(r, cfg);
  else if (kind === "addsub") q = buildAddSub(r, cfg);
  else if (kind === "hatch") q = buildHatch(r, cfg);
  else if (kind === "mixop") q = buildMixOp(r, cfg);
  else if (kind === "halfjoin") q = buildHalfJoin(r, cfg);
  if (!q) return null;
  if (cfg.nOpt === 5 && q.options.length > 5) { q = toFive(q, seed); if (!q) return null; } // types that can't build 5 directly
  return { ...q, kind, seed, settings: cfg, ...helpFor(q, cfg) };
}

// "2024+" mode: 100 questions in 60 minutes (1 Dec 2026), 5 parts of 20 getting harder (the shape of Raven's SPM sets A to E,
// as reported by 2024-2025 candidates). v4 mixes in the newer types the 2025 reports name: next in the row,
// middle shape, odd one out and number series. Some colour items in parts C to E.
const BLOCKS_2024: { name: string; items: [Kind, number][]; colourEvery?: number }[] = [
  /* 1 Dec 2026: each part 12 to 20 questions, same mix scaled up */
  { name: "A", items: [["texture", 5], ["picture", 2], ["series", 9], ["2x2", 4]] }, // Raven set A style: complete the pattern
  { name: "B", items: [["2x2", 8], ["2x2two", 5], ["odd", 4], ["number", 3]] },
  { name: "C", items: [["1rule", 10], ["motion", 3], ["series", 4], ["mirror", 3]], colourEvery: 4 },
  { name: "D", items: [["2rule", 10], ["join", 3], ["seriesmid", 4], ["number", 3]], colourEvery: 3 },
  { name: "E", items: [["3rule", 8], ["keep", 3], ["cancel", 3], ["seriesmid", 2], ["odd", 4]], colourEvery: 3 },
];
/** Kinds that can show 8 choices (the others always show 6). */
export const EIGHT_OK: Kind[] = ["1rule", "2rule", "3rule", "series", "seriesmid", "odd", "number", "mirror"];
/** Parts that show 8 choices by default in a 2024+ mock (like Raven's SPM: 6 early, 8 later). A setting. */
export const EIGHT_PARTS = ["C", "D", "E"];
/* Classic (before 2020): matrices and series only, the older puzzle types, 6 choices. Four parts of 12, easy to hard. */
const BLOCKS_CLASSIC: { name: string; items: [Kind, number][]; colourEvery?: number }[] = [
  { name: "A", items: [["picture", 3], ["2x2", 6], ["series", 3]] },
  { name: "B", items: [["2x2two", 4], ["1rule", 6], ["motion", 2]] },
  { name: "C", items: [["2rule", 7], ["join", 3], ["number", 2]] },
  { name: "D", items: [["3rule", 6], ["keep", 3], ["cancel", 3]] },
];
export const MODES: Record<MockMode, { label: string; minutes: number; questions: number; parts: number; era: string }> = {
  "2024": { label: "100 in 60", minutes: 60, questions: 100, parts: 5, era: "Current format (reported by recent candidates)" },
  classic: { label: "Classic 48 in 20", minutes: 20, questions: 48, parts: 4, era: "Older format (before 2020)" },
};
/** Seconds a question at mock pace: 36 s now (100 in 60), 25 s in the parked classic format. */
export const mockPaceOf = (mode: MockMode) => (MODES[mode].minutes * 60) / MODES[mode].questions;
function fillQ(kind: Kind, r: Rng, settings: { colour?: boolean; options?: number } | null): Question | null {
  let q: Question | null = null, t = 0;
  while (!q && t++ < 20) q = make(kind, Math.floor(r() * 1e9), settings);
  return q;
}
/** A whole mock paper from one seed: 100 questions in parts A to E (classic: 48 in A to D), getting harder. */
export function mock(seed: number, mode: MockMode, opts?: { options?: number }): Question[] {
  const r = makeRng(seed), out: Question[] = [];
  /* choices: options 8 = 8 wherever possible, 6 = always 6, unset = 6 in parts A and B, 8 in parts C to E */
  const eightFor = (part: string, k: Kind) => mode !== "classic" && EIGHT_OK.includes(k) && (opts?.options === 8 || (opts?.options !== 6 && opts?.options !== 5 && EIGHT_PARTS.includes(part)));
  const blocks = mode === "classic" ? BLOCKS_CLASSIC : BLOCKS_2024;
  blocks.forEach((b) => {
    let n = 0;
    b.items.forEach((it) => {
      for (let i = 0; i < it[1]; i++) {
        const colourOk = /rule$/.test(it[0]) || it[0] === "series" || it[0] === "seriesmid";
        const settings = { colour: !!(colourOk && b.colourEvery && n % b.colourEvery === 1), options: opts?.options === 5 ? 5 : eightFor(b.name, it[0]) ? 8 : 6 };
        const q = fillQ(it[0], r, settings);
        if (q) { q.block = b.name; out.push(q); }
        n++;
      }
    });
  });
  // within each block keep easy to hard
  out.sort((a, b) => (a.block === b.block ? a.difficulty - b.difficulty : a.block! < b.block! ? -1 : 1));
  return out;
}

/* ---------------- drawing (SVG strings) ---------------- */
const POS9 = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] as [number, number][];
const COUNT_LAYOUT: Record<number, number[]> = { // which of the 9 slots to use for each count (symmetric, easy to count)
  1: [4], 2: [3, 5], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};
function shapePath(shape: number, cx: number, cy: number, rad: number, rotDeg: number, fill: string): string {
  const st = ' fill="' + fill + '" stroke="#111" stroke-width="2.6" stroke-linejoin="round"';
  if (shape === -1) { // arrow glyph, rotated
    return '<g transform="rotate(' + rotDeg + " " + cx + " " + cy + ')"><path d="M' + cx + " " + (cy + rad) + " L" + cx + " " + (cy - rad * 0.55) + '" stroke="#111" stroke-width="4" stroke-linecap="round"/><path d="M' + (cx - rad * 0.55) + " " + (cy - rad * 0.2) + " L" + cx + " " + (cy - rad) + " L" + (cx + rad * 0.55) + " " + (cy - rad * 0.2) + ' Z"' + st + "/></g>";
  }
  const name = SHAPES[shape]!;
  if (name === "circle") return '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rad * 0.9) + '"' + st + "/>";
  const k = ({ square: 4, triangle: 3, pentagon: 5, hexagon: 6, diamond: 4 } as Record<string, number>)[name]!;
  const off = name === "square" ? Math.PI / 4 : 0, rr = name === "triangle" ? rad * 1.08 : name === "square" ? rad * 1.12 : rad;
  const pts: string[] = [];
  for (let i = 0; i < k; i++) { const a = -Math.PI / 2 + off + (i * 2 * Math.PI) / k; pts.push((cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a) + (name === "triangle" ? rad * 0.15 : 0)).toFixed(1)); }
  return '<polygon points="' + pts.join(" ") + '"' + st + "/>";
}
/** One grid cell or option as an SVG string (size in px). */
export function cellSVG(c: Cell, size = 100): string {
  let g = "";
  if (c.ins !== undefined) {
    g += insGlyph(c.ins);
  } else if (c.ov !== undefined) {
    g += ovDrawing(c.ov);
  } else if (c.num !== undefined) {
    const t = String(c.num), fs = t.length > 2 ? 34 : 42;
    g += '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Figtree, Arial, sans-serif" font-weight="700" font-size="' + fs + '" fill="#111">' + t + "</text>";
  } else if (c.segs !== undefined) {
    g += '<circle cx="50" cy="50" r="3" fill="#111"/>';
    for (let s = 0; s < 12; s++) if (c.segs & (1 << s)) { const L = SEGS[s]!; g += '<line x1="' + L[0] + '" y1="' + L[1] + '" x2="' + L[2] + '" y2="' + L[3] + '" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>'; }
  } else if (c.dot !== undefined) {
    g += '<rect x="14" y="14" width="72" height="72" fill="none" stroke="#111" stroke-width="2.4"/>';
    const p = POS9[c.dot]!;
    g += '<rect x="' + (19 + p[0] * 22) + '" y="' + (19 + p[1] * 22) + '" width="18" height="18" fill="' + FILLS[c.dfill!] + '" stroke="#111" stroke-width="2"/>';
  } else {
    const n = c.count!, slots = COUNT_LAYOUT[n] || [4];
    const single = n === 1, rad = single ? 38 * SIZES[c.size!]! : (n === 2 ? 19 : n <= 4 ? 12 : 9.5) * (SIZES[c.size!]! / 0.62);
    slots.forEach((sl) => {
      const p = POS9[sl]!;
      const cx = single ? 50 : 50 + (p[0] - 1) * (n === 2 ? 26 : 28), cy = single ? 50 : 50 + (p[1] - 1) * 28;
      g += shapePath(c.shape!, cx, cy, rad, c.rot! * 45, c.pal ? COLOURS[c.fill!]! : FILLS[c.fill!]!);
    });
  }
  return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}

/* ---------------- self-checks (used by the tests) ---------------- */
/** Problems with a question; an empty list means it is fine. */
export function check(q: Pick<Question, "type" | "cells" | "options" | "answerIndex" | "answerCell" | "gap" | "texture"> & { rules?: Rule[] }): string[] {
  const problems: string[] = [];
  const sigs = q.options.map(sig);
  if (new Set(sigs).size !== sigs.length) problems.push("two options look the same");
  if (sig(q.options[q.answerIndex]) !== sig(q.answerCell)) problems.push("answer does not match the grid");
  if (q.type === "attr" || q.type === "series" || q.type === "mirror") {
    // options-only check: does a "most common value" vote pick the answer alone?
    const votes = q.options.map(() => 0);
    ATTRS.forEach((a) => {
      const cnt: Record<string, number> = {};
      q.options.forEach((o) => { const k = String(o[a]); cnt[k] = (cnt[k] || 0) + 1; });
      const max = Math.max(...Object.values(cnt));
      q.options.forEach((o, i) => { if (cnt[String(o[a])] === max) votes[i]!++; });
    });
    const top = Math.max(...votes);
    if (votes.filter((v) => v === top).length === 1 && votes[q.answerIndex] === top) problems.push("answer guessable from options alone");
    const amb = q.type === "series" ? seriesAmbiguity(q) : ambiguity(q); if (amb) problems.push(amb);
  }
  if (q.type === "odd") { const amb = oddAmbiguity(q); if (amb) problems.push(amb); }
  if (q.type === "lines" && q.cells) { const amb = linesAmbiguity(q.cells, (q as { rules?: Rule[] }).rules); if (amb) problems.push(amb); }
  if (q.type === "texture" && q.texture) {
    const preds = texturePredictions(q.texture.cells, q.texture.hole);
    if (!preds.length || preds.some((x) => x !== sig(q.answerCell.patch))) problems.push("the pattern fits more than one piece");
    if (q.options.some((o, i) => i !== q.answerIndex && preds.includes(sig(o.patch)))) problems.push("a wrong piece also fits");
  }
  if (q.type === "number" && q.cells) {
    const row = q.cells[0]!.map((c) => c.num!), preds = numberPredictions(row.slice(0, -1));
    if (!preds.length || preds.some((x) => x !== q.answerCell.num)) problems.push("the numbers fit more than one rule");
  }
  if (q.type === "mirror" && q.cells) {
    const cells = q.cells;
    if ([0, 1, 2].some((i) => at(cells, i, 2).rot !== flip(at(cells, i, 0).rot ?? 0))) problems.push("a row is not a mirror image");
    if ([0, 1].every((i) => at(cells, i, 2).rot === at(cells, i, 0).rot)) problems.push("a plain copy also explains the rows");
  }
  return problems;
}

export const GATGEN_VERSION = "v5 (2 Nov 2026)";

/* ================================================================================================
 * v4 additions (1 Nov 2026): five more puzzle types seen in 2024 and 2025 candidate reports
 * ("Next in Sequence", "Middle Shape Selection", figure classification, number series) plus a
 * mirror grid, and maths-style help for every question (2 hints + a worked solution).
 * New builders only add code paths: older kinds use the random numbers exactly as before,
 * so their seeds still rebuild the same puzzles.
 * ============================================================================================== */

const DIRS = ["up", "up and to the right", "right", "down and to the right", "down", "down and to the left", "left", "up and to the left"];
const COLOUR_NAMES = ["yellow", "blue", "orange"];
const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const featureName = (a: string, colour: boolean) => (a === "fill" && colour ? "colour" : FEATURE_NAMES[a as Attr] ?? a);
function valueName(a: Attr, v: number, colour: boolean): string {
  if (a === "shape") return v === -1 ? "an arrow" : "a " + SHAPES[v];
  if (a === "size") return SIZE_NAMES[v]!;
  if (a === "fill") return (colour ? COLOUR_NAMES : FILL_NAMES)[v]!;
  if (a === "count") return NUMBER_WORDS[v] ?? String(v);
  return "pointing " + DIRS[mod(v, 8)];
}
/** "two large grey hexagons", "one black arrow pointing left". */
export function describeCell(c: Cell, colour: boolean): string {
  if (c.num !== undefined) return String(c.num);
  if (c.shape === undefined) return "that picture";
  const n = c.count ?? 1, arrow = c.shape === -1;
  const noun = arrow ? "arrow" : SHAPES[c.shape]!;
  const plural = n === 1 ? noun : noun === "circle" ? "circles" : noun + "s";
  return (NUMBER_WORDS[n] ?? String(n)) + " " + SIZE_NAMES[c.size ?? 1] + " " + (colour ? COLOUR_NAMES : FILL_NAMES)[c.fill ?? 0] + " " + plural + (arrow ? " pointing " + DIRS[mod(c.rot ?? 0, 8)] : "");
}

/* ---------------- Next in the row, Fill the middle ---------------- */
// A row of 5 pictures. "series": the 5th is hidden. "seriesmid": the 3rd is hidden.
// Rules per feature: step (count up/down, arrow turning), cycle (3 values repeating) or alt (2 values taking turns).
// The middle gap never uses cycles: with 2 + 2 pictures shown, a cycle of three would leave the gap undecided.
type SRule = [Attr, "step" | "cycle" | "alt"];
const SERIES_RECIPES: Record<"end" | "mid", SRule[][]> = {
  end: [
    [["count", "step"]], [["rot", "step"]], [["fill", "cycle"]], [["size", "cycle"]], [["shape", "cycle"]],
    [["count", "step"], ["fill", "cycle"]], [["rot", "step"], ["fill", "alt"]], [["shape", "cycle"], ["size", "alt"]], [["count", "step"], ["shape", "alt"]], [["size", "cycle"], ["fill", "alt"]],
  ],
  mid: [
    [["count", "step"]], [["rot", "step"]], [["fill", "alt"]], [["shape", "alt"]],
    [["count", "step"], ["fill", "alt"]], [["rot", "step"], ["size", "alt"]], [["shape", "alt"], ["count", "step"]],
  ],
};
const SERIES_LEN = 5;
function seriesValues(a: Attr, kind: SRule[1], r: Rng, rule: Rule): number[] | null {
  const out: number[] = [];
  if (kind === "step" && a === "count") {
    const step = r.pick([1, 1, 2]) * r.pick([1, -1]);
    const lo = step > 0 ? 1 : 1 - step * (SERIES_LEN - 1), hi = step > 0 ? 9 - step * (SERIES_LEN - 1) : 9;
    if (lo > hi) return null;
    const b = r.int(lo, hi);
    for (let i = 0; i < SERIES_LEN; i++) out.push(b + step * i);
    rule.step = step;
  } else if (kind === "step") { // rot
    const st = r.pick([1, 2, 3]) * r.pick([1, -1]), b = r.int(0, 7);
    for (let i = 0; i < SERIES_LEN; i++) out.push(mod(b + st * i, 8));
    rule.step = st;
  } else if (kind === "cycle") {
    const set = r.shuffle(range(RANGE[a])).slice(0, 3);
    for (let i = 0; i < SERIES_LEN; i++) out.push(set[i % 3]!);
    rule.set = set;
  } else {
    const set = r.shuffle(range(RANGE[a])).slice(0, 2);
    for (let i = 0; i < SERIES_LEN; i++) out.push(set[i % 2]!);
    rule.set = set;
  }
  return out;
}
function buildSeries(mid: boolean, r: Rng, cfg: Settings): Built | null {
  const gapAt = mid ? 2 : SERIES_LEN - 1;
  for (let tries = 0; tries < 200; tries++) {
    const recipe = r.pick(SERIES_RECIPES[mid ? "mid" : "end"]);
    if (cfg.colour && !recipe.some((x) => x[0] === "fill")) continue;
    const arrows = recipe.some((x) => x[0] === "rot");
    const base: Cell = { shape: arrows ? -1 : r.int(0, SHAPES.length - 1), size: r.pick([1, 2]), fill: r.int(0, 2), count: 1, rot: 0 };
    if (cfg.colour) base.pal = 1;
    const row: Cell[] = range(SERIES_LEN).map(() => clone(base)), rules: Rule[] = [];
    let ok = true;
    recipe.forEach(([a, kind]) => {
      const rule: Rule = { attr: a, kind };
      const vals = seriesValues(a, kind, r, rule);
      if (!vals) { ok = false; return; }
      vals.forEach((v, i) => put(row[i]!, a, v));
      rules.push(rule);
    });
    if (!ok) continue;
    if (arrows && row.some((c) => (c.count ?? 1) > 2)) continue;
    const ans = row[gapAt]!, shown = row.filter((_, i) => i !== gapAt);
    const ruled = recipe.map((x) => x[0]);
    const opts = balancedOptions(ans, ruled, shown, r, cfg, arrows);
    if (!opts) continue;
    const q = finish("series", [row], opts, rules, r, cfg);
    q.answerCell = ans;
    if (mid) q.gap = [0, gapAt];
    q.explanation = "Along the row, " + rules.map((x) => seriesSentence(x, cfg.colour)).join("; and ") + ".";
    q.difficulty = (mid ? 2 : 1.5) + (rules.length - 1) * 2.5 + (arrows ? 1 : 0);
    if (seriesAmbiguity(q)) continue;
    return q;
  }
  return null;
}
function seriesSentence(x: Rule, colour: boolean): string {
  const f = featureName(x.attr, colour), st = x.step ?? 0;
  if (x.kind === "step" && x.attr === "count") return "the number of shapes goes " + (st > 0 ? "up" : "down") + " by " + Math.abs(st) + " each step";
  if (x.kind === "step") return "the arrow turns " + Math.abs(st) * 45 + " degrees " + (st > 0 ? "clockwise" : "anticlockwise") + " each step";
  const names = (x.set ?? []).map((v) => valueName(x.attr as Attr, v, colour).replace(/^an? /, ""));
  if (x.kind === "cycle") return "the " + f + " repeats in a cycle of three (" + names.join(", ") + ", then again)";
  return "the " + f + " takes turns (" + names.join(", ") + ", " + names[0] + ", ...)";
}
/** Options like the 3x3 puzzles: vary two features (2 x 3 = 6) or three (2 x 2 x 2 = 8), every value equally often. */
function balancedOptions(ans: Cell, ruled: Attr[], seen: Cell[], r: Rng, cfg: Settings, arrows: boolean): Cell[] | null {
  const pool = ATTRS.filter((a) => !(a === "shape" && arrows) && !(a === "rot" && !arrows) && !(a === "count" && arrows && (ans.count ?? 1) > 1));
  const order = r.shuffle(ruled.filter((a) => pool.includes(a))).concat(r.shuffle(pool.filter((a) => !ruled.includes(a))));
  const alts = (a: Attr, n: number): number[] | null => {
    const v = val(ans, a), inSeen: number[] = [];
    seen.forEach((c) => { const x = val(c, a); if (x !== v && !inSeen.includes(x)) inSeen.push(x); });
    const all: number[] = [];
    if (a === "count") { for (let c = 1; c <= 9; c++) if (c !== v && Math.abs(c - v) <= 3 && !(arrows && c > 2)) all.push(c); }
    else if (a === "rot") [1, 2, 4, 6, 7].forEach((d) => all.push(mod(v + d, 8)));
    else for (let x = 0; x < RANGE[a]; x++) if (x !== v) all.push(x);
    const cand = r.shuffle(inSeen).concat(r.shuffle(all.filter((x) => !inSeen.includes(x))));
    return cand.length < n ? null : cand.slice(0, n);
  };
  const out: Cell[] = [];
  if (cfg.nOpt === 8) {
    if (order.length < 3) return null;
    const [A, B, C] = [order[0]!, order[1]!, order[2]!], a1 = alts(A, 1), b1 = alts(B, 1), c1 = alts(C, 1);
    if (!a1 || !b1 || !c1) return null;
    [val(ans, A), a1[0]!].forEach((a) => [val(ans, B), b1[0]!].forEach((b) => [val(ans, C), c1[0]!].forEach((c) => { const o = clone(ans); put(o, A, a); put(o, B, b); put(o, C, c); out.push(o); })));
  } else {
    if (order.length < 2) return null;
    const A = order[0]!, B = order[1]!, a1 = alts(A, 1), b2 = alts(B, 2);
    if (!a1 || !b2) return null;
    [val(ans, A), a1[0]!].forEach((a) => [val(ans, B), ...b2].forEach((b) => { const o = clone(ans); put(o, A, a); put(o, B, b); out.push(o); }));
  }
  return new Set(out.map(sig)).size === out.length ? out : null;
}
/** Null when exactly one option fits every simple rule that explains the shown pictures. */
function seriesAmbiguity(q: Pick<Question, "cells" | "options" | "answerIndex" | "gap">): string | null {
  const row = q.cells?.[0];
  if (!row) return "no row";
  const h = q.gap ? q.gap[1] : row.length - 1;
  const idx = range(row.length).filter((i) => i !== h);
  const preds = {} as Record<Attr, Set<number>>;
  ATTRS.forEach((a) => {
    const v = (i: number) => val(row[i]!, a), P = new Set<number>();
    if (idx.every((i) => v(i) === v(idx[0]!))) P.add(v(idx[0]!));
    // a straight step (turning wraps round after 8)
    const [i0, i1] = [idx[0]!, idx[1]!];
    const raw = (v(i1) - v(i0)) / (i1 - i0);
    for (const d of a === "rot" ? range(8) : Number.isInteger(raw) ? [raw] : []) {
      const f = (i: number) => (a === "rot" ? mod(v(i0) + d * (i - i0), 8) : v(i0) + d * (i - i0));
      if (idx.every((i) => f(i) === v(i))) P.add(f(h));
    }
    for (const p of [2, 3]) {
      const same = idx.filter((i) => i % p === h % p);
      if (same.length && idx.every((i) => idx.every((j) => i % p !== j % p || v(i) === v(j)))) P.add(v(same[0]!));
    }
    preds[a] = P;
  });
  const fits = q.options.map((o) => ATTRS.every((a) => preds[a].has(val(o, a))));
  if (!fits[q.answerIndex]) return "answer not explained by a simple rule";
  if (fits.filter(Boolean).length > 1) return "more than one option fits a simple rule";
  return null;
}

/* ---------------- Odd one out (figure classification) ---------------- */
// All pictures but one share a feature value (or, hardest, all have an even number of shapes).
// Every other feature value appears at least twice, so no other picture stands out.
type OddRule = "shape" | "fill" | "size" | "count" | "rot" | "even";
const ODD_RULES: OddRule[] = ["shape", "fill", "size", "count", "rot", "even"];
const ODD_DIFF: Record<OddRule, number> = { shape: 1.5, fill: 1.5, size: 2.5, count: 3, rot: 4, even: 5 };
function pairsPattern(values: number[], n: number, r: Rng): number[] | null {
  // n slots, each value used 2+ times
  const k = Math.min(values.length, Math.floor(n / 2));
  if (k < 2) return null;
  const vs = r.shuffle(values).slice(0, k), out: number[] = [];
  for (let i = 0; i < n; i++) out.push(vs[i % k]!);
  return r.shuffle(out);
}
function buildOdd(r: Rng, cfg: Settings): Built | null {
  const n = cfg.nOpt;
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(cfg.colour ? (["fill", "shape", "count"] as OddRule[]) : ODD_RULES);
    const arrows = rule === "rot";
    const figs: Cell[] = range(n).map(() => ({ shape: arrows ? -1 : 0, size: 1, fill: 0, count: 1, rot: 0, ...(cfg.colour ? { pal: 1 } : {}) }));
    const odd = r.int(0, n - 1);
    // the shared feature
    if (rule === "even") {
      const ev = pairsPattern([2, 4, 6], n - 1, r), od = r.pick([1, 3, 5]);
      if (!ev) continue;
      let e = 0;
      figs.forEach((f, i) => { f.count = i === odd ? od : ev[e++]!; });
    } else {
      const a: Attr = rule;
      const vals = a === "count" ? [1, 2, 3, 4] : range(RANGE[a]);
      const [v, w] = r.shuffle(vals);
      figs.forEach((f, i) => put(f, a, i === odd ? w! : v!));
    }
    // two other features vary, each value 2+ times
    const free: Attr[] = (arrows ? ["fill", "size"] : (["shape", "fill", "size", "count"] as Attr[]).filter((a) => a !== rule && !(rule === "even" && a === "count")));
    const vary = r.shuffle(free).slice(0, 2);
    let ok = true;
    vary.forEach((a) => {
      const pat = pairsPattern(a === "count" ? [1, 2, 3, 4] : range(RANGE[a]), n, r);
      if (!pat) { ok = false; return; }
      figs.forEach((f, i) => put(f, a, pat[i]!));
    });
    if (!ok || new Set(figs.map(sig)).size !== n) continue;
    if (arrows && figs.some((f) => (f.count ?? 1) > 2)) continue;
    const opts = [figs[odd]!, ...figs.filter((_, i) => i !== odd)];
    const fname = rule === "even" ? "number of shapes" : featureName(rule, cfg.colour);
    const shared = rule === "even" ? "an even number of shapes (2, 4 or 6)" : rule === "rot" ? "an arrow " + valueName("rot", figs[(odd + 1) % n]!.rot!, false) : valueName(rule, val(figs[(odd + 1) % n]!, rule), cfg.colour).replace(/^(an? )?/, "the same " + fname + ": ").replace(": one", ": one shape").replace(/: (two|three|four)$/, ": $1 shapes");
    const tags = opts.map((o, k) => (k === 0 ? "Right: it is the only one that breaks the rule." : rule === "even" ? "This one has an even number of shapes, like most of the others." : "This one has the same " + fname + " as most of the others."));
    // finish() shuffles; the answer is opts[0], the odd figure
    const q = finish("odd", null, opts, [{ attr: rule === "even" ? "count" : rule, kind: rule === "even" ? "even" : "odd", value: rule === "even" ? undefined : val(figs[(odd + 1) % n]!, rule as Attr) }], r, cfg, tags);
    q.answerCell = figs[odd]!;
    q.explanation = "All the pictures but one have " + shared + ". The odd one out has " + (rule === "even" ? "an odd number" : "a different " + fname) + ".";
    q.difficulty = ODD_DIFF[rule];
    if (oddAmbiguity(q)) continue;
    return q;
  }
  return null;
}
function oddAmbiguity(q: Pick<Question, "options" | "answerIndex">): string | null {
  const stand = new Set<number>();
  ATTRS.forEach((a) => {
    const cnt: Record<string, number> = {};
    q.options.forEach((o) => { const k = String(o[a]); cnt[k] = (cnt[k] || 0) + 1; });
    q.options.forEach((o, i) => { if (cnt[String(o[a])] === 1) stand.add(i); });
  });
  const par = q.options.map((o) => (o.count ?? 1) % 2);
  [0, 1].forEach((p) => { const m = par.filter((x) => x === p).length; if (m === 1) stand.add(par.indexOf(p)); });
  if (!stand.has(q.answerIndex)) return "the odd one out does not stand out";
  if (stand.size > 1) return "more than one picture stands out";
  return null;
}

/* ---------------- Number series ---------------- */
type NumRule = "add" | "sub" | "times" | "alt" | "grow" | "square" | "fib" | "two";
const NUM_DIFF: Record<NumRule, number> = { add: 1.5, sub: 2, times: 3.5, alt: 4.5, grow: 4.5, square: 5.5, fib: 6, two: 6.5 };
const NUM_SHOWN = 5;
function numberSeq(rule: NumRule, r: Rng): { seq: number[]; info: Rule; h2: string } {
  const seq: number[] = [], L = NUM_SHOWN + 1, info: Rule = { attr: "num", kind: rule };
  let h2 = "";
  if (rule === "add") { const a = r.int(1, 20), d = r.int(2, 9); for (let i = 0; i < L; i++) seq.push(a + d * i); info.step = d; h2 = "The gaps are all +" + d + "."; }
  else if (rule === "sub") { const a = r.int(60, 99), d = r.int(3, 9); for (let i = 0; i < L; i++) seq.push(a - d * i); info.step = -d; h2 = "The gaps are all -" + d + "."; }
  else if (rule === "times") { const k = r.pick([2, 3]), a = k === 2 ? r.int(1, 9) : r.int(1, 3); for (let i = 0; i < L; i++) seq.push(a * k ** i); info.step = k; h2 = "The gaps grow fast. Compare each number with the one before: each is " + k + " times bigger."; }
  else if (rule === "alt") { const a = r.int(1, 20), p = r.int(1, 9); let q = r.int(1, 9); if (q === p) q = p === 9 ? 1 : p + 1; seq.push(a); for (let i = 1; i < L; i++) seq.push(seq[i - 1]! + (i % 2 ? p : q)); info.set = [p, q]; h2 = "The gaps take turns: +" + p + ", +" + q + ", +" + p + ", +" + q + "."; }
  else if (rule === "grow") { const a = r.int(1, 15), d0 = r.int(1, 5), e = r.int(1, 3); seq.push(a); for (let i = 1; i < L; i++) seq.push(seq[i - 1]! + d0 + e * (i - 1)); info.set = [d0, e]; h2 = "The gaps are " + range(NUM_SHOWN - 1).map((i) => "+" + (d0 + e * i)).join(", ") + ": each gap is " + e + " more than the last."; }
  else if (rule === "square") { const s = r.int(1, 5), c = r.pick([0, 0, 1, -1]); for (let i = 0; i < L; i++) seq.push((i + s) ** 2 + c); info.set = [s, c]; h2 = c === 0 ? "These are square numbers: " + s + " x " + s + ", " + (s + 1) + " x " + (s + 1) + ", and so on." : "Each number is one " + (c > 0 ? "more" : "less") + " than a square number (" + s * s + ", " + (s + 1) ** 2 + ", ...)."; }
  else if (rule === "fib") { const x0 = r.int(1, 5), x1 = r.int(x0, 8); seq.push(x0, x1); for (let i = 2; i < L; i++) seq.push(seq[i - 1]! + seq[i - 2]!); h2 = "Each number is the two before it added together."; }
  else { const a = r.int(1, 20), d1 = r.int(2, 6), b = r.int(20, 60), d2 = -r.int(2, 6); for (let i = 0; i < L; i++) seq.push(i % 2 ? b + d2 * ((i - 1) / 2) : a + d1 * (i / 2)); info.set = [d1, d2]; h2 = "Look at every other number: two series take turns. One goes up by " + d1 + ", the other goes down by " + -d2 + "."; }
  return { seq, info, h2 };
}
/** Every simple rule that fits the shown numbers, and what it says comes next. */
function numberPredictions(shown: number[]): number[] {
  const out: number[] = [], n = shown.length, last = shown[n - 1]!;
  const d = shown.slice(1).map((x, i) => x - shown[i]!);
  if (d.every((x) => x === d[0])) out.push(last + d[0]!);
  if (shown.every((x) => x !== 0)) { const k = shown[1]! / shown[0]!; if (shown.every((x, i) => i === 0 || x === shown[i - 1]! * k)) out.push(last * k); }
  const dd = d.slice(1).map((x, i) => x - d[i]!);
  if (dd.every((x) => x === dd[0])) out.push(last + d[d.length - 1]! + dd[0]!);
  if (shown.every((x, i) => i < 2 || x === shown[i - 1]! + shown[i - 2]!)) out.push(last + shown[n - 2]!);
  if (d.every((x, i) => x === d[i % 2]) && d[0] !== d[1]) out.push(last + d[n % 2 === 0 ? 1 : 0]!); // gaps taking turns
  const ev = shown.filter((_, i) => i % 2 === 0), od = shown.filter((_, i) => i % 2 === 1);
  const lin = (s: number[]) => s.length > 1 && s.every((x, i) => i === 0 || x - s[i - 1]! === s[1]! - s[0]!);
  if (lin(ev) && lin(od)) { const s = n % 2 === 0 ? ev : od; out.push(s[s.length - 1]! + (s[1]! - s[0]!)); }
  [0, 1, -1].forEach((c) => { const s = shown.map((x) => Math.round(Math.sqrt(Math.max(0, x - c)))); if (shown.every((x, i) => s[i]! ** 2 + c === x && (i === 0 || s[i]! === s[i - 1]! + 1))) out.push((s[n - 1]! + 1) ** 2 + c); });
  return out;
}
function buildNumber(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(Object.keys(NUM_DIFF) as NumRule[]);
    const { seq, info, h2 } = numberSeq(rule, r);
    const ans = seq[NUM_SHOWN]!, shown = seq.slice(0, NUM_SHOWN), last = shown[NUM_SHOWN - 1]!;
    if (seq.some((x) => x < 0 || x > 999)) continue;
    const preds = numberPredictions(shown);
    if (!preds.includes(ans) || preds.some((p) => p !== ans)) continue; // one clear rule only
    // traps: keep the last gap, use the other gap, off by one or two
    const gap = last - shown[NUM_SHOWN - 2]!, cand: [number, string][] = [];
    const add = (x: number, why: string) => { if (x >= 0 && x !== ans && !cand.some((c) => c[0] === x)) cand.push([x, why]); };
    add(last + gap, "This keeps the last gap (" + (gap >= 0 ? "+" : "") + gap + ") the same, but the rule here is different.");
    if (rule === "alt" || rule === "two") add(last + (shown[NUM_SHOWN - 2]! - shown[NUM_SHOWN - 3]!), "This uses the wrong one of the two gaps.");
    if (rule === "times") add(last + (last - shown[NUM_SHOWN - 2]!) * 2, "Close: it grows the gap, but each number is multiplied, not added to.");
    if (rule === "fib") add(last + last, "This doubles the last number instead of adding the two before it.");
    r.shuffle([1, -1, 2, -2, 3, -3, 10, -10]).forEach((k) => add(ans + k, "This is " + Math.abs(k) + " " + (k > 0 ? "too many" : "too few") + ". Check the last step again."));
    const n = cfg.nOpt, picked = cand.slice(0, n - 1);
    if (picked.length < n - 1) continue;
    const opts: Cell[] = [{ num: ans }, ...picked.map((c) => ({ num: c[0] }))];
    const tags = ["Right.", ...picked.map((c) => c[1])];
    const cells: Cell[][] = [[...seq.map((x) => ({ num: x }))]];
    const q = finish("number", cells, opts, [info], r, cfg, tags);
    q.explanation = h2 + " So after " + last + " comes " + ans + ".";
    q.difficulty = NUM_DIFF[rule];
    return q;
  }
  return null;
}

/* ---------------- Mirror grid ---------------- */
// Each row: the right picture is the left one in a mirror (left-right flip). Middle column: shapes that look
// the same in a mirror. Arrows point diagonally so the flip, a copy and an upside-down flip all look different.
const MIRROR_SAFE = [0, 1, 4, 5]; // circle, square, hexagon, diamond
const flip = (rot: number) => mod(-rot, 8);
function buildMirror(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 200; tries++) {
    const bs = [r.pick([1, 2, 3, 5, 6, 7]), r.pick([1, 2, 3, 5, 6, 7]), r.pick([1, 3, 5, 7])];
    if (mod(bs[0]!, 4) === mod(bs[1]!, 4)) continue; // otherwise "turn by the same amount" would also explain rows 1 and 2
    const cells = emptyCells();
    for (let i = 0; i < 3; i++) {
      const fill = r.int(0, 2), count = r.pick([1, 1, 2]), size = r.pick([1, 2]);
      const L: Cell = { shape: -1, size, fill, count, rot: bs[i]! };
      cells[i]![0] = L;
      cells[i]![1] = { shape: r.pick(MIRROR_SAFE), size: r.pick([1, 2]), fill: r.int(0, 2), count: 1, rot: 0 };
      cells[i]![2] = { ...L, rot: flip(L.rot!) };
    }
    if (cfg.colour) each((i, j) => { at(cells, i, j).pal = 1; });
    const ans = at(cells, 2, 2), b = bs[2]!, m = flip(b);
    const rots: [number, string][] = [[m, ""], [b, "This copies the left picture without flipping it, a common trap."], [mod(m + 4, 8), "This is flipped upside down as well. A mirror only swaps left and right."]];
    if (cfg.nOpt === 8) rots.push([mod(b + 4, 8), "This is the left picture turned half a turn, not mirrored."]);
    const altFill = r.pick([0, 1, 2].filter((f) => f !== ans.fill));
    const opts: Cell[] = [], tags: string[] = [];
    [ans.fill!, altFill].forEach((f, fi) => rots.forEach(([rot, why], ri) => {
      opts.push({ ...ans, fill: f, rot });
      tags.push(ri === 0 && fi === 0 ? "Right." : fi === 0 ? why : ri === 0 ? "The direction is right, but the " + featureName("fill", cfg.colour) + " should match the left picture." : why + " The " + featureName("fill", cfg.colour) + " is also wrong.");
    }));
    const q = finish("mirror", cells, opts, [{ attr: "rot", kind: "mirror" }], r, cfg, tags);
    q.explanation = "In each row the right picture is the left one seen in a mirror: arrows that point left now point right, but up stays up. The bottom-left arrow points " + DIRS[b] + ", so its mirror image points " + DIRS[m] + ".";
    q.difficulty = 3.5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}

/* ---------------- 5 choices: drop the wrong choice that matters least, keeping every check green ---------------- */
// Tries dropping each wrong choice, weakest trap first (the one that differs from the answer in the most ways),
// and keeps the first 5-choice version that still passes check(). Letters are re-lettered A to E.
function toFive(q: Built, seed: number): Built | null {
  const wrong = q.options.map((_, k) => k).filter((k) => k !== q.answerIndex);
  const far = (o: Cell) => Object.keys({ ...o, ...q.answerCell }).filter((key) => JSON.stringify((o as Record<string, unknown>)[key]) !== JSON.stringify((q.answerCell as Record<string, unknown>)[key])).length;
  const order = wrong.slice().sort((a, b) => far(q.options[b]!) - far(q.options[a]!) || mod(a + seed, 7) - mod(b + seed, 7));
  for (const drop of order) {
    const keep = q.options.map((_, k) => k).filter((k) => k !== drop);
    const answerIndex = keep.indexOf(q.answerIndex);
    const t: Built = { ...q, options: keep.map((k) => q.options[k]!), feedback: keep.map((k) => q.feedback[k]!), answerIndex, answer: LETTERS[answerIndex]! };
    if (!check(t).length) return t;
  }
  return null;
}

/* ---------------- maths-style help: 2 hints + worked solution, from the rule data ---------------- */
function attrSentence(x: Rule, colour: boolean): string {
  let t = (RULE_TEXT[x.attr] || {})[x.kind] || "";
  const step = x.step ?? 0;
  if (x.attr === "size") t = t.replace("{dir}", step > 0 ? "bigger" : "smaller");
  if (x.attr === "fill") t = t.replace("{dir}", step > 0 ? "darker" : "lighter");
  if (x.attr === "fill" && colour) t = "each row has one yellow, one blue and one orange";
  if (x.attr === "count") t = t.replace("{dir}", step > 0 ? "up" : "down").replace("{step}", String(Math.abs(x.step || 1)));
  if (x.attr === "rot") t = t.replace("{deg}", String(Math.abs(step) * 45)).replace("{cw}", step > 0 ? "clockwise" : "anticlockwise");
  return t;
}
function changeSentence(c: [string, number, number?]): string {
  if (c[0] === "fill") return "the shading changes from " + FILL_NAMES[c[1]] + " to " + FILL_NAMES[c[2]!];
  if (c[0] === "size") return "the size changes from " + SIZE_NAMES[c[1]] + " to " + SIZE_NAMES[c[2]!];
  if (c[0] === "rot") return "the arrow turns " + Math.abs(c[1]) * 45 + " degrees " + (c[1] > 0 ? "clockwise" : "anticlockwise");
  return "the number of shapes goes up by " + c[1];
}
const listAnd = (xs: string[]) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
function helpFor(q: Built, cfg: Settings): { hints: [string, string]; solution: string[] } {
  const c = cfg.colour, ans = q.answerCell, end = "That is choice " + q.answer + ".";
  const rules = q.rules;
  if (q.type === "attr") {
    const fs = rules.map((x) => featureName(x.attr, c));
    const h1 = rules.length === 1 ? "Look along the top row. Only one feature changes: is it the shape, size, " + featureName("fill", c) + ", number or direction?" : (rules.length === 2 ? "Two" : "Three") + " features follow rules here. Check them one at a time: shape, size, " + featureName("fill", c) + ", number, direction.";
    const h2 = "Start with the " + fs[0] + ": " + attrSentence(rules[0]!, c) + ". " + (rules.length > 1 ? "Now find the rule for the " + listAnd(fs.slice(1)) + "." : "What must it be in the gap?");
    const steps = rules.map((x) => { const a = x.attr as Attr; return "The " + featureName(a, c) + ": " + attrSentence(x, c) + ". So the gap needs " + (a === "shape" ? valueName(a, val(ans, a), c) : a === "count" ? valueName(a, val(ans, a), c) + " shapes" : a === "rot" ? "an arrow " + valueName(a, val(ans, a), c) : valueName(a, val(ans, a), c)) + "."; });
    return { hints: [h1, h2], solution: [...steps, "Everything else stays the same in every cell.", "The gap is " + describeCell(ans, c) + ". " + end] };
  }
  if (q.type === "2x2") {
    const ch = rules.map((x) => changeSentence(x.detail!));
    return {
      hints: ["Compare the top-left and top-right pictures. What is different between them?", "On top, " + ch[0] + ". " + (ch.length > 1 ? "There is one more change too. Find it." : "Do the same to the bottom-left picture.")],
      solution: ["On top, " + listAnd(ch) + ".", "Make the same " + (ch.length > 1 ? "changes" : "change") + " to the bottom-left picture.", "You get " + describeCell(ans, c) + ". " + end],
    };
  }
  if (q.type === "overlay") {
    const op = OPS[rules[0]!.kind as OpName];
    return {
      hints: ["Take one row. Imagine putting the first two pictures on top of each other.", "Compare that with the third picture: " + op.text + ". Check it works in rows 1 and 2."],
      solution: ["In rows 1 and 2, " + op.text + ".", "Do the same with the first two pictures in the bottom row.", "The result has " + bits(ans.segs ?? 0) + " lines. " + end],
    };
  }
  if (q.type === "motion") {
    const p = POS9[ans.dot ?? 0]!;
    return {
      hints: ["Look down the first column. What changes about the small square as you go down?", "The row sets how high the small square sits, and the column sets how far right it is."],
      solution: ["In the bottom row the square sits " + ["at the top", "in the middle", "at the bottom"][p[1]] + " of its box.", "In the right column it sits " + ["on the left", "in the middle", "on the right"][p[0]] + ".", "Put the two together. " + end],
    };
  }
  if (q.type === "picture") {
    const bend = (v: number | undefined) => (v === 1 ? "bulge out" : v === 0 ? "pinch in" : "stay straight");
    const pat = ({ chess: "chessboard pattern", rows: "row pattern", cols: "column pattern" } as Record<string, string>)[rules[0]!.kind] ?? "pattern";
    return {
      hints: ["Follow each line from the edge of the gap. Does it bulge out or pinch in as it reaches the gap?", "Where the thick lines bulge out, the thin lines pinch in. The bulges follow a " + pat + "."],
      solution: ["The crossings follow a " + pat + ", and thick and thin lines always do the opposite.", "So in the gap the thick lines " + bend(ans.v) + " and the thin lines " + bend(ans.h) + ".", end],
    };
  }
  if (q.type === "series") {
    const mid = !!q.gap, fs = rules.map((x) => featureName(x.attr, c));
    return {
      hints: [mid ? "Look at the pictures on both sides of the gap. What changes each step, or takes turns?" : "Compare each picture with the one before it. What changes each step?", "Watch the " + fs[0] + ": along the row, " + seriesSentence(rules[0]!, c).replace(/^the [a-z ]+? (goes|turns|repeats|takes)/, "it $1") + ". " + (rules.length > 1 ? "Something else changes too: the " + listAnd(fs.slice(1)) + "." : mid ? "What fits between its neighbours?" : "Do one more step.")],
      solution: [...rules.map((x) => "Along the row, " + seriesSentence(x, c) + "."), (mid ? "The middle picture is " : "The next picture is ") + describeCell(ans, c) + ".", end],
    };
  }
  if (q.type === "odd") {
    const x = rules[0]!, f = x.kind === "even" ? "number of shapes" : featureName(x.attr, c);
    return {
      hints: ["Check one feature at a time across all the pictures: shape, size, " + featureName("fill", c) + ", number, direction.", "Look closely at the " + f + (x.kind === "even" ? ": is it odd or even?" : ". Which picture breaks the pattern?")],
      solution: [q.explanation.split(". ")[0] + ".", "Choice " + q.answer + " has " + describeCell(ans, c) + ".", "So " + q.answer + " is the odd one out."],
    };
  }
  if (q.type === "number") {
    const [h2, rest] = [q.explanation.split(" So after ")[0]!, q.explanation.split(" So after ")[1] ?? ""];
    return {
      hints: ["Write down the gap between each pair of numbers. Do the gaps show a pattern?", h2],
      solution: [h2, "So after " + rest, end],
    };
  }
  if (q.type === "instruct") {
    const ks = rules[0]!.set ?? [0, 0, 0], k3 = ks[2]!;
    return {
      hints: ["The middle picture in each row is an instruction. What does it do to the first picture to make the third?", "Find the row above with the same instruction as the bottom row. What happened to the picture there?"],
      solution: ["The bottom row's instruction is " + INS_NAMES[k3] + ".", "In the rows above it means: " + INS_MEAN[k3] + ".", "Do that to the bottom-left picture: " + describeCell(ans, c) + ". " + end],
    };
  }
  if (q.type === "lines") {
    const k = rules[0]!.kind;
    const h = k === "addsub" ? ["Compare the first and second picture in a row: what appears? Then the second and third: what goes?", "The same line is added and the same line is taken away in every row."]
      : k === "mixop" ? ["Look at the spokes in the middle and the frame around the edge separately.", "Each part follows its own rule: join, keep the shared lines, or cancel them. Find the spokes' rule first."]
      : ["Split each picture down the middle. Where does each half of the third picture come from?", "One half comes from the first picture and the other half from the second."];
    return { hints: [h[0]!, h[1]!], solution: [q.explanation, "Do the same with the bottom row.", "The result has " + bits(ans.segs ?? 0) + " lines. " + end] };
  }
  if (q.type === "hatch") {
    return {
      hints: ["The third picture puts the first two shapes on top of each other. Look at which part is shaded.", "Is the shaded part where the shapes overlap, where they don't, or all of both shapes?"],
      solution: [q.explanation, "Put the bottom two shapes on top of each other and shade them the same way.", end],
    };
  }
  if (q.type === "texture") {
    const x = rules[0]!, p = x.step ?? 0;
    const h2 = ({ checker: "Look at the pictures diagonally next to the gap: in a chessboard they match.", rows: "Look along the rows: each row is one picture. Which rows match the ones in the gap?", cols: "Look down the columns: each column is one picture. Which columns match the ones in the gap?", quad: "Find a 2 by 2 block somewhere else that repeats. The gap is the same block.", diag: "Follow the diagonals going down to the left: the pictures repeat along them.", anti: "Follow the diagonals going down to the right: the pictures repeat along them.", diag4: "Follow the diagonals going down to the left: the pictures repeat along them." } as Record<string, string>)[x.kind]!;
    return {
      hints: ["Look at the pictures around the gap. Which ones repeat, and how often?", h2],
      solution: [textureSentence(x.kind as TexRule, p), "Carry the pattern into each of the four places in the gap, one at a time.", "The piece is: top " + describeCell(ans.patch![0]!, c) + " and " + describeCell(ans.patch![1]!, c) + "; bottom " + describeCell(ans.patch![2]!, c) + " and " + describeCell(ans.patch![3]!, c) + ". " + end],
    };
  }
  // mirror
  const L = q.cells ? at(q.cells, 2, 0) : ans;
  return {
    hints: ["Compare the left and right pictures in each row. How are they related?", "The right picture is the left one seen in a mirror: left and right swap, but up and down stay."],
    solution: ["In each row the right picture mirrors the left one, with the same " + featureName("fill", c) + " and number.", "The bottom-left arrow points " + DIRS[mod(L.rot ?? 0, 8)] + ". In a mirror it points " + DIRS[mod(ans.rot ?? 0, 8)] + ".", "So the gap is " + describeCell(ans, c) + ". " + end],
  };
}

/* ================================================================================================
 * v5 (2 Nov 2026): Complete the pattern. A 5 x 5 repeating pattern of small pictures with a 2 x 2 hole
 * (the Raven set A style). The old "complete the picture" can only make 12 puzzles; this makes thousands.
 * ============================================================================================== */
const TEX = 5;
type TexRule = "checker" | "rows" | "cols" | "quad" | "diag" | "anti" | "diag4";
const TEX_DIFF: Record<TexRule, number> = { checker: 1, rows: 1.5, cols: 1.5, quad: 2.5, diag: 3, anti: 3, diag4: 3.5 };
function texIndex(rule: TexRule, p: number, r: number, c: number): number {
  if (rule === "checker") return (r + c) % 2;
  if (rule === "rows") return r % p;
  if (rule === "cols") return c % p;
  if (rule === "quad") return (r % 2) * 2 + (c % 2);
  if (rule === "diag") return (r + c) % 3;
  if (rule === "anti") return mod(r - c, 3);
  return (r + c) % 4;
}
const TEX_K: Record<TexRule, (p: number) => number> = { checker: () => 2, rows: (p) => p, cols: (p) => p, quad: () => 4, diag: () => 3, anti: () => 3, diag4: () => 4 };
const patchAt = (g: Cell[][], r: number, c: number): Cell[] => [g[r]![c]!, g[r]![c + 1]!, g[r + 1]![c]!, g[r + 1]![c + 1]!];
/** Every 2D repeat (every pr rows and pc columns) that fits the shown pictures, and the hole it predicts. */
function texturePredictions(g: Cell[][], hole: [number, number]): string[] {
  const [hr, hc] = hole, shown = (r: number, c: number) => !(r >= hr && r < hr + 2 && c >= hc && c < hc + 2);
  const out: string[] = [];
  for (let pr = 1; pr <= 4; pr++) for (let pc = 1; pc <= 4; pc++) {
    const cls = new Map<string, string>(); let ok = true;
    for (let r = 0; r < TEX && ok; r++) for (let c = 0; c < TEX && ok; c++) {
      if (!shown(r, c)) continue;
      const k = (r % pr) + "," + (c % pc), v = sig(g[r]![c]);
      if (cls.has(k) && cls.get(k) !== v) ok = false; else cls.set(k, v);
    }
    if (!ok) continue;
    const pred: string[] = [];
    for (const [r, c] of [[hr, hc], [hr, hc + 1], [hr + 1, hc], [hr + 1, hc + 1]] as [number, number][]) { const v = cls.get((r % pr) + "," + (c % pc)); if (v === undefined) { ok = false; break; } pred.push(v); }
    if (ok) out.push("[" + pred.join(",") + "]");
  }
  return out;
}
function buildTexture(r: Rng, cfg: Settings): Built | null {
  const rules: TexRule[] = ["checker", "rows", "cols", "quad", "diag", "anti", "diag4"];
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(rules), p = rule === "rows" || rule === "cols" ? r.pick([2, 3]) : 0, k = TEX_K[rule](p);
    const arrows = r() < 0.3;
    // k different small pictures: vary shape (or direction for arrows) and shading
    const motifs: Cell[] = [];
    const shapes = r.shuffle(range(SHAPES.length)), dirs = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let i = 0; i < k; i++) motifs.push(arrows ? { shape: -1, size: 1, fill: r.int(0, 2), count: 1, rot: dirs[i]! } : { shape: shapes[i % shapes.length]!, size: 1, fill: r.int(0, 2), count: 1, rot: 0 });
    if (new Set(motifs.map(sig)).size !== k) continue;
    if (cfg.colour) motifs.forEach((m) => { m.pal = 1; });
    const g: Cell[][] = range(TEX).map((rr) => range(TEX).map((cc) => clone(motifs[texIndex(rule, p, rr, cc)]!)));
    const hole: [number, number] = [r.int(1, TEX - 3), r.int(1, TEX - 3)];
    const ans = patchAt(g, hole[0], hole[1]);
    const preds = texturePredictions(g, hole);
    if (!preds.length || preds.some((x) => x !== sig(ans))) continue;
    // wrong pieces: shifted by one (looks right locally), mirrored, a wrong small picture, a wrong shading
    const cand: [Cell[], string][] = [];
    const add = (pc: Cell[], why: string) => { if (sig(pc) !== sig(ans) && !cand.some((x) => sig(x[0]) === sig(pc))) cand.push([pc, why]); };
    const shifted = (dr: number, dc: number) => [0, 1, 2, 3].map((i) => clone(motifs[texIndex(rule, p, hole[0] + (i >> 1) + dr, hole[1] + (i & 1) + dc)]!));
    add(shifted(0, 1), "This piece is one step too far to the right: it would fit the pattern next to the gap, not in it.");
    add(shifted(1, 0), "This piece is one step too low: check the row above the gap.");
    add([ans[1]!, ans[0]!, ans[3]!, ans[2]!], "This is the right piece flipped left to right.");
    add([ans[3]!, ans[2]!, ans[1]!, ans[0]!], "This is the right piece turned upside down.");
    add(shifted(1, 1), "This piece is one step off diagonally.");
    const swapAt = r.int(0, 3), other = motifs.find((m) => sig(m) !== sig(ans[swapAt]))!;
    add(ans.map((m, i) => (i === swapAt ? clone(other) : m)), "One small picture in this piece is wrong.");
    const fillAt = r.int(0, 3);
    add(ans.map((m, i) => (i === fillAt ? { ...m, fill: mod((m.fill ?? 0) + 1, 3) } : m)), "One small picture has the wrong " + (cfg.colour ? "colour" : "shading") + ".");
    const fillAt2 = mod(fillAt + 2, 4);
    add(ans.map((m, i) => (i === fillAt2 ? { ...m, fill: mod((m.fill ?? 0) + 2, 3) } : m)), "One small picture has the wrong " + (cfg.colour ? "colour" : "shading") + ".");
    const n = cfg.nOpt;
    if (cand.length < n - 1) continue;
    const picked = [cand[0]!, ...r.shuffle(cand.slice(1))].slice(0, n - 1); // always keep the one-step shift: the classic trap
    const opts: Cell[] = [{ patch: ans }, ...picked.map((x) => ({ patch: x[0] }))];
    const q = finish("texture", null, opts, [{ attr: "pattern", kind: rule, step: p }], r, cfg, ["Right.", ...picked.map((x) => x[1])]);
    q.texture = { cells: g, hole };
    q.answerCell = { patch: ans };
    q.explanation = textureSentence(rule, p) + " Carry it on into the gap.";
    q.difficulty = TEX_DIFF[rule] + (arrows ? 0.5 : 0);
    return q;
  }
  return null;
}
function textureSentence(rule: TexRule, p: number): string {
  return ({
    checker: "Two pictures take turns like a chessboard, in every row and every column.",
    rows: "Each row is one picture, and the rows repeat every " + p + " rows.",
    cols: "Each column is one picture, and the columns repeat every " + p + " columns.",
    quad: "A 2 by 2 block of four pictures repeats across and down.",
    diag: "Three pictures repeat along the diagonals, going down to the left.",
    anti: "Three pictures repeat along the diagonals, going down to the right.",
    diag4: "Four pictures repeat along the diagonals, going down to the left.",
  } as Record<TexRule, string>)[rule];
}
/** Complete the pattern: the whole picture with the hole (size in px). reveal = show the right piece in the hole. */
export function textureSVG(q: Question, size = 300, reveal = false): string {
  const t = q.texture!, s = 60;
  let g = '<rect width="300" height="300" fill="#fff"/>';
  t.cells.forEach((row, r) => row.forEach((c, k) => {
    const inHole = r >= t.hole[0] && r < t.hole[0] + 2 && k >= t.hole[1] && k < t.hole[1] + 2;
    if (inHole && !reveal) return;
    g += cellSVG(c, s).replace(/^<svg viewBox="0 0 100 100" width="\d+" height="\d+" aria-hidden="true">/, '<svg x="' + k * s + '" y="' + r * s + '" width="' + s + '" height="' + s + '" viewBox="0 0 100 100">');
  }));
  const hx = t.hole[1] * s, hy = t.hole[0] * s;
  g += reveal ? '<rect x="' + hx + '" y="' + hy + '" width="120" height="120" fill="none" stroke="#2fb5a5" stroke-width="3"/>'
    : '<rect x="' + (hx + 2) + '" y="' + (hy + 2) + '" width="116" height="116" fill="#fffdf6" stroke="#c87a1e" stroke-width="3" stroke-dasharray="8 6"/><text x="' + (hx + 60) + '" y="' + (hy + 76) + '" text-anchor="middle" font-size="44" fill="#c87a1e" font-family="Arial">?</text>';
  return '<svg viewBox="0 0 300 300" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}
/** One choice for complete the pattern: a 2 x 2 piece. */
export function texturePatchSVG(o: Cell, size = 84): string {
  let g = '<rect width="120" height="120" fill="#fff"/>';
  (o.patch ?? []).forEach((c, i) => { g += cellSVG(c, 60).replace(/^<svg viewBox="0 0 100 100" width="\d+" height="\d+" aria-hidden="true">/, '<svg x="' + (i & 1) * 60 + '" y="' + (i >> 1) * 60 + '" width="60" height="60" viewBox="0 0 100 100">'); });
  return '<svg viewBox="0 0 120 120" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}

/* ================================================================================================
 * v5: instruction picture, add then take away, overlap shading, two line rules, half and half.
 * ============================================================================================== */

/* ---------- Instruction picture ---------- */
export const INS_NAMES = ["a curved arrow going clockwise", "a curved arrow going anticlockwise", "a mirror line", "a black and white circle"];
const INS_MEAN = ["turn the picture a quarter turn clockwise", "turn the picture a quarter turn anticlockwise", "flip the picture left to right, like a mirror", "swap black and white"];
function applyIns(c: Cell, k: number): Cell {
  if (k === 0) return { ...c, rot: mod((c.rot ?? 0) + 2, 8) };
  if (k === 1) return { ...c, rot: mod((c.rot ?? 0) - 2, 8) };
  if (k === 2) return { ...c, rot: mod(-(c.rot ?? 0), 8) };
  return { ...c, fill: c.fill === 0 ? 2 : 0 };
}
function insGlyph(k: number): string {
  const st = 'fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"';
  if (k === 0 || k === 1) {
    const cw = k === 0;
    return '<path d="M28 62 A24 24 0 1 1 72 62" ' + st + ' transform="' + (cw ? "" : "translate(100 0) scale(-1 1)") + '"/><path d="' + (cw ? "M72 62 L62 52 M72 62 L80 50" : "M28 62 L38 52 M28 62 L20 50") + '" ' + st + "/>";
  }
  if (k === 2) return '<line x1="50" y1="14" x2="50" y2="86" stroke="#111" stroke-width="3" stroke-dasharray="7 5"/><path d="M40 50 H16 M16 50 L24 42 M16 50 L24 58 M60 50 H84 M84 50 L76 42 M84 50 L76 58" ' + st + "/>";
  return '<circle cx="50" cy="50" r="28" fill="#fff" stroke="#111" stroke-width="3"/><path d="M50 22 A28 28 0 0 1 50 78 Z" fill="#1f1f1f"/>';
}
function buildInstruct(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 200; tries++) {
    const [k1, k2] = r.shuffle([0, 1, 2, 3]) as [number, number];
    const k3 = r.pick([k1, k2]);
    const mk = (rot: number): Cell => ({ shape: -1, size: r.pick([1, 2]), fill: r.pick([0, 2]), count: r.pick([1, 1, 2]), rot });
    const ins = [mk(r.pick([2, 6])), mk(r.pick([2, 6])), mk(r.pick([1, 2, 3, 5, 6, 7]))];
    const ks = [k1, k2, k3];
    const cells: Cell[][] = ins.map((c, i) => [c, { ins: ks[i]! }, applyIns(c, ks[i]!)]);
    const ans = at(cells, 2, 2), inp = ins[2]!;
    // every instruction must change the picture, and all four results must differ
    const results = [0, 1, 2, 3].map((k) => applyIns(inp, k));
    if (new Set(results.map(sig)).size !== 4 || results.some((x) => sig(x) === sig(inp))) continue;
    const cand: [Cell, string][] = [];
    const add = (c: Cell, why: string) => { if (sig(c) !== sig(ans) && !cand.some((x) => sig(x[0]) === sig(c))) cand.push([c, why]); };
    [0, 1, 2, 3].filter((k) => k !== k3).forEach((k) => add(results[k]!, "This is what " + INS_NAMES[k] + " does: " + INS_MEAN[k] + ". The instruction here is " + INS_NAMES[k3] + "."));
    add(inp, "This copies the picture without doing the instruction.");
    add(k3 === 3 ? applyIns(results[0]!, 3) : applyIns(ans, 3), "Close, but black and white should not swap here.");
    add({ ...ans, count: ans.count === 1 ? 2 : 1 }, "The number of arrows should stay the same.");
    const n = cfg.nOpt;
    if (cand.length < n - 1) continue;
    const picked = cand.slice(0, n - 1);
    const q = finish("instruct", cells, [ans, ...picked.map((x) => x[0])], [{ attr: "instruction", kind: "ins", set: ks }], r, cfg, ["Right.", ...picked.map((x) => x[1])]);
    q.explanation = "The middle picture is an instruction. The top rows show what each one does. The bottom row's instruction is " + INS_NAMES[k3] + ": " + INS_MEAN[k3] + ".";
    q.difficulty = 4;
    if (check(q).length) continue;
    return q;
  }
  return null;
}

/* ---------- line puzzles: add then take away, two line rules, half and half ---------- */
const SPOKES = 0xff, FRAME = 0xf00;
const LEFT = (1 << 3) | (1 << 7) | (1 << 6) | (1 << 11), RIGHT = (1 << 1) | (1 << 4) | (1 << 5) | (1 << 9);
const SEG_NAMES = ["the line going up", "the line going right", "the line going down", "the line going left", "the line going up and right", "the line going down and right", "the line going down and left", "the line going up and left", "the top of the frame", "the right side of the frame", "the bottom of the frame", "the left side of the frame"];
const lowBit = (m: number) => { for (let i = 0; i < 12; i++) if (m & (1 << i)) return i; return -1; };
function pickBits(r: Rng, pool: number, lo: number, hi: number): number {
  const idx = range(12).filter((i) => pool & (1 << i)), k = r.int(lo, Math.min(hi, idx.length));
  let m = 0; r.shuffle(idx).slice(0, k).forEach((i) => { m |= 1 << i; }); return m;
}
/** Null when the line rule shown in rows 1 and 2 is the only simple rule that fits them. */
function linesAmbiguity(cells: Cell[][], rules?: Rule[]): string | null {
  const kind = rules?.[0]?.kind;
  const rows = [0, 1].map((i) => [at(cells, i, 0).segs!, at(cells, i, 1).segs!, at(cells, i, 2).segs!] as [number, number, number]);
  const single = OP_NAMES.filter((op) => rows.every(([a, b, c]) => OPS[op].f(a, b) === c));
  if (single.length) return "a plain " + single[0] + " also fits";
  if (kind === "mixop") {
    const fits = OP_NAMES.flatMap((o1) => OP_NAMES.map((o2) => [o1, o2] as const)).filter(([o1, o2]) => rows.every(([a, b, c]) => ((OPS[o1].f(a, b) & SPOKES) | (OPS[o2].f(a, b) & FRAME)) === c));
    if (fits.length !== 1) return "the two line rules are not clear";
  }
  if (kind === "halfjoin") {
    const rev = rows.every(([a, b, c]) => ((b & LEFT) | (a & RIGHT)) === c);
    if (rev) return "the halves could come from either picture";
  }
  return null;
}
function lineOptions(ans: number, traps: [number, string][], n: number, r: Rng): [number, string][] | null {
  const out: [number, string][] = [];
  const add = (m: number, why: string) => { if (m !== ans && !out.some((x) => x[0] === m)) out.push([m, why]); };
  traps.forEach(([m, why]) => add(m, why));
  for (let t = 0; t < 30 && out.length < n - 1; t++) { const i = r.int(0, 11); const m = ans ^ (1 << i); add(m, ans & (1 << i) ? "Close, but this one is missing " + SEG_NAMES[i] + "." : "Close, but this one has " + SEG_NAMES[i] + " as an extra line."); }
  return out.length >= n - 1 ? out.slice(0, n - 1) : null;
}
function buildAddSub(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 200; tries++) {
    const X = r.int(0, 11); const Y = r.int(0, 11); if (Y === X) continue;
    const cells: Cell[][] = [];
    let ok = true;
    for (let i = 0; i < 3; i++) {
      let A = pickBits(r, 0xfff, 2, 5); A &= ~(1 << X); A |= 1 << Y;
      if (bits(A) < 2) { ok = false; break; }
      const B = A | (1 << X), C = B & ~(1 << Y);
      cells.push([{ segs: A }, { segs: B }, { segs: C }]);
    }
    if (!ok) continue;
    const A3 = at(cells, 2, 0).segs!, ans = at(cells, 2, 2).segs!;
    const traps: [number, string][] = [
      [A3 | (1 << X), "This adds the new line but forgets to take one away."],
      [A3 & ~(1 << Y), "This takes the line away but forgets to add the new one."],
      [A3, "This copies the first picture: nothing was added or taken away."],
      [(A3 | (1 << Y)) & ~(1 << X), "This does the two steps the wrong way round: it takes away the line that should be added."],
    ];
    const opts = lineOptions(ans, traps, cfg.nOpt, r);
    if (!opts) continue;
    const q = finish("lines", cells, [{ segs: ans }, ...opts.map((x) => ({ segs: x[0] }))], [{ attr: "lines", kind: "addsub", set: [X, Y] }], r, cfg, ["Right.", ...opts.map((x) => x[1])]);
    q.explanation = "Along each row, " + SEG_NAMES[X] + " is added, then " + SEG_NAMES[Y] + " is taken away.";
    q.difficulty = 5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}
function buildMixOp(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 300; tries++) {
    const [o1, o2] = r.shuffle(OP_NAMES) as [OpName, OpName];
    const f = (a: number, b: number) => (OPS[o1].f(a, b) & SPOKES) | (OPS[o2].f(a, b) & FRAME);
    const cells: Cell[][] = [];
    for (let i = 0; i < 3; i++) { const A = pickBits(r, 0xfff, 3, 7), B = pickBits(r, 0xfff, 3, 7); cells.push([{ segs: A }, { segs: B }, { segs: f(A, B) }]); }
    if (cells.some((row) => bits(row[2]!.segs!) === 0)) continue;
    const A3 = at(cells, 2, 0).segs!, B3 = at(cells, 2, 1).segs!, ans = at(cells, 2, 2).segs!;
    const traps: [number, string][] = [
      [OPS[o1].f(A3, B3), "This uses the spokes' rule for the frame too."],
      [OPS[o2].f(A3, B3), "This uses the frame's rule for the spokes too."],
      [(OPS[o2].f(A3, B3) & SPOKES) | (OPS[o1].f(A3, B3) & FRAME), "This swaps the two rules: spokes and frame each use the other one's rule."],
    ];
    const opts = lineOptions(ans, traps, cfg.nOpt, r);
    if (!opts) continue;
    const q = finish("lines", cells, [{ segs: ans }, ...opts.map((x) => ({ segs: x[0] }))], [{ attr: "lines", kind: "mixop" }], r, cfg, ["Right.", ...opts.map((x) => x[1])]);
    const word = (o: OpName) => ({ join: "keep every line from both pictures (join)", keep: "keep only lines in both (keep)", cancel: "lines in both cancel out (cancel)" })[o];
    q.explanation = "Two rules at once. The spokes in the middle: " + word(o1) + ". The frame: " + word(o2) + ".";
    q.difficulty = 8.5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}
function buildHalfJoin(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 300; tries++) {
    const cells: Cell[][] = [];
    for (let i = 0; i < 3; i++) { const A = pickBits(r, LEFT | RIGHT, 3, 6), B = pickBits(r, LEFT | RIGHT, 3, 6); cells.push([{ segs: A }, { segs: B }, { segs: (A & LEFT) | (B & RIGHT) }]); }
    if (cells.some((row) => !row[2]!.segs)) continue;
    const A3 = at(cells, 2, 0).segs!, B3 = at(cells, 2, 1).segs!, ans = at(cells, 2, 2).segs!;
    const traps: [number, string][] = [
      [(B3 & LEFT) | (A3 & RIGHT), "This takes the halves the wrong way round."],
      [A3 | B3, "This joins both whole pictures instead of taking half of each."],
      [A3, "This keeps all of the first picture."],
      [B3, "This keeps all of the second picture."],
    ];
    const opts = lineOptions(ans, traps, cfg.nOpt, r);
    if (!opts) continue;
    const q = finish("lines", cells, [{ segs: ans }, ...opts.map((x) => ({ segs: x[0] }))], [{ attr: "lines", kind: "halfjoin" }], r, cfg, ["Right.", ...opts.map((x) => x[1])]);
    q.explanation = "The third picture takes the left half of the first picture and the right half of the second.";
    q.difficulty = 4.5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}

/* ---------- Overlap shading ---------- */
const OV_SHAPES = [
  "M14 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z", "M38 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z",
  "M26 18H66V58H26Z", "M34 42H74V82H34Z", "M50 14L84 80H16Z", "M50 20L80 50L50 80L20 50Z", "M40 12H60V88H40Z", "M12 40H88V60H12Z",
];
export const OV_NAMES = ["a circle on the left", "a circle on the right", "a square at the top", "a square at the bottom", "a triangle", "a diamond", "a tall bar", "a wide bar"];
const OV_PAIRS: [number, number][] = [[0, 1], [2, 3], [6, 7], [4, 7], [4, 6], [5, 7], [5, 6], [0, 6], [1, 6], [2, 7], [3, 7], [0, 7], [1, 7]];
export const SHADE = ["nothing is shaded", "only the part where they overlap is shaded", "the parts that are not shared are shaded", "both shapes are shaded all over"];
function ovDrawing(ov: [number, number, number]): string {
  const [a, b, h] = ov, A = OV_SHAPES[a]!, B = b >= 0 ? OV_SHAPES[b]! : "";
  const id = "h" + a + "x" + b + "x" + h;
  let g = '<defs><pattern id="' + id + '" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#111" stroke-width="2"/></pattern>' + (B ? '<clipPath id="c' + id + '"><path d="' + B + '"/></clipPath>' : "") + "</defs>";
  const pat = 'fill="url(#' + id + ')"';
  if (B && h === 1) g += '<path d="' + A + '" ' + pat + ' clip-path="url(#c' + id + ')"/>';
  if (B && h === 2) g += '<path d="' + A + B + '" fill-rule="evenodd" ' + pat + "/>";
  if (h === 3 || (!B && h > 0)) g += '<path d="' + A + '" ' + pat + "/>" + (B ? '<path d="' + B + '" ' + pat + "/>" : "");
  g += '<path d="' + A + '" fill="none" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>' + (B ? '<path d="' + B + '" fill="none" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>' : "");
  return g;
}
function buildHatch(r: Rng, cfg: Settings): Built | null {
  for (let tries = 0; tries < 100; tries++) {
    const mode = r.pick([1, 2, 3]);
    const pairs = r.shuffle(OV_PAIRS).slice(0, 3).map((p) => (r() < 0.5 ? p : [p[1], p[0]] as [number, number]));
    const cells: Cell[][] = pairs.map(([a, b]) => [{ ov: [a, -1, 0] }, { ov: [b, -1, 0] }, { ov: [a, b, mode] }]);
    const [a, b] = pairs[2]!, ans = at(cells, 2, 2);
    const cand: [Cell, string][] = [];
    [1, 2, 3, 0].filter((m) => m !== mode).forEach((m) => cand.push([{ ov: [a, b, m] }, "Here " + SHADE[m] + ", but in the rows above " + SHADE[mode] + "."]));
    const others = range(OV_SHAPES.length).filter((x) => x !== a && x !== b);
    const w1 = r.pick(others);
    cand.push([{ ov: [a, w1, mode] }, "The shading is right, but the second shape should be " + OV_NAMES[b] + ", not " + OV_NAMES[w1] + "."]);
    const w2 = r.pick(others.filter((x) => x !== w1));
    cand.push([{ ov: [w2, b, mode] }, "The shading is right, but the first shape should be " + OV_NAMES[a] + ", not " + OV_NAMES[w2] + "."]);
    cand.push([{ ov: [a, -1, mode === 0 ? 0 : 3] }, "This only shows the first shape."]);
    const n = cfg.nOpt, picked = cand.slice(0, n - 1);
    if (picked.length < n - 1) continue;
    const q = finish("hatch", cells, [ans, ...picked.map((x) => x[0])], [{ attr: "shading", kind: "hatch", value: mode }], r, cfg, ["Right.", ...picked.map((x) => x[1])]);
    q.explanation = "The third picture puts the first two shapes on top of each other, and " + SHADE[mode] + ".";
    q.difficulty = mode === 2 ? 5 : 3.5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}
