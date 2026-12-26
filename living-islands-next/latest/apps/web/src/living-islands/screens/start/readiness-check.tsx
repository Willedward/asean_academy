"use client";

import { useCallback, useEffect, useState } from "react";

import { SAMPLE_FIRST_NAME } from "../../sample-player";

import type { Stage } from "../../art/hornbill-art";
import { ISLANDS } from "../../course";
import { CheckFlow, newCheckRun, submitRun, type CheckRun } from "./check-flow";
import { ObLayer, ShareSheet, tw } from "./ob-parts";
import { readinessStore } from "./readiness-store";
import { scoreFirst, sampleFinalAnswers, sampleFirstAnswers, type ReadinessResult } from "./readiness-data";
import { CompareReport, FirstReport, compareShareProps, firstShareProps } from "./reports";

/* ------------------------------------------------------------------------------------------------
 * A readiness check on its own, full screen in the 1280 x 800 stage (prototype #obL layer), opened from the map's
 * Today card, Plan, or Me > Readiness (prototype obShow("intro"), egStart).
 *   kind "first"  the 38-question starting check and its report (band, topics by level, where to start)
 *   kind "final"  the endline (g3-sec1-2-math-endline-v1) and the first-vs-final comparison
 * sampleAnswers: skip the questions and mark a sample set (the Demo menu's "with sample answers").
 * The first check keeps its answers in readiness-store, so it carries on where the student stopped (6 short parts).
 * onDone fires once, when the report is ready; every way out (X, Not now, Do it later, Back to my map) calls onClose.
 * ---------------------------------------------------------------------------------------------- */

// NEW: sample until the API has it (the student's first name and parent contact for the share sheet)

export interface ReadinessCheckProps {
  kind: "first" | "final";
  stage: Stage;
  sampleAnswers?: boolean;
  onClose: () => void;
  onDone: (r: { pct: number; band: string }) => void;
  /** Final check: the first check's report to compare with. Default: the sample first check. */
  firstResult?: ReadinessResult;
  /** Final check: not open yet (the course isn't mastered). Shows "Opens when you finish every island". */
  locked?: boolean;
  /** First check before the egg has hatched: the egg sits beside the questions. */
  egg?: boolean;
  firstName?: string;
  /** Parent email or WhatsApp number from onboarding ("Send to my parent" instead of "Copy private link"). */
  parent?: string;
  /** Targets: "parent-view:first" | "parent-view:progress" (See what your parent sees), "island:<key>" (Practise island N). */
  onAction?: (t: string) => string | void;
  /** Final report: whether "Practise island N" shows for an island (open on the map). Default: all. */
  canPractise?: (island: number) => boolean;
  /** Label of the report's main button. Default "Back to my map". */
  doneLabel?: string;
}

function startRun(p: ReadinessCheckProps): CheckRun {
  if (p.kind === "first") {
    const kept = readinessStore.get().run;
    if (kept && !kept.first && !p.sampleAnswers) return { ...kept, step: "intro", share: false };
    const run = newCheckRun("first");
    return p.sampleAnswers ? submitRun("first", { ...run, started: true, ans: sampleFirstAnswers() }) : run;
  }
  const first = p.firstResult ?? scoreFirst(sampleFirstAnswers());
  if (p.locked) return { ...newCheckRun("final", "locked"), first: p.firstResult };
  const run: CheckRun = { ...newCheckRun("final"), first };
  return p.sampleAnswers ? submitRun("final", { ...run, started: true, ans: sampleFinalAnswers(first) }, first) : run;
}

export function ReadinessCheck(props: ReadinessCheckProps) {
  const { kind, stage, onClose, onDone, egg, parent = "", onAction, canPractise, doneLabel = "Back to my map" } = props;
  const name = props.firstName ?? SAMPLE_FIRST_NAME;
  const [run, setRun] = useState<CheckRun>(() => startRun(props));

  useEffect(() => { if (kind === "first" && run.started) readinessStore.save(run); }, [kind, run]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !run.share) onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, run.share]);

  const onScored = useCallback((r: CheckRun) => {
    const res = kind === "first" ? r.first : r.final;
    if (res) onDone({ pct: res.pct, band: res.band });
  }, [kind, onDone]);

  const shareBtn = (cls: string) => <button className={cls} type="button" onClick={() => setRun({ ...run, share: true })}>Share with a parent</button>;
  let result = null, sheet = null;
  if (run.step === "result" && kind === "first" && run.first) {
    result = <FirstReport r={run.first} stage={stage} egg={egg}
      onStart={onAction && !egg ? (t) => { onClose(); onAction(t); } : undefined} actions={<><button className={tw.kb} type="button" onClick={onClose}>{egg ? "Start my journey" : doneLabel}</button>{shareBtn(tw.kbG)}</>} />;
    if (run.share) sheet = <ShareSheet {...firstShareProps(run.first, name)} parent={parent} onClose={() => setRun({ ...run, share: false })} onPreview={onAction ? () => onAction("parent-view:first") : undefined} />;
  }
  if (run.step === "result" && kind === "final" && run.first && run.final) {
    result = (
      <CompareReport a={run.first} b={run.final} stage={stage} canPractise={canPractise}
        onPractise={onAction ? (i) => onAction(`island:${ISLANDS[i]?.key ?? i}`) : undefined}
        actions={<><button className={tw.kb} type="button" onClick={onClose}>{doneLabel}</button>{shareBtn(tw.kbG)}</>} />
    );
    if (run.share) sheet = <ShareSheet {...compareShareProps(run.first, run.final, name)} parent={parent} onClose={() => setRun({ ...run, share: false })} onPreview={onAction ? () => onAction("parent-view:progress") : undefined} />;
  }

  return (
    <ObLayer study label={kind === "first" ? "Readiness check" : "Final readiness check"}>
      <CheckFlow kind={kind} run={run} setRun={setRun} stage={stage} egg={egg} onLeave={onClose} onScored={onScored} result={result} />
      {sheet}
    </ObLayer>
  );
}
