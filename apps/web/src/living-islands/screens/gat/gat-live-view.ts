/* What the live GAT screens draw (port slice 10). No API types here, so the preview tooling can check the screens.
 * Nothing in it says which choice is right: the server marks, and only after the test is handed in. */

export interface GatItemView {
  position: number;
  marks: number;
  prompt: string;
  choices: { key: string; text: string }[];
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

export interface GatHomeView {
  forms: { key: string; title: string; questions: number; minutes: number; action: "Start" | "Continue" | "See result" }[];
  /** This learner's tests, the newest first. */
  sessions: { id: string; label: string; startedOn: string; score: string | null }[];
}
