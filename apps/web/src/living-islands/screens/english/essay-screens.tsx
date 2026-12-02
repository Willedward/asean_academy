"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { useFocusLook } from "../../lib/look";
import { englishModule, MODULE_NICKNAME } from "../../lib/english-course";
import { cx, kb, useCompact } from "../learn-ui";
import { CHECKLISTS, CRITERIA, IDEA_STARTERS, promptsFor, PROMPTS, SAMPLE_MODEL, SAMPLE_STUDENT, type EssayPrompt, type MarkedEssay, type SampleEssay } from "./essay-content";
import {
  BAND_MAX, BAND_NAME, canSubmit, EMPTY_OUTLINE, essayTarget, groupByCriterion, lengthCheck, markTotal, outlineGaps, segmentParagraph, SEC3_ENTRY_TARGET, startView,
  wordCount, type EssayComment, type EssayTrack, type LengthState, type LengthTarget, type Outline, type StartPoint, type SubmitKind,
} from "./essay-rules";
import { essayLabel, essayStore, MARKING_BACK, useEssays } from "./essay-store";
import { E, EC, TITLE_FONT } from "./english-ui";
import { GAME_BACK } from "../../components/game-ui";
import { CheckIcon, GlyphIcon, PencilIcon } from "../../components/icons";

/* ------------------------------------------------------------------------------------------------
 * Essay practice for the composition stops (E6 to E9). Approved by Alvaro, 3 Nov 2026.
 *   start      "Where are you starting from?" No idea yet -> helper, I have a plan -> outline,
 *              I've started -> editor, I've finished -> hand in. Also picks one of two prompts, and links the model essay.
 *   helper     the prompt in parts, idea starters, a planning box and "What a good answer mentions" (sample list)
 *   outline    main point, opening, two body paragraphs, ending (keywords)
 *   editor     typed essay with a live word count, the prompt and plan beside it, photo of a handwritten essay
 *   submit     paste or photo, then draft (comments only) or final (marked)
 *   waiting    "An alumnus will mark this in about 3 days", with a demo button for sample feedback
 *   feedback   the essay on lined paper with highlights; comments grouped by criterion; final adds marks and a total
 *   model      a model essay in the same view, comments only
 * Photos stay in the browser (an object URL for the preview); nothing is sent anywhere. AI scores are not shown in Beta.
 * start prop: "start" | "draft" | "final" | "model" (the last three are demo shortcuts).
 * track: the student's entry track, for the length (essay-rules.ts essayTarget, B5 a): Sec 1 entry about 200 words,
 * Sec 3 entry 250 to 350. Handing in adds the essay to essay-store.ts ("waiting for marking" on the Harbour board and
 * the start screen) and calls onHandIn.
 * ---------------------------------------------------------------------------------------------- */

export type EssayStart = "start" | "draft" | "final" | "model";
type View = "start" | "helper" | "outline" | "editor" | "submit" | "waiting" | "feedback" | "model";

export interface EssayFlowProps {
  code: string;
  start?: EssayStart;
  stage: Stage;
  /** Entry track for the length; Sec 1 entry when left out (the sample student, Dimas). */
  track?: EssayTrack;
  onClose: () => void;
  /** After "Hand in" (draft or final). */
  onHandIn?: (e: { code: string; kind: SubmitKind; words: number }) => void;
}

const AI_NOTE = "AI estimates will come later and will show as a range, never an exact grade.";
const CARD = "flex flex-col gap-2 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3.5";
const SOFT = "rounded-[16px] border-2 border-[#efe4cc] bg-white px-4 py-3";
const FIELD = "w-full resize-none rounded-[12px] border-2 border-[#e8dcc3] bg-white px-3 py-2 text-[15px] font-bold leading-[1.45] text-[#0f3d40] placeholder:font-semibold placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink";
const SAMPLE_TAG = "rounded-full bg-[#eee7d7] px-2.5 py-[3px] text-[12px] font-black uppercase tracking-[.05em] text-[#5f5a4d]";

const STARTS: { key: StartPoint; title: string; sub: string; icon: string }[] = [
  { key: "none", title: "No idea yet", sub: "Read the prompt in parts and get ideas", icon: "?" },
  { key: "plan", title: "I have a plan", sub: "Put it into an outline, then write", icon: "≡" },
  { key: "started", title: "I've started", sub: "Keep writing, with a live word count", icon: "✎" },
  { key: "finished", title: "I've finished", sub: "Paste it or add a photo, then hand it in", icon: "✓" },
];

export const LEN_COLOUR: Record<LengthState, string> = { empty: "text-[#4e6667]", short: "text-[#8f3b23]", nearly: "text-[#7a5208]", ok: "text-[#0e6b47]", long: "text-[#8f3b23]" };

