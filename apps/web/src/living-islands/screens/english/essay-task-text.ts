/* ------------------------------------------------------------------------------------------------
 * Essay Writing island (e6-lesson-01..08): find the writing tasks inside a lesson section's plain strings, so the
 * screen can give each one a box to write in (pure, so it can be tested; the content JSON is never changed).
 *
 *   "Fix this paragraph: Task 4B · <title>"     a fix task, up to the next fix task or composition
 *     "Question: …", "Read: …", "Your task: …"    shown as now, then the writing box
 *     "Check your version: …" + "☐ …" lines        the tick boxes
 *     "Compare: …", "What changed: …", "• …"       the model, hidden until the student has written 20 words
 *   "Task (…): …" / "Task: …" in "On your own"   the chapter's main task (id "main"), up to "After ticking: …"
 *     lines before the first "Model …" line         the task, then the writing box
 *     "Model …" lines up to "Checklist: …"           the model
 *     "Checklist: …" + "☐ …" lines, "After ticking"  the tick boxes
 *   "Composition N, …, 45 minutes. Choose one. A (narrative): … B (discursive): … Plan for …"
 *     timed writing cards; the "Self-review after each composition", "If you chose …" and "Counting words by
 *     hand" lines after them become the self-review tick boxes.
 * Anything else stays a plain text piece, rendered exactly as before; a section with no task is one text piece.
 * ---------------------------------------------------------------------------------------------- */
import type { LessonSectionType } from "../../lib/english-course";

export interface WriteTask {
  /** "4B" from "Task 4B", "main" for the chapter's main task, or "fix-2" when the title has no task number. */
  id: string;
  /** "Task 4B · Don't stop at the example" (fix tasks only). */
  title?: string;
  /** The lines shown above the writing box. */
  prompt: string[];
  /** "Check your version: …" or "Checklist: …" (without the label). */
  checkIntro?: string;
  /** The tick lines, without the "☐ ". */
  checks: string[];
  /** "After ticking: …" lines, shown under the ticks. */
  after: string[];
  /** The model (Compare / What changed / • lines, or Model … lines). Hidden until the student has written. */
  model: string[];
}

export type ChoiceKey = "A" | "B";
export interface CompositionChoice { key: ChoiceKey; type: string; text: string }
export interface Composition {
  n: number;
  id: string;
  /** "Composition 1, supported, 45 minutes." */
  heading: string;
  minutes: number;
  choices: CompositionChoice[];
  /** "Plan for 10 minutes, write about 300 words for 30 minutes and check for 5." */
  plan: string;
}
export interface ReviewBlock { label: string; types: string[]; lines: string[] }
export interface SelfReview { intro: string; general: string[]; blocks: ReviewBlock[]; tip?: string }
export interface CompositionSet { comps: Composition[]; review: SelfReview | null }

export type EssayPiece =
  | { kind: "text"; content: string[] }
  | { kind: "task"; task: WriteTask }
  | { kind: "compositions"; set: CompositionSet };

const FIX = /^Fix this paragraph:\s*(.+)$/s;
const MAIN = /^Task\b[^:]{0,80}:\s/;
const COMP = /^Composition (\d+)\b/;
const REVIEW = /^(Self-review after each composition:|If you chose [^:]+:|Counting words by hand:)/;
const CHECK = /^☐\s*/;
const MODEL = /^([A-Z][a-z]+ )?model\b/i;
const CHECK_INTRO = /^(Check your version|Checklist):\s*(.*)$/s;
const MODEL_START = /^(Compare|What changed):/;
const AFTER = /^After ticking:/;

const isCheck = (s: string) => CHECK.test(s);
const unCheck = (s: string) => s.replace(CHECK, "");

/** A fix task's lines (the first is the "Fix this paragraph:" line). */
function fixTask(lines: string[], n: number): WriteTask {
  const title = FIX.exec(lines[0]!)![1]!.trim();
  const id = /\bTask\s+([0-9]+[A-Z]?)\b/.exec(title)?.[1] ?? `fix-${n}`;
  const t: WriteTask = { id, title, prompt: [], checks: [], after: [], model: [] };
  let part: "prompt" | "checks" | "model" = "prompt";
  for (const line of lines.slice(1)) {
    const intro = CHECK_INTRO.exec(line);
    if (part !== "model" && intro) { part = "checks"; t.checkIntro = intro[2]; continue; }
    if (MODEL_START.test(line)) part = "model";
    if (part === "checks" && isCheck(line)) t.checks.push(unCheck(line));
    else if (part === "prompt") t.prompt.push(line);
    else if (part === "model") t.model.push(line);
    else t.after.push(line);
  }
  return t;
}

/** The main task's lines (the first is the "Task …:" line). */
function mainTask(lines: string[]): WriteTask {
  const t: WriteTask = { id: "main", prompt: [], checks: [], after: [], model: [] };
  let part: "prompt" | "model" | "checks" = "prompt";
  for (const line of lines) {
    const intro = CHECK_INTRO.exec(line);
    if (intro) { part = "checks"; t.checkIntro = intro[2]; continue; }
    if (part === "prompt" && MODEL.test(line)) part = "model";
    if (part === "checks") (isCheck(line) ? t.checks : t.after).push(isCheck(line) ? unCheck(line) : line);
    else t[part].push(line);
  }
  return t;
}

