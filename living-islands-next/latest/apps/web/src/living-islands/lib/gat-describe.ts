/* Short, plain text for GAT pictures, so a screen reader user can attempt the question (audit A-06).
 * Built only from the gatgen data: describe() names one picture (a grid cell or a choice),
 * describePuzzle() reads the whole puzzle row by row, with the gap. */
import { INS_NAMES, OV_NAMES, SHADE, describeCell, describeFig, describeParts, type Cell, type Question } from "./gatgen";

const SLOTS = ["top left", "top middle", "top right", "middle left", "centre", "middle right", "bottom left", "bottom middle", "bottom right"];
const FILLS = ["white", "grey", "black"];
const LINES = ["up", "right", "down", "left", "up-right", "down-right", "down-left", "up-left"];
const FRAME = ["top", "right", "bottom", "left"];
const bend = (x: number | undefined) => (x === 1 ? "bulge out" : x === 0 ? "pinch in" : "stay straight");
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);

/** One picture in words, e.g. "two large grey hexagons", "a black square in the top left of the frame". */
export function describe(c: Cell, colour = false): string {
  const col = colour || !!c.pal;
  if (c.patch) return "a 2 by 2 piece: " + c.patch.map((p, i) => ["top left", "top right", "bottom left", "bottom right"][i] + " " + short(p, col)).join(", ");
  if (c.ins !== undefined) return "an instruction, " + INS_NAMES[c.ins];
  if (c.ov) {
    const [a, b, s] = c.ov;
    return (b < 0 ? OV_NAMES[a] : OV_NAMES[a] + " and " + OV_NAMES[b]) + ", " + SHADE[s];
  }
  if (c.num !== undefined) return String(c.num);
  if (c.segs !== undefined) {
    const m = c.segs, lines = LINES.filter((_, i) => m & (1 << i)), frame = FRAME.filter((_, i) => m & (1 << (i + 8)));
    if (!lines.length && !frame.length) return "just the centre dot";
    const parts = [];
    if (lines.length) parts.push((lines.length === 1 ? "a line going " : "lines going ") + and(lines));
    if (frame.length) parts.push(frame.length === 4 ? "the whole frame" : "the " + and(frame) + (frame.length === 1 ? " side" : " sides") + " of the frame");
    return parts.join(", plus ");
  }
  if (c.dot !== undefined) return "a " + FILLS[c.dfill ?? 0] + " square in the " + SLOTS[c.dot] + " of the frame";
  if (c.v !== undefined) return "thick lines " + bend(c.v) + ", thin lines " + bend(c.h);
  if (c.parts) return describeParts(c.parts);
  if (c.fig) return describeFig(c.fig);
  if (c.shape !== undefined) return describeCell(c, col);
  return "a picture";
}

/** A small picture in a repeating pattern: drops "one medium" so a 5 by 5 pattern stays readable. */
function short(c: Cell, colour: boolean): string {
  return describe(c, colour).replace(/^one medium /, "");
}

/** The whole puzzle, for its role="img" label. Null when the puzzle is already shown as text (odd one out). */
export function describePuzzle(q: Question, reveal = false): string | null {
  const col = q.colour;
  const gapText = reveal ? "gap, filled with " + describe(q.answerCell, col) : "gap";
  if (q.type === "odd") return null;
  if (q.type === "picture" || (!q.cells && !q.texture)) {
    return "A picture of thick and thin lines that cross. The bottom right square is missing" + (reveal ? ", filled with " + describe(q.answerCell, col) : "") + ".";
  }
  if (q.type === "texture" && q.texture) {
    const [hr, hc] = q.texture.hole, inHole = (r: number, k: number) => r >= hr && r < hr + 2 && k >= hc && k < hc + 2;
    const rows = q.texture.cells.map((row, r) => `Row ${r + 1}: ` + row.map((c, k) => (inHole(r, k) && !reveal ? "gap" : short(c, col))).join(", ") + ".");
    return `A repeating pattern with a 2 by 2 gap. ${rows.join(" ")}`;
  }
  const cells = q.cells!, [gr, gc] = q.gap ?? [cells.length - 1, cells[0]!.length - 1];
  const say = (c: Cell, r: number, k: number) => (r === gr && k === gc ? gapText : describe(c, col));
  if (cells.length === 1) return `A row of ${cells[0]!.length} pictures: ` + cells[0]!.map((c, k) => say(c, 0, k)).join("; ") + ".";
  return `A grid of ${cells.length} rows. ` + cells.map((row, r) => `Row ${r + 1}: ` + row.map((c, k) => say(c, r, k)).join("; ") + ".").join(" ");
}