export function EssayFlow({ code, start = "start", stage, track = "sec1", onClose, onHandIn }: EssayFlowProps) {
  /* phase 19: phone and tablet: one scrolling column (up to 760 px); the editor fills the width with the word count
   * stuck to the top while you write, and the planning box under it */
  const compact = useCompact();
  const focus = useFocusLook(); /* phase 35: study layer; no hornbill in Focus */
  const C = (desk: string, comp: string) => (compact ? comp : desk);
  const prompts = promptsFor(code);
  const [view, setView] = useState<View>(start === "draft" || start === "final" ? "feedback" : start === "model" ? "model" : "start");
  const [promptIdx, setPromptIdx] = useState(0);
  const [notes, setNotes] = useState("");
  const [outline, setOutline] = useState<Outline>(EMPTY_OUTLINE);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ url: string; name: string } | null>(null);
  const [kind, setKind] = useState<SubmitKind>(start === "final" ? "final" : "draft");
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const prompt = prompts[promptIdx] ?? prompts[0]!;
  const m = englishModule(code);
  const target = essayTarget(track);
  const waiting = useEssays(code);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const back = (to: View) => <button type="button" className={GAME_BACK} onClick={() => setView(to)}>‹ Back</button>;
  const head = (title: string, left: ReactNode, pills?: ReactNode) => (
    <div className="flex flex-col gap-1">
      <div className={C("flex items-center gap-3", "flex flex-wrap items-center gap-2")}>
        {left}
        {/* QA T4-29: the close button already says the stop ("‹ E6"), so the stop pill only shows beside "‹ Back" */}
        {left !== close && <span className={E.pill()}>{code}</span>}
        <span className={E.pill(false)}>Essay practice</span>
        {pills}
      </div>
      <h1 className={`m-0 li-display ${C("text-[30px]", "text-[24px]")} leading-tight`}>{title}</h1>
    </div>
  );
  const close = <button type="button" className={GAME_BACK} onClick={onClose}>‹ Back to {code}</button>;
  const checklist = (
    <Checklist promptKey={prompt.key} ticks={ticks} onTick={(i) => setTicks((t) => ({ ...t, [`${prompt.key}:${i}`]: !t[`${prompt.key}:${i}`] }))} />
  );
  const choosePhoto = (f: File | undefined) => {
    if (!f || !f.type.startsWith("image/")) return;
    setPhoto({ url: URL.createObjectURL(f), name: f.name });
  };
  const handIn = (k: SubmitKind) => {
    const words = wordCount(text);
    setKind(k); setView("waiting");
    essayStore.add({ code, from: "practice", kind: k, prompt: prompt.name, words, photo: !!photo });
    onHandIn?.({ code, kind: k, words });
  };

  let body: ReactNode;
  if (view === "start") {
    body = (
      <div className={C("grid min-h-0 flex-1 grid-cols-[1fr_340px] gap-6", "flex flex-col gap-4")}>
        <div className={C("flex min-h-0 flex-col gap-3 overflow-y-auto pr-1", "flex flex-col gap-3")}>
          {head("Where are you starting from?", close, m ? <span className="text-[14px] font-extrabold italic text-[#8f3b23]">“{MODULE_NICKNAME[code]}”</span> : null)}
          <div className={C("grid grid-cols-2 gap-3", "grid grid-cols-1 gap-2.5 @min-[560px]:grid-cols-2")} role="group" aria-label="Where are you starting from?">
            {STARTS.map((s) => (
              <button key={s.key} type="button" onClick={() => setView(startView(s.key))}
                className="group flex cursor-pointer items-center gap-3 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-white px-4 py-3 text-left hover:bg-[#fff4ef] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] active:translate-y-[2px]">
                <span aria-hidden className="flex h-11 w-11 flex-none items-center justify-center rounded-full border-2 border-ns-dark bg-[#fde4dc] text-[20px] font-black text-[#8f3b23] group-hover:bg-[#b5462d] group-hover:text-white"><GlyphIcon g={s.icon} /></span>
                <span className="flex flex-col">
                  <b className={`${TITLE_FONT} text-[20px] leading-tight`}>{s.title}</b>
                  <span className="text-[14px] leading-snug text-[#4e6667]">{s.sub}</span>
                </span>
              </button>
            ))}
          </div>
          <div className={C("flex items-baseline gap-2 pt-1", "flex flex-wrap items-baseline gap-x-2 pt-1")}>
            <h2 className={`m-0 ${TITLE_FONT} text-[20px]`}>Your prompt</h2>
            <span className={E.small}>In the test you choose one of two. Pick one here too.</span>
          </div>
          <div className={C("grid grid-cols-2 gap-3", "grid grid-cols-1 gap-2.5 @min-[560px]:grid-cols-2")} role="radiogroup" aria-label="Choose a prompt">
            {prompts.map((p, i) => (
              <button key={p.key} type="button" role="radio" aria-checked={i === promptIdx} onClick={() => setPromptIdx(i)}
                className={cx("flex cursor-pointer flex-col gap-1 rounded-[16px] border-2 border-b-4 px-4 py-3 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40] transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0", i === promptIdx ? "border-[#e07a5f] bg-[#fff4ef]" : "border-[#e8dcc3] bg-white hover:border-[#e07a5f]")}>
                <span className="flex items-center gap-2">
                  <span aria-hidden className={cx("h-4 w-4 flex-none rounded-full border-2", i === promptIdx ? "border-[#e07a5f] bg-[#e07a5f] shadow-[inset_0_0_0_2px_#fff]" : "border-[#cfc3a6] bg-white")} />
                  <b className="text-[15px]">{p.name}</b>
                </span>
                <span className="text-[14px] leading-[1.45] text-[#2c4a48]">{p.text}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <div className={`${CARD} items-center text-center`}>
            {!focus && <HornbillPortrait stage={stage} size={76} />}
            <b className={`${TITLE_FONT} text-[20px]`}>One essay, about {target.about} words</b>
            <span className={E.small}>In the test you get 30 minutes, on paper. Practise here at your own pace first.</span>
          </div>
          {waiting.length ? (
            <div className={`${CARD} border-dashed`} role="status">
              <b className={`${TITLE_FONT} text-[18px]`}>Waiting for marking</b>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px] leading-snug text-[#2c4a48]">
                {waiting.map((e) => <li key={e.id}><b>{essayLabel(e)}</b> · with an alumnus, {MARKING_BACK}</li>)}
              </ul>
            </div>
          ) : null}
          <div className={CARD}>
            <b className={`${TITLE_FONT} text-[18px]`}>See a model essay</b>
            <span className={E.small}>A sample essay with notes on what makes it work, criterion by criterion.</span>
            <button type="button" className={kb("s", true, "self-start")} onClick={() => setView("model")}>See a model essay</button>
          </div>
          <div className={CARD}>
            <b className={`${TITLE_FONT} text-[18px]`}>How marking works</b>
            <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">
              <li><b>Draft:</b> comments to help you improve. No mark.</li>
              <li><b>Final:</b> comments and a mark for each of the five criteria.</li>
              <li>An alumnus marks it, in about 3 days.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  } else if (view === "helper") {
    body = (
      <div className={C("grid min-h-0 flex-1 grid-cols-[1fr_380px] gap-6", "flex flex-col gap-4")}>
        <div className={C("flex min-h-0 flex-col gap-3 overflow-y-auto pr-1", "flex flex-col gap-3")}>
          {head("Let's get some ideas", back("start"))}
          <div className={E.taskBox}><b className="mr-1.5 text-[#8f3b23]">Prompt.</b>{prompt.text}</div>
          <div className={SOFT}>
            <b className={`${TITLE_FONT} text-[18px]`}>Your task in parts</b>
            <dl className="m-0 mt-1.5 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-[15px] leading-snug">
              {prompt.parts.map((p) => [
                <dt key={`${p.label}-t`} className="font-black text-[#8f3b23]">{p.label}</dt>,
                <dd key={`${p.label}-d`} className="m-0 text-[#2c4a48]">{p.text}</dd>,
              ])}
            </dl>
          </div>
          <div className={SOFT}>
            <b className={`${TITLE_FONT} text-[18px]`}>Get ideas</b>
            <ol className="m-0 mt-1.5 flex flex-col gap-1 pl-5 text-[15px] leading-snug text-[#2c4a48]">
              {IDEA_STARTERS.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <p className={`${E.small} mt-1.5`}>Pick the idea you can say the most about, not the most impressive one.</p>
          </div>
        </div>
        <div className={C("flex min-h-0 flex-col gap-3 overflow-y-auto pr-1", "flex flex-col gap-3")}>
          <PlanBox value={notes} onChange={setNotes} rows={5} />
          {checklist}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={kb("", true)} onClick={() => setView("outline")}>Make my outline ›</button>
            <button type="button" className={kb("g", true)} onClick={() => setView("editor")}>Skip to writing</button>
          </div>
        </div>
      </div>
    );
  } else if (view === "outline") {
    const gaps = outlineGaps(outline);
    const field = (k: keyof Outline, label: string, hint: string, rows = 2) => (
      <label className="flex flex-col gap-1">
        <span className="text-[14px] font-black">{label} <span className="font-bold text-[#4e6667]">{hint}</span></span>
        {rows === 1
          ? <input className={FIELD} value={outline[k]} placeholder="One sentence" onChange={(e) => setOutline({ ...outline, [k]: e.target.value })} />
          : <textarea className={FIELD} rows={rows} value={outline[k]} placeholder="Keywords, not sentences" onChange={(e) => setOutline({ ...outline, [k]: e.target.value })} />}
      </label>
    );
    body = (
      <div className={C("grid min-h-0 flex-1 grid-cols-[1fr_380px] gap-6", "flex flex-col gap-4")}>
        <div className={C("flex min-h-0 flex-col gap-2.5 overflow-y-auto pr-1", "flex flex-col gap-2.5")}>
          {head("Your outline", back("start"))}
          <div className={`${E.taskBox} py-2 text-[15px]`}><b className="mr-1.5 text-[#8f3b23]">Prompt.</b>{prompt.text}</div>
          {field("focus", "My main point", "What every paragraph helps to show", 1)}
          <div className={C("grid grid-cols-2 gap-3", "grid grid-cols-1 gap-2.5 @min-[560px]:grid-cols-2")}>
            {field("opening", "Opening", "Where and what you learned")}
            {field("ending", "Ending", "What you learned, or would do next")}
            {field("body1", "Body paragraph 1", "One job, one or two details")}
            {field("body2", "Body paragraph 2", "A different job, more details")}
          </div>
          {notes.trim() ? <p className={`${E.small} whitespace-pre-line rounded-[12px] bg-[#f8f4ea] px-3 py-2`}><b>Your notes:</b> {notes}</p> : null}
        </div>
        <div className={C("flex min-h-0 flex-col gap-3 overflow-y-auto pr-1", "flex flex-col gap-3")}>
          {checklist}
          <div className={CARD}>
            <b className={`${TITLE_FONT} text-[18px]`}>Ready to write?</b>
            <span className={E.small}>{gaps.length ? "Add your main point and both body paragraphs first, or start anyway." : "Your plan has a main point and two body paragraphs. Off you go."}</span>
            <button type="button" className={kb(gaps.length ? "g" : "", true, "self-start")} onClick={() => { setNotes(outlineToNotes(outline, notes)); setView("editor"); }}>Start writing ›</button>
          </div>
        </div>
      </div>
    );
  } else if (view === "editor") {
    const words = wordCount(text), len = lengthCheck(words, target);
    const intro = <>
          {head("Write it", back("start"))}
          <div className={`${E.taskBox} py-2 text-[15px]`}><b className="mr-1.5 text-[#8f3b23]">Prompt.</b>{prompt.text}</div>
    </>;
    const plan = <>
          <PlanBox value={notes} onChange={setNotes} rows={6} compact />
          <p className={E.small}>Send a draft for comments, or hand in your final for a mark.</p>
          <details className="rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2">
            <summary className={cx("cursor-pointer text-[14px] font-black", compact && "flex min-h-[40px] items-center")}>What a good answer mentions</summary>
            <div className="mt-2">{checklist}</div>
          </details>
    </>;
    const editor = (
        <div className={C("flex min-h-0 flex-col gap-2.5 pt-1", "flex flex-col gap-2.5")}>
          <div className={C("flex items-end gap-3", "sticky top-0 z-[2] -mx-3 flex items-end gap-3 border-b-2 border-[#efe4cc] bg-[#fffaf0] px-3 py-2")}>
            <div className="flex flex-col">
              <b className={`${TITLE_FONT} text-[26px] leading-none`} aria-live="polite">{words} <span className="text-[16px]">words</span></b>
              <span className={cx("text-[14px] font-extrabold", LEN_COLOUR[len.state])}>{len.note}</span>
            </div>
            <LengthBar words={words} target={target} />
          </div>
          <textarea aria-label="Your essay" value={text} onChange={(e) => setText(e.target.value)} placeholder="Start with your opening. Leave a blank line between paragraphs."
            className={cx(C("min-h-0 flex-1", "h-[420px]"), "resize-none rounded-[16px] border-2 border-[#e8dcc3] bg-[#fffdf8] bg-[linear-gradient(transparent_31px,#dbe7ef_31px)] bg-[length:100%_32px] bg-local px-5 py-[6px] text-[17px] font-semibold leading-[32px] text-[#1d3a39] placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink")} />
          <div className={C("flex items-center gap-2.5", "flex flex-wrap items-center gap-2")}>
            <PhotoPicker photo={photo} onPick={choosePhoto} onClear={() => setPhoto(null)} />
            <span className="flex-1" />
            <button type="button" className={kb("g", true)} disabled={!canSubmit(words, !!photo)} onClick={() => handIn("draft")}>Send as a draft</button>
            <button type="button" className={kb("", true)} disabled={!canSubmit(words, !!photo)} onClick={() => handIn("final")}>Hand in as final</button>
          </div>
        </div>
    );
    body = compact ? <div className="flex flex-col gap-3">{intro}{editor}{plan}</div> : (
      <div className="grid min-h-0 flex-1 grid-cols-[330px_1fr] gap-5">
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
          {intro}
          {plan}
        </div>
        {editor}
      </div>
    );
  } else if (view === "submit") {
    const words = wordCount(text);
    body = (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        {head("Hand in your essay", back("start"))}
        <div className={`${E.taskBox} py-2 text-[15px]`}><b className="mr-1.5 text-[#8f3b23]">Prompt.</b>{prompt.text}</div>
        <div className={C("grid min-h-0 flex-1 grid-cols-[1fr_360px] gap-5", "flex flex-col gap-4")}>
          <label className="flex min-h-0 flex-col gap-1.5">
            <span className="flex items-baseline gap-2"><b className={`${TITLE_FONT} text-[18px]`}>Paste your typed essay</b><span className={E.small}>{words} words · {lengthCheck(words, target).note}</span></span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste or type it here."
              className={C("min-h-0 flex-1", "h-[300px]") + " resize-none rounded-[16px] border-2 border-[#e8dcc3] bg-[#fffdf8] px-4 py-3 text-[16px] font-semibold leading-[1.6] text-[#1d3a39] placeholder:text-[#a59d8a] focus-visible:border-[#e07a5f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"} />
          </label>
          <div className="flex min-h-0 flex-col gap-3">
            <div className={CARD}>
              <b className={`${TITLE_FONT} text-[18px]`}>Or a photo of your handwritten essay</b>
              <span className={E.small}>The real test is on paper, so writing by hand is great practice. Your photo stays on this device in the demo.</span>
              <PhotoPicker photo={photo} onPick={choosePhoto} onClear={() => setPhoto(null)} big />
            </div>
            <div className={CARD}>
              <b className={`${TITLE_FONT} text-[18px]`}>Is this a draft or your final?</b>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Draft or final">
                {(["draft", "final"] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                    className={cx("flex cursor-pointer flex-col rounded-[16px] border-2 border-b-4 px-3 py-2 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0", kind === k ? "border-[#e07a5f] bg-[#fff4ef]" : "border-[#e8dcc3] bg-white")}>
                    <b className="text-[15px]">{k === "draft" ? "Draft" : "Final"}</b>
                    <span className="text-[13px] leading-snug text-[#4e6667]">{k === "draft" ? "Comments only" : "Comments and a mark"}</span>
                  </button>
                ))}
              </div>
              <button type="button" className={kb("", true, "self-start")} disabled={!canSubmit(words, !!photo)} onClick={() => handIn(kind)}>Hand it in</button>
            </div>
          </div>
        </div>
      </div>
    );
  } else if (view === "waiting") {
    const words = wordCount(text);
    body = (
      <div className={C("flex min-h-0 flex-1 items-center justify-center", "flex justify-center pt-2")}>
        <div className={`${CARD} ${C("w-[620px] px-8 py-7", "w-full max-w-[620px] px-4 py-5")} items-center gap-3 text-center`}>
          {!focus && <HornbillPortrait stage={stage} size={110} mood="happy" />}
          <h1 className={`m-0 li-display text-[32px]`}>Handed in!</h1>
          <p className="m-0 text-[20px] font-extrabold">An alumnus will mark this in about 3 days.</p>
          <p className="m-0 max-w-[48ch] text-[15px] leading-snug text-[#2c4a48]">
            {kind === "draft" ? "It's a draft, so you'll get comments to help you improve it. No mark yet." : "It's your final, so you'll get comments and a mark for each of the five criteria."}
            {" "}We&apos;ll tell you on the harbour board when it&apos;s back.
          </p>
          <span className={E.small}>{prompt.name} · {words ? `${words} words typed` : "no typed text"}{photo ? " · photo added" : ""}</span>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <button type="button" className={kb("s", true)} onClick={() => setView("feedback")}>Show sample feedback (demo)</button>
            <button type="button" className={kb("g", true)} onClick={onClose}>Back to {code}</button>
          </div>
          <span className="text-[12px] text-[#8a928e]">Demo: the feedback is on a sample essay, not on yours.</span>
        </div>
      </div>
    );
  } else if (view === "feedback") {
    body = <FeedbackView essay={SAMPLE_STUDENT} kind={kind} head={(t) => head(t, close, <span className={E.pill(false)}>{kind === "final" ? "Final: marked" : "Draft: comments"}</span>)}
      onRevise={() => { if (!text.trim()) setText(SAMPLE_STUDENT.paragraphs.join("\n\n")); setPromptIdx(Math.max(0, prompts.findIndex((p) => p.key === SAMPLE_STUDENT.promptKey))); setView("editor"); }} />;
  } else {
    body = <FeedbackView essay={SAMPLE_MODEL} kind="model" head={(t) => head(t, start === "model" ? close : back("start"), <span className={E.pill(false)}>Model essay</span>)}
      onRevise={() => setView("start")} />;
  }

  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label={`${code} essay practice`} data-li-learn={compact || undefined} data-ui="study">
      <div className={C("absolute inset-0 box-border flex flex-col gap-3 px-8 pt-5 pb-5", "mx-auto box-border flex w-full max-w-[760px] flex-col gap-3 px-3 pt-3 pb-6")}>{body}</div>
    </div>
  );
}

function outlineToNotes(o: Outline, notes: string): string {
  const lines = [o.focus && `Main point: ${o.focus}`, o.opening && `Opening: ${o.opening}`, o.body1 && `Body 1: ${o.body1}`, o.body2 && `Body 2: ${o.body2}`, o.ending && `Ending: ${o.ending}`].filter(Boolean);
  return lines.length ? lines.join("\n") : notes;
}

function PlanBox({ value, onChange, rows, compact }: { value: string; onChange: (v: string) => void; rows: number; compact?: boolean }) {
  return (
    <label className={cx(SOFT, "flex flex-col gap-1.5", compact && "px-3 py-2.5")}>
      <span className="flex items-baseline gap-2"><b className={`${TITLE_FONT} text-[17px]`}>Planning box</b><span className={E.small}>Keywords only</span></span>
      <textarea className={FIELD} rows={rows} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={"Main point: ...\nBody 1: ...\nBody 2: ...\nEnding: ..."} />
    </label>
  );
}

function Checklist({ promptKey, ticks, onTick }: { promptKey: string; ticks: Record<string, boolean>; onTick: (i: number) => void }) {
  const items = CHECKLISTS[promptKey] ?? [];
  const n = items.filter((_, i) => ticks[`${promptKey}:${i}`]).length;
  return (
    <div className={SOFT}>
      <div className="flex flex-wrap items-center gap-2">
        <b className={`${TITLE_FONT} text-[17px]`}>What a good answer mentions</b>
        <span className={SAMPLE_TAG} title="William will write the real lists (W82)">Sample, to be written by William</span>
      </div>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
        {items.map((it, i) => {
          const on = !!ticks[`${promptKey}:${i}`];
          return (
            <li key={it}>
              <label className="flex cursor-pointer items-start gap-2 rounded-[10px] px-1 py-0.5 text-[14px] leading-snug hover:bg-[#f8f4ea]">
                <input type="checkbox" checked={on} onChange={() => onTick(i)} className="mt-[3px] h-4 w-4 flex-none accent-[#e07a5f]" />
                <span className={on ? "text-[#4e6667] line-through decoration-[#e07a5f] decoration-2" : "text-[#2c4a48]"}>{it}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className={`${E.small} mt-1`}>{n} of {items.length} in your plan. Tick them as you go.</p>
    </div>
  );
}

/** Exported for the essay checkpoint (screens/mocks). The green band is the target (essayTarget of the track). */
export function LengthBar({ words, target = SEC3_ENTRY_TARGET }: { words: number; target?: LengthTarget }) {
  /* 0 to 400 words (or a bit past the target's top) */
  const top = Math.max(400, Math.round(target.max * 1.15)), pct = Math.min(100, (words / top) * 100);
  return (
    <div className="relative mb-1.5 h-3.5 flex-1 overflow-hidden rounded-full border-2 border-ns-dark bg-[#f3ead6]" role="meter" aria-valuemin={0} aria-valuemax={top} aria-valuenow={words} aria-label={`Words, aim for ${target.min} to ${target.max}`}>
      <div className="absolute inset-y-0 bg-[#c9ecd9]" style={{ left: `${(target.min / top) * 100}%`, width: `${((target.max - target.min) / top) * 100}%` }} />
      <div className="absolute inset-y-0 left-0 rounded-full bg-[#e07a5f] transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function PhotoPicker({ photo, onPick, onClear, big }: { photo: { url: string; name: string } | null; onPick: (f: File | undefined) => void; onClear: () => void; big?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={cx("flex items-center gap-2.5", big && "flex-col items-start")}>
      <input ref={ref} type="file" accept="image/*" className="sr-only" aria-label="Photo of handwritten essay" onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ""; }} />
      {photo ? (
        <span className={cx("flex items-center gap-2 rounded-[12px] border-2 border-[#e8dcc3] bg-white p-1.5 pr-2", big && "w-full")}>
          <img src={photo.url} alt="Your handwritten essay" className={cx("rounded-[8px] border border-[#e8dcc3] object-cover", big ? "h-[120px] w-[96px]" : "h-10 w-10")} />
          <span className="flex min-w-0 flex-col">
            <span className="max-w-[180px] truncate text-[13px] font-extrabold">{photo.name}</span>
            <span className="flex gap-2 text-[13px]">
              <button type="button" className="cursor-pointer font-black text-[#1b7f88] underline" onClick={() => ref.current?.click()}>Change</button>
              <button type="button" className="cursor-pointer font-black text-[#8f3b23] underline" onClick={onClear}>Remove</button>
            </span>
          </span>
        </span>
      ) : (
        <button type="button" className={kb("g", true)} onClick={() => ref.current?.click()}>Photo of handwritten essay</button>
      )}
    </div>
  );
}

/* ---------- returned feedback and the model essay: lined paper + comments by criterion ---------- */

function FeedbackView({ essay, kind, head, onRevise }: { essay: SampleEssay | MarkedEssay; kind: SubmitKind | "model"; head: (title: string) => ReactNode; onRevise: () => void }) {
  const [active, setActive] = useState<string | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => groupByCriterion(essay.comments, essay.paragraphs), [essay]);
  const marked = "marks" in essay ? essay : null;
  const total = kind === "final" && marked ? markTotal(marked.marks) : null;
  const prompt: EssayPrompt | undefined = PROMPTS[essay.promptKey];
  const byId = useMemo(() => new Map(essay.comments.map((c) => [c.id, c])), [essay]);
  const compact = useCompact();

  const pick = (id: string, from: "paper" | "panel") => {
    setActive(id);
    const target = from === "panel" ? paper.current?.querySelector(`[data-c="${id}"]`) : panel.current?.querySelector(`[data-cc="${id}"]`);
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <div className={compact ? "flex flex-col gap-4" : "grid min-h-0 flex-1 grid-cols-[1fr_440px] gap-5"}>
      <div className={compact ? "flex flex-col gap-2.5" : "flex min-h-0 flex-col gap-2.5"}>
        {head(kind === "model" ? "A model essay" : kind === "final" ? "Your mark is back" : "Comments on your draft")}
        <div ref={paper} className={cx(!compact && "min-h-0 flex-1 overflow-y-auto overscroll-contain", "relative rounded-[16px]")+"  border-2 border-[#e8dcc3] bg-[#fffdf8] shadow-[0_8px_18px_-14px_rgba(0,0,0,.35)]"}>
          <div className={cx("relative min-h-full bg-[linear-gradient(transparent_33px,#d6e4ee_33px)] bg-[length:100%_34px] bg-local py-[34px] before:absolute before:inset-y-0 before:w-[2px] before:bg-[#f0b7a8] before:content-['']", compact ? "pr-3 pl-10 before:left-[28px]" : "pr-8 pl-[76px] before:left-[56px]")}>
            <h2 className={`m-0 ${TITLE_FONT} text-[22px] leading-[34px]`}>{essay.title}</h2>
            {essay.paragraphs.map((p, i) => (
              <p key={i} className="m-0 mb-[34px] text-[17px] font-semibold leading-[34px] text-[#1d3a39] last:mb-0">
                {segmentParagraph(p, essay.comments).map((s, j) => {
                  const c = s.commentId ? byId.get(s.commentId) : undefined;
                  if (!c) return <span key={j}>{s.text}</span>;
                  const col = CRITERIA[c.criterion].colour, on = active === c.id;
                  return (
                    <mark key={j} data-c={c.id} role="button" tabIndex={0} aria-label={`${CRITERIA[c.criterion].label} comment: ${c.note}`}
                      onClick={() => pick(c.id, "paper")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(c.id, "paper"); } }}
                      className={cx("cursor-pointer rounded-[4px] px-[1px] text-inherit [box-decoration-break:clone] transition-[background,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-[#0f3d40]", c.kind === "fix" ? "underline decoration-wavy decoration-[1.5px] underline-offset-[5px]" : "", compact && "bg-clip-content py-[12px]")}
                      style={{ backgroundColor: on ? col.strong : col.bg, textDecorationColor: c.kind === "fix" ? col.ink : undefined, boxShadow: on ? `0 0 0 2px ${col.ink}` : undefined }}>
                      {s.text}
                    </mark>
                  );
                })}
              </p>
            ))}
          </div>
        </div>
        <span className="text-[13px] text-[#4e6667]">{kind === "model" ? "Sample model essay, written for this demo." : "Sample essay and comments, written for this demo."} Tap a highlight or a comment to match them up.</span>
      </div>

      <div ref={panel} className={compact ? "flex flex-col gap-3" : "flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1 pt-1"}>
        {prompt && kind === "model" ? <div className={`${E.taskBox} py-2 text-[14px] leading-[1.45]`}><b className="mr-1.5 text-[#8f3b23]">Prompt.</b>{prompt.text}</div> : null}
        {total && marked ? (
          <div className={CARD}>
            <div className="flex items-center gap-4">
              <span className="flex h-[74px] w-[74px] flex-none flex-col items-center justify-center rounded-full border-[3px] border-ns-dark bg-[#b5462d] text-white">
                <b className={`${TITLE_FONT} text-[28px] leading-none`}>{total.total}</b><span className="text-[12px] font-black">of {total.max}</span>
              </span>
              <span className="flex flex-col gap-0.5">
                <b className={`${TITLE_FONT} text-[20px]`}>Marked by an alumnus tutor</b>
                <span className={E.small}>Five criteria, 4 marks each. Practice guidance from our draft rubric, not an official ASEAN score.</span>
              </span>
            </div>
            <ul className="m-0 grid list-none grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 p-0 text-[14px]">
              {groups.map((g) => [
                <li key={`${g.criterion}-n`} className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-full border-2 border-ns-dark" style={{ background: CRITERIA[g.criterion].colour.strong }} />{CRITERIA[g.criterion].label}</li>,
                <li key={`${g.criterion}-b`} className="text-right font-black">{marked.marks[g.criterion]} of {BAND_MAX}</li>,
              ])}
            </ul>
          </div>
        ) : kind !== "model" ? (
          <div className={`${CARD} gap-1`}>
            <b className={`${TITLE_FONT} text-[20px]`}>Draft comments, no mark</b>
            <span className={E.small}>Fix what you can, then hand in your final for a mark.</span>
          </div>
        ) : (
          <div className={`${CARD} gap-1`}>
            <b className={`${TITLE_FONT} text-[20px]`}>Why this essay works</b>
            <span className={E.small}>Notes under each of the five criteria a marker looks at. A sample for now. Real model essays are coming soon.</span>
          </div>
        )}
        {prompt && kind !== "model" ? (
          <details className="rounded-[16px] border-2 border-[#efe4cc] bg-white px-3 py-2">
            <summary className={cx("cursor-pointer text-[14px] font-black", compact && "min-h-[40px] py-2")}>The prompt: {prompt.name}</summary>
            <p className="m-0 mt-1.5 text-[14px] leading-[1.45] text-[#2c4a48]">{prompt.text}</p>
          </details>
        ) : null}
        {marked && kind !== "model" ? (
          <div className={SOFT}>
            <b className={`${TITLE_FONT} text-[17px]`}>Two things you did well</b>
            <ul className="m-0 mt-1 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-snug text-[#2c4a48]">{marked.strengths.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        ) : null}
        {groups.map((g) => {
          const cr = CRITERIA[g.criterion], band = total && marked ? marked.marks[g.criterion] : undefined;
          return (
            <section key={g.criterion} aria-label={cr.label} className="flex flex-col gap-1.5 rounded-[16px] border-2 bg-white px-3.5 py-2.5" style={{ borderColor: cr.colour.strong }}>
              <div className="flex flex-wrap items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 flex-none rounded-full border-2 border-ns-dark" style={{ background: cr.colour.strong }} />
                <b className={`${TITLE_FONT} text-[17px]`} title={`Rubric: ${cr.rubricName}`}>{cr.label}</b>
                {band !== undefined ? (
                  <span className="ml-auto flex items-center gap-1.5 text-[13px] font-black" style={{ color: cr.colour.ink }}>
                    <span className="flex gap-[3px]" aria-hidden>{Array.from({ length: BAND_MAX }, (_, i) => <span key={i} className="h-2.5 w-2.5 rounded-full border-2 border-ns-dark" style={{ background: i < band ? cr.colour.ink : "#fff" }} />)}</span>
                    {band} of {BAND_MAX} · {BAND_NAME[band]}
                  </span>
                ) : null}
              </div>
              <span className="text-[13px] text-[#4e6667]">{cr.ask}</span>
              {g.comments.map((c) => <CommentRow key={c.id} c={c} on={active === c.id} onPick={() => pick(c.id, "panel")} />)}
            </section>
          );
        })}
        {marked && kind !== "model" ? (
          <div className={CARD}>
            <b className={`${TITLE_FONT} text-[18px]`}>Your next step</b>
            <p className="m-0 text-[14px] leading-snug"><b>Ideas:</b> {marked.contentPriority}</p>
            <p className="m-0 text-[14px] leading-snug"><b>Language:</b> {marked.languagePriority}</p>
            <p className="m-0 rounded-[10px] bg-[#fdebc8] px-2.5 py-1.5 text-[14px] leading-snug"><b>Try this:</b> {marked.revision}</p>
            <p className="m-0 text-[14px] leading-snug"><b>Next essay:</b> {marked.nextGoal}</p>
            <button type="button" className={kb(kind === "draft" ? "" : "g", true, "self-start")} onClick={onRevise}>{kind === "draft" ? "Revise it, then hand in the final" : "Try paragraph 4 again"}</button>
          </div>
        ) : (
          <button type="button" className={kb("", true, "self-start")} onClick={onRevise}>Write my own</button>
        )}
        {kind === "final" ? <p className="m-0 rounded-[12px] border-2 border-dashed border-[#cfc8b6] px-3 py-2 text-[13px] text-[#8a928e]" aria-disabled>{AI_NOTE}</p> : null}
      </div>
    </div>
  );
}

function CommentRow({ c, on, onPick }: { c: EssayComment; on: boolean; onPick: () => void }) {
  const col = CRITERIA[c.criterion].colour;
  return (
    <button type="button" data-cc={c.id} onClick={onPick} aria-pressed={on}
      className="flex w-full cursor-pointer items-start gap-2 rounded-[12px] border-2 px-2.5 py-1.5 text-left text-[14px] leading-snug text-[#0f3d40] transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]"
      style={{ borderColor: on ? col.ink : "transparent", background: on ? col.bg : "#fbf8f1" }}>
      <span aria-hidden className={cx("mt-[1px] flex h-5 w-5 flex-none items-center justify-center rounded-full text-[11px] font-black text-white", c.kind === "good" ? "bg-[#1f9d6b]" : "bg-[#b5462d]")}>{c.kind === "good" ? <CheckIcon /> : <PencilIcon />}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[13px] font-extrabold italic" style={{ color: col.ink }}>“{c.quote.length > 60 ? `${c.quote.slice(0, 57).trimEnd()}...` : c.quote}”</span>
        <span>{c.note}</span>
      </span>
    </button>
  );
}
