/* What the live GAT screens draw (port slice 10). No API types here, so the preview tooling can check the screens.
 * Nothing in a timed test says which choice is right, also not afterwards: a set can be taken again. Practice gets the
 * right answer from the server, and only for a question that has been answered. */

export interface GatQuestionView {
  position: number;
  prompt: string;
  /** The puzzle itself, with a description that does not give the answer away. */
  picture?: { src: string; alt: string } | null;
  /** `text` is the choice, or what a screen reader says for its picture. */
  choices: { key: string; text: string; picture?: string | null }[];
}

export interface GatItemView extends GatQuestionView {
  marks: number;
  /** The choice the server has saved, or null. */
  saved: string | null;
}

export interface GatTestView {
  title: string;
  instructions: string;
  items: GatItemView[];
}

export interface GatResultView {
  score: number;
  max: number;
  percentage: number;
  answered: number;
  unanswered: number;
  timedOut: boolean;
  retake?: boolean;
  /** One row per question type, the weakest first. */
  families: { key: string; label: string; score: number; max: number }[];
}

/** A choice the server has not confirmed yet. Retrying sends exactly the same request. */
export interface GatPending { position: number; choice: string }

export interface GatSessionState {
  test: GatTestView | null;
  result: GatResultView | null;
  /** Whole seconds left, from the server's deadline. */
  seconds: number;
  busy: boolean;
  error: string | null;
  pending: GatPending | null;
  /** The server's answers changed behind this tab: they must be loaded before going on. */
  conflict: boolean;
  /** Handing in was tried and not confirmed. */
  submitting: boolean;
  choose: (position: number, choice: string) => void;
  retrySave: () => void;
  /** Drop an unconfirmed choice and load what the server has. */
  reload: () => void;
  submit: () => void;
}

export interface GatPracticeItemView extends GatQuestionView {
  marked: { choice: string; correct: boolean; right: string; explanation: string } | null;
}

export interface GatPracticeState {
  /** The question type, or null until it has loaded. */
  title: string | null;
  items: GatPracticeItemView[];
  busy: boolean;
  error: string | null;
  /** Send one answer. It is final; sending the same one again is safe. */
  answer: (position: number, choice: string) => void;
  reload: () => void;
}

export interface GatHomeView {
  /** The made-up questions of the test preview. Every screen says so. */
  synthetic: boolean;
  forms: { key: string; title: string; questions: number; minutes: number; action: "Start" | "Continue" | "See result"; note?: string }[];
  /** Question types to practise, without a clock. */
  practice: { key: string; label: string; questions: number }[];
  /** This learner's tests, the newest first. */
  /** timeUp: still open on the server but its time ran out, so opening it shows the result. */
  sessions: { id: string; label: string; startedOn: string; score: string | null; timeUp?: boolean }[];
}
