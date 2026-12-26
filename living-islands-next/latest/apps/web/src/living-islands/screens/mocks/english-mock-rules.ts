/* ------------------------------------------------------------------------------------------------
 * The English Paper 1 mock (phase 18, approved by Alvaro on 3 Nov 2026): 90 minutes, about 50 marks in fixed
 * sections, like William's exam blueprint section 1 ("Sentence vocabulary, banked cloze, open cloze and two
 * reading passages", 90 minutes, candidate reported) plus editing.
 *
 * Which questions (pure and fixed, so every student gets the same paper for now):
 *   - never module_checkpoint or protected_reserve (protected forms), and never the baseline or endline
 *     diagnostic forms: they are protected too (protected: true) and must stay unseen to measure progress
 *   - first choice: retry_review (not used in any lesson), then independent_practice and guided_practice,
 *     then exit_ticket (lesson questions, so the student may have seen them once) only to top a section up
 *   - only Paper 1 types: no composition_planning or exam_strategy (they belong to lessons, not the paper)
 * Counting: one mark per scored part, as William's forms count (expected_scored_part_count).
 * ---------------------------------------------------------------------------------------------- */

import type { EnglishQuestion, EnglishQuestionType, ExposurePool } from "../../lib/english-course";

export interface EnglishMockSection {
  key: string;
  letter: string;
  title: string;
  types: EnglishQuestionType[];
  /** marks (scored parts) wanted in the section */
  marks: number;
  /** how many passage-based questions at most (reading: two passages) */
  maxItems?: number;
}

export const ENGLISH_MOCK_MINUTES = 90;

export const ENGLISH_MOCK_SECTIONS: EnglishMockSection[] = [
  { key: "words", letter: "A", title: "Vocabulary and grammar", types: ["vocabulary_in_context", "grammar_usage"], marks: 14 },
  { key: "banked", letter: "B", title: "Banked cloze", types: ["banked_cloze"], marks: 8, maxItems: 1 },
  { key: "open", letter: "C", title: "Open cloze", types: ["open_cloze"], marks: 8, maxItems: 1 },
  { key: "editing", letter: "D", title: "Editing", types: ["editing"], marks: 6, maxItems: 1 },
  { key: "reading", letter: "E", title: "Reading: two passages", types: ["reading_comprehension"], marks: 14, maxItems: 2 },
];

/** Pools a mock may use, best first. Everything else is protected or not a Paper 1 question. */
export const MOCK_POOLS: ExposurePool[] = ["retry_review", "independent_practice", "guided_practice", "exit_ticket"];
export const NEVER_POOLS: ExposurePool[] = ["module_checkpoint", "protected_reserve", "baseline_diagnostic", "endline_diagnostic", "full_mock"];

export interface PickedSection extends EnglishMockSection { questions: EnglishQuestion[]; got: number }

/** Fills each section with whole questions: best pool first, then the question that fits the marks left best,
 *  without going over the section's marks. Questions inside a section go easy to hard. */
export function pickEnglishMock(all: EnglishQuestion[], sections = ENGLISH_MOCK_SECTIONS): PickedSection[] {
  const used = new Set<string>();
  const rank = (q: EnglishQuestion) => MOCK_POOLS.indexOf(q.exposure_pool);
  return sections.map((s) => {
    const qs: EnglishQuestion[] = [];
    let got = 0;
    for (;;) {
      const left = s.marks - got;
      if (left <= 0 || (s.maxItems && qs.length >= s.maxItems)) break;
      const c = all.filter((q) => s.types.includes(q.question_type) && rank(q) >= 0 && !used.has(q.stable_key) && q.parts.length <= left)
        .sort((a, b) => rank(a) - rank(b) || b.parts.length - a.parts.length || a.stable_key.localeCompare(b.stable_key));
      const q = c[0];
      if (!q) break;
      qs.push(q); used.add(q.stable_key); got += q.parts.length;
    }
    qs.sort((a, b) => a.difficulty - b.difficulty || a.stable_key.localeCompare(b.stable_key));
    return { ...s, questions: qs, got };
  });
}

export interface SectionScore { key: string; letter: string; title: string; right: number; total: number }

/** Adds part scores up per section. `rightOf` gives the number of right parts of a question. */
export function scoreBySection(sections: PickedSection[], rightOf: (q: EnglishQuestion) => number): SectionScore[] {
  return sections.map((s) => ({ key: s.key, letter: s.letter, title: s.title, right: s.questions.reduce((a, q) => a + rightOf(q), 0), total: s.got }));
}
