"use client";

/* The marks after a short test or a tryout: your own marks only (no ranks, no percentiles), then each question with
 * your answer and the right one. */
import type { ReactNode } from "react";

import { texToPlain } from "../../lib/answer-check";
import { S } from "../after-mock/study-page";
import { givenText, rightAnswerText } from "../english/english-marking";
import { cx } from "../learn-ui";
import { emptyAnswer, markItem, type TestAnswer, type TestItem } from "./test-marking";
import { ScoreChip } from "./choice-mark";

const L = "ABCDEFGH";
const mathsRight = (t: Extract<TestItem, { kind: "maths" }>, j: number) => { const r = t.q.parts[j]!.response; return texToPlain(String(r.canonical_latex ?? r.canonical_answer ?? r.canonical_expression ?? "")); };

/** One line per answer: what you gave and the right answer. */
function lines(t: TestItem, a: TestAnswer): { you: string; right: string; ok: boolean }[] {
  const m = markItem(t, a);
  if (t.kind === "maths") return t.q.parts.map((p, j) => ({ you: a.text[j]?.trim() || "No answer", right: `${p.label ? `(${p.label}) ` : ""}${mathsRight(t, j)}`, ok: !!m.parts[j] }));
  if (t.kind === "english") return t.q.parts.map((p, j) => ({ you: givenText(p, a.eng.answers[p.position]), right: rightAnswerText(p), ok: !!m.parts[j] }));
  return [{ you: a.pick < 0 ? "No answer" : L[a.pick]!, right: L[t.q.answerIndex]!, ok: a.pick === t.q.answerIndex }];
}

export function ScoreHeader({ got, max, title, line }: { got: number; max: number; title: string; line: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className={S.h1}>{title}</h1>
      <p className="m-0 li-display text-[44px] leading-none text-[#0f3d40] tabular-nums">{got}<span className="text-[24px] text-[#4e6667]"> / {max}</span></p>
      <p className={S.text}>{line}</p>
    </header>
  );
}

export function AnswerList({ items, answers, title = "Your answers" }: { items: TestItem[]; answers: Record<string, TestAnswer>; title?: string }) {
  return (
    <section className={S.card} aria-label={title}>
      <h2 className={S.h2}>{title}</h2>
      <ol className="m-0 flex list-none flex-col p-0">
        {items.map((t, i) => {
          const a = answers[t.key] ?? emptyAnswer(), m = markItem(t, a), ls = lines(t, a);
          return (
            <li key={t.key} className={cx(S.row, "flex flex-col gap-1")}>
              <span className="flex flex-wrap items-center gap-2">
                <b className="text-[15px]">Question {i + 1}</b>
                <ScoreChip got={m.got} max={m.max} />
                <span className={S.small}>{t.topicName}</span>
              </span>
              {t.kind !== "gat" && ls.length > 1 ? (
                <details className="text-[14px] font-medium">
                  <summary className="min-h-11 cursor-pointer content-center font-bold text-[#176f77]">See each answer</summary>
                  <ul className="m-0 flex list-none flex-col gap-1 p-0">{ls.map((l, j) => <li key={j} className={S.small}>{l.ok ? "Right" : "Not right"}: you put {l.you}. Answer: {l.right}</li>)}</ul>
                </details>
              ) : ls.map((l, j) => <p key={j} className={S.small}>{l.ok ? "Right" : "Not right"}: you put {l.you}. Answer: {l.right}</p>)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
