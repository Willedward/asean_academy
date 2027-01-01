/* Demo only: a right or a wrong answer for a question, for the sample results pages. // NEW: sample until the API has it */
import { sampleAnswer } from "../../lib/answer-check";
import type { EnglishAnswers } from "../english/english-marking";
import { emptyQState } from "../english/english-marking";
import type { TestAnswer, TestItem } from "./test-marking";

export function answerFor(t: TestItem, right: boolean): TestAnswer {
  if (t.kind === "maths") return { text: t.q.parts.map((p) => (right ? sampleAnswer(p.response) : "7")), eng: emptyQState(), pick: -1 };
  if (t.kind === "english") {
    const answers: EnglishAnswers = {};
    t.q.parts.forEach((p, j) => {
      const r = p.response, ok = right || j % 3 !== 0;
      answers[p.position] = r.type === "single_choice" ? (ok ? r.correct_key : r.options.find((o) => o.key !== r.correct_key)?.key ?? "")
        : r.type === "multiple_response" ? (ok ? r.correct_keys : r.options.slice(0, 1).map((o) => o.key))
        : ok ? r.canonical_answer : "the";
    });
    return { text: [], eng: { ...emptyQState(), answers }, pick: -1 };
  }
  return { text: [], eng: emptyQState(), pick: right ? t.q.answerIndex : (t.q.answerIndex + 1) % t.q.options.length };
}
