"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { SAMPLE_FIRST_NAME } from "../../sample-player";

import type { Stage } from "../../art/hornbill-art";
import { ISLANDS } from "../../course";
import { useStill } from "../../lib/viewport";
import { TEST_MONTHS } from "../../lib/dates";
import { CheckFlow, type CheckRun } from "./check-flow";
import { newCheckRun, sampleCheck } from "./check-sample";
import { HatchScene, type HatchPhase } from "./hatch-scene";
import { ObCard, ObDots, ObLayer, ShareSheet, tw } from "./ob-parts";
import type { ReadinessResult } from "./readiness-data";
import { FirstReport, firstShareProps } from "./reports";
import { playSfx } from "../../lib/sfx";
import { HornbillLayers, useHornbillTap } from "../../components/tap-hornbill";

/* ------------------------------------------------------------------------------------------------
 * The first visit, full screen in the 1280 x 800 stage (prototype newmod.js obRender, wireOb; v24 hatchEgg,
 * confirmName; v25 text):
 *   signin  NextScholar mark, "Sign in with Google", "Join the waitlist" (onAction "interest")
 *   name    1 of 4: what should we call you?
 *   track   2 of 4: Sec 1 entry (set by the invite), when is your selection test?
 *   parent  3 of 4: optional parent email or WhatsApp, consent box (needed if a contact is typed)
 *   check   4 of 4: the readiness check (CheckFlow, the egg beside the questions), its marking and report;
 *           "Do it later" or the X skip ahead to the egg, and the egg card offers the check again
 *   hatch   the egg in the nest: "Hatch the egg" -> it rocks, cracks and the chick pops out, then
 *           "Name your hornbill" -> "{name}! I love it. Let's go!" and onDone.
 * After the parent-first sign-up (phase 18, screens/signup) `parentLinked` starts on the name (prefilled), shows
 * the track the parent chose, and skips the parent step (3 steps). `demo` does the same with a "nothing is saved"
 * badge, for a student who started alone.
 * In the prototype the egg and naming happen on the map's Today card; here they are part of this layer, and the
 * map takes over after onDone (flight to island 1, "Island 1: Numbers. Our first stop.").
 * ---------------------------------------------------------------------------------------------- */

// NEW: sample until the API has it (name from the Google account, test months offered, the default hornbill name)
const DEFAULT_TEST = "April 2027";
const DEFAULT_HORNBILL = "Enggi";
/** What the hornbill says when it is tapped after it has a name (one after another). */
const TAP_LINES = ["Hehe, that tickles!", "Hi again!", "I'm ready when you are!", "Let's learn something new!"];

export interface FirstVisitResult {
  name: string;
  hornbillName: string;
  /** Island index the map starts on. Sec 1 entry always starts on island 1 (0); the report's "Start here" is a lesson to aim for, not a jump. */
  startIsland: number;
  testMonth: string;
  /** Parent email or WhatsApp number, "" if skipped. */
  parent: string;
  /** The first readiness check, if taken. */
  readiness?: ReadinessResult;
}

export interface FirstVisitProps {
  stage: Stage;
  onDone: (r: FirstVisitResult) => void;
  /** Targets: "interest" (Join the waitlist), "parent-view:first" (See what your parent sees). A returned string is said by the egg's bubble. */
  onAction?: (t: string) => string | void;
  /** The child's first name the parent typed at sign-up. */
  prefillName?: string;
  /** The track the parent chose at sign-up (default Sec 1, set by the invite). */
  track?: "sec1" | "sec3";
  /** The parent already made the account and agreed: no sign-in step, no parent step. */
  parentLinked?: boolean;
  /** The parent's email or WhatsApp from sign-up, for "Share with a parent". */
  parentContact?: string;
  /** Try a demo (a student without a parent account): same as parentLinked, nothing is saved. */
  demo?: boolean;
}

type Step = "signin" | "name" | "track" | "parent" | "check" | "hatch";
type DgState = "none" | "later" | "progress" | "done";

