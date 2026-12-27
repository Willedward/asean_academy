"use client";
/* ------------------------------------------------------------------------------------------------
 * The readiness check on real data (port slice 5): the same CheckFlow and reports as the preview, with the form,
 * the saving and the marking from the API (api/use-live-readiness.ts). Kept apart from readiness-check.tsx so the
 * app never loads the preview's bundled forms and answers (readiness-sample.ts, audit F-02).
 * "Share with a parent" is left out until family accounts exist; the final check shows its own score, because the
 * first-vs-final comparison needs the baseline's id from the API (a follow-up).
 * ---------------------------------------------------------------------------------------------- */
import type { Stage } from "../../art/hornbill-art";
import type { AssetResolver } from "../../components/blocks";
import { CheckFlow, type CheckRun } from "./check-flow";
import { ObCard, ObLayer, tw } from "./ob-parts";
import { BAND, type CheckForm } from "./readiness-data";
import { FirstReport } from "./reports";

/** What the app hands the check (api/use-live-readiness.ts builds it from the API). */
export interface LiveReadiness {
  kind: "first" | "final";
  form: CheckForm;
  assets: AssetResolver;
  run: CheckRun;
  /** CheckFlow's setRun: leaving a question saves its answer when every part is filled in. */
  setRun: (next: CheckRun) => void;
  submit: () => void;
  submitError: string | null;
  /** A save that failed (the answer stays on screen; it is saved again on submit). */
  saveError: string | null;
}

export function LiveReadinessCheck({ live, stage, onClose, onStart }: {
  live: LiveReadiness;
  stage: Stage;
  /** Every way out: Do it later, Not now, the X, Back to my map. */
  onClose: () => void;
  /** The report's "Start here" (a "lesson:<island>:<k>" target). */
  onStart?: (target: string) => void;
}) {
  const { kind, run } = live;
  let result = null;
  if (run.step === "result" && kind === "first" && run.first) {
    result = <FirstReport r={run.first} stage={stage} onStart={onStart} actions={<button className={onStart ? tw.kbG : tw.kb} type="button" onClick={onClose}>Back to my map</button>} />; // one gold button: "Start here" is the main one
  } else if (run.step === "result" && run.final) {
    const f = run.final;
    result = (
      <ObCard side="bird" stage={stage}>
        <span className={tw.eye}>Final readiness check</span>
        <h1 className={tw.h1}>{BAND[f.band]}: {Math.round(f.pct)}% of the marks</h1>
        <p className={tw.small}>{f.got} of {f.max} marks. The side-by-side comparison with your first check is coming soon.</p>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={onClose}>Back to my map</button></div>
      </ObCard>
    );
  }
  return (
    <ObLayer study label={kind === "first" ? "Readiness check" : "Final readiness check"}>
      {live.saveError && run.step === "q" && (
        <p role="status" className="absolute left-0 right-0 top-0 z-[70] bg-amber-100 px-4 py-1 text-center text-sm text-amber-950">{live.saveError}</p>
      )}
      <CheckFlow kind={kind} run={run} setRun={live.setRun} stage={stage} onLeave={onClose} onScored={() => {}} result={result}
        form={live.form} assets={live.assets} onSubmit={live.submit} serverMarked submitError={live.submitError} />
    </ObLayer>
  );
}
