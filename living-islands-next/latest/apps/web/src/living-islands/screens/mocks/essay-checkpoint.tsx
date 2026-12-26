"use client";

import { useEffect, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { clock } from "../gat/gat-state";
import { P, cx, kb, useCompact } from "../learn-ui";
import { checkpointPrompts } from "../english/essay-content";
import { canSubmit, essayTarget, lengthCheck, wordCount, type EssayTrack } from "../english/essay-rules";
import { essayStore } from "../english/essay-store";
import { EssayFlow, LEN_COLOUR, LengthBar, PhotoPicker } from "../english/essay-screens";
import { E, EC, TITLE_FONT } from "../english/english-ui";
import { MOCK_FORMAT_NOTE } from "./mock-cards";
import { GAME_BACK } from "../../components/game-ui";
import { useFocusLook } from "../../lib/look";

/* ------------------------------------------------------------------------------------------------
 * The essay checkpoint (phase 18): English Paper 2 as past candidates describe it. 30 minutes, choose 1 of 2
 * prompts, about 300 words (Sec 3 entry: 250 to 350) or about 200 (Sec 1 entry: a 2013 Sec 1 candidate reports a
 * "200-word guide"). The length is essay-rules.ts essayTarget (B5 a), the same rule essay practice uses. The two
 * prompts are essay-content.ts checkpointPrompts(), kept out of essay practice (QA T2-21). Reuses the phase 17 essay editor pieces (word count, length bar, photo of a handwritten
 * essay) and the same hand-in: AI feedback in about a minute, with the waiting state.
 *   intro    rules and length
 *   choose   both prompts; the clock is already running, as in the test
 *   write    the prompt, the clock, the live word count, the editor, photo; Hand in (or time's up: handed in as is)
 *   confirm  handing in early and under the length asks first (QA T2-24)
 *   waiting  "Your feedback is being prepared"; the demo button shows the phase 17 sample feedback
 * No planning helper, no checklist, no "what a good answer mentions", no model essay and no tutor inside the
 * timed checkpoint: those are essay practice. NEVER show the AI tutor here ("essay-checkpoint" is a NoTutorPlace).
 * Phase 35: study layer (data-ui="study"); no hornbill in Focus.
 * ---------------------------------------------------------------------------------------------- */

export type EssayLevel = EssayTrack;
export const ESSAY_MINUTES = 30;
/** The sample feedback (demo) opens in the E9 ("Write Under Time") essay view. */
const FEEDBACK_STOP = "E9";

type View = "intro" | "choose" | "write" | "confirm" | "waiting" | "feedback";

export interface EssayCheckpointProps {
  level?: EssayLevel;
  stage: Stage;
  onClose: () => void;
}

export function EssayCheckpoint({ level = "sec3", stage, onClose }: EssayCheckpointProps) {
  /* phase 19: one scrolling column on phone and tablet; while writing, the timer and the word count stick to the top */
  const compact = useCompact();
  const target = essayTarget(level);
  const prompts = checkpointPrompts();
  const [view, setView] = useState<View>("intro");
  const [pick, setPick] = useState(-1);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null);
  const [left, setLeft] = useState(ESSAY_MINUTES * 60);
  const [timeUp, setTimeUp] = useState(false);
  const timed = view === "choose" || view === "write" || view === "confirm";
  useEffect(() => {
    if (!timed) return;
    const id = window.setInterval(() => setLeft((l) => l - 1), 1000);
    return () => window.clearInterval(id);
  }, [timed]);
  const handIn = (up = false) => {
    if (up) setTimeUp(true);
    setView("waiting");
    essayStore.add({ code: "checkpoint", from: "checkpoint", kind: "final", prompt: pick < 0 ? "no prompt chosen" : prompts[pick]!.name, words: wordCount(text), photo: !!photo });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (timed && left <= 0) handIn(true); }, [left, timed]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const words = wordCount(text), len = lengthCheck(words, target);
  const prompt = prompts[pick] ?? prompts[0]!;
  const timer = <span role="timer" aria-label="Time left" className={cx("tabular-nums rounded-xl border-2 border-ns-dark px-3 py-1 text-[20px] font-black", left <= 300 ? "bg-[#fdebc8] text-[#8a4a08]" : "bg-white")}>{clock(left)}</span>;
  const head = (title: string, right?: React.ReactNode) => (
    <div className={compact ? "flex flex-wrap items-center gap-2" : "flex items-center gap-3"}>
      <button type="button" className={timed ? kb("g", true) : GAME_BACK} onClick={onClose}>{timed ? "Leave" : "‹ Back to Practise"}</button>
      <span className={E.pill()}>Essay mock</span>
      <span className={E.pill(false)}>{level === "sec1" ? "Sec 1 entry" : "Sec 3 entry"}</span>
      <h1 className={`m-0 li-display ${compact ? "w-full text-[24px]" : "text-[28px]"} leading-tight`}>{title}</h1>
      {!compact && <span className="flex-1" />}
      {right}
    </div>
  );
  const CARD = "flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-5 py-4";

  let body: React.ReactNode;
  if (view === "intro") {
    body = (
      <div className={compact ? "flex justify-center" : "flex min-h-0 flex-1 items-center justify-center"}>
        <div className={`${CARD} ${compact ? "w-full px-4 py-4" : "w-[720px] px-8 py-6"} gap-3`}>
          <div className="flex items-center gap-4">{!focus && <HornbillPortrait stage={stage} size={compact ? 56 : 80} />}<h1 className={`m-0 li-display ${compact ? "text-[26px]" : "text-[32px]"}`}>Essay mock</h1></div>
          <ul className="m-0 flex flex-col gap-1.5 pl-5 text-[17px] leading-snug">
            <li><b>{ESSAY_MINUTES} minutes</b> for everything: choosing, planning on scrap paper, writing and checking.</li>
            <li><b>Choose 1 of 2 prompts.</b> The clock starts when you see them.</li>
            <li><b>About {target.about} words</b> ({target.min} to {target.max}). Far over or under can cost marks.</li>
            <li><b>No helpers.</b> No planning box, checklist or model essay in here. That&apos;s what essay practice is for.</li>
            <li><b>Type it, or write on paper</b> and add a photo before the time is up.</li>
            <li>You get AI feedback in about a minute. It can make mistakes.</li>
          </ul>
          <p className={E.small}>{MOCK_FORMAT_NOTE}</p>
          <div className="flex flex-wrap gap-2"><button type="button" className={kb()} onClick={() => setView("choose")}>Start the 30 minutes</button><button type="button" className={P.ghost} onClick={onClose}>Not now</button></div>
        </div>
      </div>
    );
  } else if (view === "choose") {
    body = (
      <div className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-1 flex-col gap-4"}>
        {head("Choose one prompt", timer)}
        <p className="m-0 text-[16px]">Read both. Pick the one you have the most to say about, not the one that sounds most impressive.</p>
        <div className={compact ? "grid grid-cols-1 gap-3 @min-[600px]:grid-cols-2" : "grid grid-cols-2 gap-4"} role="radiogroup" aria-label="Choose a prompt">
          {prompts.map((p, i) => (
            <button key={p.key} type="button" role="radio" aria-checked={pick === i} onClick={() => setPick(i)}
              className={cx("flex cursor-pointer flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] px-5 py-4 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]", pick === i ? "border-[#e07a5f] bg-[#fff4ef]" : "border-ns-dark bg-white hover:bg-[#fff8f4]")}>
              <b className={`${TITLE_FONT} text-[20px]`}>Prompt {i + 1}</b>
              <span className="text-[16px] leading-[1.5] text-[#2c4a48]">{p.text}</span>
            </button>
          ))}
        </div>
        <button type="button" className={kb("", false, "self-start")} disabled={pick < 0} onClick={() => setView("write")}>Write on this prompt ›</button>
      </div>
    );
  } else if (view === "write") {
    body = (
      <div className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-1 flex-col gap-3"}>
        {head("Write it", compact ? undefined : timer)}
        <div className={`${E.taskBox} py-2 text-[15px]`}><b className="mr-1.5 text-[#8f3b23]">Prompt {pick + 1}.</b>{prompt.text}</div>
        <div className={compact ? "sticky top-0 z-[2] -mx-3 flex items-end gap-3 border-b-2 border-[#efe4cc] bg-[#fffaf0] px-3 py-2" : "flex items-end gap-3"}>
          <div className="flex flex-col">
            <b className={`${TITLE_FONT} text-[26px] leading-none`} aria-live="polite">{words} <span className="text-[16px]">words</span></b>
            <span className={cx("text-[14px] font-extrabold", LEN_COLOUR[len.state])}>{len.note}</span>
          </div>
          <LengthBar words={words} target={target} />
          {compact && timer}
        </div>
        <textarea aria-label="Your essay" value={text} onChange={(e) => setText(e.target.value)} placeholder="Start with your opening. Leave a blank line between paragraphs."
          className={(compact ? "h-[420px]" : "min-h-0 flex-1") + " resize-none rounded-[16px] border-2 border-[#e8dcc3] bg-[#fffdf8] bg-[linear-gradient(transparent_31px,#dbe7ef_31px)] bg-[length:100%_32px] bg-local px-5 py-[6px] text-[17px] font-semibold leading-[32px] text-[#1d3a39] placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"} />
        <div className={compact ? "flex flex-wrap items-center gap-2" : "flex items-center gap-2.5"}>
          <PhotoPicker photo={photo} onPick={(f) => { if (f && f.type.startsWith("image/")) setPhoto({ url: URL.createObjectURL(f), name: f.name }); }} onClear={() => setPhoto(null)} />
          <button type="button" className={kb("g", true)} onClick={() => setView("choose")}>Change prompt</button>
          <span className="flex-1" />
          <button type="button" className={kb("", true)} disabled={!canSubmit(words, !!photo)} onClick={() => (words < target.min && !photo ? setView("confirm") : handIn())}>Hand it in</button>
        </div>
      </div>
    );
  } else if (view === "confirm") {
    const mins = Math.max(1, Math.floor(left / 60));
    body = (
      <div className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-1 flex-col gap-3"}>
        {head("Hand in now?", timer)}
        <div className={`${CARD} ${compact ? "w-full" : "w-[640px] self-center"} gap-3`} role="alertdialog" aria-label="Hand in now?">
          <p className="m-0 text-[18px] font-extrabold">You have {mins} minute{mins === 1 ? "" : "s"} left and {words} words.</p>
          <p className="m-0 text-[16px] leading-snug text-[#2c4a48]">The aim is about {target.about} words ({target.min} to {target.max}). You could add another detail, or read it through once more. Hand in now?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={kb("", true)} autoFocus onClick={() => setView("write")}>Keep writing</button>
            <button type="button" className={kb("g", true)} onClick={() => handIn()}>Hand it in now</button>
          </div>
        </div>
      </div>
    );
  } else if (view === "waiting") {
    body = (
      <div className={compact ? "flex justify-center" : "flex min-h-0 flex-1 items-center justify-center"}>
        <div className={`${CARD} ${compact ? "w-full px-4 py-5" : "w-[640px] px-8 py-7"} items-center gap-3 text-center`}>
          {!focus && <HornbillPortrait stage={stage} size={110} mood="happy" />}
          <h1 className={`m-0 li-display text-[32px]`}>{timeUp ? "Time's up. Handed in!" : "Handed in!"}</h1>
          <p className="m-0 text-[20px] font-extrabold">Your AI feedback is being prepared.</p>
          <p className="m-0 max-w-[50ch] text-[15px] leading-snug text-[#2c4a48]">It&apos;s a full mock, so you&apos;ll get comments and a level range for each of the five criteria. It usually takes about a minute. You can leave this page; we&apos;ll tell you on the harbour board.</p>
          <span className={E.small}>Prompt {pick < 0 ? "not chosen" : pick + 1} · {words} words{photo ? " · photo added" : ""} · {clock(ESSAY_MINUTES * 60 - Math.max(0, left))} used</span>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button type="button" className={kb("s", true)} onClick={() => setView("feedback")}>Show sample feedback (demo)</button>
            <button type="button" className={kb("g", true)} onClick={onClose}>Done</button>
          </div>
          <span className="text-[12px] text-[#8a928e]">Demo: the feedback is on a sample essay, not on yours.</span>
        </div>
      </div>
    );
  } else {
    return <EssayFlow code={FEEDBACK_STOP} start="final" stage={stage} track={level} onClose={onClose} />;
  }

  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label="Essay mock" data-li-learn={compact || undefined} data-ui="study">
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3 pb-6" : "absolute inset-0 box-border flex flex-col gap-3 px-8 pt-5 pb-5"}>{body}</div>
    </div>
  );
}
