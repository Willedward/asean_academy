import type { ContentBlock } from "@/components/math-content";

/**
 * Lesson text laid out for reading (28 Dec 2026). Authors write line breaks ("\n") and paragraph gaps ("\n\n")
 * inside text blocks. This turns a list of blocks into paragraphs of lines, so the screen can draw real
 * paragraphs with a gap between them, bold a label at the start of a line ("Mistake 5:", "(a)", "Step 1"), and
 * draw each "Mistake N" group in a "Common mistakes" section as its own card. Display time only: the content
 * files are not changed. Pure, so it is tested in reading-layout.test.ts.
 */

/** Labels that are bolded when a line starts with them. Keep this list small. */
export const LINE_LABELS: readonly RegExp[] = [
  /^Mistake \d+:/,
  /^Wrong working:/,
  /^Why it is wrong:/,
  /^How to spot it:/,
  /^Step \d+\b:?/,
  /^\([a-h]\)/,
  /^Exam tip:/,
  /^Tip:/,
  /^Check:/,
];

/** How a line is drawn inside a mistake card. */
export type LineTone = "wrong" | "spot" | null;

export interface ReadingLine {
  /** The bold label at the start of the line, or null. */
  label: string | null;
  /** The rest of the line: text and inline maths, with no line breaks. */
  blocks: ContentBlock[];
  tone: LineTone;
}

/** A paragraph of lines, or one display equation or diagram on its own. */
export type ReadingPara =
  | { kind: "lines"; lines: ReadingLine[]; part: boolean }
  | { kind: "block"; block: ContentBlock };

export type ReadingItem =
  | ReadingPara
  | { kind: "card"; paras: ReadingPara[] };

/** Split a line's leading label off its first text block. */
export function splitLabel(blocks: ContentBlock[]): { label: string | null; blocks: ContentBlock[] } {
  const first = blocks[0];
  if (first?.type !== "text") return { label: null, blocks };
  const text = first.text.replace(/^[ \t]+/, "");
  for (const re of LINE_LABELS) {
    const m = text.match(re);
    if (!m) continue;
    const rest = text.slice(m[0].length);
    const tail = rest ? [{ type: "text" as const, text: rest }, ...blocks.slice(1)] : blocks.slice(1);
    return { label: m[0], blocks: tail };
  }
  return { label: null, blocks };
}

const toneOf = (label: string | null): LineTone =>
  label === "Wrong working:" ? "wrong" : label === "How to spot it:" ? "spot" : null;

/** Blocks as paragraphs of lines. One "\n" ends a line; a blank line ("\n\n") ends a paragraph. */
export function readingParas(blocks: ContentBlock[]): ReadingPara[] {
  const paras: ReadingPara[] = [];
  let lines: ContentBlock[][] = [];
  let line: ContentBlock[] = [];
  /** line breaks seen since the last content on a line */
  let breaks = 0;

  const endLine = () => {
    if (line.length) lines.push(line);
    line = [];
  };
  const endPara = () => {
    endLine();
    if (lines.length) {
      const read = lines.map((l) => {
        const { label, blocks: rest } = splitLabel(l);
        return { label, blocks: rest, tone: toneOf(label) };
      });
      paras.push({ kind: "lines", lines: read, part: /^\([a-h]\)$/.test(read[0]?.label ?? "") });
    }
    lines = [];
  };
  /** content arrives: apply the breaks that came before it */
  const content = () => {
    if (breaks >= 2) endPara();
    else if (breaks === 1) endLine();
    breaks = 0;
  };

  for (const b of blocks) {
    if (b.type === "text") {
      const pieces = b.text.split("\n");
      pieces.forEach((piece, i) => {
        if (i > 0) {
          /* a line with only spaces counts as blank */
          breaks += 1;
        }
        if (piece.trim() === "") {
          /* spaces next to inline maths on the same line still matter ("ABCD" " " "= AB + ...") */
          if (piece && breaks === 0 && line.length) line.push({ type: "text", text: piece });
          return;
        }
        content();
        line.push({ type: "text", text: line.length ? piece : piece.replace(/^[ \t]+/, "") });
      });
    } else if (b.type === "inline_math") {
      content();
      line.push(b);
    } else {
      /* display maths and diagrams stand on their own */
      breaks = 0;
      endPara();
      paras.push({ kind: "block", block: b });
    }
  }
  endPara();
  return paras;
}

const startsMistake = (p: ReadingPara) => p.kind === "lines" && /^Mistake \d+:$/.test(p.lines[0]?.label ?? "");

/**
 * Paragraphs ready to draw. With `mistakes` (a "Common mistakes" section), each paragraph that starts with
 * "Mistake N:" begins a card, and the paragraphs after it belong to that card until the next one. Lines in a
 * card that start "Wrong working:" or "How to spot it:" keep their tone; elsewhere tones are dropped.
 */
export function readingItems(blocks: ContentBlock[], { mistakes = false }: { mistakes?: boolean } = {}): ReadingItem[] {
  const paras = readingParas(blocks);
  if (!mistakes) return paras.map(plain);
  const items: ReadingItem[] = [];
  let card: { kind: "card"; paras: ReadingPara[] } | null = null;
  for (const p of paras) {
    if (startsMistake(p)) {
      card = { kind: "card", paras: [p] };
      items.push(card);
    } else if (card) card.paras.push(p);
    else items.push(plain(p));
  }
  return items;
}

/** A paragraph outside a mistake card: no tinted lines. */
const plain = (p: ReadingPara): ReadingPara =>
  p.kind === "lines" ? { ...p, lines: p.lines.map((l) => ({ ...l, tone: null })) } : p;

/** True for a lesson section that should show its mistakes as cards. */
export const isMistakesSection = (title: string) => /^Common mistakes/i.test(title.trim());