/** "Composition 1, supported, 45 minutes. Choose one. A (narrative): … B (discursive): … Plan for 10 minutes, …" */
export function parseComposition(line: string): Composition | null {
  const n = COMP.exec(line);
  const mins = /(\d+) minutes/.exec(line);
  const ab = /^(.*?)\s*Choose one\.\s*A \(([^)]+)\):\s*(.+?)\s+B \(([^)]+)\):\s*(.+)$/s.exec(line);
  if (!n || !mins || !ab) return null;
  const [, heading, aType, aText, bType, bRest] = ab as unknown as [string, string, string, string, string, string];
  const cut = /\s+(?=(?:Choose and )?[Pp]lan for \d)/.exec(bRest);
  const bText = cut ? bRest.slice(0, cut.index) : bRest;
  const plan = cut ? bRest.slice(cut.index).trim() : "";
  return {
    n: Number(n[1]), id: `comp-${n[1]}`, heading: heading.trim(), minutes: Number(mins[1]), plan,
    choices: [{ key: "A", type: aType.trim(), text: aText.trim() }, { key: "B", type: bType.trim(), text: bText.trim() }],
  };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The self-review lines after the compositions. */
export function parseSelfReview(lines: string[]): SelfReview | null {
  let review: SelfReview | null = null;
  const get = () => (review ??= { intro: "", general: [], blocks: [] });
  for (const line of lines) {
    const self = /^Self-review after each composition:\s*(.*)$/s.exec(line);
    const chose = /^If you chose ([^:]+):\s*(.*)$/s.exec(line);
    const tip = /^Counting words by hand:\s*(.*)$/s.exec(line);
    if (self) {
      const [intro, rest] = self[1]!.split(/\s*For every composition:\s*/);
      get().intro = intro!.trim();
      if (rest) get().general = rest.split(/(?<=\.)\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
    } else if (chose) {
      const types = chose[1]!.split(/,\s*|\s+or\s+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      get().blocks.push({ label: `If you chose ${chose[1]!.trim()}`, types, lines: chose[2]!.split(/;\s+/).map((s) => cap(s.trim().replace(/\.$/, ""))).filter(Boolean) });
    } else if (tip) get().tip = tip[1]!.trim();
  }
  return review;
}

/** The self-review block for a composition choice ("narrative" → the narrative or descriptive block). */
export function reviewBlockFor(review: SelfReview | null, type: string): ReviewBlock | undefined {
  return review?.blocks.find((b) => b.types.includes(type.trim().toLowerCase()));
}

/** Split one section's strings into text, writing tasks and timed compositions. */
export function parseEssayTasks(content: string[], section: LessonSectionType): EssayPiece[] {
  const lines = content.map((s) => s.trim());
  const out: EssayPiece[] = [];
  const text = (line: string) => {
    const last = out[out.length - 1];
    if (last?.kind === "text") last.content.push(line); else out.push({ kind: "text", content: [line] });
  };
  let fixN = 0;
  for (let i = 0; i < lines.length;) {
    const line = lines[i]!;
    if (FIX.test(line)) {
      let j = i + 1;
      while (j < lines.length && !FIX.test(lines[j]!) && !COMP.test(lines[j]!)) j++;
      const t = fixTask(lines.slice(i, j), ++fixN);
      if (t.checks.length) { out.push({ kind: "task", task: t }); i = j; continue; }
    } else if (section === "independent_application" && MAIN.test(line) && !out.some((p) => p.kind === "task" && p.task.id === "main")) {
      /* through the "After ticking" line, or the last tick line */
      let j = i + 1, end = -1;
      while (j < lines.length && !FIX.test(lines[j]!) && !COMP.test(lines[j]!) && !/^Try it:/.test(lines[j]!)) {
        if (isCheck(lines[j]!)) end = j;
        if (AFTER.test(lines[j]!)) { end = j; break; }
        j++;
      }
      if (end > i) { out.push({ kind: "task", task: mainTask(lines.slice(i, end + 1)) }); i = end + 1; continue; }
    } else if (COMP.test(line)) {
      let j = i;
      const comps: Composition[] = [];
      while (j < lines.length && COMP.test(lines[j]!)) {
        const c = parseComposition(lines[j]!);
        if (!c) break;
        comps.push(c);
        j++;
      }
      if (comps.length) {
        const start = j;
        while (j < lines.length && REVIEW.test(lines[j]!)) j++;
        out.push({ kind: "compositions", set: { comps, review: parseSelfReview(lines.slice(start, j)) } });
        i = j;
        continue;
      }
    }
    text(content[i]!);
    i++;
  }
  return out;
}

/** True when a section has any writing task (otherwise it renders exactly as before). */
export const hasEssayTasks = (pieces: EssayPiece[]): boolean => pieces.some((p) => p.kind !== "text");
