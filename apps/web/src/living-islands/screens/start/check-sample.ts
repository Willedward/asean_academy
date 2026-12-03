/* ------------------------------------------------------------------------------------------------
 * The preview's readiness check runs (port slice 5): which bundled form a kind uses, a fresh run, browser marking
 * on "Submit", and the CheckFlow props that wire them up. Preview only: the app builds the form and the run from
 * the API (api/readiness.ts) and the server marks the answers.
 * ---------------------------------------------------------------------------------------------- */
import type { CheckFlowProps, CheckKind, CheckRun, CheckStep } from "./check-flow";
import { emptyAnswers, type ReadinessResult } from "./readiness-data";
import { FINAL_FORM, FIRST_FORM, diagnosticAsset, scoreFinal, scoreFirst } from "./readiness-sample";
import { SHORT_FORM } from "./short-check";

export const formFor = (kind: CheckKind) => (kind === "first" ? FIRST_FORM : kind === "short" ? SHORT_FORM : FINAL_FORM);
export const newCheckRun = (kind: CheckKind, step: CheckStep = "intro"): CheckRun => ({ step, started: false, n: 0, ans: emptyAnswers(formFor(kind)), share: false });

/** Marks the answers and moves to "marking" (the timer in CheckFlow then shows the result). */
export function submitRun(kind: CheckKind, run: CheckRun, first?: ReadinessResult): CheckRun {
  if (kind === "short") return { ...run, step: "result" };
  return kind === "first"
    ? { ...run, step: "marking", first: scoreFirst(run.ans) }
    : { ...run, step: "marking", first: run.first ?? first, final: scoreFinal(run.ans) };
}

/** The form, diagrams and Submit for a preview run: spread into <CheckFlow>. */
export function sampleCheck(kind: CheckKind, run: CheckRun, setRun: (r: CheckRun) => void): Pick<CheckFlowProps, "form" | "assets" | "onSubmit"> {
  return { form: formFor(kind), assets: diagnosticAsset, onSubmit: () => setRun(submitRun(kind, run)) };
}
