"use client";

/* A simple timed player for the short test and the tryout: one question at a time, a strip to jump around, a clock,
 * answers can change until you finish. Exam style like the mocks: no hints, no tutor, marked at the end. It shows the
 * questions exactly as the bank has them (maths Blocks, the English question view in exam mode, the GAT puzzle). */
import { useState } from "react";

import { AssetContext, Blocks } from "../../components/blocks";
import { sampleAsset } from "../../content/sample-course";
import { useCountdown } from "../../lib/countdown";
import { describe } from "../../lib/gat-describe";
import { S, StudyPage } from "../after-mock/study-page";
import { EnglishQuestionView } from "../english/english-question";
import { clock } from "../gat/gat-state";
import { OptionPic, Puzzle } from "../gat/puzzle";
import { cx, kb, useCompact } from "../learn-ui";
import { emptyAnswer, isAnswered, type TestAnswer, type TestItem } from "./test-marking";

export interface PlayerPart { title: string; items: TestItem[] }

const L = "ABCDEFGH";
const INPUT = "min-h-11 w-full max-w-[320px] rounded-[10px] border border-[#cfcabd] bg-white px-3 text-[17px] font-semibold text-[#0f3d40] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]";

export function TestPlayer({ label, parts, minutes, onClose, onFinish }: {
  label: string; parts: PlayerPart[]; minutes: number; onClose: () => void;
  onFinish: (answers: Record<string, TestAnswer>, timeUp: boolean) => void;
}) {
  const compact = useCompact();
  const all = parts.flatMap((p, pi) => p.items.map((t) => ({ t, pi })));
  const [n, setN] = useState(0), [ans, setAns] = useState<Record<string, TestAnswer>>({});
  const [left, setLeft] = useState(minutes * 60), [confirm, setConfirm] = useState(false), [leaving, setLeaving] = useState(false);
  useCountdown({ running: !leaving, left, onTick: setLeft, onEnd: () => onFinish(ans, true) });
  const cur = all[n];
  if (!cur) return null;
  const { t, pi } = cur, a = ans[t.key] ?? emptyAnswer();
  const put = (next: TestAnswer) => setAns((o) => ({ ...o, [t.key]: next }));
  const blanks = all.filter((x) => !isAnswered(x.t, ans[x.t.key])).length;
  const last = n === all.length - 1, low = left <= 60;

  const right = <span className={cx("rounded-full px-3 py-1 text-[15px] font-bold tabular-nums", low ? "bg-[#fbe7c4] text-[#8a4b00]" : "bg-[#f3f1ea] text-[#0f3d40]")} role="timer" aria-label={`${Math.ceil(left / 60)} minutes left`}>{clock(left)}</span>;
  const strip = (
    <nav aria-label="Questions" className="flex flex-none gap-1.5 overflow-x-auto border-b border-[#e4e1d8] bg-white px-4 py-2">
      {all.map((x, i) => (
        <button key={x.t.key} type="button" aria-current={i === n ? "step" : undefined} aria-label={`Question ${i + 1}${isAnswered(x.t, ans[x.t.key]) ? ", answered" : ""}`} onClick={() => setN(i)}
          className={cx("h-9 min-w-9 flex-none cursor-pointer rounded-[8px] border text-[14px] font-bold tabular-nums focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#0f3d40]",
            i === n ? "border-[#0f3d40] bg-[#0f3d40] text-white" : isAnswered(x.t, ans[x.t.key]) ? "border-[#17796f] bg-[#e6f0ef] text-[#17796f]" : "border-[#e4e1d8] bg-white text-[#0f3d40]")}>{i + 1}</button>
      ))}
    </nav>
  );
  const footer = (
    <div className="flex flex-none flex-wrap items-center gap-2 border-t border-[#e4e1d8] bg-white px-4 py-3">
      <button type="button" className={kb("g", true)} disabled={!n} onClick={() => setN(n - 1)}>Back</button>
      <span className="flex-1" />
      {!last && <button type="button" className={kb("", true)} onClick={() => setN(n + 1)}>Next</button>}
      <button type="button" className={kb(last ? "" : "g", true)} onClick={() => (blanks ? setConfirm(true) : onFinish(ans, false))}>Finish</button>
    </div>
  );

  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label={label} onClose={() => setLeaving(true)} closeLabel="Leave the test" right={right} tabs={strip} footer={footer} at={t.key}>
        <p className={S.small}>{parts.length > 1 ? `${parts[pi]!.title} · ` : ""}Question {n + 1} of {all.length} · {t.topicName}{t.again ? " · you missed this one before" : ""}</p>
        {t.kind === "maths" && (
          <AssetContext.Provider value={sampleAsset}>
            <section className={S.card} aria-label={`Question ${n + 1}`}>
              {t.q.stem.length > 0 && <div className="text-[17px] font-medium leading-[1.5]"><Blocks blocks={t.q.stem} /></div>}
              {t.q.parts.map((p, j) => (
                <div key={j} className="flex flex-col gap-2">
                  <div className="text-[17px] font-medium leading-[1.5]">{p.label && <b>({p.label}) </b>}<Blocks blocks={p.prompt} /></div>
                  <input className={INPUT} aria-label={`Answer${p.label ? ` to part ${p.label}` : ""}`} placeholder="Your answer" autoComplete="off" spellCheck={false}
                    value={a.text[j] ?? ""} onChange={(e) => { const text = [...a.text]; text[j] = e.target.value; put({ ...a, text }); }} />
                </div>
              ))}
            </section>
          </AssetContext.Provider>
        )}
        {t.kind === "english" && <EnglishQuestionView question={t.q} mode="exam" fit="inline" number={n + 1} narrow={compact} value={a.eng} onChange={(eng) => put({ ...a, eng })} />}
        {t.kind === "gat" && (
          <section className={cx(S.card, "items-center")} aria-label={`Question ${n + 1}`}>
            <p className={S.text}>Which picture fills the gap?</p>
            <Puzzle q={t.q} />
            <div role="radiogroup" aria-label="Choices" className="flex flex-wrap justify-center gap-2">
              {t.q.options.map((o, k) => (
                <button key={k} type="button" role="radio" aria-checked={a.pick === k} aria-label={`Choice ${L[k]}: ${describe(o, t.q.colour)}`} onClick={() => put({ ...a, pick: k })}
                  className={cx("flex cursor-pointer flex-col items-center gap-1 rounded-[12px] border-2 bg-white p-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]", a.pick === k ? "border-[#0f3d40] bg-[#e6f0ef]" : "border-[#e4e1d8]")}>
                  <b className="text-[14px]">{L[k]}</b><OptionPic q={t.q} o={o} size={compact ? 64 : 84} />
                </button>
              ))}
            </div>
          </section>
        )}
      </StudyPage>
      {(confirm || leaving) && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(15,61,64,.35)] p-4" data-ui="study" data-calm>
          <div role="alertdialog" aria-modal="true" aria-label={leaving ? "Leave the test?" : "Finish now?"} className={cx(S.card, "w-full max-w-[420px]")}>
            <h2 className={S.h2}>{leaving ? "Leave the test?" : `${blanks} ${blanks === 1 ? "question is" : "questions are"} blank`}</h2>
            <p className={S.text}>{leaving ? "Your answers will be lost. The clock is paused while you decide." : "You can still go back and answer them. Blank ones get no marks."}</p>
            <div className="flex flex-wrap gap-2">
              {leaving ? <>
                <button type="button" className={kb("", true)} onClick={() => setLeaving(false)}>Keep going</button>
                <button type="button" className={kb("g", true)} onClick={onClose}>Leave</button>
              </> : <>
                <button type="button" className={kb("", true)} onClick={() => setConfirm(false)}>Go back</button>
                <button type="button" className={kb("g", true)} onClick={() => onFinish(ans, false)}>Finish now</button>
              </>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
