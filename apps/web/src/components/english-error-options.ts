import type { EnglishErrorCategory } from "@/lib/api/english";

/** The mistake categories a learner picks from after a wrong English answer, by question type. */
export type EnglishErrorOption = {
  key: EnglishErrorCategory;
  label: string;
  detail: string;
};

const LANGUAGE_ERROR_OPTIONS: EnglishErrorOption[] = [
  {
    key: "unknown_meaning",
    label: "I did not know the word",
    detail: "The word or an option was unfamiliar.",
  },
  {
    key: "missed_clue",
    label: "I missed the clue",
    detail: "I overlooked evidence in the sentence or passage.",
  },
  {
    key: "option_trap",
    label: "I chose a tempting option",
    detail: "An option sounded plausible but did not fit the evidence.",
  },
  {
    key: "tone_mismatch",
    label: "I misread the tone",
    detail: "My answer did not match the writer's attitude or context.",
  },
];

const GRAMMAR_ERROR_OPTIONS: EnglishErrorOption[] = [
  {
    key: "clause_structure",
    label: "I misidentified the clauses",
    detail: "I treated a dependent clause or phrase as a complete message.",
  },
  {
    key: "boundary_choice",
    label: "I chose the wrong boundary",
    detail: "I joined or separated the clauses incorrectly.",
  },
  {
    key: "agreement_control",
    label: "I missed the agreement",
    detail: "I did not match the finite verb to its head subject.",
  },
  {
    key: "option_trap",
    label: "I chose a tempting edit",
    detail: "The edit sounded smooth but left an error or changed the meaning.",
  },
];

const OPEN_CLOZE_ERROR_OPTIONS: EnglishErrorOption[] = [
  {
    key: "gap_role",
    label: "I misidentified the gap role",
    detail: "I chose the wrong kind of function word for the structure.",
  },
  {
    key: "local_grammar",
    label: "I missed the local grammar",
    detail: "I knew the word type but missed the construction around the gap.",
  },
  {
    key: "cohesion_clue",
    label: "I missed a cohesion clue",
    detail: "I overlooked reference, time or logic elsewhere in the passage.",
  },
  {
    key: "entry_accuracy",
    label: "I entered the word inaccurately",
    detail:
      "I knew the answer but used an unapproved form or made a typing error.",
  },
];

const COMPOSITION_PLANNING_ERROR_OPTIONS: EnglishErrorOption[] = [
  {
    key: "task_topic",
    label: "I widened or changed the topic",
    detail: "I planned for a related subject instead of the prompt’s exact focus.",
  },
  {
    key: "command_word",
    label: "I missed the command",
    detail: "I planned to list, narrate or argue when the prompt required another job.",
  },
  {
    key: "audience_scope",
    label: "I missed the audience or scope",
    detail: "I overlooked the intended reader, form or a limit in the task.",
  },
  {
    key: "evidence_plan",
    label: "I missed the required example",
    detail: "My plan did not include the personal application or specific support requested.",
  },
];

const EXAM_STRATEGY_ERROR_OPTIONS: EnglishErrorOption[] = [
  {
    key: "paper_format",
    label: "I mixed up the paper format",
    detail: "I confused a section, task type or reported time limit.",
  },
  {
    key: "instruction_control",
    label: "I missed an instruction",
    detail: "I overlooked what the task required before choosing a response.",
  },
  {
    key: "timing_control",
    label: "My timing plan was unsafe",
    detail: "I left too little time for a required section or final check.",
  },
  {
    key: "independent_conditions",
    label: "I broke the independent conditions",
    detail: "I used help, feedback or answer checking before the attempt ended.",
  },
];

export function englishErrorOptions(
  questionType: string | undefined,
): EnglishErrorOption[] {
  switch (questionType) {
    case "exam_strategy":
      return EXAM_STRATEGY_ERROR_OPTIONS;
    case "composition_planning":
      return COMPOSITION_PLANNING_ERROR_OPTIONS;
    case "open_cloze":
      return OPEN_CLOZE_ERROR_OPTIONS;
    case "grammar_usage":
    case "editing":
      return GRAMMAR_ERROR_OPTIONS;
    default:
      return LANGUAGE_ERROR_OPTIONS;
  }
}
