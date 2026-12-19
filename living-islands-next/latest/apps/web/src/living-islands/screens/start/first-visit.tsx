"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { SAMPLE_FIRST_NAME } from "../../sample-player";

import type { Stage } from "../../art/hornbill-art";
import { useStill } from "../../lib/viewport";
import { DEFAULT_TEST_MONTH, TEST_MONTHS } from "../../lib/dates";
import { DAY_COUNTS, DEFAULT_DAYS, planPace, type DayCount } from "../pages/plan/plan-rules";
import { HatchScene, type HatchPhase } from "./hatch-scene";
import { ObCard, ObLayer, tw } from "./ob-parts";
import { playSfx } from "../../lib/sfx";
import { Choices, Sample, TinyPattern, Title, WelcomeTop } from "./welcome-parts";
import { FEELS, HARDEST, SAFE, countdownLine, daysLine, firstStep, freshPlanInput, lessonsADay, mixFor, mixName, testDayText, type WelcomeAnswers } from "./welcome-rules";
import { welcomeStore } from "./welcome-store";
import { TryOne } from "./welcome-try";

/* ------------------------------------------------------------------------------------------------
 * The first visit: the welcome questions (4 Dec 2026, G54; plan: design/welcome-questions-plan-2026-12.md), full screen
 * in the 1280 x 800 stage, one question per screen, the egg on the left answering back:
 *   name     what should we call you?
 *   test     the planned test date, or another country, or not sure
 *   feel     how ready do you feel?            -> the first card on Home
 *   hardest  which part feels hardest?         -> the plan's mix
 *   days     how many days a week?             -> the study plan
 *   try      one real easy question, not scored
 *   hatch    hatch and name the hornbill, then the plan in three lines and the first thing to do
 * Sounds are not asked here (Alvaro, 4 Dec 2026): they start off, and Me > Settings has the switch.
 * Back keeps the answers, Skip uses the safe choice (welcome-rules SAFE), and leaving halfway carries on from the same
 * screen (welcome-store). The readiness check is no longer here: Home offers it after lesson 1, in short parts.
 * After the parent-first sign-up `parentLinked` starts on the name (prefilled). Without it there is a sign-in screen
 * first and an optional parent screen after the test. `demo` adds a "nothing is saved" badge.
 * ---------------------------------------------------------------------------------------------- */

// NEW: sample until the API has it (the default hornbill name)
const DEFAULT_HORNBILL = "Enggi";

export interface FirstVisitResult {
  name: string;
  hornbillName: string;
  /** Parent email or WhatsApp number, "" if skipped. */
  parent: string;
  answers: WelcomeAnswers;
  /** What the student pressed on the last screen: a target (firstStep), or null for "See my map". */
  go: string | null;
}

