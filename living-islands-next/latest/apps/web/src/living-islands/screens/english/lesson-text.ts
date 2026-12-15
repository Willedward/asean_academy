/* How a lesson section's plain text paragraphs are set on the page (pure, so it can be tested).
 *   "Locate: find the ..."             a term line: the bold term, then the text
 *   "Example: ..." / "Read: “...”"     an example box (also any paragraph starting In “ / For “)
 *   anything else                      a normal paragraph
 *
 * boxLessonText (3 Nov 2026, from the RevisionDojo research) then gives each bit a labelled box, guessed from
 * the section and the words, until William's content carries a type per paragraph (W73):
 *   "Do not ..." / "Don't" / "Avoid" / "Never"       Watch out (red)
 *   "Tip:" / "Remember:"                             Tip (yellow)
 *   plain text in "Learn it" (explicit_model)       Key idea (purple)
 *   a term in "Spot the mistake"                    a mistake type (red label)
 *   a term anywhere else                            a step (teal label)
 *   examples, and quoted sentences in "Worked example"  Example (blue)
 *   anything else stays a plain paragraph, so a wrong guess never hides text. */
import type { LessonSectionType } from "../../lib/english-course";

export type TextBit = { kind: "p"; text: string } | { kind: "term"; term: string; text: string } | { kind: "example"; label: string; text: string };

const EXAMPLE_LABEL = /^(example|example map|practice prompt|read|original|try this|compare|consider|now consider)$/i;
const TIP_LABEL = /^(tip|remember|exam tip)$/i;

/** 8 Nov 2026 (Impeccable critique): paragraphs written for pen and paper ("underline", "draw an arrow") where the
 * screen has nothing to tap, and grammar jargon in a warm-up, said the way a child reads them on screen. Exact
 * paragraphs only, so William's other text is never touched. Front end only until the content changes (W-list). */
export const SCREEN_TEXT: Readonly<Record<string, string>> = {
  "Writers avoid repeating the same noun in every sentence. They use pronouns such as he, they and it; demonstratives such as this and that; and descriptive phrases such as the device or the first group.":
    "Writers don't repeat the same noun in every sentence. Instead they use words like he, they and it; this, that, these and those; and phrases like the device or the first group.",
  "Read two linked sentences. Underline the expression that points backward, then draw an arrow to the exact word, action or result it replaces.":
    "Read and think: which words point back to something earlier?",
};

export function setLessonText(content: string[]): TextBit[] {
  return content.map((raw): TextBit => {
    const text = SCREEN_TEXT[raw.trim()] ?? raw.trim();
    const m = /^([A-Z][A-Za-z’'\- ]{1,36}):\s+(.+)$/s.exec(text);
    if (m) {
      const term = m[1]!, rest = m[2]!;
      if (EXAMPLE_LABEL.test(term)) return { kind: "example", label: term, text: rest };
      return { kind: "term", term, text: rest };
    }
    if (/^(In|For)\s+“/.test(text)) return { kind: "example", label: "Example", text };
    return { kind: "p", text };
  });
}

export type BoxTone = "plain" | "key" | "example" | "warn" | "tip" | "step" | "mistake";
export interface LessonBox { tone: BoxTone; label: string; term?: string; text: string }

const WARN = /^(do not|don['’]t|avoid|never)\b/i;
const QUOTED = /[“‘"][^”’"]{3,}[”’"]/;

export function boxLessonText(content: string[], section: LessonSectionType): LessonBox[] {
  return setLessonText(content).map((b): LessonBox => {
    if (b.kind === "example") return { tone: "example", label: b.label.toLowerCase() === "read" ? "Read" : b.label, text: b.text };
    if (b.kind === "term") {
      if (TIP_LABEL.test(b.term)) return { tone: "tip", label: "Tip", text: b.text };
      if (section === "error_classification") return { tone: "mistake", label: "Mistake type", term: b.term, text: b.text };
      return { tone: "step", label: "Step", term: b.term, text: b.text };
    }
    if (WARN.test(b.text)) return { tone: "warn", label: "Watch out", text: b.text };
    if (section === "explicit_model") return { tone: "key", label: "Key idea", text: b.text };
    if (section === "worked_analysis" && QUOTED.test(b.text)) return { tone: "example", label: "Example", text: b.text };
    return { tone: "plain", label: "", text: b.text };
  });
}

/** Lesson parts that reveal one idea per tap (decided 3 Nov 2026: only the reading-heavy parts). */
export const REVEAL_SECTIONS: ReadonlySet<LessonSectionType> = new Set(["explicit_model", "worked_analysis"]);