/* Form pieces of the onboarding cards (prototype .fld, .obopt, .obchk, .namein in the #obL layer). */
const FLD = "flex flex-col gap-1 text-[14px] font-extrabold text-ns-ink";
const FLD_IN = `rounded-[12px] border-2 border-b-4 border-solid border-[#e2d5b8] bg-white px-3 py-2.5 text-[17px] font-bold text-ns-ink ${tw.outline2}`;
const OPT = "flex flex-col gap-0.5 rounded-[14px] border-2 border-solid px-3.5 py-3";
const CHK = "flex items-center gap-2.5 rounded-[12px] text-[15px]";
const CHK_NEED = "bg-[#fff1ea] px-2.5 py-2 text-[#8a3418] after:ml-auto after:text-[13px] after:content-['Tick_this_first,_or_skip_for_now.']";


export function FirstVisit({ stage, onDone, onAction, prefillName, track = "sec1", parentLinked, parentContact, demo }: FirstVisitProps) {
  const linked = !!parentLinked || !!demo;
  const still = useStill();
  const of = linked ? 3 : 4;
  const [step, setStep] = useState<Step>(linked ? "name" : "signin");
  const [name, setName] = useState(prefillName?.trim() || SAMPLE_FIRST_NAME);
  const [test, setTest] = useState(DEFAULT_TEST);
  const [parent, setParent] = useState(parentContact ?? "");
  const [consent, setConsent] = useState(false);
  const [needConsent, setNeedConsent] = useState(false);
  const [run, setRun] = useState<CheckRun>(() => newCheckRun("first"));
  const [dg, setDg] = useState<DgState>("none");
  const [say, setSay] = useState<string | null>(null);
  const [phase, setPhase] = useState<HatchPhase>("egg");
  const [hatched, setHatched] = useState(false);
  const [bird, setBird] = useState(DEFAULT_HORNBILL);
  const [named, setNamed] = useState(false);
  const done = useRef(false);
  const hb = useHornbillTap();
  const tapLine = useRef(0);
  const reduce = useReducedMotion();
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, still ? 0 : ms)); };

  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (step === "name") nameRef.current?.focus({ preventScroll: true });
    if (step === "hatch" && hatched && !named) { nameRef.current?.focus({ preventScroll: true }); nameRef.current?.select(); }
  }, [step, hatched, named]);

  const act = (t: string) => { const r = onAction?.(t); if (typeof r === "string" && r) setSay(r); };
  const finish = (hornbillName: string) => {
    if (done.current) return;
    done.current = true;
    onDone({ name, hornbillName, startIsland: 0, testMonth: test, parent, readiness: run.first });
  };

  const toEgg = (msg: string | null) => { setSay(msg); setStep("hatch"); };
  const onLeave = (why: "later" | "leave" | "close") => {
    if (why === "leave") { setDg("progress"); return toEgg("Your answers are saved. Come back any time."); }
    setDg(run.started ? "progress" : "later");
    toEgg(null);
  };
  const onScored = useCallback(() => setDg("done"), []);
  const backToCheck = () => { setRun({ ...run, step: dg === "progress" ? "q" : "intro" }); setStep("check"); };

  const hatch = () => {
    if (phase !== "egg") return;
    setPhase("wobble"); setSay("It's moving!");
    later(1400, () => playSfx("hatch")); /* two cracks and a chirp as the shell opens (prototype hatchEgg hook) */
    later(900, () => setPhase("crack"));
    later(1500, () => { setPhase("open"); setHatched(true); setSay("Hi! I'm your study buddy. What should we call me?"); });
  };
  const confirmName = () => {
    if (named) return;
    const v = (nameRef.current?.value ?? bird).replace(/\s+/g, " ").trim() || DEFAULT_HORNBILL;
    setBird(v); setNamed(true); setSay(`${v}! I love it. Let's go!`);
    later(1300, () => finish(v));
  };

  let body: React.ReactNode = null;
  if (step === "signin") {
    body = (
      <ObCard side="egg" stage={stage} say={say ?? "Psst. Something is waiting for you inside."}>
        <span className="flex items-center gap-2 li-title font-ns text-[22px] font-bold text-ns-ink [&_b]:font-bold">
          <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden><path d="M12 44 L44 12" stroke="#0F3D40" strokeWidth="10" strokeLinecap="round" /><path d="M32 52 L52 32" stroke="#C87A1E" strokeWidth="10" strokeLinecap="round" /></svg>
          <span><b>Next</b>Scholar</span>
        </span>
        <h1 className={tw.h1}>Practise for the ASEAN Scholarship with the scholars who went first</h1>
        <p className={tw.small}>NextScholar is invite-only during the beta. Sign in with the Google account your invite was sent to.</p>
        <button className={tw.kbBig} type="button" onClick={() => { setSay(null); setStep("name"); }}>Sign in with Google</button>
        <p className={tw.small}>Not invited yet? <button type="button" className={tw.qlink} onClick={() => act("interest")}>Join the waitlist</button></p>
        <p className="m-0 text-[13px] text-[#4e6667]">By continuing you agree to the beta terms and privacy notice. We never share your answers.</p>
      </ObCard>
    );
  } else if (step === "name") {
    const next = () => { setName((nameRef.current?.value ?? "").replace(/\s+/g, " ").trim() || SAMPLE_FIRST_NAME); setStep("track"); };
    body = (
      <ObCard side="egg" stage={stage}>
        <ObDots k={1} of={of} />
        <span className={tw.eye}>Welcome</span>
        <h1 className={tw.h1}>What should we call you?</h1>
        <label className={FLD}><span>First name</span><input className={FLD_IN} id="obName" ref={nameRef} type="text" maxLength={20} defaultValue={name} onKeyDown={(e) => { if (e.key === "Enter") next(); }} /></label>
        <p className={tw.small}>{parentLinked && prefillName ? "Your parent typed this name. Change it if you like another one better." : "This is how your study buddy will greet you."}</p>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={next}>Next</button></div>
      </ObCard>
    );
  } else if (step === "track") {
    body = (
      <ObCard side="egg" stage={stage}>
        <ObDots k={2} of={of} />
        <span className={tw.eye}>Your scholarship</span>
        <h1 className={tw.h1}>Hi {name}! Here is your track</h1>
        <div className="grid grid-cols-2 gap-2.5">
          {(["sec1", "sec3"] as const).map((t) => (
            <div key={t} className={`${OPT} ${t === track ? "border-[#f2a93b] bg-[#fdebc8]" : "border-[#e2d5b8] opacity-55"}`}>
              <b>{t === "sec1" ? "Sec 1 entry" : "Sec 3 entry"}</b>
              <span className={tw.small}>{t === track ? (parentLinked ? "Chosen by your parent" : "Set by your invite") : t === "sec3" ? "Not in the beta yet" : "Not your track"}</span>
            </div>
          ))}
        </div>
        <label className={FLD}>
          <span>When is your selection test?</span>
          <select className={FLD_IN} id="obTest" value={test} onChange={(e) => setTest(e.target.value)}>{TEST_MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
          <em className="text-[13px] font-bold not-italic text-[#4e6667]">Last year&apos;s test in Indonesia was in April. You can change this later in Settings.</em>
        </label>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={() => setStep(linked ? "check" : "parent")}>Next</button><button className={tw.ghost} type="button" onClick={() => setStep("name")}>Back</button></div>
      </ObCard>
    );
  } else if (step === "parent") {
    const next = () => { if (parent.trim() && !consent) return setNeedConsent(true); setParent(parent.trim()); setStep("check"); };
    body = (
      <ObCard side="egg" stage={stage}>
        <ObDots k={3} />
        <span className={tw.eye}>Optional</span>
        <h1 className={tw.h1}>Add a parent?</h1>
        <p className={tw.small}>They get your readiness report and a short monthly summary. They never see your individual answers.</p>
        <label className={FLD}><span>Parent&apos;s email or WhatsApp number</span><input className={FLD_IN} id="obParent" type="text" value={parent} placeholder="e.g. ibu.rahma@email.com" onChange={(e) => setParent(e.target.value)} /></label>
        <label className={`${CHK} ${needConsent && !consent ? CHK_NEED : "px-1 py-1.5"}`}><input className={`h-[22px] w-[22px] accent-[#1b7f88] ${tw.outline2}`} id="obConsent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> My parent knows and agrees to get these messages</label>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={next}>Next</button><button className={tw.ghost} type="button" onClick={() => { setParent(""); setStep("check"); }}>Skip for now</button></div>
      </ObCard>
    );
  } else if (step === "check") {
    const r = run.first;
    const result = r ? (
      <FirstReport r={r} stage={stage} egg actions={<>
        <button className={tw.kb} type="button" onClick={() => { setRun({ ...run, share: false }); toEgg("Your egg is ready. Hatch it to meet your study buddy!"); }}>Start my journey</button>
        <button className={tw.kbG} type="button" onClick={() => setRun({ ...run, share: true })}>Share with a parent</button>
      </>} />
    ) : null;
    body = (
      <>
        <CheckFlow kind="first" run={run} setRun={setRun} stage={stage} egg dots dotsOf={of} onLeave={onLeave} onScored={onScored} result={result} {...sampleCheck("first", run, setRun)} />
        {r && run.step === "result" && run.share && (
          <ShareSheet {...firstShareProps(r, name)} parent={parent} onClose={() => setRun({ ...run, share: false })} onPreview={onAction ? () => act("parent-view:first") : undefined} />
        )}
      </>
    );
  } else {
    const isl = ISLANDS[0]!;
    const checkLink = dg === "later" || dg === "progress"
      ? <button className={tw.qlink} type="button" onClick={backToCheck}>{dg === "progress" ? "Finish the readiness check" : "Readiness check"}</button>
      : null;
    body = (
      <div className={tw.screen}>
        <ObCard side={hatched ? (
          /* once hatched, the chick is a button: a tap makes it hop, tilt its head or wiggle (tap-hornbill.tsx) */
          <button type="button" aria-label={named ? `Say hi to ${bird}` : "Say hi to your hornbill"}
            className="li-hb-btn cursor-pointer rounded-[24px] border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ns-ink"
            onClick={() => { hb.tap(); if (named) setSay(TAP_LINES[tapLine.current++ % TAP_LINES.length]!); }}>
            <HatchScene phase={phase} bird={<HornbillLayers stage={0} happy={hb.happy || !named} scope={hb.scope} />} />
          </button>
        ) : <HatchScene phase={phase} />} stage={stage} say={say ?? "Something is wiggling in the nest..."}>
          {!hatched ? (
            <>
              <span className={tw.eye}>Welcome to NextScholar</span>
              <h1 className={tw.h1}>Your hornbill egg is ready</h1>
              <p className={tw.small}>Every scholar gets a study buddy. Hatch it to start your journey.</p>
              <div className={tw.trow}><button className={tw.kb} type="button" disabled={phase !== "egg"} onClick={hatch}>Hatch the egg</button>{checkLink}</div>
            </>
          ) : !named ? (
            <>
              <span className={tw.eye}>Say hello</span>
              <h1 className={tw.h1}>Name your hornbill</h1>
              <div className={tw.trow}>
                <input className="w-[150px] rounded-[12px] border-3 border-solid border-ns-dark bg-white px-2.5 py-[7px] text-[16px] font-extrabold text-ns-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#f2a93b]" id="nameIn" ref={nameRef} type="text" maxLength={14} defaultValue={bird} aria-label="Hornbill name" onKeyDown={(e) => { if (e.key === "Enter") confirmName(); }} />
                <button className={tw.kb} type="button" onClick={confirmName}>That&apos;s it</button>
              </div>
              <p className={tw.small}>You can change it any time.</p>
            </>
          ) : (
            <>
              <span className={tw.eye}>Up next · about 10 min</span>
              <h1 className={tw.h1}>Island 1 · {isl.title}</h1>
              <p className={tw.small}>Lesson 1 of {isl.lessons.length}: {isl.lessons[0]}</p>
              <div className={tw.trow}><button className={tw.kb} type="button" onClick={() => finish(bird)}>Start your first lesson</button></div>
            </>
          )}
        </ObCard>
      </div>
    );
  }

  const wrapped = step === "check" || step === "hatch" ? body : <div className={tw.screen}>{body}</div>;
  return (
    <ObLayer label="Welcome to NextScholar">
      {/* each step slides in from the right while the last one fades out to the left (Motion keeps the leaving step on
          screen for its exit, which CSS alone can't do). Less motion: the new step just appears. */}
      <AnimatePresence initial={false}>
        <motion.div key={step} className="absolute inset-0"
          initial={reduce ? false : { opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: -28 }}
          transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}>
          {wrapped}
        </motion.div>
      </AnimatePresence>
      {demo && <span className="pointer-events-none absolute right-6 top-5 z-10 rounded-full border-2 border-dashed border-[#d9a54a] bg-[#fdebc8] px-3.5 py-1.5 text-[13px] font-black uppercase tracking-[.06em] text-[#8a5a10]">Demo · nothing is saved</span>}
    </ObLayer>
  );
}
