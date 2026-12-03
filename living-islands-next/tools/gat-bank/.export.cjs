// lin/tools/gat-bank/export-gat-bank.ts
var import_node_crypto = require("node:crypto");
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");

// lin/apps/web/src/living-islands/lib/gatgen.ts
var GAT_FAMILIES = [
  {
    id: "cancel",
    name: "Cancel the shared part",
    kinds: ["cancel"],
    tag: "Hard",
    short: "Lines in both pictures cancel out.",
    how: ["Put the first two pictures on top of each other.", "Any line that is in BOTH disappears.", "Lines in only one of them stay."]
  },
  {
    id: "mixop",
    name: "Two line rules",
    kinds: ["mixop"],
    tag: "Hard",
    short: "Spokes follow one rule, the frame another.",
    how: ["Split each picture into the spokes in the middle and the frame around the edge.", "Find the rule for the spokes (join, keep or cancel), then the rule for the frame.", "Apply each rule to its own part."]
  },
  {
    id: "addsub",
    name: "Add then take away",
    kinds: ["addsub"],
    tag: "",
    short: "One line is added, then one is taken away.",
    how: ["Compare the first and second picture: which line appears?", "Compare the second and third: which line goes?", "Do the same two steps to the bottom row."]
  },
  {
    id: "halfjoin",
    name: "Half and half",
    kinds: ["halfjoin"],
    tag: "",
    short: "Left half of one picture, right half of the other.",
    how: ["Split each picture down the middle.", "Check which picture the third one takes its left half from, and which its right half.", "Build the bottom answer the same way."]
  },
  {
    id: "hatch",
    name: "Overlap shading",
    kinds: ["hatch"],
    tag: "",
    short: "Two shapes on top of each other: which part is shaded?",
    how: ["The third picture puts the first two shapes on top of each other.", "Look at which part is shaded: where they overlap, where they don't, or all of it.", "Shade the bottom pair the same way."]
  },
  {
    id: "instruct",
    name: "Instruction picture",
    kinds: ["instruct"],
    tag: "",
    short: "The middle picture tells you what to do.",
    how: ["The middle picture in each row is an instruction.", "Work out what each instruction does from the rows above.", "Do that instruction to the bottom-left picture."]
  },
  {
    id: "keep",
    name: "Keep the shared part",
    kinds: ["keep"],
    tag: "Hard",
    short: "Only lines in both pictures stay.",
    how: ["Put the first two pictures on top of each other.", "Keep only the lines that are in BOTH.", "Everything else goes."]
  },
  {
    id: "three",
    name: "Three rules at once",
    kinds: ["3rule"],
    tag: "Hard",
    short: "Shape, size and shading all follow rules.",
    how: ["Check one feature at a time: shape, then size, then shading (or count, or direction).", "Find the rule for each one along the rows.", "The answer must obey all three."]
  },
  {
    id: "two",
    name: "Two rules at once",
    kinds: ["2rule"],
    tag: "Hard",
    short: "Two features change at the same time.",
    how: ["Pick one feature and find its rule along the rows.", "Then do the same for the second feature.", "Choose the option that fits both."]
  },
  {
    id: "join",
    name: "Join",
    kinds: ["join"],
    tag: "",
    short: "The third picture has every line from the first two.",
    how: ["Put the first two pictures on top of each other.", "Keep every line from both.", "That is the third picture."]
  },
  {
    id: "motion",
    name: "Moving square",
    kinds: ["motion"],
    tag: "",
    short: "Row = how high, column = how far right.",
    how: ["Look down the first column: the row sets how high the square sits.", "Look along a row: the column sets how far right.", "Combine the bottom row and right column."]
  },
  {
    id: "number",
    name: "Number series",
    kinds: ["number"],
    tag: "",
    short: "Find the rule that links the numbers.",
    how: ["Write the gap between each pair of numbers.", "Look for a pattern in the gaps: the same, growing, or taking turns.", "If the gaps don't help, try times, squares, or adding the two before."]
  },
  {
    id: "mirror",
    name: "Mirror grid",
    kinds: ["mirror"],
    tag: "",
    short: "The right column is the left one in a mirror.",
    how: ["Compare the left and right pictures in each row.", "A mirror swaps left and right, but up stays up.", "Flip the bottom-left picture the same way."]
  },
  {
    id: "odd",
    name: "Odd one out",
    kinds: ["odd"],
    tag: "",
    short: "All but one picture share something.",
    how: ["Check one feature at a time: shape, size, shading, number, direction.", "Find the feature that all the pictures but one share.", "The one that breaks it is the odd one out."]
  },
  {
    id: "middle",
    name: "Fill the middle",
    kinds: ["seriesmid"],
    tag: "",
    short: "The missing picture sits in the middle of the row.",
    how: ["Look at the pictures on both sides of the gap.", "Find what changes each step, or what takes turns.", "Work forwards from the left and check backwards from the right."]
  },
  {
    id: "one",
    name: "One rule",
    kinds: ["1rule"],
    tag: "Start",
    short: "Count, size, shading or turning.",
    how: ["Look along the top row: what is the one thing that changes?", "Check the same change happens in row 2.", "Apply it to row 3."]
  },
  {
    id: "ab",
    name: "A is to B",
    kinds: ["2x2", "2x2two"],
    tag: "Start",
    short: "2 x 2: copy the change from the top row.",
    how: ["See what changes from the top-left picture to the top-right one.", "Do the same change to the bottom-left picture.", "Watch out for options with no change at all."]
  },
  {
    id: "picture",
    name: "Complete the picture",
    kinds: ["picture", "texture"],
    tag: "Start",
    short: "Follow the lines into the gap.",
    how: ["Follow each line into the gap from all sides.", "Where the thick lines bulge, the thin lines pinch (and the other way round).", "Pick the piece where every line bends the right way."]
  },
  {
    id: "series",
    name: "Next in the row",
    kinds: ["series"],
    tag: "Start",
    short: "A row of pictures changes step by step.",
    how: ["Compare each picture with the one before it.", "Find what changes each step: count, turning, shading, size or shape.", "Do one more step for the gap."]
  }
];
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const r = (() => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  });
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  };
  return r;
}
var SHAPES = ["circle", "square", "triangle", "pentagon", "hexagon", "diamond"];
var FILLS = ["#ffffff", "#a3a3a3", "#1f1f1f"];
var FILL_NAMES = ["white", "grey", "black"];
var SIZES = [0.42, 0.62, 0.84];
var SIZE_NAMES = ["small", "medium", "large"];
var ATTRS = ["shape", "size", "fill", "count", "rot"];
var COLOURS = ["#F0E442", "#56B4E9", "#D55E00"];
var RANGE = { shape: SHAPES.length, size: 3, fill: 3, count: 9, rot: 8 };
var RULE_TEXT = {
  shape: { dist3: "each row has the same three shapes in a new order", rowconst: "the shape stays the same along each row" },
  size: { prog: "the shapes get {dir} along each row", dist3: "each row has one small, one medium and one large" },
  fill: { prog: "the shading goes {dir} along each row", dist3: "each row has one white, one grey and one black" },
  count: { prog: "the number of shapes goes {dir} by {step} along each row", dist3: "each row has the same three counts in a new order" },
  rot: { prog: "the arrow turns {deg} degrees {cw} each step along a row" }
};
var range = (n) => {
  const a = [];
  for (let i = 0; i < n; i++) a.push(i);
  return a;
};
var each = (f) => {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) f(i, j);
};
var mod = (a, n) => (a % n + n) % n;
var clone = (o) => ({ ...o });
var sig = (o) => JSON.stringify(o);
var at = (g, i, j) => g[i][j];
var val = (c, a) => c[a];
var put = (c, a, v) => {
  c[a] = v;
};
var grid3 = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
var emptyCells = () => [[{}, {}, {}], [{}, {}, {}], [{}, {}, {}]];
function ruleTable(attr, kind, r) {
  const t = grid3(), info = { attr, kind };
  const set = (i, j, v) => {
    t[i][j] = v;
  };
  if (kind === "const") {
    const v = constValue(attr, r);
    each((i, j) => set(i, j, v));
    info.value = v;
  } else if (kind === "rowconst") {
    const vals = r.shuffle(range(RANGE.shape)).slice(0, 3);
    each((i, j) => set(i, j, vals[i]));
  } else if (kind === "dist3") {
    const s = attr === "count" ? r.shuffle([1, 2, 3, 4, 5, 6]).slice(0, 3) : r.shuffle(range(RANGE[attr])).slice(0, 3);
    const shift = r.pick([1, 2]);
    each((i, j) => set(i, j, s[(j + i * shift) % 3]));
    info.set = s;
  } else if (kind === "prog") {
    if (attr === "count") {
      const step = r.pick([1, 1, 2]) * r.pick([1, -1]);
      for (let i = 0; i < 3; i++) {
        const base = step > 0 ? r.int(1, 9 - 2 * step) : r.int(1 - 2 * step, 9);
        for (let j = 0; j < 3; j++) set(i, j, base + step * j);
      }
      info.step = step;
    } else if (attr === "rot") {
      const st = r.pick([1, 2]) * r.pick([1, -1]);
      for (let i = 0; i < 3; i++) {
        const b = r.int(0, 7);
        for (let j = 0; j < 3; j++) set(i, j, mod(b + st * j, 8));
      }
      info.step = st;
    } else {
      const up = r() < 0.5;
      each((i, j) => set(i, j, up ? j : 2 - j));
      info.step = up ? 1 : -1;
    }
  }
  return { table: t, info };
}
function constValue(attr, r) {
  if (attr === "shape") return r.int(0, SHAPES.length - 1);
  if (attr === "size") return r.pick([1, 2]);
  if (attr === "fill") return r.int(0, 2);
  if (attr === "count") return 1;
  return 0;
}
var RECIPES = {
  1: [
    [["size", "prog"]],
    [["fill", "prog"]],
    [["count", "prog"]],
    [["shape", "dist3"]],
    [["fill", "dist3"]],
    [["rot", "prog"]],
    [["count", "dist3"]]
  ],
  2: [
    [["shape", "dist3"], ["fill", "dist3"]],
    [["shape", "dist3"], ["size", "prog"]],
    [["count", "prog"], ["fill", "dist3"]],
    [["shape", "rowconst"], ["count", "prog"]],
    [["size", "dist3"], ["fill", "prog"]],
    [["rot", "prog"], ["fill", "dist3"]],
    [["count", "dist3"], ["shape", "dist3"]]
  ],
  3: [
    [["shape", "dist3"], ["fill", "dist3"], ["size", "prog"]],
    [["count", "prog"], ["fill", "dist3"], ["shape", "dist3"]],
    [["size", "dist3"], ["fill", "prog"], ["shape", "dist3"]],
    [["rot", "prog"], ["fill", "dist3"], ["size", "dist3"]]
  ]
};
function buildAttr(nRules, r, cfg) {
  for (let tries = 0; tries < 200; tries++) {
    const book = cfg.colour ? RECIPES[nRules].filter((rc) => rc.some((p) => p[0] === "fill")) : RECIPES[nRules];
    const recipe = r.pick(book);
    const used = {}, rules = [];
    recipe.forEach((p) => {
      used[p[0]] = p[1];
    });
    if (cfg.colour && used.fill === "prog") used.fill = "dist3";
    if (used.rot) {
      used.shape = "arrow";
      if (!used.count) used.count = "const";
    }
    const cells = emptyCells();
    ATTRS.forEach((a) => {
      if (a === "shape" && used.shape === "arrow") {
        each((i, j) => {
          at(cells, i, j).shape = -1;
        });
        return;
      }
      if (a === "rot" && !used.rot) {
        each((i, j) => {
          at(cells, i, j).rot = 0;
        });
        return;
      }
      const kind = used[a] || "const";
      const rt = ruleTable(a, kind, r);
      each((i, j) => put(at(cells, i, j), a, at(rt.table, i, j)));
      if (kind !== "const") rules.push(rt.info);
    });
    if (used.rot && val(at(cells, 0, 0), "count") > 2) continue;
    if (cfg.colour) each((i, j) => {
      at(cells, i, j).pal = 1;
    });
    if (!validGrid(cells)) continue;
    const opts = attrOptions(cells, rules, r, cfg);
    if (!opts) continue;
    const q = finish("attr", cells, opts, rules, r, cfg);
    if (ambiguity(q)) continue;
    return q;
  }
  return null;
}
function validGrid(cells) {
  for (let i = 0; i < 3; i++) if (sig(at(cells, i, 0)) === sig(at(cells, i, 1)) && sig(at(cells, i, 1)) === sig(at(cells, i, 2))) return false;
  return true;
}
function attrOptions(cells, rules, r, cfg) {
  const ans = at(cells, 2, 2);
  const ruled = rules.map((x) => x.attr);
  const pool = ATTRS.filter((a) => !(a === "shape" && ans.shape === -1) && !(a === "rot" && ans.shape !== -1));
  const order = r.shuffle(ruled.filter((a) => pool.indexOf(a) >= 0)).concat(r.shuffle(pool.filter((a) => ruled.indexOf(a) < 0)));
  if (order.length < 2) return null;
  const A = order[0], B = order[1], out = [];
  if (cfg.nOpt === 8) {
    if (order.length < 3) return null;
    const C = order[2], a1 = altValues(A, val(ans, A), cells, 1, r), b1 = altValues(B, val(ans, B), cells, 1, r), c1 = altValues(C, val(ans, C), cells, 1, r);
    if (!a1 || !b1 || !c1) return null;
    [val(ans, A), a1[0]].forEach((a) => {
      [val(ans, B), b1[0]].forEach((b) => {
        [val(ans, C), c1[0]].forEach((c) => {
          const o = clone(ans);
          put(o, A, a);
          put(o, B, b);
          put(o, C, c);
          out.push(o);
        });
      });
    });
  } else {
    const altA = altValues(A, val(ans, A), cells, 1, r), altB = altValues(B, val(ans, B), cells, 2, r);
    if (!altA || !altB) return null;
    const vA = [val(ans, A)].concat(altA), vB = [val(ans, B)].concat(altB);
    vA.forEach((a) => {
      vB.forEach((b) => {
        const o = clone(ans);
        put(o, A, a);
        put(o, B, b);
        out.push(o);
      });
    });
  }
  const seen2 = {};
  for (const o of out) {
    const s = sig(o);
    if (seen2[s]) return null;
    seen2[s] = 1;
  }
  return out;
}
function altValues(attr, v, cells, n, r) {
  const inGrid = [];
  each((i, j) => {
    const x = val(at(cells, i, j), attr);
    if (x !== v && inGrid.indexOf(x) < 0 && !(i === 2 && j === 2)) inGrid.push(x);
  });
  const all = [];
  if (attr === "count") {
    for (let c = 1; c <= 9; c++) if (c !== v && Math.abs(c - v) <= 3) all.push(c);
  } else if (attr === "rot") {
    [1, 2, 4, 6, 7].forEach((d) => {
      all.push(mod(v + d, 8));
    });
  } else for (let x = 0; x < RANGE[attr]; x++) if (x !== v) all.push(x);
  const cand = r.shuffle(inGrid).concat(r.shuffle(all.filter((x) => inGrid.indexOf(x) < 0)));
  if (cand.length < n) return null;
  return cand.slice(0, n);
}
var SEGS = [
  [50, 50, 50, 12],
  [50, 50, 88, 50],
  [50, 50, 50, 88],
  [50, 50, 12, 50],
  // spokes N E S W
  [50, 50, 77, 23],
  [50, 50, 77, 77],
  [50, 50, 23, 77],
  [50, 50, 23, 23],
  // diagonals NE SE SW NW
  [16, 16, 84, 16],
  [84, 16, 84, 84],
  [84, 84, 16, 84],
  [16, 84, 16, 16]
  // frame top right bottom left
];
var OPS = {
  join: { f: (a, b) => a | b, name: "Join", text: "the third picture keeps every line from the first two (Join)" },
  keep: { f: (a, b) => a & b, name: "Keep the shared part", text: "the third picture keeps only the lines that are in both of the first two (Keep the shared part)" },
  cancel: { f: (a, b) => a ^ b, name: "Cancel the shared part", text: "lines that appear in both of the first two cancel out; the rest stay (Cancel the shared part)" }
};
var OP_NAMES = ["join", "keep", "cancel"];
function bits(n) {
  let c = 0;
  while (n) {
    c += n & 1;
    n >>>= 1;
  }
  return c;
}
function randSet(r, lo, hi) {
  const k = r.int(lo, hi), idx = r.shuffle(range(12)).slice(0, k);
  let m = 0;
  idx.forEach((i) => {
    m |= 1 << i;
  });
  return m;
}
function buildOverlay(opName, r, cfg) {
  const op = OPS[opName];
  for (let tries = 0; tries < 500; tries++) {
    const cells = [];
    let ok = true;
    for (let i = 0; i < 3; i++) {
      const a = randSet(r, 3, 6), b = randSet(r, 3, 6), c = op.f(a, b);
      const or = a | b, and = a & b, xor = a ^ b;
      if (bits(c) < 2 || c === a || c === b || or === and || or === xor || and === xor || bits(and) < 1) {
        ok = false;
        break;
      }
      cells.push([{ segs: a }, { segs: b }, { segs: c }]);
    }
    if (!ok) continue;
    const A = at(cells, 2, 0).segs, B = at(cells, 2, 1).segs, ans = at(cells, 2, 2).segs;
    const otherNames = OP_NAMES.filter((n) => n !== opName);
    const others = otherNames.map((n) => OPS[n].f(A, B));
    const cand = [ans], tg = ["Right."];
    const opWord = { join: "You joined everything (Join). ", keep: "You kept only the shared lines (Keep). ", cancel: "You cancelled the shared lines (Cancel). " };
    const pool = others.concat(r.shuffle([A, B]));
    const poolTag = otherNames.map((n) => opWord[n] + "Check the row again: which rule do the first two rows follow?").concat(["This copies a picture already in the row.", "This copies a picture already in the row."]);
    pool.forEach((v, pi) => {
      if (cand.length < 5 && bits(v) >= 1 && cand.indexOf(v) < 0) {
        cand.push(v);
        tg.push(poolTag[pi]);
      }
    });
    const flips = r.shuffle(range(12));
    for (let k = 0; k < flips.length && cand.length < 6; k++) {
      const base = k % 2 === 0 ? ans : others[0], v = base ^ 1 << flips[k];
      if (bits(v) >= 1 && cand.indexOf(v) < 0) {
        cand.push(v);
        tg.push(k % 2 === 0 ? "Close: one line is added or missing. Check each line one by one." : "One line off a wrong rule. Check which rule the rows follow.");
      }
    }
    if (cand.length < 6) continue;
    if (optionsOnlyBiasOverlay(cand)) continue;
    const opts = cand.map((s) => ({ segs: s }));
    return finish("overlay", cells, opts, [{ attr: "lines", kind: opName }], r, cfg, tg);
  }
  return null;
}
function optionsOnlyBiasOverlay(cand) {
  let maj = 0;
  for (let s = 0; s < 12; s++) {
    let n = 0;
    cand.forEach((c) => {
      if (c & 1 << s) n++;
    });
    if (n * 2 > cand.length) maj |= 1 << s;
  }
  let best = -1, bestIdx = [];
  cand.forEach((c, i) => {
    const score = 12 - bits(c ^ maj);
    if (score > best) {
      best = score;
      bestIdx = [i];
    } else if (score === best) bestIdx.push(i);
  });
  return bestIdx.length === 1 && bestIdx[0] === 0;
}
function buildMotion(r, cfg) {
  const rowPos = r.shuffle([0, 1, 2]), colPos = r.shuffle([0, 1, 2]), fill = r.pick([1, 2]);
  const cells = [[], [], []];
  each((i, j) => {
    cells[i][j] = { dot: rowPos[i] * 3 + colPos[j], dfill: fill };
  });
  const ans = at(cells, 2, 2).dot, cand = [ans];
  [rowPos[2] * 3 + colPos[0], rowPos[2] * 3 + colPos[1], rowPos[0] * 3 + colPos[2], rowPos[1] * 3 + colPos[2]].concat(r.shuffle(range(9))).forEach((d) => {
    if (cand.length < 6 && cand.indexOf(d) < 0) cand.push(d);
  });
  const opts = cand.map((d) => ({ dot: d, dfill: fill }));
  const tg = cand.map((d, k) => {
    if (!k) return "Right.";
    const rr = Math.floor(d / 3) === rowPos[2], cc = d % 3 === colPos[2];
    return rr ? "Right height, wrong side: the column sets how far right." : cc ? "Right side, wrong height: the row sets how high." : "Both the height and the side are off.";
  });
  return finish("motion", cells, opts, [{ attr: "position", kind: "motion" }], r, cfg, tg);
}
var CHANGES = ["fill", "size", "rot", "count"];
function build2x2(nChanges, r, cfg) {
  for (let tries = 0; tries < 300; tries++) {
    const useArrow = r() < 0.3;
    const pool = CHANGES.filter((a) => useArrow ? a !== "count" : a !== "rot");
    const ch = r.shuffle(pool).slice(0, nChanges);
    const X = { shape: useArrow ? -1 : r.int(0, SHAPES.length - 1), size: r.int(0, 2), fill: r.int(0, 2), count: useArrow ? 1 : r.pick([1, 1, 2, 3]), rot: useArrow ? r.int(0, 7) : 0 };
    const FX = clone(X), changes = [];
    ch.forEach((a) => {
      if (a === "fill" || a === "size") {
        const to = r.pick([0, 1, 2].filter((v) => v !== X[a]));
        FX[a] = to;
        changes.push([a, X[a], to]);
      }
      if (a === "rot") {
        const st = r.pick([2, -2, 4]);
        FX.rot = mod(X.rot + st, 8);
        changes.push(["rot", st]);
      }
      if (a === "count") {
        const c2 = r.pick([X.count + 1, X.count + 2]);
        FX.count = c2;
        changes.push(["count", c2 - X.count]);
      }
    });
    const Y = clone(X);
    if (!useArrow) Y.shape = r.pick(range(SHAPES.length).filter((v) => v !== X.shape));
    const unchanged = ["fill", "size"].filter((a) => ch.indexOf(a) < 0);
    unchanged.forEach((a) => {
      if (r() < 0.6) Y[a] = r.pick([0, 1, 2].filter((v) => v !== X[a]));
    });
    if (useArrow && ch.indexOf("rot") < 0) Y.rot = mod(X.rot + 2, 8);
    if (sig(Y) === sig(X)) continue;
    const FY = clone(Y);
    changes.forEach((c) => {
      if (c[0] === "fill" || c[0] === "size") FY[c[0]] = c[2];
      if (c[0] === "rot") FY.rot = mod(Y.rot + c[1], 8);
      if (c[0] === "count") FY.count = Y.count + c[1];
    });
    const cells = [[X, FX], [Y, FY]];
    const A = ch[0], B = r.pick(["fill", "size", useArrow ? "rot" : "shape"].filter((a) => a !== A));
    const altA = altSimple(A, val(FY, A), X[A], 1, r), altB = altSimple(B, val(FY, B), Y[B] !== FY[B] ? Y[B] : X[B], 2, r);
    if (!altA || !altB) continue;
    const out = [];
    [val(FY, A)].concat(altA).forEach((a) => {
      [val(FY, B)].concat(altB).forEach((b) => {
        const o = clone(FY);
        put(o, A, a);
        put(o, B, b);
        out.push(o);
      });
    });
    if (new Set(out.map(sig)).size !== 6) continue;
    const rules = changes.map((c) => ({ attr: c[0], kind: "change", detail: c }));
    return finish("2x2", cells, out, rules, r, cfg);
  }
  return null;
}
function altSimple(a, v, trap, n, r) {
  const c = [];
  if (trap !== v && trap !== void 0) c.push(trap);
  const all = a === "rot" ? [2, 4, 6, 1, 7].map((d) => mod(v + d, 8)) : a === "count" ? [v - 1, v + 1, v + 2].filter((x) => x >= 1 && x <= 9) : range(RANGE[a]);
  r.shuffle(all).forEach((x) => {
    if (x !== v && c.indexOf(x) < 0) c.push(x);
  });
  return c.length >= n ? c.slice(0, n) : null;
}
function buildPicture(r, cfg) {
  const k = r.int(0, 1), mode = r.pick(["chess", "rows", "cols"]);
  const S = [[0, 0], [0, 0]];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) S[i][j] = (mode === "chess" ? (i + j) % 2 : mode === "rows" ? i % 2 : j % 2) ^ k;
  const styleH = r.pick(["double", "dashed"]);
  const s11 = at(S, 1, 1);
  const ans = { v: s11, h: 1 - s11 };
  const vVals = [ans.v, 1 - ans.v], hVals = [ans.h, 1 - ans.h, 2];
  const out = [];
  vVals.forEach((v) => {
    hVals.forEach((h) => {
      out.push({ v, h });
    });
  });
  const tg = out.map((o, i) => {
    if (!i) return "Right.";
    const t = [];
    if (o.v !== ans.v) t.push("the thick lines bend the wrong way");
    if (o.h === 2) t.push("the thin lines should bend, not stay straight");
    else if (o.h !== ans.h) t.push("the thin lines bend the wrong way");
    return "Not quite: " + t.join(", and ") + ".";
  });
  const q = finish("picture", null, out, [{ attr: "bend", kind: mode }], r, cfg, tg);
  q.picture = { S, styleH };
  return q;
}
function halfWidth(states, at2) {
  const pts = [[0, 19], [75, states[0] ? 31 : 9], [225, states[1] ? 31 : 9], [300, 19]];
  for (let i = 0; i < 3; i++) {
    const p = pts[i], p1 = pts[i + 1];
    if (at2 >= p[0] && at2 <= p1[0]) {
      const t = (at2 - p[0]) / (p1[0] - p[0]), e = (1 - Math.cos(Math.PI * t)) / 2;
      return p[1] + (p1[1] - p[1]) * e;
    }
  }
  return 17;
}
function pictureLines(P, override) {
  const S = P.S;
  let g = "";
  const stateV = (i, j) => override && i === 1 && j === 1 ? override.v : at(S, i, j);
  const stateH = (i, j) => override && i === 1 && j === 1 ? override.h : 1 - at(S, i, j);
  [75, 225].forEach((yc, i) => {
    [-1, 1].forEach((sgn) => {
      let d = "";
      for (let x = 0; x <= 300; x += 5) {
        const straight = override && override.h === 2 && i === 1 && x > 150;
        const w2 = halfWidth([stateH(i, 0), stateH(i, 1)], straight ? 150 : x);
        d += (x ? "L" : "M") + x + " " + (yc + sgn * w2).toFixed(1);
      }
      if (P.styleH === "double") g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="6"/><path d="' + d + '" fill="none" stroke="#fff" stroke-width="2.6"/>';
      else g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="3" stroke-dasharray="7 5"/>';
    });
  });
  [75, 225].forEach((xc, j) => {
    [-1, 1].forEach((sgn) => {
      let d = "";
      for (let y = 0; y <= 300; y += 5) {
        const w2 = halfWidth([stateV(0, j), stateV(1, j)], y);
        d += (y ? "L" : "M") + (xc + sgn * w2).toFixed(1) + " " + y;
      }
      g += '<path d="' + d + '" fill="none" stroke="#111" stroke-width="5.5"/>';
    });
  });
  return g;
}
function pictureSVG(q, size = 270) {
  const g = pictureLines(q.picture) + '<rect x="152" y="152" width="146" height="146" fill="#fff" stroke="#c87a1e" stroke-width="3" stroke-dasharray="8 6"/><text x="225" y="240" text-anchor="middle" font-size="44" fill="#c87a1e" font-family="Arial">?</text>';
  return '<svg viewBox="0 0 300 300" width="' + size + '" height="' + size + '" aria-hidden="true"><rect width="300" height="300" fill="#fff"/>' + g + "</svg>";
}
function patchSVG(q, opt, size = 84) {
  return '<svg viewBox="152 152 146 146" width="' + size + '" height="' + size + '" aria-hidden="true"><rect x="152" y="152" width="146" height="146" fill="#fff"/>' + pictureLines(q.picture, opt) + "</svg>";
}
function predictAttr(t, attr) {
  const P = {}, known = (i, j) => !(i === 2 && j === 2);
  const md = attr === "rot" ? 8 : 0, norm = (x) => md ? mod(x, md) : x;
  const g = (i, j) => at(t, i, j);
  const all = [];
  each((i, j) => {
    if (known(i, j)) all.push(g(i, j));
  });
  if (all.every((x) => x === all[0])) P[all[0]] = 1;
  if (g(0, 0) === g(0, 1) && g(0, 1) === g(0, 2) && g(1, 0) === g(1, 1) && g(1, 1) === g(1, 2) && g(2, 0) === g(2, 1)) P[g(2, 0)] = 1;
  const cc = [0, 1].every((j) => g(0, j) === g(1, j) && g(1, j) === g(2, j)) && g(0, 2) === g(1, 2);
  if (cc) P[g(0, 2)] = 1;
  const d = norm(g(0, 1) - g(0, 0));
  if (norm(g(0, 2) - g(0, 1)) === d && norm(g(1, 1) - g(1, 0)) === d && norm(g(1, 2) - g(1, 1)) === d && norm(g(2, 1) - g(2, 0)) === d) P[norm(g(2, 1) + d)] = 1;
  const e = norm(g(1, 0) - g(0, 0));
  if (norm(g(2, 0) - g(1, 0)) === e && norm(g(1, 1) - g(0, 1)) === e && norm(g(2, 1) - g(1, 1)) === e && norm(g(1, 2) - g(0, 2)) === e) P[norm(g(1, 2) + e)] = 1;
  const r0 = t[0], r1 = t[1];
  const s0 = r0.slice().sort().join(), s1 = r1.slice().sort().join();
  if (s0 === s1 && new Set(r0).size === 3) {
    const miss = r0.filter((x) => x !== g(2, 0) && x !== g(2, 1));
    if (miss.length === 1 && g(2, 0) !== g(2, 1)) P[miss[0]] = 1;
  }
  const col0 = [g(0, 0), g(1, 0), g(2, 0)];
  const c0 = col0.slice().sort().join(), c1 = [g(0, 1), g(1, 1), g(2, 1)].sort().join();
  if (c0 === c1 && new Set(col0).size === 3) {
    const m2 = col0.filter((x) => x !== g(0, 2) && x !== g(1, 2));
    if (m2.length === 1 && g(0, 2) !== g(1, 2)) P[m2[0]] = 1;
  }
  return P;
}
function ambiguity(q) {
  if (q.type !== "attr" || !q.cells) return null;
  const cells = q.cells;
  const preds = {};
  ATTRS.forEach((a) => {
    const t = cells.map((row) => row.map((c) => val(c, a)));
    preds[a] = predictAttr(t, a);
  });
  const fits = q.options.map((o) => ATTRS.every((a) => preds[a][val(o, a)] === 1));
  if (!fits[q.answerIndex]) return "answer not explained by a simple rule";
  if (fits.filter(Boolean).length > 1) return "more than one option fits a simple rule";
  return null;
}
var LETTERS = "ABCDEFGH";
function finish(type, cells, opts, rules, r, cfg, tags) {
  const tg = tags || diffTags(cells, opts, cfg);
  const order = r.shuffle(range(opts.length));
  const shuffled = order.map((k) => opts[k]);
  const answerIndex = order.indexOf(0);
  return {
    type,
    cells,
    answerCell: cells ? at(cells, cells.length - 1, cells[0].length - 1) : opts[0],
    options: shuffled,
    answer: LETTERS[answerIndex],
    answerIndex,
    feedback: order.map((k) => tg[k]),
    // why each option is right or wrong (shown after answering)
    rules,
    explanation: explain(type, rules, cfg),
    difficulty: difficultyOf(type, rules),
    colour: !!cfg.colour
  };
}
var FEATURE_NAMES = { shape: "shape", size: "size", fill: "shading", count: "number of shapes", rot: "direction" };
function diffTags(cells, opts, _cfg) {
  const ans = opts[0];
  return opts.map((o, k) => {
    if (k === 0) return "Right.";
    if (o.segs !== void 0) {
      const extra = bits(o.segs & ~ans.segs), miss = bits(ans.segs & ~o.segs);
      const a = extra ? extra + (extra === 1 ? " line too many" : " lines too many") : "", b = miss ? "missing " + miss + (miss === 1 ? " line" : " lines") : "";
      return "Close, but this one has " + [a, b].filter(Boolean).join(" and is ") + ".";
    }
    if (o.dot !== void 0) {
      const p = POS9[o.dot], w2 = POS9[ans.dot], bad = [];
      if (p[1] !== w2[1]) bad.push("sits at the wrong height");
      if (p[0] !== w2[0]) bad.push("is the wrong distance from the left");
      if (o.dfill !== ans.dfill) bad.push("has the wrong shading");
      return "The small square " + bad.join(" and ") + ".";
    }
    if (o.v !== void 0) {
      const bad = [];
      if (o.v !== ans.v) bad.push("the thick lines bend the wrong way");
      if (o.h !== ans.h) bad.push("the thin lines bend the wrong way");
      return "Here " + bad.join(" and ") + ".";
    }
    const d = ATTRS.filter((a) => o[a] !== ans[a]).map((a) => a === "fill" && ans.pal ? "colour" : FEATURE_NAMES[a]);
    let copy = false;
    if (cells) cells.forEach((row) => {
      row.forEach((c) => {
        if (c !== at(cells, cells.length - 1, row.length - 1) && sig(c) === sig(o)) copy = true;
      });
    });
    let t = d.length === 1 ? "Close: everything is right except the " + d[0] + "." : "Two things are off here: the " + d.join(" and the ") + ".";
    if (d.length === 3) t = "Three things are off: the " + d.join(", the ") + ".";
    return copy ? t + " It copies a picture already in the grid, a common trap." : t;
  });
}
function explain(type, rules, cfg) {
  if (type === "picture") return "Follow the lines into the gap. Where the thick lines bulge out, the thin lines pinch in (and the other way round), and the bulges follow a " + { chess: "chessboard pattern (corners opposite each other match)", rows: "row pattern (each row of crossings matches)", cols: "column pattern (each column of crossings matches)" }[rules[0].kind] + ".";
  if (type === "2x2") return "What happens from left to right on top happens again below: " + rules.map((x) => {
    const c = x.detail;
    if (c[0] === "fill") return "the shading changes from " + FILL_NAMES[c[1]] + " to " + FILL_NAMES[c[2]];
    if (c[0] === "size") return "the size changes from " + SIZE_NAMES[c[1]] + " to " + SIZE_NAMES[c[2]];
    if (c[0] === "rot") return "the arrow turns " + Math.abs(c[1]) * 45 + " degrees " + (c[1] > 0 ? "clockwise" : "anticlockwise");
    return "the number of shapes goes up by " + c[1];
  }).join(", and ") + ".";
  if (type === "overlay") return "Look along each row: " + OPS[rules[0].kind].text + ".";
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
function difficultyOf(type, rules) {
  if (type === "motion") return 3;
  if (type === "2x2") return rules.length === 1 ? 0.5 : 2;
  if (type === "picture") return rules[0].kind === "chess" ? 2.5 : 2;
  if (type === "overlay") return { join: 5, keep: 6.5, cancel: 8 }[rules[0].kind];
  let d = 1 + 2.5 * (rules.length - 1);
  rules.forEach((x) => {
    if (x.attr === "rot") d += 1;
    if (x.kind === "prog" && x.attr === "count" && Math.abs(x.step ?? 0) === 2) d += 0.5;
  });
  return Math.min(10, d);
}
function make(kind, seed, settings) {
  const r = makeRng(seed);
  const cfg = { colour: !!(settings && settings.colour), nOpt: settings && settings.options === 8 ? 8 : settings && settings.options === 5 ? 5 : 6 };
  let q = null;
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
  if (cfg.nOpt === 5 && q.options.length > 5) {
    q = toFive(q, seed);
    if (!q) return null;
  }
  return { ...q, kind, seed, settings: cfg, ...helpFor(q, cfg) };
}
var LADDER = [
  ["2x2", 3],
  ["picture", 3],
  ["1rule", 4],
  ["2x2two", 1],
  ["motion", 1],
  // Q1-12
  ["2rule", 14],
  ["join", 4],
  // Q13-30
  ["3rule", 8],
  ["keep", 4],
  // Q31-42
  ["cancel", 3],
  ["3rule", 3]
  // Q43-48
];
var BLOCKS_2024 = [
  { name: "A", items: [["texture", 3], ["picture", 1], ["series", 6], ["2x2", 2]] },
  // Raven set A style: complete the pattern
  { name: "B", items: [["2x2", 5], ["2x2two", 3], ["odd", 2], ["number", 2]] },
  { name: "C", items: [["1rule", 6], ["motion", 2], ["series", 2], ["mirror", 2]], colourEvery: 4 },
  { name: "D", items: [["2rule", 6], ["join", 2], ["seriesmid", 2], ["number", 2]], colourEvery: 3 },
  { name: "E", items: [["3rule", 5], ["keep", 2], ["cancel", 2], ["seriesmid", 1], ["odd", 2]], colourEvery: 3 }
];
var EIGHT_OK = ["1rule", "2rule", "3rule", "series", "seriesmid", "odd", "number", "mirror"];
var EIGHT_PARTS = ["C", "D", "E"];
function fillQ(kind, r, settings) {
  let q = null, t = 0;
  while (!q && t++ < 20) q = make(kind, Math.floor(r() * 1e9), settings);
  return q;
}
function mock(seed, mode, opts) {
  const r = makeRng(seed), out = [];
  const eightFor = (part, k) => EIGHT_OK.includes(k) && (opts?.options === 8 || opts?.options !== 6 && opts?.options !== 5 && EIGHT_PARTS.includes(part));
  if (mode === "2024") {
    BLOCKS_2024.forEach((b) => {
      let n = 0;
      b.items.forEach((it) => {
        for (let i = 0; i < it[1]; i++) {
          const colourOk = /rule$/.test(it[0]) || it[0] === "series" || it[0] === "seriesmid";
          const settings = { colour: !!(colourOk && b.colourEvery && n % b.colourEvery === 1), options: opts?.options === 5 ? 5 : eightFor(b.name, it[0]) ? 8 : 6 };
          const q = fillQ(it[0], r, settings);
          if (q) {
            q.block = b.name;
            out.push(q);
          }
          n++;
        }
      });
    });
    out.sort((a, b) => a.block === b.block ? a.difficulty - b.difficulty : a.block < b.block ? -1 : 1);
  } else {
    LADDER.forEach((b) => {
      for (let i = 0; i < b[1]; i++) {
        const q = fillQ(b[0], r, null);
        if (q) out.push(q);
      }
    });
  }
  return out;
}
var POS9 = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
var COUNT_LAYOUT = {
  // which of the 9 slots to use for each count (symmetric, easy to count)
  1: [4],
  2: [3, 5],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
  7: [0, 2, 3, 4, 5, 6, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8]
};
function shapePath(shape, cx, cy, rad, rotDeg, fill) {
  const st = ' fill="' + fill + '" stroke="#111" stroke-width="2.6" stroke-linejoin="round"';
  if (shape === -1) {
    return '<g transform="rotate(' + rotDeg + " " + cx + " " + cy + ')"><path d="M' + cx + " " + (cy + rad) + " L" + cx + " " + (cy - rad * 0.55) + '" stroke="#111" stroke-width="4" stroke-linecap="round"/><path d="M' + (cx - rad * 0.55) + " " + (cy - rad * 0.2) + " L" + cx + " " + (cy - rad) + " L" + (cx + rad * 0.55) + " " + (cy - rad * 0.2) + ' Z"' + st + "/></g>";
  }
  const name = SHAPES[shape];
  if (name === "circle") return '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad * 0.9 + '"' + st + "/>";
  const k = { square: 4, triangle: 3, pentagon: 5, hexagon: 6, diamond: 4 }[name];
  const off = name === "square" ? Math.PI / 4 : 0, rr = name === "triangle" ? rad * 1.08 : name === "square" ? rad * 1.12 : rad;
  const pts = [];
  for (let i = 0; i < k; i++) {
    const a = -Math.PI / 2 + off + i * 2 * Math.PI / k;
    pts.push((cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a) + (name === "triangle" ? rad * 0.15 : 0)).toFixed(1));
  }
  return '<polygon points="' + pts.join(" ") + '"' + st + "/>";
}
function cellSVG(c, size = 100) {
  let g = "";
  if (c.ins !== void 0) {
    g += insGlyph(c.ins);
  } else if (c.ov !== void 0) {
    g += ovDrawing(c.ov);
  } else if (c.num !== void 0) {
    const t = String(c.num), fs = t.length > 2 ? 34 : 42;
    g += '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="' + fs + '" fill="#111">' + t + "</text>";
  } else if (c.segs !== void 0) {
    g += '<circle cx="50" cy="50" r="3" fill="#111"/>';
    for (let s = 0; s < 12; s++) if (c.segs & 1 << s) {
      const L2 = SEGS[s];
      g += '<line x1="' + L2[0] + '" y1="' + L2[1] + '" x2="' + L2[2] + '" y2="' + L2[3] + '" stroke="#111" stroke-width="3.2" stroke-linecap="round"/>';
    }
  } else if (c.dot !== void 0) {
    g += '<rect x="14" y="14" width="72" height="72" fill="none" stroke="#111" stroke-width="2.4"/>';
    const p = POS9[c.dot];
    g += '<rect x="' + (19 + p[0] * 22) + '" y="' + (19 + p[1] * 22) + '" width="18" height="18" fill="' + FILLS[c.dfill] + '" stroke="#111" stroke-width="2"/>';
  } else {
    const n = c.count, slots = COUNT_LAYOUT[n] || [4];
    const single = n === 1, rad = single ? 38 * SIZES[c.size] : (n === 2 ? 19 : n <= 4 ? 12 : 9.5) * (SIZES[c.size] / 0.62);
    slots.forEach((sl) => {
      const p = POS9[sl];
      const cx = single ? 50 : 50 + (p[0] - 1) * (n === 2 ? 26 : 28), cy = single ? 50 : 50 + (p[1] - 1) * 28;
      g += shapePath(c.shape, cx, cy, rad, c.rot * 45, c.pal ? COLOURS[c.fill] : FILLS[c.fill]);
    });
  }
  return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}