export interface FirstVisitProps {
  stage: Stage;
  onDone: (r: FirstVisitResult) => void;
  /** Targets: "interest" (Join the waitlist), "sign-in". A returned string is said by the egg's bubble. */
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

type Step = "signin" | "name" | "test" | "parent" | "feel" | "hardest" | "days" | "try" | "hatch";
const LINKED: Step[] = ["name", "test", "feel", "hardest", "days", "try", "hatch"];
const ALONE: Step[] = ["signin", "name", "test", "parent", "feel", "hardest", "days", "try", "hatch"];
type Country = "id" | "other" | "unsure";

/* Form pieces of the onboarding cards (prototype .fld, .obopt, .obchk, .namein in the #obL layer). */
const FLD = "flex flex-col gap-1 text-[14px] font-extrabold text-ns-ink";
const FLD_IN = `rounded-[12px] border-2 border-b-4 border-solid border-[#e2d5b8] bg-white px-3 py-2.5 text-[17px] font-bold text-ns-ink ${tw.outline2}`;
const CHK = "flex items-center gap-2.5 rounded-[12px] text-[15px]";
const CHK_NEED = "bg-[#fff1ea] px-2.5 py-2 text-[#8a3418] after:ml-auto after:text-[13px] after:content-['Tick_this_first,_or_skip_for_now.']";


export function FirstVisit({ stage, onDone, onAction, prefillName, track = "sec1", parentLinked, parentContact, demo }: FirstVisitProps) {
  const linked = !!parentLinked || !!demo, steps = linked ? LINKED : ALONE;
  const still = useStill();
  const who = demo ? "demo" : prefillName?.trim() || "";
  const [saved] = useState(() => (demo ? null : welcomeStore.get(who)));
  const [step, setStep] = useState<Step>((saved?.step as Step | undefined) ?? steps[0]!);
  const [name, setName] = useState(saved?.name ?? (prefillName?.trim() || SAMPLE_FIRST_NAME));
  const [parent, setParent] = useState(saved?.parent ?? parentContact ?? "");
  const [country, setCountry] = useState<Country | null>(saved?.country ?? null);
  /* only what the student has picked; anything missing is the safe choice */
  const [a, setA] = useState<Partial<WelcomeAnswers>>(saved?.picked ?? {});
  const [consent, setConsent] = useState(false);
  const [needConsent, setNeedConsent] = useState(false);
  const [tried, setTried] = useState<boolean | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const [phase, setPhase] = useState<HatchPhase>("egg");
  const [hatched, setHatched] = useState(false);
  const [bird, setBird] = useState(DEFAULT_HORNBILL);
  const [named, setNamed] = useState(false);
  const done = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, still ? 0 : ms)); };

  useEffect(() => { if (!demo && !done.current) welcomeStore.save({ who, step, name, parent, country, picked: a }); }, [demo, who, step, name, parent, country, a]);

  const nameRef = useRef<HTMLInputElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (step === "name" || (step === "hatch" && hatched && !named)) { nameRef.current?.focus({ preventScroll: true }); if (hatched) nameRef.current?.select(); }
    else if (!first.current) document.getElementById("obTitle")?.focus({ preventScroll: true }); /* a new question is read out */
    first.current = false;
  }, [step, hatched, named]);

  const act = (t: string) => { const r = onAction?.(t); if (typeof r === "string" && r) setSay(r); };
  const at = steps.indexOf(step);
  const to = (d: 1 | -1) => { setSay(null); setStep(steps[Math.max(0, Math.min(steps.length - 1, at + d))]!); };
  const all: WelcomeAnswers = { ...SAFE, ...a };
  const put = (p: Partial<WelcomeAnswers>) => setA((x) => ({ ...x, ...p }));
  /* Skip: forget the pick, so the safe choice counts */
  const skip = (k: keyof WelcomeAnswers) => { setA(({ [k]: _, ...rest }) => rest); if (k === "testMonth") setCountry(null); to(1); };

  const finish = (go: string | null) => {
    if (done.current) return;
    done.current = true;
    welcomeStore.clear();
    onDone({ name, hornbillName: bird, parent, answers: all, go });
  };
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
    setBird(v); setNamed(true); setSay(`${v}! I love it. Here's your plan.`);
  };

  const of = steps.length - (linked ? 0 : 1), k = linked ? at + 1 : at;
  const top = (skipKey?: keyof WelcomeAnswers | (() => void)) => (
    <WelcomeTop k={k} of={of} onBack={at > 0 ? () => to(-1) : undefined} onSkip={skipKey ? (typeof skipKey === "function" ? skipKey : () => skip(skipKey)) : undefined} />
  );
  /** A question screen: Enter or Next goes on once something is picked. */
  const ask = (ready: boolean, children: ReactNode) => (
    <form className="contents" onSubmit={(e: FormEvent) => { e.preventDefault(); if (ready) to(1); }}>
      {children}
      <div className={tw.trow}><button className={tw.kb} type="submit" disabled={!ready}>Next</button></div>
    </form>
  );

  let bubble = "", side: ReactNode = "egg", card: ReactNode = null;
  if (step === "signin") {
    bubble = "Psst. Something is waiting for you inside.";
    card = (
      <>
        <span className="flex items-center gap-2 li-title font-ns text-[22px] font-bold text-ns-ink [&_b]:font-bold">
          <svg viewBox="0 0 64 64" width="34" height="34" aria-hidden><path d="M12 44 L44 12" stroke="#0F3D40" strokeWidth="10" strokeLinecap="round" /><path d="M32 52 L52 32" stroke="#C87A1E" strokeWidth="10" strokeLinecap="round" /></svg>
          <span><b>Next</b>Scholar</span>
        </span>
        <Title>Practise for the ASEAN Scholarship with the scholars who went first</Title>
        <p className={tw.small}>NextScholar is invite-only during the beta. Sign in with the Google account your invite was sent to.</p>
        <button className={tw.kbBig} type="button" onClick={() => to(1)}>Sign in with Google</button>
        <p className={tw.small}>Not invited yet? <button type="button" className={tw.qlink} onClick={() => act("interest")}>Join the waitlist</button></p>
        <p className="m-0 text-[13px] text-[#4e6667]">By continuing you agree to the beta terms and privacy notice. We never share your answers.</p>
      </>
    );
  } else if (step === "name") {
    bubble = "Hello! A few quick questions, then you can meet me.";
    const next = (e: FormEvent) => { e.preventDefault(); setName((nameRef.current?.value ?? "").replace(/\s+/g, " ").trim() || prefillName?.trim() || SAMPLE_FIRST_NAME); to(1); };
    card = (
      <form className="contents" onSubmit={next}>
        {top()}
        <Title help={parentLinked && prefillName ? "Your parent typed this name. Change it if you like another one better." : "This is how your study buddy will greet you."}>What should we call you?</Title>
        <label className={FLD}><span>First name</span><input className={FLD_IN} id="obName" ref={nameRef} type="text" maxLength={20} defaultValue={name} autoComplete="off" /></label>
        <div className={tw.trow}><button className={tw.kb} type="submit">Next</button></div>
      </form>
    );
  } else if (step === "test") {
    bubble = country ? countdownLine(all.testMonth, country === "id") : `Hi ${name}! First, your test.`;
    const pick = (c: Country) => { setCountry(c); put({ testMonth: c === "id" ? DEFAULT_TEST_MONTH : c === "unsure" ? "Not sure yet" : "March 2027" }); };
    card = ask(country !== null, (
      <>
        {top("testMonth")}
        <Title help={`${track === "sec1" ? "Sec 1 entry" : "Sec 3 entry"}, ${parentLinked ? "chosen by your parent" : "set by your invite"}. MOE can still change the dates.`}>The Indonesia test is planned for 3 and 4 April 2027</Title>
        <Choices legend="Is that your test?" name="obTest" value={country ?? undefined} onPick={pick}
          items={[{ key: "id", label: "Yes, that's mine" }, { key: "other", label: "I'm in another country" }, { key: "unsure", label: "Not sure" }]} />
        {country === "other" && (
          <label className={FLD}><span>When is your test?</span>
            <select className={FLD_IN} id="obMonth" value={all.testMonth} onChange={(e) => put({ testMonth: e.target.value })}>{TEST_MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
          </label>
        )}
      </>
    ));
  } else if (step === "parent") {
    bubble = "This one is up to you.";
    const next = () => { if (parent.trim() && !consent) return setNeedConsent(true); setParent(parent.trim()); to(1); };
    card = (
      <>
        {top(() => { setParent(""); to(1); })}
        <Title help="They get your readiness report and a short monthly summary. They never see your individual answers.">Add a parent?</Title>
        <label className={FLD}><span>Parent&apos;s email or WhatsApp number</span><input className={FLD_IN} id="obParent" type="text" value={parent} placeholder="e.g. ibu.rahma@email.com" onChange={(e) => setParent(e.target.value)} /></label>
        <label className={`${CHK} ${needConsent && !consent ? CHK_NEED : "px-1 py-1.5"}`}><input className={`h-[22px] w-[22px] accent-[#1b7f88] ${tw.outline2}`} id="obConsent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> My parent knows and agrees to get these messages</label>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={next}>Next</button></div>
      </>
    );
  } else if (step === "feel") {
    bubble = FEELS.find((f) => f.key === a.feel)?.back ?? "There's no wrong answer here.";
    card = ask(!!a.feel, <>{top("feel")}<Title>How ready do you feel?</Title><Choices legend="How ready do you feel?" name="obFeel" items={FEELS} value={a.feel} onPick={(feel) => put({ feel })} /></>);
  } else if (step === "hardest") {
    bubble = HARDEST.find((h) => h.key === a.hardest)?.back ?? "We'll give it more time in your week.";
    const art = { maths: <Sample>3x + 2 = 11</Sample>, english: <Sample>She ___ to school.</Sample>, patterns: <Sample><TinyPattern /></Sample>, unsure: <Sample>A bit of each</Sample> };
    card = ask(!!a.hardest, <>{top("hardest")}<Title>Which part feels hardest?</Title><Choices cols={2} legend="Which part feels hardest?" name="obHard" items={HARDEST.map((h) => ({ ...h, art: art[h.key] }))} value={a.hardest} onPick={(hardest) => put({ hardest })} /></>);
  } else if (step === "days") {
    bubble = a.days ? daysLine(a.days, mixFor(all.hardest), all.testMonth) : "Short days are fine. Pick what you can really keep.";
    card = ask(!!a.days, (
      <>
        {top("days")}
        <Title help="This makes your study plan. Missed a day? The plan moves with you.">How many days a week can you study?</Title>
        <Choices cols={5} legend="Days a week" name="obDays" items={DAY_COUNTS.map((n) => ({ key: String(n), label: String(n) }))} value={a.days ? String(a.days) : undefined} onPick={(v) => put({ days: +v as DayCount })} />
      </>
    ));
  } else if (step === "try") {
    bubble = tried === null ? "Try one. It isn't scored." : tried ? "Nice. That's how it works here." : "No problem. That's how we learn here.";
    card = <>{top(() => to(1))}<Title>Try one</Title><TryOne subject={all.hardest} onResult={setTried} onNext={() => to(1)} /></>;
  } else {
    side = <HatchScene phase={phase} />;
    bubble = "Something is wiggling in the nest...";
    const go = firstStep(all.feel), test = country === "id" ? testDayText(all.testMonth) : all.testMonth;
    const perDay = planPace(freshPlanInput(all.days, mixFor(all.hardest), all.testMonth)).perDay;
    card = !hatched ? (
      <>
        {top()}
        <Title help="Every scholar gets a study buddy. Hatch it to start your journey.">Your hornbill egg is ready</Title>
        <div className={tw.trow}><button className={tw.kb} type="button" disabled={phase !== "egg"} onClick={hatch}>Hatch the egg</button></div>
      </>
    ) : !named ? (
      <form className="contents" onSubmit={(e) => { e.preventDefault(); confirmName(); }}>
        <Title help="You can change it any time.">Name your hornbill</Title>
        <input className={FLD_IN} id="nameIn" ref={nameRef} type="text" maxLength={14} defaultValue={bird} aria-label="Hornbill name" autoComplete="off" />
        <div className={tw.trow}><button className={tw.kb} type="submit">That&apos;s it</button></div>
      </form>
    ) : (
      <>
        <Title help="You can change all of this later in Plan, or in Me, then Settings. Sounds start off. The switch is there too.">Your plan is ready, {name}</Title>
        <dl className="m-0 flex flex-col rounded-[14px] bg-[#e6f0ef] px-4 text-[16px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:border-t [&>div]:border-[#cfe0de] [&>div]:py-2.5 [&>div:first-child]:border-t-0 [&_dd]:m-0 [&_dd]:text-right [&_dd]:font-extrabold [&_dt]:text-[#4e6667]">
          <div><dt>Your test</dt><dd>{test}</dd></div>
          <div><dt>Study days</dt><dd>{DEFAULT_DAYS[all.days].filter(Boolean).length} a week, {lessonsADay(perDay)}</dd></div>
          <div><dt>Mix</dt><dd>{mixName(all.hardest)}</dd></div>
        </dl>
        <div className={tw.trow}><button className={tw.kb} type="button" onClick={() => finish(go.target)}>{go.label}</button><button className={tw.ghost} type="button" onClick={() => finish(null)}>See my map</button></div>
      </>
    );
  }

  return (
    <ObLayer study label="Welcome to NextScholar">
      <div className={tw.screen}><ObCard side={side} stage={stage} say={say ?? bubble}>{card}</ObCard></div>
      {demo && <span className="pointer-events-none absolute right-6 top-5 z-10 rounded-full border border-dashed border-[#d9a54a] bg-[#fdebc8] px-3.5 py-1.5 text-[13px] font-extrabold text-[#8a5a10] max-[699px]:right-3 max-[699px]:top-2">Demo: nothing is saved</span>}
    </ObLayer>
  );
}
