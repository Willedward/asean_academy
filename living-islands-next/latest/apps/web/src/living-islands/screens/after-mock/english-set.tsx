"use client";

/* The English practice set after a mock: each question is checked as you go, with hints and a second try (the same question
 * view as English practice). Nothing is saved: no XP, no review. // NEW (practice session API) */
import { useState } from "react";

import { QUESTION_TYPE_NAME, passageOf } from "../../lib/english-course";
import { QuizProgress } from "../../components/calm-app/calm-ui";
import { useDevice } from "../../lib/viewport";
import { EnglishQuestionView } from "../english/english-question";
import { emptyQState, isDone, learnScore, type EnglishQState } from "../english/english-marking";
import { cx, kb, useCompact, usePaper } from "../learn-ui";
import { MistakeTap } from "../review/mistake-tap";
import type { EnglishSetItem } from "./after-mock-rules";
import { S, StudyPage } from "./study-page";

const TITLE = "From your English mock";

export function EnglishSet({ items, onClose, onDone }: { items: EnglishSetItem[]; onClose: () => void; onDone: () => void }) {
  const P = usePaper(), compact = useCompact(), phone = useDevice() === "phone";
  const [n, setN] = useState(0), [st, setSt] = useState<Record<string, EnglishQState>>({}), [end, setEnd] = useState(false);
  const stOf = (k: string) => st[k] ?? emptyQState();
  const { q, again } = items[n]!, v = stOf(q.stable_key), done = isDone(q, v), sc = learnScore(q, v);

  if (end) {
    const all = items.map((x) => learnScore(x.q, stOf(x.q.stable_key))), right = all.reduce((a, x) => a + x.right, 0), max = all.reduce((a, x) => a + x.total, 0);
    return (
      <StudyPage label={`${TITLE} · done`} onClose={onDone}>
        <header className="flex flex-col gap-2"><h1 className={S.h1}>{right} of {max} right</h1><p className={S.text}>{right === max ? "Every answer was right." : "Read the reasons on the ones you missed once more before you stop."}</p></header>
        <section className={S.card} aria-label="Your answers">
          <ul className="m-0 flex list-none flex-col p-0">
            {items.map((x, i) => (
              <li key={x.q.stable_key} className={cx(S.row, "flex items-center gap-3")}>
                <span className="min-w-0 flex-1"><b className="block text-[16px] leading-[1.3]">{x.q.title}</b><span className={S.small}>{QUESTION_TYPE_NAME[x.q.question_type]}</span></span>
                <span className={all[i]!.right === all[i]!.total ? S.ok : S.chip}>{all[i]!.right} of {all[i]!.total}</span>
                <button type="button" className={kb("g", true)} aria-label={`Look again: ${x.q.title}`} onClick={() => { setN(i); setEnd(false); }}>Look again</button>
              </li>
            ))}
          </ul>
        </section>
        <button type="button" className={kb("", true, "self-start")} onClick={onDone}>Done</button>
      </StudyPage>
    );
  }
  const el = <EnglishQuestionView key={q.stable_key} question={q} mode="learn" retry number={n + 1} fit="fill" value={v} onChange={(x) => setSt((all) => ({ ...all, [q.stable_key]: x }))} />;
  return (
    <div className={P.root} data-ui="study" data-li-learn={compact || undefined}>
      <div className="flex h-full flex-col font-ns text-[16px] font-bold leading-[1.45]" role="dialog" aria-modal="true" aria-label={TITLE}>
        <div className={cx(P.top, !compact && "h-[72px] flex-none")}>
          <button className={P.xbtn} type="button" aria-label="Back to After your mock" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 6 L18 18 M18 6 L6 18" stroke="#4e6667" strokeWidth={3} strokeLinecap="round" /></svg></button>
          <h1 className={P.topEye}>{TITLE}</h1>
          <QuizProgress at={n + 1} total={items.length} value={(n + (done ? 1 : 0)) / items.length} label={`Question ${n + 1} of ${items.length}`} compact={compact} className={compact ? "order-last basis-full px-1" : "max-w-[420px] flex-1"} />
        </div>
        <div className={cx("min-h-0 flex-1", compact ? "px-3 pt-3" : "px-[34px] pt-4", passageOf(q) && !phone ? "overflow-hidden pb-3" : "overflow-y-auto pb-6")}>
          <div className={cx("mx-auto", passageOf(q) ? "h-full max-w-[1180px]" : "max-w-[820px] rounded-[16px] border border-[#e4e1d8] bg-white p-5")}>
            {again && !passageOf(q) && <p className={cx(S.small, "pb-2")}>You missed this one in the mock. We have no new question of this kind left.</p>}
            {el}
          </div>
        </div>
        <div className={cx("flex flex-none flex-wrap items-center gap-3 border-t border-[#e4e1d8] bg-[#fffaf0]", compact ? "px-3 py-2" : "px-9 py-3")}>
          {done && sc.right < sc.total && <MistakeTap key={q.stable_key} className="basis-full" miss={{ key: q.stable_key, title: q.title, subject: "english", topic: QUESTION_TYPE_NAME[q.question_type], where: TITLE }} />}
          <span className="min-w-0 flex-1 text-[14px] font-medium text-[#4e6667]">{done ? `${sc.right} of ${sc.total} right` : again && passageOf(q) ? "You missed this one in the mock. We have no new one of this kind left." : QUESTION_TYPE_NAME[q.question_type]}</span>
          {n > 0 && <button className={kb("g", true)} type="button" onClick={() => setN(n - 1)}>Back</button>}
          <button className={kb(done ? "" : "g", true)} type="button" onClick={() => (n < items.length - 1 ? setN(n + 1) : setEnd(true))}>{n < items.length - 1 ? (done ? "Next" : "Skip") : "Finish"}</button>
        </div>
      </div>
    </div>
  );
}