function check(q) {
  const problems = [];
  const sigs = q.options.map(sig);
  if (new Set(sigs).size !== sigs.length) problems.push("two options look the same");
  if (sig(q.options[q.answerIndex]) !== sig(q.answerCell)) problems.push("answer does not match the grid");
  if (q.type === "attr" || q.type === "series" || q.type === "mirror") {
    const votes = q.options.map(() => 0);
    ATTRS.forEach((a) => {
      const cnt = {};
      q.options.forEach((o) => {
        const k = String(o[a]);
        cnt[k] = (cnt[k] || 0) + 1;
      });
      const max = Math.max(...Object.values(cnt));
      q.options.forEach((o, i) => {
        if (cnt[String(o[a])] === max) votes[i]++;
      });
    });
    const top = Math.max(...votes);
    if (votes.filter((v) => v === top).length === 1 && votes[q.answerIndex] === top) problems.push("answer guessable from options alone");
    const amb = q.type === "series" ? seriesAmbiguity(q) : ambiguity(q);
    if (amb) problems.push(amb);
  }
  if (q.type === "odd") {
    const amb = oddAmbiguity(q);
    if (amb) problems.push(amb);
  }
  if (q.type === "lines" && q.cells) {
    const amb = linesAmbiguity(q.cells, q.rules);
    if (amb) problems.push(amb);
  }
  if (q.type === "texture" && q.texture) {
    const preds = texturePredictions(q.texture.cells, q.texture.hole);
    if (!preds.length || preds.some((x) => x !== sig(q.answerCell.patch))) problems.push("the pattern fits more than one piece");
    if (q.options.some((o, i) => i !== q.answerIndex && preds.includes(sig(o.patch)))) problems.push("a wrong piece also fits");
  }
  if (q.type === "number" && q.cells) {
    const row = q.cells[0].map((c) => c.num), preds = numberPredictions(row.slice(0, -1));
    if (!preds.length || preds.some((x) => x !== q.answerCell.num)) problems.push("the numbers fit more than one rule");
  }
  if (q.type === "mirror" && q.cells) {
    const cells = q.cells;
    if ([0, 1, 2].some((i) => at(cells, i, 2).rot !== flip(at(cells, i, 0).rot ?? 0))) problems.push("a row is not a mirror image");
    if ([0, 1].every((i) => at(cells, i, 2).rot === at(cells, i, 0).rot)) problems.push("a plain copy also explains the rows");
  }
  return problems;
}
var GATGEN_VERSION = "v5 (2 Nov 2026)";
var DIRS = ["up", "up and to the right", "right", "down and to the right", "down", "down and to the left", "left", "up and to the left"];
var COLOUR_NAMES = ["yellow", "blue", "orange"];
var NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
var featureName = (a, colour) => a === "fill" && colour ? "colour" : FEATURE_NAMES[a] ?? a;
function valueName(a, v, colour) {
  if (a === "shape") return v === -1 ? "an arrow" : "a " + SHAPES[v];
  if (a === "size") return SIZE_NAMES[v];
  if (a === "fill") return (colour ? COLOUR_NAMES : FILL_NAMES)[v];
  if (a === "count") return NUMBER_WORDS[v] ?? String(v);
  return "pointing " + DIRS[mod(v, 8)];
}
function describeCell(c, colour) {
  if (c.num !== void 0) return String(c.num);
  if (c.shape === void 0) return "that picture";
  const n = c.count ?? 1, arrow = c.shape === -1;
  const noun = arrow ? "arrow" : SHAPES[c.shape];
  const plural = n === 1 ? noun : noun === "circle" ? "circles" : noun + "s";
  return (NUMBER_WORDS[n] ?? String(n)) + " " + SIZE_NAMES[c.size ?? 1] + " " + (colour ? COLOUR_NAMES : FILL_NAMES)[c.fill ?? 0] + " " + plural + (arrow ? " pointing " + DIRS[mod(c.rot ?? 0, 8)] : "");
}
var SERIES_RECIPES = {
  end: [
    [["count", "step"]],
    [["rot", "step"]],
    [["fill", "cycle"]],
    [["size", "cycle"]],
    [["shape", "cycle"]],
    [["count", "step"], ["fill", "cycle"]],
    [["rot", "step"], ["fill", "alt"]],
    [["shape", "cycle"], ["size", "alt"]],
    [["count", "step"], ["shape", "alt"]],
    [["size", "cycle"], ["fill", "alt"]]
  ],
  mid: [
    [["count", "step"]],
    [["rot", "step"]],
    [["fill", "alt"]],
    [["shape", "alt"]],
    [["count", "step"], ["fill", "alt"]],
    [["rot", "step"], ["size", "alt"]],
    [["shape", "alt"], ["count", "step"]]
  ]
};
var SERIES_LEN = 5;
function seriesValues(a, kind, r, rule) {
  const out = [];
  if (kind === "step" && a === "count") {
    const step = r.pick([1, 1, 2]) * r.pick([1, -1]);
    const lo = step > 0 ? 1 : 1 - step * (SERIES_LEN - 1), hi = step > 0 ? 9 - step * (SERIES_LEN - 1) : 9;
    if (lo > hi) return null;
    const b = r.int(lo, hi);
    for (let i = 0; i < SERIES_LEN; i++) out.push(b + step * i);
    rule.step = step;
  } else if (kind === "step") {
    const st = r.pick([1, 2, 3]) * r.pick([1, -1]), b = r.int(0, 7);
    for (let i = 0; i < SERIES_LEN; i++) out.push(mod(b + st * i, 8));
    rule.step = st;
  } else if (kind === "cycle") {
    const set = r.shuffle(range(RANGE[a])).slice(0, 3);
    for (let i = 0; i < SERIES_LEN; i++) out.push(set[i % 3]);
    rule.set = set;
  } else {
    const set = r.shuffle(range(RANGE[a])).slice(0, 2);
    for (let i = 0; i < SERIES_LEN; i++) out.push(set[i % 2]);
    rule.set = set;
  }
  return out;
}
function buildSeries(mid, r, cfg) {
  const gapAt = mid ? 2 : SERIES_LEN - 1;
  for (let tries = 0; tries < 200; tries++) {
    const recipe = r.pick(SERIES_RECIPES[mid ? "mid" : "end"]);
    if (cfg.colour && !recipe.some((x) => x[0] === "fill")) continue;
    const arrows = recipe.some((x) => x[0] === "rot");
    const base = { shape: arrows ? -1 : r.int(0, SHAPES.length - 1), size: r.pick([1, 2]), fill: r.int(0, 2), count: 1, rot: 0 };
    if (cfg.colour) base.pal = 1;
    const row = range(SERIES_LEN).map(() => clone(base)), rules = [];
    let ok = true;
    recipe.forEach(([a, kind]) => {
      const rule = { attr: a, kind };
      const vals = seriesValues(a, kind, r, rule);
      if (!vals) {
        ok = false;
        return;
      }
      vals.forEach((v, i) => put(row[i], a, v));
      rules.push(rule);
    });
    if (!ok) continue;
    if (arrows && row.some((c) => (c.count ?? 1) > 2)) continue;
    const ans = row[gapAt], shown = row.filter((_, i) => i !== gapAt);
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
function seriesSentence(x, colour) {
  const f = featureName(x.attr, colour), st = x.step ?? 0;
  if (x.kind === "step" && x.attr === "count") return "the number of shapes goes " + (st > 0 ? "up" : "down") + " by " + Math.abs(st) + " each step";
  if (x.kind === "step") return "the arrow turns " + Math.abs(st) * 45 + " degrees " + (st > 0 ? "clockwise" : "anticlockwise") + " each step";
  const names = (x.set ?? []).map((v) => valueName(x.attr, v, colour).replace(/^an? /, ""));
  if (x.kind === "cycle") return "the " + f + " repeats in a cycle of three (" + names.join(", ") + ", then again)";
  return "the " + f + " takes turns (" + names.join(", ") + ", " + names[0] + ", ...)";
}
function balancedOptions(ans, ruled, seen2, r, cfg, arrows) {
  const pool = ATTRS.filter((a) => !(a === "shape" && arrows) && !(a === "rot" && !arrows) && !(a === "count" && arrows && (ans.count ?? 1) > 1));
  const order = r.shuffle(ruled.filter((a) => pool.includes(a))).concat(r.shuffle(pool.filter((a) => !ruled.includes(a))));
  const alts = (a, n) => {
    const v = val(ans, a), inSeen = [];
    seen2.forEach((c) => {
      const x = val(c, a);
      if (x !== v && !inSeen.includes(x)) inSeen.push(x);
    });
    const all = [];
    if (a === "count") {
      for (let c = 1; c <= 9; c++) if (c !== v && Math.abs(c - v) <= 3 && !(arrows && c > 2)) all.push(c);
    } else if (a === "rot") [1, 2, 4, 6, 7].forEach((d) => all.push(mod(v + d, 8)));
    else for (let x = 0; x < RANGE[a]; x++) if (x !== v) all.push(x);
    const cand = r.shuffle(inSeen).concat(r.shuffle(all.filter((x) => !inSeen.includes(x))));
    return cand.length < n ? null : cand.slice(0, n);
  };
  const out = [];
  if (cfg.nOpt === 8) {
    if (order.length < 3) return null;
    const [A, B, C] = [order[0], order[1], order[2]], a1 = alts(A, 1), b1 = alts(B, 1), c1 = alts(C, 1);
    if (!a1 || !b1 || !c1) return null;
    [val(ans, A), a1[0]].forEach((a) => [val(ans, B), b1[0]].forEach((b) => [val(ans, C), c1[0]].forEach((c) => {
      const o = clone(ans);
      put(o, A, a);
      put(o, B, b);
      put(o, C, c);
      out.push(o);
    })));
  } else {
    if (order.length < 2) return null;
    const A = order[0], B = order[1], a1 = alts(A, 1), b2 = alts(B, 2);
    if (!a1 || !b2) return null;
    [val(ans, A), a1[0]].forEach((a) => [val(ans, B), ...b2].forEach((b) => {
      const o = clone(ans);
      put(o, A, a);
      put(o, B, b);
      out.push(o);
    }));
  }
  return new Set(out.map(sig)).size === out.length ? out : null;
}
function seriesAmbiguity(q) {
  const row = q.cells?.[0];
  if (!row) return "no row";
  const h = q.gap ? q.gap[1] : row.length - 1;
  const idx = range(row.length).filter((i) => i !== h);
  const preds = {};
  ATTRS.forEach((a) => {
    const v = (i) => val(row[i], a), P = /* @__PURE__ */ new Set();
    if (idx.every((i) => v(i) === v(idx[0]))) P.add(v(idx[0]));
    const [i0, i1] = [idx[0], idx[1]];
    const raw = (v(i1) - v(i0)) / (i1 - i0);
    for (const d of a === "rot" ? range(8) : Number.isInteger(raw) ? [raw] : []) {
      const f = (i) => a === "rot" ? mod(v(i0) + d * (i - i0), 8) : v(i0) + d * (i - i0);
      if (idx.every((i) => f(i) === v(i))) P.add(f(h));
    }
    for (const p of [2, 3]) {
      const same = idx.filter((i) => i % p === h % p);
      if (same.length && idx.every((i) => idx.every((j) => i % p !== j % p || v(i) === v(j)))) P.add(v(same[0]));
    }
    preds[a] = P;
  });
  const fits = q.options.map((o) => ATTRS.every((a) => preds[a].has(val(o, a))));
  if (!fits[q.answerIndex]) return "answer not explained by a simple rule";
  if (fits.filter(Boolean).length > 1) return "more than one option fits a simple rule";
  return null;
}
var ODD_RULES = ["shape", "fill", "size", "count", "rot", "even"];
var ODD_DIFF = { shape: 1.5, fill: 1.5, size: 2.5, count: 3, rot: 4, even: 5 };
function pairsPattern(values, n, r) {
  const k = Math.min(values.length, Math.floor(n / 2));
  if (k < 2) return null;
  const vs = r.shuffle(values).slice(0, k), out = [];
  for (let i = 0; i < n; i++) out.push(vs[i % k]);
  return r.shuffle(out);
}
function buildOdd(r, cfg) {
  const n = cfg.nOpt;
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(cfg.colour ? ["fill", "shape", "count"] : ODD_RULES);
    const arrows = rule === "rot";
    const figs = range(n).map(() => ({ shape: arrows ? -1 : 0, size: 1, fill: 0, count: 1, rot: 0, ...cfg.colour ? { pal: 1 } : {} }));
    const odd = r.int(0, n - 1);
    if (rule === "even") {
      const ev = pairsPattern([2, 4, 6], n - 1, r), od = r.pick([1, 3, 5]);
      if (!ev) continue;
      let e = 0;
      figs.forEach((f, i) => {
        f.count = i === odd ? od : ev[e++];
      });
    } else {
      const a = rule;
      const vals = a === "count" ? [1, 2, 3, 4] : range(RANGE[a]);
      const [v, w2] = r.shuffle(vals);
      figs.forEach((f, i) => put(f, a, i === odd ? w2 : v));
    }
    const free = arrows ? ["fill", "size"] : ["shape", "fill", "size", "count"].filter((a) => a !== rule && !(rule === "even" && a === "count"));
    const vary = r.shuffle(free).slice(0, 2);
    let ok = true;
    vary.forEach((a) => {
      const pat = pairsPattern(a === "count" ? [1, 2, 3, 4] : range(RANGE[a]), n, r);
      if (!pat) {
        ok = false;
        return;
      }
      figs.forEach((f, i) => put(f, a, pat[i]));
    });
    if (!ok || new Set(figs.map(sig)).size !== n) continue;
    if (arrows && figs.some((f) => (f.count ?? 1) > 2)) continue;
    const opts = [figs[odd], ...figs.filter((_, i) => i !== odd)];
    const fname = rule === "even" ? "number of shapes" : featureName(rule, cfg.colour);
    const shared = rule === "even" ? "an even number of shapes (2, 4 or 6)" : rule === "rot" ? "an arrow " + valueName("rot", figs[(odd + 1) % n].rot, false) : valueName(rule, val(figs[(odd + 1) % n], rule), cfg.colour).replace(/^(an? )?/, "the same " + fname + ": ").replace(": one", ": one shape").replace(/: (two|three|four)$/, ": $1 shapes");
    const tags = opts.map((o, k) => k === 0 ? "Right: it is the only one that breaks the rule." : rule === "even" ? "This one has an even number of shapes, like most of the others." : "This one has the same " + fname + " as most of the others.");
    const q = finish("odd", null, opts, [{ attr: rule === "even" ? "count" : rule, kind: rule === "even" ? "even" : "odd", value: rule === "even" ? void 0 : val(figs[(odd + 1) % n], rule) }], r, cfg, tags);
    q.answerCell = figs[odd];
    q.explanation = "All the pictures but one have " + shared + ". The odd one out has " + (rule === "even" ? "an odd number" : "a different " + fname) + ".";
    q.difficulty = ODD_DIFF[rule];
    if (oddAmbiguity(q)) continue;
    return q;
  }
  return null;
}
function oddAmbiguity(q) {
  const stand = /* @__PURE__ */ new Set();
  ATTRS.forEach((a) => {
    const cnt = {};
    q.options.forEach((o) => {
      const k = String(o[a]);
      cnt[k] = (cnt[k] || 0) + 1;
    });
    q.options.forEach((o, i) => {
      if (cnt[String(o[a])] === 1) stand.add(i);
    });
  });
  const par = q.options.map((o) => (o.count ?? 1) % 2);
  [0, 1].forEach((p) => {
    const m = par.filter((x) => x === p).length;
    if (m === 1) stand.add(par.indexOf(p));
  });
  if (!stand.has(q.answerIndex)) return "the odd one out does not stand out";
  if (stand.size > 1) return "more than one picture stands out";
  return null;
}
var NUM_DIFF = { add: 1.5, sub: 2, times: 3.5, alt: 4.5, grow: 4.5, square: 5.5, fib: 6, two: 6.5 };
var NUM_SHOWN = 5;
function numberSeq(rule, r) {
  const seq = [], L2 = NUM_SHOWN + 1, info = { attr: "num", kind: rule };
  let h2 = "";
  if (rule === "add") {
    const a = r.int(1, 20), d = r.int(2, 9);
    for (let i = 0; i < L2; i++) seq.push(a + d * i);
    info.step = d;
    h2 = "The gaps are all +" + d + ".";
  } else if (rule === "sub") {
    const a = r.int(60, 99), d = r.int(3, 9);
    for (let i = 0; i < L2; i++) seq.push(a - d * i);
    info.step = -d;
    h2 = "The gaps are all -" + d + ".";
  } else if (rule === "times") {
    const k = r.pick([2, 3]), a = k === 2 ? r.int(1, 9) : r.int(1, 3);
    for (let i = 0; i < L2; i++) seq.push(a * k ** i);
    info.step = k;
    h2 = "The gaps grow fast. Compare each number with the one before: each is " + k + " times bigger.";
  } else if (rule === "alt") {
    const a = r.int(1, 20), p = r.int(1, 9);
    let q = r.int(1, 9);
    if (q === p) q = p === 9 ? 1 : p + 1;
    seq.push(a);
    for (let i = 1; i < L2; i++) seq.push(seq[i - 1] + (i % 2 ? p : q));
    info.set = [p, q];
    h2 = "The gaps take turns: +" + p + ", +" + q + ", +" + p + ", +" + q + ".";
  } else if (rule === "grow") {
    const a = r.int(1, 15), d0 = r.int(1, 5), e = r.int(1, 3);
    seq.push(a);
    for (let i = 1; i < L2; i++) seq.push(seq[i - 1] + d0 + e * (i - 1));
    info.set = [d0, e];
    h2 = "The gaps are " + range(NUM_SHOWN - 1).map((i) => "+" + (d0 + e * i)).join(", ") + ": each gap is " + e + " more than the last.";
  } else if (rule === "square") {
    const s = r.int(1, 5), c = r.pick([0, 0, 1, -1]);
    for (let i = 0; i < L2; i++) seq.push((i + s) ** 2 + c);
    info.set = [s, c];
    h2 = c === 0 ? "These are square numbers: " + s + " x " + s + ", " + (s + 1) + " x " + (s + 1) + ", and so on." : "Each number is one " + (c > 0 ? "more" : "less") + " than a square number (" + s * s + ", " + (s + 1) ** 2 + ", ...).";
  } else if (rule === "fib") {
    const x0 = r.int(1, 5), x1 = r.int(x0, 8);
    seq.push(x0, x1);
    for (let i = 2; i < L2; i++) seq.push(seq[i - 1] + seq[i - 2]);
    h2 = "Each number is the two before it added together.";
  } else {
    const a = r.int(1, 20), d1 = r.int(2, 6), b = r.int(20, 60), d2 = -r.int(2, 6);
    for (let i = 0; i < L2; i++) seq.push(i % 2 ? b + d2 * ((i - 1) / 2) : a + d1 * (i / 2));
    info.set = [d1, d2];
    h2 = "Look at every other number: two series take turns. One goes up by " + d1 + ", the other goes down by " + -d2 + ".";
  }
  return { seq, info, h2 };
}
function numberPredictions(shown) {
  const out = [], n = shown.length, last = shown[n - 1];
  const d = shown.slice(1).map((x, i) => x - shown[i]);
  if (d.every((x) => x === d[0])) out.push(last + d[0]);
  if (shown.every((x) => x !== 0)) {
    const k = shown[1] / shown[0];
    if (shown.every((x, i) => i === 0 || x === shown[i - 1] * k)) out.push(last * k);
  }
  const dd = d.slice(1).map((x, i) => x - d[i]);
  if (dd.every((x) => x === dd[0])) out.push(last + d[d.length - 1] + dd[0]);
  if (shown.every((x, i) => i < 2 || x === shown[i - 1] + shown[i - 2])) out.push(last + shown[n - 2]);
  if (d.every((x, i) => x === d[i % 2]) && d[0] !== d[1]) out.push(last + d[n % 2 === 0 ? 1 : 0]);
  const ev = shown.filter((_, i) => i % 2 === 0), od = shown.filter((_, i) => i % 2 === 1);
  const lin = (s) => s.length > 1 && s.every((x, i) => i === 0 || x - s[i - 1] === s[1] - s[0]);
  if (lin(ev) && lin(od)) {
    const s = n % 2 === 0 ? ev : od;
    out.push(s[s.length - 1] + (s[1] - s[0]));
  }
  [0, 1, -1].forEach((c) => {
    const s = shown.map((x) => Math.round(Math.sqrt(Math.max(0, x - c))));
    if (shown.every((x, i) => s[i] ** 2 + c === x && (i === 0 || s[i] === s[i - 1] + 1))) out.push((s[n - 1] + 1) ** 2 + c);
  });
  return out;
}
function buildNumber(r, cfg) {
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(Object.keys(NUM_DIFF));
    const { seq, info, h2 } = numberSeq(rule, r);
    const ans = seq[NUM_SHOWN], shown = seq.slice(0, NUM_SHOWN), last = shown[NUM_SHOWN - 1];
    if (seq.some((x) => x < 0 || x > 999)) continue;
    const preds = numberPredictions(shown);
    if (!preds.includes(ans) || preds.some((p) => p !== ans)) continue;
    const gap = last - shown[NUM_SHOWN - 2], cand = [];
    const add = (x, why) => {
      if (x >= 0 && x !== ans && !cand.some((c) => c[0] === x)) cand.push([x, why]);
    };
    add(last + gap, "This keeps the last gap (" + (gap >= 0 ? "+" : "") + gap + ") the same, but the rule here is different.");
    if (rule === "alt" || rule === "two") add(last + (shown[NUM_SHOWN - 2] - shown[NUM_SHOWN - 3]), "This uses the wrong one of the two gaps.");
    if (rule === "times") add(last + (last - shown[NUM_SHOWN - 2]) * 2, "Close: it grows the gap, but each number is multiplied, not added to.");
    if (rule === "fib") add(last + last, "This doubles the last number instead of adding the two before it.");
    r.shuffle([1, -1, 2, -2, 3, -3, 10, -10]).forEach((k) => add(ans + k, "This is " + Math.abs(k) + " " + (k > 0 ? "too many" : "too few") + ". Check the last step again."));
    const n = cfg.nOpt, picked = cand.slice(0, n - 1);
    if (picked.length < n - 1) continue;
    const opts = [{ num: ans }, ...picked.map((c) => ({ num: c[0] }))];
    const tags = ["Right.", ...picked.map((c) => c[1])];
    const cells = [[...seq.map((x) => ({ num: x }))]];
    const q = finish("number", cells, opts, [info], r, cfg, tags);
    q.explanation = h2 + " So after " + last + " comes " + ans + ".";
    q.difficulty = NUM_DIFF[rule];
    return q;
  }
  return null;
}
var MIRROR_SAFE = [0, 1, 4, 5];
var flip = (rot) => mod(-rot, 8);
function buildMirror(r, cfg) {
  for (let tries = 0; tries < 200; tries++) {
    const bs = [r.pick([1, 2, 3, 5, 6, 7]), r.pick([1, 2, 3, 5, 6, 7]), r.pick([1, 3, 5, 7])];
    if (mod(bs[0], 4) === mod(bs[1], 4)) continue;
    const cells = emptyCells();
    for (let i = 0; i < 3; i++) {
      const fill = r.int(0, 2), count = r.pick([1, 1, 2]), size = r.pick([1, 2]);
      const L2 = { shape: -1, size, fill, count, rot: bs[i] };
      cells[i][0] = L2;
      cells[i][1] = { shape: r.pick(MIRROR_SAFE), size: r.pick([1, 2]), fill: r.int(0, 2), count: 1, rot: 0 };
      cells[i][2] = { ...L2, rot: flip(L2.rot) };
    }
    if (cfg.colour) each((i, j) => {
      at(cells, i, j).pal = 1;
    });
    const ans = at(cells, 2, 2), b = bs[2], m = flip(b);
    const rots = [[m, ""], [b, "This copies the left picture without flipping it, a common trap."], [mod(m + 4, 8), "This is flipped upside down as well. A mirror only swaps left and right."]];
    if (cfg.nOpt === 8) rots.push([mod(b + 4, 8), "This is the left picture turned half a turn, not mirrored."]);
    const altFill = r.pick([0, 1, 2].filter((f) => f !== ans.fill));
    const opts = [], tags = [];
    [ans.fill, altFill].forEach((f, fi) => rots.forEach(([rot, why], ri) => {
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
function toFive(q, seed) {
  const wrong = q.options.map((_, k) => k).filter((k) => k !== q.answerIndex);
  const far = (o) => Object.keys({ ...o, ...q.answerCell }).filter((key) => JSON.stringify(o[key]) !== JSON.stringify(q.answerCell[key])).length;
  const order = wrong.slice().sort((a, b) => far(q.options[b]) - far(q.options[a]) || mod(a + seed, 7) - mod(b + seed, 7));
  for (const drop of order) {
    const keep = q.options.map((_, k) => k).filter((k) => k !== drop);
    const answerIndex = keep.indexOf(q.answerIndex);
    const t = { ...q, options: keep.map((k) => q.options[k]), feedback: keep.map((k) => q.feedback[k]), answerIndex, answer: LETTERS[answerIndex] };
    if (!check(t).length) return t;
  }
  return null;
}
function attrSentence(x, colour) {
  let t = (RULE_TEXT[x.attr] || {})[x.kind] || "";
  const step = x.step ?? 0;
  if (x.attr === "size") t = t.replace("{dir}", step > 0 ? "bigger" : "smaller");
  if (x.attr === "fill") t = t.replace("{dir}", step > 0 ? "darker" : "lighter");
  if (x.attr === "fill" && colour) t = "each row has one yellow, one blue and one orange";
  if (x.attr === "count") t = t.replace("{dir}", step > 0 ? "up" : "down").replace("{step}", String(Math.abs(x.step || 1)));
  if (x.attr === "rot") t = t.replace("{deg}", String(Math.abs(step) * 45)).replace("{cw}", step > 0 ? "clockwise" : "anticlockwise");
  return t;
}
function changeSentence(c) {
  if (c[0] === "fill") return "the shading changes from " + FILL_NAMES[c[1]] + " to " + FILL_NAMES[c[2]];
  if (c[0] === "size") return "the size changes from " + SIZE_NAMES[c[1]] + " to " + SIZE_NAMES[c[2]];
  if (c[0] === "rot") return "the arrow turns " + Math.abs(c[1]) * 45 + " degrees " + (c[1] > 0 ? "clockwise" : "anticlockwise");
  return "the number of shapes goes up by " + c[1];
}
var listAnd = (xs) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
function helpFor(q, cfg) {
  const c = cfg.colour, ans = q.answerCell, end = "That is choice " + q.answer + ".";
  const rules = q.rules;
  if (q.type === "attr") {
    const fs = rules.map((x) => featureName(x.attr, c));
    const h1 = rules.length === 1 ? "Look along the top row. Only one feature changes: is it the shape, size, " + featureName("fill", c) + ", number or direction?" : (rules.length === 2 ? "Two" : "Three") + " features follow rules here. Check them one at a time: shape, size, " + featureName("fill", c) + ", number, direction.";
    const h2 = "Start with the " + fs[0] + ": " + attrSentence(rules[0], c) + ". " + (rules.length > 1 ? "Now find the rule for the " + listAnd(fs.slice(1)) + "." : "What must it be in the gap?");
    const steps = rules.map((x) => {
      const a = x.attr;
      return "The " + featureName(a, c) + ": " + attrSentence(x, c) + ". So the gap needs " + (a === "shape" ? valueName(a, val(ans, a), c) : a === "count" ? valueName(a, val(ans, a), c) + " shapes" : a === "rot" ? "an arrow " + valueName(a, val(ans, a), c) : valueName(a, val(ans, a), c)) + ".";
    });
    return { hints: [h1, h2], solution: [...steps, "Everything else stays the same in every cell.", "The gap is " + describeCell(ans, c) + ". " + end] };
  }
  if (q.type === "2x2") {
    const ch = rules.map((x) => changeSentence(x.detail));
    return {
      hints: ["Compare the top-left and top-right pictures. What is different between them?", "On top, " + ch[0] + ". " + (ch.length > 1 ? "There is one more change too. Find it." : "Do the same to the bottom-left picture.")],
      solution: ["On top, " + listAnd(ch) + ".", "Make the same " + (ch.length > 1 ? "changes" : "change") + " to the bottom-left picture.", "You get " + describeCell(ans, c) + ". " + end]
    };
  }
  if (q.type === "overlay") {
    const op = OPS[rules[0].kind];
    return {
      hints: ["Take one row. Imagine putting the first two pictures on top of each other.", "Compare that with the third picture: " + op.text + ". Check it works in rows 1 and 2."],
      solution: ["In rows 1 and 2, " + op.text + ".", "Do the same with the first two pictures in the bottom row.", "The result has " + bits(ans.segs ?? 0) + " lines. " + end]
    };
  }
  if (q.type === "motion") {
    const p = POS9[ans.dot ?? 0];
    return {
      hints: ["Look down the first column. What changes about the small square as you go down?", "The row sets how high the small square sits, and the column sets how far right it is."],
      solution: ["In the bottom row the square sits " + ["at the top", "in the middle", "at the bottom"][p[1]] + " of its box.", "In the right column it sits " + ["on the left", "in the middle", "on the right"][p[0]] + ".", "Put the two together. " + end]
    };
  }
  if (q.type === "picture") {
    const bend = (v) => v === 1 ? "bulge out" : v === 0 ? "pinch in" : "stay straight";
    const pat = { chess: "chessboard pattern", rows: "row pattern", cols: "column pattern" }[rules[0].kind] ?? "pattern";
    return {
      hints: ["Follow each line from the edge of the gap. Does it bulge out or pinch in as it reaches the gap?", "Where the thick lines bulge out, the thin lines pinch in. The bulges follow a " + pat + "."],
      solution: ["The crossings follow a " + pat + ", and thick and thin lines always do the opposite.", "So in the gap the thick lines " + bend(ans.v) + " and the thin lines " + bend(ans.h) + ".", end]
    };
  }
  if (q.type === "series") {
    const mid = !!q.gap, fs = rules.map((x) => featureName(x.attr, c));
    return {
      hints: [mid ? "Look at the pictures on both sides of the gap. What changes each step, or takes turns?" : "Compare each picture with the one before it. What changes each step?", "Watch the " + fs[0] + ": along the row, " + seriesSentence(rules[0], c).replace(/^the [a-z ]+? (goes|turns|repeats|takes)/, "it $1") + ". " + (rules.length > 1 ? "Something else changes too: the " + listAnd(fs.slice(1)) + "." : mid ? "What fits between its neighbours?" : "Do one more step.")],
      solution: [...rules.map((x) => "Along the row, " + seriesSentence(x, c) + "."), (mid ? "The middle picture is " : "The next picture is ") + describeCell(ans, c) + ".", end]
    };
  }
  if (q.type === "odd") {
    const x = rules[0], f = x.kind === "even" ? "number of shapes" : featureName(x.attr, c);
    return {
      hints: ["Check one feature at a time across all the pictures: shape, size, " + featureName("fill", c) + ", number, direction.", "Look closely at the " + f + (x.kind === "even" ? ": is it odd or even?" : ". Which picture breaks the pattern?")],
      solution: [q.explanation.split(". ")[0] + ".", "Choice " + q.answer + " has " + describeCell(ans, c) + ".", "So " + q.answer + " is the odd one out."]
    };
  }
  if (q.type === "number") {
    const [h2, rest] = [q.explanation.split(" So after ")[0], q.explanation.split(" So after ")[1] ?? ""];
    return {
      hints: ["Write down the gap between each pair of numbers. Do the gaps show a pattern?", h2],
      solution: [h2, "So after " + rest, end]
    };
  }
  if (q.type === "instruct") {
    const ks = rules[0].set ?? [0, 0, 0], k3 = ks[2];
    return {
      hints: ["The middle picture in each row is an instruction. What does it do to the first picture to make the third?", "Find the row above with the same instruction as the bottom row. What happened to the picture there?"],
      solution: ["The bottom row's instruction is " + INS_NAMES[k3] + ".", "In the rows above it means: " + INS_MEAN[k3] + ".", "Do that to the bottom-left picture: " + describeCell(ans, c) + ". " + end]
    };
  }
  if (q.type === "lines") {
    const k = rules[0].kind;
    const h = k === "addsub" ? ["Compare the first and second picture in a row: what appears? Then the second and third: what goes?", "The same line is added and the same line is taken away in every row."] : k === "mixop" ? ["Look at the spokes in the middle and the frame around the edge separately.", "Each part follows its own rule: join, keep the shared lines, or cancel them. Find the spokes' rule first."] : ["Split each picture down the middle. Where does each half of the third picture come from?", "One half comes from the first picture and the other half from the second."];
    return { hints: [h[0], h[1]], solution: [q.explanation, "Do the same with the bottom row.", "The result has " + bits(ans.segs ?? 0) + " lines. " + end] };
  }
  if (q.type === "hatch") {
    return {
      hints: ["The third picture puts the first two shapes on top of each other. Look at which part is shaded.", "Is the shaded part where the shapes overlap, where they don't, or all of both shapes?"],
      solution: [q.explanation, "Put the bottom two shapes on top of each other and shade them the same way.", end]
    };
  }
  if (q.type === "texture") {
    const x = rules[0], p = x.step ?? 0;
    const h2 = { checker: "Look at the pictures diagonally next to the gap: in a chessboard they match.", rows: "Look along the rows: each row is one picture. Which rows match the ones in the gap?", cols: "Look down the columns: each column is one picture. Which columns match the ones in the gap?", quad: "Find a 2 by 2 block somewhere else that repeats. The gap is the same block.", diag: "Follow the diagonals going down to the left: the pictures repeat along them.", anti: "Follow the diagonals going down to the right: the pictures repeat along them.", diag4: "Follow the diagonals going down to the left: the pictures repeat along them." }[x.kind];
    return {
      hints: ["Look at the pictures around the gap. Which ones repeat, and how often?", h2],
      solution: [textureSentence(x.kind, p), "Carry the pattern into each of the four places in the gap, one at a time.", "The piece is: top " + describeCell(ans.patch[0], c) + " and " + describeCell(ans.patch[1], c) + "; bottom " + describeCell(ans.patch[2], c) + " and " + describeCell(ans.patch[3], c) + ". " + end]
    };
  }
  const L2 = q.cells ? at(q.cells, 2, 0) : ans;
  return {
    hints: ["Compare the left and right pictures in each row. How are they related?", "The right picture is the left one seen in a mirror: left and right swap, but up and down stay."],
    solution: ["In each row the right picture mirrors the left one, with the same " + featureName("fill", c) + " and number.", "The bottom-left arrow points " + DIRS[mod(L2.rot ?? 0, 8)] + ". In a mirror it points " + DIRS[mod(ans.rot ?? 0, 8)] + ".", "So the gap is " + describeCell(ans, c) + ". " + end]
  };
}
var TEX = 5;
var TEX_DIFF = { checker: 1, rows: 1.5, cols: 1.5, quad: 2.5, diag: 3, anti: 3, diag4: 3.5 };
function texIndex(rule, p, r, c) {
  if (rule === "checker") return (r + c) % 2;
  if (rule === "rows") return r % p;
  if (rule === "cols") return c % p;
  if (rule === "quad") return r % 2 * 2 + c % 2;
  if (rule === "diag") return (r + c) % 3;
  if (rule === "anti") return mod(r - c, 3);
  return (r + c) % 4;
}
var TEX_K = { checker: () => 2, rows: (p) => p, cols: (p) => p, quad: () => 4, diag: () => 3, anti: () => 3, diag4: () => 4 };
var patchAt = (g, r, c) => [g[r][c], g[r][c + 1], g[r + 1][c], g[r + 1][c + 1]];
function texturePredictions(g, hole) {
  const [hr, hc] = hole, shown = (r, c) => !(r >= hr && r < hr + 2 && c >= hc && c < hc + 2);
  const out = [];
  for (let pr = 1; pr <= 4; pr++) for (let pc = 1; pc <= 4; pc++) {
    const cls = /* @__PURE__ */ new Map();
    let ok = true;
    for (let r = 0; r < TEX && ok; r++) for (let c = 0; c < TEX && ok; c++) {
      if (!shown(r, c)) continue;
      const k = r % pr + "," + c % pc, v = sig(g[r][c]);
      if (cls.has(k) && cls.get(k) !== v) ok = false;
      else cls.set(k, v);
    }
    if (!ok) continue;
    const pred = [];
    for (const [r, c] of [[hr, hc], [hr, hc + 1], [hr + 1, hc], [hr + 1, hc + 1]]) {
      const v = cls.get(r % pr + "," + c % pc);
      if (v === void 0) {
        ok = false;
        break;
      }
      pred.push(v);
    }
    if (ok) out.push("[" + pred.join(",") + "]");
  }
  return out;
}
function buildTexture(r, cfg) {
  const rules = ["checker", "rows", "cols", "quad", "diag", "anti", "diag4"];
  for (let tries = 0; tries < 200; tries++) {
    const rule = r.pick(rules), p = rule === "rows" || rule === "cols" ? r.pick([2, 3]) : 0, k = TEX_K[rule](p);
    const arrows = r() < 0.3;
    const motifs = [];
    const shapes = r.shuffle(range(SHAPES.length)), dirs = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let i = 0; i < k; i++) motifs.push(arrows ? { shape: -1, size: 1, fill: r.int(0, 2), count: 1, rot: dirs[i] } : { shape: shapes[i % shapes.length], size: 1, fill: r.int(0, 2), count: 1, rot: 0 });
    if (new Set(motifs.map(sig)).size !== k) continue;
    if (cfg.colour) motifs.forEach((m) => {
      m.pal = 1;
    });
    const g = range(TEX).map((rr) => range(TEX).map((cc) => clone(motifs[texIndex(rule, p, rr, cc)])));
    const hole = [r.int(1, TEX - 3), r.int(1, TEX - 3)];
    const ans = patchAt(g, hole[0], hole[1]);
    const preds = texturePredictions(g, hole);
    if (!preds.length || preds.some((x) => x !== sig(ans))) continue;
    const cand = [];
    const add = (pc, why) => {
      if (sig(pc) !== sig(ans) && !cand.some((x) => sig(x[0]) === sig(pc))) cand.push([pc, why]);
    };
    const shifted = (dr, dc) => [0, 1, 2, 3].map((i) => clone(motifs[texIndex(rule, p, hole[0] + (i >> 1) + dr, hole[1] + (i & 1) + dc)]));
    add(shifted(0, 1), "This piece is one step too far to the right: it would fit the pattern next to the gap, not in it.");
    add(shifted(1, 0), "This piece is one step too low: check the row above the gap.");
    add([ans[1], ans[0], ans[3], ans[2]], "This is the right piece flipped left to right.");
    add([ans[3], ans[2], ans[1], ans[0]], "This is the right piece turned upside down.");
    add(shifted(1, 1), "This piece is one step off diagonally.");
    const swapAt = r.int(0, 3), other = motifs.find((m) => sig(m) !== sig(ans[swapAt]));
    add(ans.map((m, i) => i === swapAt ? clone(other) : m), "One small picture in this piece is wrong.");
    const fillAt = r.int(0, 3);
    add(ans.map((m, i) => i === fillAt ? { ...m, fill: mod((m.fill ?? 0) + 1, 3) } : m), "One small picture has the wrong " + (cfg.colour ? "colour" : "shading") + ".");
    const fillAt2 = mod(fillAt + 2, 4);
    add(ans.map((m, i) => i === fillAt2 ? { ...m, fill: mod((m.fill ?? 0) + 2, 3) } : m), "One small picture has the wrong " + (cfg.colour ? "colour" : "shading") + ".");
    const n = cfg.nOpt;
    if (cand.length < n - 1) continue;
    const picked = [cand[0], ...r.shuffle(cand.slice(1))].slice(0, n - 1);
    const opts = [{ patch: ans }, ...picked.map((x) => ({ patch: x[0] }))];
    const q = finish("texture", null, opts, [{ attr: "pattern", kind: rule, step: p }], r, cfg, ["Right.", ...picked.map((x) => x[1])]);
    q.texture = { cells: g, hole };
    q.answerCell = { patch: ans };
    q.explanation = textureSentence(rule, p) + " Carry it on into the gap.";
    q.difficulty = TEX_DIFF[rule] + (arrows ? 0.5 : 0);
    return q;
  }
  return null;
}
function textureSentence(rule, p) {
  return {
    checker: "Two pictures take turns like a chessboard, in every row and every column.",
    rows: "Each row is one picture, and the rows repeat every " + p + " rows.",
    cols: "Each column is one picture, and the columns repeat every " + p + " columns.",
    quad: "A 2 by 2 block of four pictures repeats across and down.",
    diag: "Three pictures repeat along the diagonals, going down to the left.",
    anti: "Three pictures repeat along the diagonals, going down to the right.",
    diag4: "Four pictures repeat along the diagonals, going down to the left."
  }[rule];
}
function textureSVG(q, size = 300, reveal = false) {
  const t = q.texture, s = 60;
  let g = '<rect width="300" height="300" fill="#fff"/>';
  t.cells.forEach((row, r) => row.forEach((c, k) => {
    const inHole = r >= t.hole[0] && r < t.hole[0] + 2 && k >= t.hole[1] && k < t.hole[1] + 2;
    if (inHole && !reveal) return;
    g += cellSVG(c, s).replace(/^<svg viewBox="0 0 100 100" width="\d+" height="\d+" aria-hidden="true">/, '<svg x="' + k * s + '" y="' + r * s + '" width="' + s + '" height="' + s + '" viewBox="0 0 100 100">');
  }));
  const hx = t.hole[1] * s, hy = t.hole[0] * s;
  g += reveal ? '<rect x="' + hx + '" y="' + hy + '" width="120" height="120" fill="none" stroke="#2fb5a5" stroke-width="3"/>' : '<rect x="' + (hx + 2) + '" y="' + (hy + 2) + '" width="116" height="116" fill="#fffdf6" stroke="#c87a1e" stroke-width="3" stroke-dasharray="8 6"/><text x="' + (hx + 60) + '" y="' + (hy + 76) + '" text-anchor="middle" font-size="44" fill="#c87a1e" font-family="Arial">?</text>';
  return '<svg viewBox="0 0 300 300" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}
function texturePatchSVG(o, size = 84) {
  let g = '<rect width="120" height="120" fill="#fff"/>';
  (o.patch ?? []).forEach((c, i) => {
    g += cellSVG(c, 60).replace(/^<svg viewBox="0 0 100 100" width="\d+" height="\d+" aria-hidden="true">/, '<svg x="' + (i & 1) * 60 + '" y="' + (i >> 1) * 60 + '" width="60" height="60" viewBox="0 0 100 100">');
  });
  return '<svg viewBox="0 0 120 120" width="' + size + '" height="' + size + '" aria-hidden="true">' + g + "</svg>";
}
var INS_NAMES = ["a curved arrow going clockwise", "a curved arrow going anticlockwise", "a mirror line", "a black and white circle"];
var INS_MEAN = ["turn the picture a quarter turn clockwise", "turn the picture a quarter turn anticlockwise", "flip the picture left to right, like a mirror", "swap black and white"];
function applyIns(c, k) {
  if (k === 0) return { ...c, rot: mod((c.rot ?? 0) + 2, 8) };
  if (k === 1) return { ...c, rot: mod((c.rot ?? 0) - 2, 8) };
  if (k === 2) return { ...c, rot: mod(-(c.rot ?? 0), 8) };
  return { ...c, fill: c.fill === 0 ? 2 : 0 };
}
function insGlyph(k) {
  const st = 'fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"';
  if (k === 0 || k === 1) {
    const cw = k === 0;
    return '<path d="M28 62 A24 24 0 1 1 72 62" ' + st + ' transform="' + (cw ? "" : "translate(100 0) scale(-1 1)") + '"/><path d="' + (cw ? "M72 62 L62 52 M72 62 L80 50" : "M28 62 L38 52 M28 62 L20 50") + '" ' + st + "/>";
  }
  if (k === 2) return '<line x1="50" y1="14" x2="50" y2="86" stroke="#111" stroke-width="3" stroke-dasharray="7 5"/><path d="M40 50 H16 M16 50 L24 42 M16 50 L24 58 M60 50 H84 M84 50 L76 42 M84 50 L76 58" ' + st + "/>";
  return '<circle cx="50" cy="50" r="28" fill="#fff" stroke="#111" stroke-width="3"/><path d="M50 22 A28 28 0 0 1 50 78 Z" fill="#1f1f1f"/>';
}
function buildInstruct(r, cfg) {
  for (let tries = 0; tries < 200; tries++) {
    const [k1, k2] = r.shuffle([0, 1, 2, 3]);
    const k3 = r.pick([k1, k2]);
    const mk = (rot) => ({ shape: -1, size: r.pick([1, 2]), fill: r.pick([0, 2]), count: r.pick([1, 1, 2]), rot });
    const ins = [mk(r.pick([2, 6])), mk(r.pick([2, 6])), mk(r.pick([1, 2, 3, 5, 6, 7]))];
    const ks = [k1, k2, k3];
    const cells = ins.map((c, i) => [c, { ins: ks[i] }, applyIns(c, ks[i])]);
    const ans = at(cells, 2, 2), inp = ins[2];
    const results = [0, 1, 2, 3].map((k) => applyIns(inp, k));
    if (new Set(results.map(sig)).size !== 4 || results.some((x) => sig(x) === sig(inp))) continue;
    const cand = [];
    const add = (c, why) => {
      if (sig(c) !== sig(ans) && !cand.some((x) => sig(x[0]) === sig(c))) cand.push([c, why]);
    };
    [0, 1, 2, 3].filter((k) => k !== k3).forEach((k) => add(results[k], "This is what " + INS_NAMES[k] + " does: " + INS_MEAN[k] + ". The instruction here is " + INS_NAMES[k3] + "."));
    add(inp, "This copies the picture without doing the instruction.");
    add(k3 === 3 ? applyIns(results[0], 3) : applyIns(ans, 3), "Close, but black and white should not swap here.");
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
var SPOKES = 255;
var FRAME = 3840;
var LEFT = 1 << 3 | 1 << 7 | 1 << 6 | 1 << 11;
var RIGHT = 1 << 1 | 1 << 4 | 1 << 5 | 1 << 9;
var SEG_NAMES = ["the line going up", "the line going right", "the line going down", "the line going left", "the line going up and right", "the line going down and right", "the line going down and left", "the line going up and left", "the top of the frame", "the right side of the frame", "the bottom of the frame", "the left side of the frame"];
function pickBits(r, pool, lo, hi) {
  const idx = range(12).filter((i) => pool & 1 << i), k = r.int(lo, Math.min(hi, idx.length));
  let m = 0;
  r.shuffle(idx).slice(0, k).forEach((i) => {
    m |= 1 << i;
  });
  return m;
}
function linesAmbiguity(cells, rules) {
  const kind = rules?.[0]?.kind;
  const rows = [0, 1].map((i) => [at(cells, i, 0).segs, at(cells, i, 1).segs, at(cells, i, 2).segs]);
  const single = OP_NAMES.filter((op) => rows.every(([a, b, c]) => OPS[op].f(a, b) === c));
  if (single.length) return "a plain " + single[0] + " also fits";
  if (kind === "mixop") {
    const fits = OP_NAMES.flatMap((o1) => OP_NAMES.map((o2) => [o1, o2])).filter(([o1, o2]) => rows.every(([a, b, c]) => (OPS[o1].f(a, b) & SPOKES | OPS[o2].f(a, b) & FRAME) === c));
    if (fits.length !== 1) return "the two line rules are not clear";
  }
  if (kind === "halfjoin") {
    const rev = rows.every(([a, b, c]) => (b & LEFT | a & RIGHT) === c);
    if (rev) return "the halves could come from either picture";
  }
  return null;
}
function lineOptions(ans, traps, n, r) {
  const out = [];
  const add = (m, why) => {
    if (m !== ans && !out.some((x) => x[0] === m)) out.push([m, why]);
  };
  traps.forEach(([m, why]) => add(m, why));
  for (let t = 0; t < 30 && out.length < n - 1; t++) {
    const i = r.int(0, 11);
    const m = ans ^ 1 << i;
    add(m, ans & 1 << i ? "Close, but this one is missing " + SEG_NAMES[i] + "." : "Close, but this one has " + SEG_NAMES[i] + " as an extra line.");
  }
  return out.length >= n - 1 ? out.slice(0, n - 1) : null;
}
function buildAddSub(r, cfg) {
  for (let tries = 0; tries < 200; tries++) {
    const X = r.int(0, 11);
    let Y = r.int(0, 11);
    if (Y === X) continue;
    const cells = [];
    let ok = true;
    for (let i = 0; i < 3; i++) {
      let A = pickBits(r, 4095, 2, 5);
      A &= ~(1 << X);
      A |= 1 << Y;
      if (bits(A) < 2) {
        ok = false;
        break;
      }
      const B = A | 1 << X, C = B & ~(1 << Y);
      cells.push([{ segs: A }, { segs: B }, { segs: C }]);
    }
    if (!ok) continue;
    const A3 = at(cells, 2, 0).segs, ans = at(cells, 2, 2).segs;
    const traps = [
      [A3 | 1 << X, "This adds the new line but forgets to take one away."],
      [A3 & ~(1 << Y), "This takes the line away but forgets to add the new one."],
      [A3, "This copies the first picture: nothing was added or taken away."],
      [(A3 | 1 << Y) & ~(1 << X), "This does the two steps the wrong way round: it takes away the line that should be added."]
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
function buildMixOp(r, cfg) {
  for (let tries = 0; tries < 300; tries++) {
    const [o1, o2] = r.shuffle(OP_NAMES);
    const f = (a, b) => OPS[o1].f(a, b) & SPOKES | OPS[o2].f(a, b) & FRAME;
    const cells = [];
    for (let i = 0; i < 3; i++) {
      const A = pickBits(r, 4095, 3, 7), B = pickBits(r, 4095, 3, 7);
      cells.push([{ segs: A }, { segs: B }, { segs: f(A, B) }]);
    }
    if (cells.some((row) => bits(row[2].segs) === 0)) continue;
    const A3 = at(cells, 2, 0).segs, B3 = at(cells, 2, 1).segs, ans = at(cells, 2, 2).segs;
    const traps = [
      [OPS[o1].f(A3, B3), "This uses the spokes' rule for the frame too."],
      [OPS[o2].f(A3, B3), "This uses the frame's rule for the spokes too."],
      [OPS[o2].f(A3, B3) & SPOKES | OPS[o1].f(A3, B3) & FRAME, "This swaps the two rules: spokes and frame each use the other one's rule."]
    ];
    const opts = lineOptions(ans, traps, cfg.nOpt, r);
    if (!opts) continue;
    const q = finish("lines", cells, [{ segs: ans }, ...opts.map((x) => ({ segs: x[0] }))], [{ attr: "lines", kind: "mixop" }], r, cfg, ["Right.", ...opts.map((x) => x[1])]);
    const word = (o) => ({ join: "keep every line from both pictures (join)", keep: "keep only lines in both (keep)", cancel: "lines in both cancel out (cancel)" })[o];
    q.explanation = "Two rules at once. The spokes in the middle: " + word(o1) + ". The frame: " + word(o2) + ".";
    q.difficulty = 8.5;
    if (check(q).length) continue;
    return q;
  }
  return null;
}
function buildHalfJoin(r, cfg) {
  for (let tries = 0; tries < 300; tries++) {
    const cells = [];
    for (let i = 0; i < 3; i++) {
      const A = pickBits(r, LEFT | RIGHT, 3, 6), B = pickBits(r, LEFT | RIGHT, 3, 6);
      cells.push([{ segs: A }, { segs: B }, { segs: A & LEFT | B & RIGHT }]);
    }
    if (cells.some((row) => !row[2].segs)) continue;
    const A3 = at(cells, 2, 0).segs, B3 = at(cells, 2, 1).segs, ans = at(cells, 2, 2).segs;
    const traps = [
      [B3 & LEFT | A3 & RIGHT, "This takes the halves the wrong way round."],
      [A3 | B3, "This joins both whole pictures instead of taking half of each."],
      [A3, "This keeps all of the first picture."],
      [B3, "This keeps all of the second picture."]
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
var OV_SHAPES = [
  "M14 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z",
  "M38 50a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z",
  "M26 18H66V58H26Z",
  "M34 42H74V82H34Z",
  "M50 14L84 80H16Z",
  "M50 20L80 50L50 80L20 50Z",
  "M40 12H60V88H40Z",
  "M12 40H88V60H12Z"
];
var OV_NAMES = ["a circle on the left", "a circle on the right", "a square at the top", "a square at the bottom", "a triangle", "a diamond", "a tall bar", "a wide bar"];
var OV_PAIRS = [[0, 1], [2, 3], [6, 7], [4, 7], [4, 6], [5, 7], [5, 6], [0, 6], [1, 6], [2, 7], [3, 7], [0, 7], [1, 7]];
var SHADE = ["nothing is shaded", "only the part where they overlap is shaded", "the parts that are not shared are shaded", "both shapes are shaded all over"];
function ovDrawing(ov) {
  const [a, b, h] = ov, A = OV_SHAPES[a], B = b >= 0 ? OV_SHAPES[b] : "";
  const id = "h" + a + "x" + b + "x" + h;
  let g = '<defs><pattern id="' + id + '" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#111" stroke-width="2"/></pattern>' + (B ? '<clipPath id="c' + id + '"><path d="' + B + '"/></clipPath>' : "") + "</defs>";
  const pat = 'fill="url(#' + id + ')"';
  if (B && h === 1) g += '<path d="' + A + '" ' + pat + ' clip-path="url(#c' + id + ')"/>';
  if (B && h === 2) g += '<path d="' + A + B + '" fill-rule="evenodd" ' + pat + "/>";
  if (h === 3 || !B && h > 0) g += '<path d="' + A + '" ' + pat + "/>" + (B ? '<path d="' + B + '" ' + pat + "/>" : "");
  g += '<path d="' + A + '" fill="none" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>' + (B ? '<path d="' + B + '" fill="none" stroke="#111" stroke-width="2.6" stroke-linejoin="round"/>' : "");
  return g;
}
function buildHatch(r, cfg) {
  for (let tries = 0; tries < 100; tries++) {
    const mode = r.pick([1, 2, 3]);
    const pairs = r.shuffle(OV_PAIRS).slice(0, 3).map((p) => r() < 0.5 ? p : [p[1], p[0]]);
    const cells = pairs.map(([a2, b2]) => [{ ov: [a2, -1, 0] }, { ov: [b2, -1, 0] }, { ov: [a2, b2, mode] }]);
    const [a, b] = pairs[2], ans = at(cells, 2, 2);
    const cand = [];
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

// lin/tools/gat-bank/export-gat-bank.ts
var OUT = process.argv[2] ?? "gat-bank-out";
var FIVE = process.argv[3] === "5";
var GEN_PATH = "apps/web/src/living-islands/lib/gatgen.ts";
var GEN_SHA = (0, import_node_crypto.createHash)("sha256").update((0, import_node_fs.readFileSync)((0, import_node_path.join)("/home/claude/lin/tools/gat-bank", "../../", GEN_PATH))).digest("hex");
var CREATED = "2026-11-01T00:00:00Z";
var BANK = "g3-gat-v1";
var CURRICULUM = "asean_scholarship_gat_v1_draft";
var PER_FAMILY = 104;
var BATCH = 26;
var L = "ABCDEFGH";
var sha = (s) => (0, import_node_crypto.createHash)("sha256").update(s).digest("hex");
var w = (p, data) => {
  (0, import_node_fs.mkdirSync)((0, import_node_path.join)(OUT, p, ".."), { recursive: true });
  (0, import_node_fs.writeFileSync)((0, import_node_path.join)(OUT, p), typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n");
};
var bucket = (d) => d <= 1.5 ? 1 : d <= 3 ? 2 : d <= 5 ? 3 : d <= 6.5 ? 4 : 5;
var COLOUR_KINDS = ["1rule", "2rule", "3rule", "series", "seriesmid"];
var FAMILY_CODE = Object.fromEntries(GAT_FAMILIES.map((f) => [f.id, "GAT." + f.id.toUpperCase()]));
function optionText(q, o) {
  if (o.num !== void 0) return String(o.num);
  if (o.ov) return OV_NAMES[o.ov[0]] + (o.ov[1] >= 0 ? " and " + OV_NAMES[o.ov[1]] : "") + ", " + (o.ov[1] >= 0 ? SHADE[o.ov[2]] : o.ov[2] ? "shaded" : "not shaded");
  if (o.patch) return "a 2 by 2 piece: top " + describeCell(o.patch[0], q.colour) + " and " + describeCell(o.patch[1], q.colour) + "; bottom " + describeCell(o.patch[2], q.colour) + " and " + describeCell(o.patch[3], q.colour);
  if (o.segs !== void 0) {
    const has = (i) => o.segs >> i & 1, names = (ix, n) => ix.map((i, k) => has(i) ? n[k] : "").filter(Boolean);
    const sp = names([0, 1, 2, 3], ["up", "right", "down", "left"]), dg = names([4, 5, 6, 7], ["up-right", "down-right", "down-left", "up-left"]), fr = names([8, 9, 10, 11], ["top", "right", "bottom", "left"]);
    return [sp.length ? "spokes " + sp.join(", ") : "", dg.length ? "diagonals " + dg.join(", ") : "", fr.length ? "frame " + fr.join(", ") : ""].filter(Boolean).join("; ") || "empty";
  }
  if (o.dot !== void 0) return "a small square, " + ["top", "middle", "bottom"][Math.floor(o.dot / 3)] + " row, " + ["left", "middle", "right"][o.dot % 3] + " column";
  if (o.v !== void 0) return "thick lines " + (o.v === 1 ? "bulge out" : "pinch in") + ", thin lines " + (o.h === 1 ? "bulge out" : o.h === 0 ? "pinch in" : "stay straight");
  return describeCell(o, q.colour);
}
var TITLE = { instruct: "Which picture fills the gap?", lines: "Which picture fills the gap?", hatch: "Which picture fills the gap?", picture: "Which piece completes the picture?", texture: "Which piece completes the pattern?", odd: "Which is the odd one out?", number: "Which number comes next?", series: "Which picture comes next?", mirror: "Which picture fills the gap?", overlay: "Which picture fills the gap?", motion: "Which picture fills the gap?", attr: "Which picture fills the gap?" };
function instructions(q) {
  if (q.type === "series" && q.gap) return "Which picture goes in the middle?";
  if (q.type === "2x2") return "Which picture completes the pair?";
  return TITLE[q.type];
}
function altText(q) {
  const n = q.options.length, ch = n + " choices labelled A to " + L[n - 1];
  if (q.type === "texture") return "A repeating pattern of small pictures with a 2 by 2 hole, and " + ch + ".";
  if (q.type === "picture") return "A woven pattern of thick and thin lines with a square piece missing, and " + ch + ".";
  if (q.type === "odd") return n + " pictures labelled A to " + L[n - 1] + "; one is the odd one out.";
  if (q.type === "number") return "A row of numbers, " + q.cells[0].slice(0, -1).map((c) => c.num).join(", ") + ", then a gap, and " + ch + ".";
  const g = q.cells, rows = g.length, cols = g[0].length;
  return (rows === 1 ? "A row of " + cols + " pictures" : "A " + rows + " by " + cols + " grid of pictures") + " with " + (q.gap ? "the middle one" : "the last one") + " missing, and " + ch + ".";
}
var nest = (svg, x, y, size) => svg.replace(/^<svg viewBox="([^"]+)" width="[^"]*" height="[^"]*"[^>]*>/, `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="$1">`);
function questionSVG(q) {
  let body = "", W = 0, y = 10;
  if (q.type === "texture") {
    body += textureSVG(q, 300).replace(/^<svg viewBox="0 0 300 300" width="300" height="300"/, '<svg x="10" y="10" width="300" height="300" viewBox="0 0 300 300"');
    W = 320;
    y = 320;
  } else if (q.type === "picture") {
    const p = pictureSVG(q, 300).replace(/^<svg([^>]*?)width="300" height="300"/, '<svg$1x="10" y="10" width="300" height="300"');
    body += p;
    W = 320;
    y = 320;
  } else if (q.type === "odd") {
    body += `<text x="10" y="30" font-family="Arial" font-size="18" fill="#111">${instructions(q)}</text>`;
    y = 44;
  } else {
    const g = q.cells, rows = g.length, cols = g[0].length, cs = 100;
    const [gr, gc] = q.gap ?? [rows - 1, cols - 1];
    g.forEach((row, r) => row.forEach((c, k) => {
      const x = 10 + k * cs, yy = 10 + r * cs;
      body += `<rect x="${x}" y="${yy}" width="${cs}" height="${cs}" fill="#fff" stroke="#9aa9a7" stroke-width="2"/>`;
      body += r === gr && k === gc ? `<text x="${x + cs / 2}" y="${yy + cs / 2 + 14}" text-anchor="middle" font-family="Arial" font-size="40" fill="#c87a1e">?</text>` : nest(cellSVG(c, cs), x, yy, cs);
    }));
    W = 20 + cols * cs;
    y = 20 + rows * cs;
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fbfaf6"/>${body}</svg>
`;
}
var txt = (text) => [{ type: "text", text }];
function toJSON(q, key, family, pool, svg) {
  const asset_key = key + "-puzzle";
  return {
    schema_version: "1.0.0",
    revision: 1,
    stable_key: key,
    bank_key: BANK,
    curriculum_version: CURRICULUM,
    audience_band: "secondary_school",
    family,
    outcome_code: FAMILY_CODE[family],
    title: GAT_FAMILIES.find((f) => f.id === family).name + " " + key.split("-").pop(),
    difficulty: bucket(q.difficulty),
    difficulty_raw: q.difficulty,
    question_type: q.kind,
    exposure_pool: pool,
    feedback_timing: pool === "full_mock" ? "after_form" : "after_item",
    status: "draft",
    ...q.block ? { mock_part: q.block } : {},
    instructions: instructions(q),
    total_marks: 1,
    generation: { generator: "gatgen", generator_version: GATGEN_VERSION, generator_sha256: GEN_SHA, kind: q.kind, seed: q.seed, settings: { colour: q.colour, options: q.options.length } },
    puzzle: { type: q.type, cells: q.cells, gap: q.gap ?? null, picture: q.picture ?? null, texture: q.texture ?? null, rules: q.rules },
    assets: [{ asset_key, kind: "image", format: "svg", path: `assets/${key}.svg`, alt_text: altText(q), generation_spec: { generator_version: GATGEN_VERSION, kind: q.kind, seed: q.seed, settings: { colour: q.colour, options: q.options.length } }, sha256: sha(svg) }],
    parts: [{
      position: 1,
      prompt: [{ type: "asset_ref", asset_key }, ...txt(instructions(q))],
      marks: 1,
      primary_outcome: FAMILY_CODE[family],
      secondary_outcomes: [],
      response: {
        type: "single_choice",
        options: q.options.map((o, k) => ({ key: L[k], text: optionText(q, o), cell: o })),
        correct_key: q.answer,
        choice_rationales: Object.fromEntries(q.options.map((_, k) => [L[k], k === q.answerIndex ? q.explanation : q.feedback[k]]))
      },
      hints: q.hints.map((h, i) => ({ stage: i + 1, content: txt(h) })),
      solution: q.solution.map((s, i) => ({ position: i + 1, content: txt(s), mark_type: i === q.solution.length - 1 ? "A" : null, mark_value: i === q.solution.length - 1 ? 1 : 0 }))
    }],
    provenance: { authoring_method: "original_generated", style_references: [], created_at: CREATED, authored_by: "gatgen " + GATGEN_VERSION, reviewed_at: null, reviewed_by: null, review_notes: null }
  };
}
function houseIssues(j, q) {
  const out = check(q).map((x) => "check: " + x);
  const part = j.parts[0], keys = part.response.options.map((o) => o.key);
  if (part.hints.length !== 2) out.push("needs exactly 2 hints");
  part.hints.forEach((h) => {
    const t = h.content[0].text;
    if (/choice [A-H]\b/.test(t)) out.push("hint names a choice");
    if (t.includes(part.response.options[q.answerIndex].text) && q.type !== "number") out.push("hint describes the answer");
  });
  if (q.type === "number" && part.hints.some((h) => new RegExp(`\\b${q.answerCell.num}\\b`).test(h.content[0].text))) out.push("hint states the answer");
  if (new Set(keys).size !== keys.length) out.push("duplicate keys");
  if (keys.some((k) => !part.response.choice_rationales[k]?.trim())) out.push("blank rationale");
  if (new Set(part.response.options.map((o) => o.text)).size !== keys.length) out.push("two options have the same words");
  if (/—/.test(JSON.stringify(j))) out.push("em dash in text");
  return out;
}
var sigQ = (q) => JSON.stringify([q.kind, q.cells, q.picture, q.texture, q.answerCell, q.type === "odd" ? q.options.map((o) => JSON.stringify(o)).sort() : null]);
var TARGET = { motion: 48 };
var MOCK_MAY_REPEAT = ["picture"];
var seen = /* @__PURE__ */ new Set();
var report = { generated: 0, failed_checks: 0, duplicates: 0, kept: 0, by_family: {}, difficulty: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, answer_letters: {}, mock_repeats: 0, mock_swaps: 0 };
var allQuestions = [];
var poolsOut = {};
var shortfalls = {};
GAT_FAMILIES.forEach((f, fi) => {
  const fr = { generated: 0, kept: 0, rejected: 0 };
  const cands = [];
  const want = 2 * (TARGET[f.id] ?? PER_FAMILY), local = /* @__PURE__ */ new Set();
  for (let i = 0; i < 1500 && cands.length < want; i++) {
    const kind = f.kinds[i % f.kinds.length], seed = 1e5 * (fi + 1) + i * 7 + 1;
    const colour = COLOUR_KINDS.includes(kind) && i % 6 === 5;
    let q = make(kind, seed, { colour, options: FIVE ? 5 : 6 });
    if (!q && colour) q = make(kind, seed, { options: FIVE ? 5 : 6 });
    fr.generated++;
    report.generated++;
    if (!q || check(q).length) {
      fr.rejected++;
      report.failed_checks++;
      continue;
    }
    const s = sigQ(q);
    if (seen.has(s) || local.has(s)) {
      fr.rejected++;
      report.duplicates++;
      continue;
    }
    local.add(s);
    cands.push(q);
  }
  const groups = /* @__PURE__ */ new Map();
  cands.forEach((q) => {
    const k = q.kind + ":" + q.rules.map((r) => r.attr + "." + r.kind).join("+") + (q.colour ? ":c" : "");
    groups.set(k, [...groups.get(k) ?? [], q]);
  });
  const lists = [...groups.values()], picked = [];
  const target = TARGET[f.id] ?? PER_FAMILY;
  for (let round = 0; picked.length < target && lists.some((l) => l.length > round); round++) lists.forEach((l) => {
    if (picked.length < target && l[round]) picked.push(l[round]);
  });
  picked.forEach((q) => seen.add(sigQ(q)));
  if (picked.length < target) shortfalls[f.id] = picked.length;
  const byDiff = picked.slice().sort((a, b) => a.difficulty - b.difficulty || a.seed - b.seed);
  const drill = [], checkA = [], checkB = [], reserve = [];
  byDiff.forEach((q, i) => {
    const m = i % 13;
    if (m < 3) drill.push(q);
    else if (m < 5 && checkA.length < 8 && checkB.length < 8) (m === 3 ? checkA : checkB).push(q);
    else reserve.push(q);
  });
  while (drill.length < 24 && reserve.length) drill.push(reserve.shift());
  while (checkA.length < 8 && reserve.length) checkA.push(reserve.shift());
  while (checkB.length < 8 && reserve.length) checkB.push(reserve.shift());
  while (drill.length > 24) reserve.push(drill.pop());
  const code = f.id;
  let n = 0;
  const keyOf = /* @__PURE__ */ new Map();
  const order = [...drill.map((q, i) => [q, i % 12 < 4 ? "guided_practice" : "independent_practice"]), ...checkA.map((q) => [q, "module_checkpoint"]), ...checkB.map((q) => [q, "module_checkpoint"]), ...reserve.map((q) => [q, "retry_review"])];
  order.forEach(([q, pool]) => {
    const key = `${code}-${String(++n).padStart(3, "0")}`;
    keyOf.set(q, key);
    const svg = questionSVG(q), json = toJSON(q, key, f.id, pool, svg);
    const batch = `${BANK.replace(/-v1$/, "")}-${code}-b${String(Math.ceil(n / BATCH)).padStart(3, "0")}`;
    allQuestions.push({ key, family: f.id, json, batch, issues: houseIssues(json, q) });
    w(`g3_gat/v1/questions/${key}.json`, json);
    w(`g3_gat/v1/assets/${key}.svg`, svg);
    report.difficulty[json.difficulty]++;
    report.answer_letters[q.answer] = (report.answer_letters[q.answer] ?? 0) + 1;
  });
  fr.kept = order.length;
  report.kept += order.length;
  report.by_family[f.id] = fr;
  const item = (q, i, stage) => ({ position: i + 1, question_key: keyOf.get(q), stage, weight: 1 });
  poolsOut[f.id] = {
    schema_version: "1.0.0",
    course_key: "g3-gat",
    unit_key: "g3-gat-" + f.id,
    bank_key: BANK,
    pools: [
      { stable_key: `${code}-drill-01`, type: "lesson_practice", lesson_key: `${code}-lesson-01`, expected_question_count: 12, items: drill.slice(0, 12).map((q, i) => item(q, i, i < 4 ? "guided" : "independent")) },
      { stable_key: `${code}-drill-02`, type: "lesson_practice", lesson_key: `${code}-lesson-01`, expected_question_count: 12, items: drill.slice(12).map((q, i) => item(q, i, i < 4 ? "guided" : "independent")) },
      { stable_key: `${code}-rule-check-a`, type: "unit_checkpoint", lesson_key: null, expected_question_count: 8, items: checkA.map((q, i) => item(q, i, "checkpoint")) },
      { stable_key: `${code}-rule-check-b`, type: "unit_checkpoint", lesson_key: null, expected_question_count: 8, items: checkB.map((q, i) => item(q, i, "checkpoint")) },
      { stable_key: `${code}-reserve`, type: "adaptive_reserve", lesson_key: null, expected_question_count: reserve.length, items: reserve.map((q, i) => item(q, i, "adaptive")) }
    ]
  };
  w(`courses/g3_gat/v1/question_pools/${f.id}.json`, poolsOut[f.id]);
});
var forms = [];
var formSeed = 9001;
for (let fno = 1; fno <= 5; fno++) {
  let qs = [];
  qs = mock(formSeed++, "2024", FIVE ? { options: 5 } : void 0);
  const inForm = /* @__PURE__ */ new Set();
  qs = qs.map((q) => {
    let cur = q, t = 0;
    const bad = (x) => {
      const s = sigQ(x);
      return check(x).length > 0 || inForm.has(s) || !MOCK_MAY_REPEAT.includes(x.kind) && seen.has(s);
    };
    while (!cur || bad(cur)) {
      if (++t > 400) throw new Error("no fresh " + q.kind + " for form " + fno);
      cur = make(q.kind, 7e6 + fno * 1e5 + t * 131 + q.seed % 1e3, { colour: q.colour, options: q.options.length });
    }
    if (cur !== q) report.mock_swaps++;
    cur.block = q.block;
    inForm.add(sigQ(cur));
    return cur;
  });
  qs.forEach((q) => {
    if (seen.has(sigQ(q))) report.mock_repeats++;
    seen.add(sigQ(q));
  });
  const items = qs.map((q, i) => {
    const key = `mock-f${fno}-${String(i + 1).padStart(3, "0")}`, svg = questionSVG(q), json = toJSON(q, key, GAT_FAMILIES.find((f) => f.kinds.includes(q.kind)).id, "full_mock", svg);
    allQuestions.push({ key, family: "mock", json, batch: `g3-gat-mock-f${fno}`, issues: houseIssues(json, q) });
    w(`g3_gat/v1/questions/${key}.json`, json);
    w(`g3_gat/v1/assets/${key}.svg`, svg);
    report.difficulty[json.difficulty]++;
    report.answer_letters[q.answer] = (report.answer_letters[q.answer] ?? 0) + 1;
    report.kept++;
    return { position: i + 1, question_key: key, part: q.block, choices: q.options.length };
  });
  const form = { schema_version: "1.0.0", form_key: `g3-gat-mock-2024-f${fno}`, bank_key: BANK, form_type: "mock", format: "2024+", minutes: 60, question_count: 60, parts: ["A", "B", "C", "D", "E"].map((p) => ({ part: p, questions: 12 })), choices_policy: "6 in parts A and B, 8 in parts C to E where the puzzle type allows", tutoring_enabled: false, feedback_timing: "after_form", status: "draft", generation: { generator_version: GATGEN_VERSION, mode: "2024", seed: formSeed - 1 }, items };
  forms.push(form);
  w(`g3_gat/v1/forms/g3-gat-mock-2024-f${fno}.json`, form);
}
var batches = /* @__PURE__ */ new Map();
allQuestions.forEach((x) => batches.set(x.batch, [...batches.get(x.batch) ?? [], x]));
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var totalIssues = 0;
batches.forEach((items, id) => {
  const alloc = /* @__PURE__ */ new Map();
  items.forEach((x) => {
    const k = x.json.outcome_code + "|" + x.json.difficulty;
    alloc.set(k, (alloc.get(k) ?? 0) + 1);
  });
  const manifest = {
    schema_version: "1.0.0",
    batch_id: id,
    bank_key: BANK,
    status: "ready_for_review",
    created_at: CREATED,
    generator: { provider: "nextscholar", model: "gatgen (rule-based, no AI model)", generator_version: GATGEN_VERSION, prompt_version: null },
    source_references: [{ path: "living-islands-next/" + GEN_PATH, sha256: GEN_SHA, role: "generator" }],
    allocation: [...alloc].map(([k, count]) => {
      const [outcome_code, d] = k.split("|");
      return { outcome_code, difficulty: Number(d), count };
    }),
    question_keys: items.map((x) => x.key)
  };
  w(`g3_gat/v1/batches/${id}.json`, manifest);
  const dir = `g3_gat/v1/review_packets/${id}`;
  const issues = items.flatMap((x) => x.issues.map((m) => ({ question_key: x.key, severity: "error", message: m })));
  totalIssues += issues.length;
  w(`${dir}/manifest.json`, manifest);
  w(`${dir}/questions.json`, items.map((x) => x.json));
  w(`${dir}/validation.json`, { valid: issues.length === 0, batch_id: id, status: "ready_for_review", expected_question_count: items.length, question_count: items.length, error_count: issues.length, warning_count: 0, issues });
  w(`${dir}/review.csv`, "question_key,title,outcome,difficulty,marks,correct_key,gat_decision,editorial_decision,reviewer_notes\n" + items.map((x) => [x.key, `"${x.json.title}"`, x.json.outcome_code, x.json.difficulty, 1, x.json.parts[0].response.correct_key, "pending", "pending", ""].join(",")).join("\n") + "\n");
  w(`${dir}/review.md`, `# Review packet ${id}

${items.length} questions, generated by gatgen ${GATGEN_VERSION}. For each one: check the puzzle has exactly one answer a student could defend, the hints don't give it away, and the words read well. Open index.html to see the pictures.

` + items.map((x) => `## ${x.key}: ${x.json.title}

- Outcome: ${x.json.outcome_code}
- Difficulty: ${x.json.difficulty} (raw ${x.json.difficulty_raw})
- Answer: ${x.json.parts[0].response.correct_key}
- Hint 1: ${x.json.parts[0].hints[0].content[0].text}
- Hint 2: ${x.json.parts[0].hints[1].content[0].text}
- GAT decision: pending
- Editorial decision: pending
- Reviewer notes:
`).join("\n"));
  const card = (x) => {
    const p = x.json.parts[0], svg = (0, import_node_fs.readFileSync)((0, import_node_path.join)(OUT, "g3_gat/v1", x.json.assets[0].path), "utf8");
    return `<article><h2>${x.key} <small>${esc(x.json.title)} \xB7 difficulty ${x.json.difficulty} \xB7 answer ${p.response.correct_key}${x.issues.length ? ' \xB7 <b class="bad">' + x.issues.length + " issue(s)</b>" : ""}</small></h2><div class="pic">${svg}</div><p class="ins">${esc(x.json.instructions)}</p>
<details><summary>Hints, solution and why-not lines</summary><ol class="h">${p.hints.map((h) => `<li>${esc(h.content[0].text)}</li>`).join("")}</ol><p><b>Solution:</b> ${p.solution.map((s) => esc(s.content[0].text)).join(" ")}</p><ul>${p.response.options.map((o) => `<li${o.key === p.response.correct_key ? ' class="ok"' : ""}><b>${o.key}</b> ${esc(o.text)}: ${esc(p.response.choice_rationales[o.key])}</li>`).join("")}</ul>${x.issues.map((m) => `<p class="bad">${esc(m)}</p>`).join("")}</details></article>`;
  };
  w(`${dir}/index.html`, `<!doctype html><meta charset="utf-8"><title>${id}</title><style>body{font:15px/1.5 Arial,sans-serif;background:#f3f1ea;color:#1d2b29;margin:0;padding:24px}article{background:#fff;border-radius:12px;padding:16px 20px;margin:0 auto 18px;max-width:980px}h2{font-size:17px;margin:0 0 8px}small{font-weight:400;color:#5b6b69}.pic svg{max-width:100%;height:auto}.ok{color:#0b7a55}.bad{color:#b3261e}.ins{font-weight:700}</style><h1>${id}</h1><p>${items.length} questions \xB7 gatgen ${GATGEN_VERSION} \xB7 decisions go in review.csv</p>${items.map(card).join("\n")}`);
});
var diffDist = {};
allQuestions.filter((x) => x.family !== "mock").forEach((x) => {
  diffDist[x.json.difficulty] = (diffDist[x.json.difficulty] ?? 0) + 1;
});
w("g3_gat/v1/blueprint.json", {
  schema_version: "1.0.0",
  bank_key: BANK,
  bank_id: "00000000-0000-4000-8000-" + sha(BANK).slice(0, 12),
  bank_role: "learning",
  curriculum_version: CURRICULUM,
  audience_band: "secondary_school",
  course: "g3-gat",
  status: "draft",
  question_count: allQuestions.length - 300,
  mock_form_count: 5,
  mock_question_count: 300,
  topics: GAT_FAMILIES.map((f) => ({ code: FAMILY_CODE[f.id], family: f.id, title: f.name, kinds: f.kinds, question_count: report.by_family[f.id].kept, target: PER_FAMILY })),
  difficulty_distribution: diffDist,
  difficulty_note: "Difficulty comes from the puzzle type and its rules (gatgen difficulty 0 to 10, bucketed 1 to 5), so each family sits in its own band; the maths 20/30/30/15/5 mix holds across the course, not inside one family.",
  defaults: {
    question_type: "single_choice_puzzle",
    choices: { practice: 6, mock_parts_a_b: 6, mock_parts_c_e: 8 },
    hints_per_part: 2,
    hint_policy: { stage_1: "what to look at first (the feature or the first decision)", stage_2: "the next step (one rule, or the setup), never the answer", automatic_mark_penalty: false },
    marking_policy: { marks_per_question: 1, record_hint_usage_separately: true, hints_in_mocks: false },
    regeneration: "Every question can be rebuilt from generation.generator_version + kind + seed + settings; the stored puzzle JSON is the source of truth if the generator changes."
  },
  pools_per_family: { lesson_practice: "2 x 12 (drill)", unit_checkpoint: "2 parallel forms x 8 (rule check)", adaptive_reserve: "the rest, 64 at full size (Today's 5 and retries)" }
});
(0, import_node_fs.cpSync)((0, import_node_path.join)("/home/claude/lin/tools/gat-bank", "static"), OUT, { recursive: true });
var finalReport = { ...report, shortfalls, review_issues: totalIssues, batches: batches.size, generator_version: GATGEN_VERSION, generator_sha256: GEN_SHA };
w("generation-report.json", finalReport);
console.log(JSON.stringify(finalReport, null, 1));
