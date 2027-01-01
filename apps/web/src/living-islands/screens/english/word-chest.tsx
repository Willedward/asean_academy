"use client";

import { useMemo, useRef, useState } from "react";

import type { Stage } from "../../art/hornbill-art";
import { HornbillPortrait } from "../../components/hornbills";
import { KNOWN_STEP, WORD_STEPS, dueLabel, groupWords, matchWord, pickReview, reviewMinutes, splitAtWord, stepWords, wordStatus, type ChestWord, type WordGroup } from "../../lib/words";
import { cx, kb, useCompact } from "../learn-ui";
import { TaDots } from "../review/ta-dots";
import { E, EC, TITLE_FONT } from "./english-ui";
import { GAME_BACK } from "../../components/game-ui";

/* ------------------------------------------------------------------------------------------------
 * The Word chest page (harbour map, the chest on the quay): every word the student has met in William's course,
 * in three lists (Ready to review, Coming back, Learned), a search box, and the selected word's card: its meaning, the
 * sentence it came in, the lesson it came from and where it is on the ladder. Mount it absolute inset-0 in the stage.
 * The words come in as a prop (lib/words.ts sampleChest() in the preview, the API later).
 *
 * onAction targets: "words-review" (start Word review), "english-lesson:<module>:<n>" (the lesson a word came from),
 * "english-practice:<module>" (a word met in extra practice).
 * ---------------------------------------------------------------------------------------------- */

export interface WordChestProps {
  words: ChestWord[];
  stage: Stage;
  onClose: () => void;
  onAction: (target: string) => void;
}

const GROUPS: { g: WordGroup; title: string; note: string }[] = [
  { g: "due", title: "Ready to review", note: "Oldest first. A quick check moves them up the ladder." },
  { g: "coming", title: "Coming back", note: "Right last time, so they wait a while." },
  { g: "known", title: "Learned", note: `Right on all ${WORD_STEPS} steps of the ladder.` },
];

const FOCUS = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]";

/** The sentence with the word marked in coral. */
export function WordInSentence({ w, big }: { w: Pick<ChestWord, "word" | "sentence">; big?: boolean }) {
  const s = splitAtWord(w.sentence, w.word);
  const cls = big ? "m-0 text-[18px] leading-[1.6] text-[#1d3a39]" : "m-0 text-[16px] leading-[1.6] text-[#1d3a39]";
  if (!s) return <p className={cls}>{w.sentence}</p>;
  return <p className={cls}>{s[0]}<mark className="rounded-[6px] bg-[#fde4dc] px-1 font-black text-[#8f3b23]">{s[1]}</mark>{s[2]}</p>;
}

export function WordChest({ words, stage, onClose, onAction }: WordChestProps) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => words.filter((w) => matchWord(w, q)), [words, q]);
  const groups = useMemo(() => groupWords(shown), [shown]);
  const all = useMemo(() => groupWords(words), [words]);
  const due = pickReview(words).length;
  const [sel, setSel] = useState<string | undefined>(() => all.due[0]?.word ?? words[0]?.word);
  const w = words.find((x) => x.word === sel);
  /* phase 19: phone and tablet: one scrolling column. The review card and the chosen word come first; tapping a word
   * scrolls back up to its card. */
  const compact = useCompact();
  const cardRef = useRef<HTMLDivElement>(null);
  const pick = (word: string) => { setSel(word); if (compact) window.setTimeout(() => cardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 0); };

  return (
    <div className={compact ? EC.harbour : E.harbour} role="dialog" aria-label="Word chest" data-li-learn={compact || undefined} data-ui="study" data-calm>
      <div className={compact ? "mx-auto box-border flex w-full max-w-[760px] flex-col gap-4 px-3 pt-3 pb-6" : "absolute inset-0 box-border grid grid-cols-[1fr_400px] gap-6 px-8 pt-5 pb-6"}>
        {/* ---------- left: the lists ---------- */}
        <div className={compact ? "contents" : "flex min-h-0 flex-col gap-3"}>
          <div className="flex items-center gap-3">
            <button type="button" className={GAME_BACK} onClick={onClose}>‹ Back to harbour</button>
            <span className={E.pill()}>Word chest</span>
          </div>
          <div className={compact ? "flex flex-col gap-3" : "flex items-end gap-4"}>
            <div className="flex flex-col gap-1">
              <h1 className={`m-0 li-display ${compact ? "text-[26px]" : "text-[34px]"} leading-tight`}>Your words</h1>
              <p className="m-0 text-[16px] text-[#2c4a48]">
                {words.length} words met · <b className="text-[#8f3b23]">{all.due.length} ready to review</b> · {all.coming.length} coming back · {all.known.length} learned
              </p>
            </div>
            <label className={cx(compact ? "w-full" : "ml-auto w-[280px]", "flex items-center gap-2 rounded-[16px] border-2 border-b-4 border-[#e8dcc3] bg-white px-3 py-1.5 focus-within:border-[#e07a5f] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ns-ink")}>
              <svg viewBox="0 0 24 24" className="h-5 w-5 flex-none" fill="none" stroke="#4e6667" strokeWidth={2.6} strokeLinecap="round" aria-hidden><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 20 20" /></svg>
              <span className="sr-only">Search your words</span>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a word or meaning…"
                className="w-full min-w-0 border-0 bg-transparent py-1 text-[16px] font-bold text-[#0f3d40] outline-none placeholder:text-[#9a9583]" />
            </label>
          </div>

          <div className={compact ? "order-2 flex flex-col gap-4" : "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-1 pb-1"}>
            {GROUPS.map(({ g, title, note }) => {
              const list = groups[g];
              return (
                <section key={g} aria-label={title} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className={`m-0 ${TITLE_FONT} text-[20px]`}>{title}</h2>
                    <span className={cx("rounded-full px-2 py-[1px] text-[12px] font-black", g === "due" ? "bg-[#b5462d] text-white" : "bg-[#f3ead6] text-[#4e6667]")}>{list.length}</span>
                    <span className={E.small}>{note}</span>
                  </div>
                  {list.length ? (
                    <ul className={compact ? "m-0 grid list-none grid-cols-2 gap-2 p-0 @min-[600px]:grid-cols-3" : "m-0 grid list-none grid-cols-3 gap-2 p-0"}>
                      {list.map((x) => {
                        const on = x.word === sel;
                        return (
                          <li key={x.word}>
                            <button type="button" aria-pressed={on} onClick={() => pick(x.word)}
                              className={cx(`flex w-full cursor-pointer flex-col gap-0.5 rounded-[16px] border-2 border-b-4 px-3 py-2 text-left ${FOCUS} transition-transform duration-100 active:not-disabled:translate-y-[2px] active:not-disabled:border-b-2 motion-reduce:transition-none motion-reduce:active:not-disabled:translate-y-0`,
                                on ? "border-[#e07a5f] bg-[#fff4ef]" : "border-[#e8dcc3] bg-white hover:border-[#e07a5f]")}>
                              <span className="flex items-center gap-2">
                                <b className={`${TITLE_FONT} text-[18px]`}>{x.word}</b>
                                <span className="ml-auto"><TaDots st={x.st} all={g === "known"} /></span>
                              </span>
                              <span className="truncate text-[14px] text-[#4e6667]">{x.meaning}</span>
                              {g !== "known" ? <span className={cx("text-[12px] font-black", g === "due" ? "text-[#8f3b23]" : "text-[#1b7f88]")}>{x.st <= 0 ? `${stepWords(x.st)} · ${dueLabel(x.due)}` : dueLabel(x.due)}</span> : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className={E.small}>{q ? "No words here match your search." : g === "due" ? "Nothing to review today. Nice work." : "None yet."}</p>
                  )}
                </section>
              );
            })}
          </div>
        </div>

        {/* ---------- right: review card and the selected word ---------- */}
        <div ref={cardRef} className={compact ? "order-1 flex scroll-mt-2 flex-col gap-3" : "flex min-h-0 flex-col gap-3"}>
          <div className="flex items-center gap-3 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark bg-[#fffaf0] px-4 py-3">
            <HornbillPortrait stage={stage} size={compact ? 52 : 72} mood={due ? "calm" : "happy"} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <b className={`${TITLE_FONT} text-[20px]`}>Word review</b>
              <span className={E.small}>{due ? `${due} words, about ${reviewMinutes(due)} min. Pick each meaning, then see it in its sentence.` : "All caught up. Words come back here when they are ready to review."}</span>
              <button type="button" className={kb("", true, "self-start")} disabled={!due} onClick={() => onAction("words-review")}>
                {due ? `Review ${due} words` : "Nothing to review"}
              </button>
            </div>
          </div>

          {w ? (
            <article key={w.word} aria-label={`The word ${w.word}`} className={cx(compact ? "" : "min-h-0 flex-1 overflow-y-auto", "flex flex-col gap-3 rounded-[20px] border-[3px] border-b-[6px] border-ns-dark border-t-[8px] border-t-[#e07a5f] bg-white px-5 py-4 animate-[li-q3rise_.3s_ease-out_both] motion-reduce:animate-none")}>
              <div className="flex items-center gap-2">
                <h2 className={`m-0 ${TITLE_FONT} text-[30px] leading-tight`}>{w.word}</h2>
                <span className="ml-auto"><TaDots st={w.st} all={w.st >= KNOWN_STEP} /></span>
              </div>
              <p className="m-0 text-[17px] leading-snug"><span className={E.eye}>Means </span><b>{w.meaning}</b></p>
              <div className="flex flex-col gap-1 rounded-[16px] bg-[#fffaf0] px-3.5 py-2.5">
                <span className={E.eye}>Where you met it</span>
                <WordInSentence w={w} />
              </div>
              <p className="m-0 text-[15px] leading-[1.45] text-[#2c4a48]">{w.explanation}</p>
              <div className="mt-auto flex flex-col gap-2 border-t-2 border-dashed border-[#f3ead6] pt-3">
                <span className={E.small}>
                  {wordStatus(w)}
                </span>
                <div className="flex items-center gap-2">
                  <span className={cx(E.pill(false), "max-w-[220px] truncate")}>{w.from}</span>
                  <button type="button" className={kb("g", true, "ml-auto")}
                    onClick={() => onAction(w.lesson ? `english-lesson:${w.moduleCode}:${w.lesson}` : `english-practice:${w.moduleCode}`)}>
                    {w.lesson ? "Open lesson" : "Practise"}
                  </button>
                </div>
              </div>
            </article>
          ) : (
            <p className={E.small}>Words you meet in lessons land here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
