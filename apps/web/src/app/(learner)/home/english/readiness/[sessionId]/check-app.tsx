"use client";

import { CompositionPaper, useMockClock } from "@/components/english-mock-clock";
import { ENGLISH_HOME } from "@/living-islands/api/english";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { EnglishDiagnosticSessionResponse } from "@/lib/api/english";
import {
  DIAGNOSTIC_API,
  useEnglishForm,
} from "@/living-islands/api/use-english-form";
import {
  EnglishTestLive,
  EnglishTestResult,
} from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../../english-frame";
import { TestLoading } from "../../test-loading";

const NAME: Record<EnglishDiagnosticSessionResponse["purpose"], string> = {
  baseline: "English check",
  endline: "Final English check",
  mock_a: "English mock A",
  mock_b: "English mock B",
  mock_c: "English mock C",
  mock_d: "English mock D",
};
const SKILL: Record<
  EnglishDiagnosticSessionResponse["task_scores"][number]["task_type"],
  string
> = {
  vocabulary_in_context: "Vocabulary in context",
  banked_cloze: "Banked cloze",
  open_cloze: "Open cloze",
  reading_comprehension: "Reading comprehension",
};

export function EnglishCheckApp({
  studentId,
  today,
  sessionId,
}: {
  studentId: string;
  today: string;
  sessionId: string;
}) {
  return (
    <EnglishFrame studentId={studentId} today={today}>
      <Check sessionId={sessionId} />
    </EnglishFrame>
  );
}

/** Untimed readiness checks only. */
function useElapsed(startedAt: string | undefined): string | undefined {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!startedAt) return undefined;
  const minutes = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 60_000));
  return minutes < 180 ? `${minutes} min so far` : undefined;
}

function Check({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const t = useEnglishForm(sessionId, DIAGNOSTIC_API);
  const timer = useMockClock(t.current?.session, t.busy, t.reload);
  const elapsed = useElapsed(t.current?.session.started_at);
  if (timer.expired)
    return <div role="status" className="p-6">Time is up. Checking your saved answers…
      {t.error && <button onClick={() => void t.reload()}>Retry</button>}
    </div>;
  const go = (href: string) => {
    router.push(href);
    router.refresh();
  };
  if (!t.current || (!t.finished && !t.question))
    return (
      <TestLoading
        error={t.error}
        busy={t.busy}
        onRetry={() => void t.reload()}
      />
    );

  const { session } = t.current;
  const name = NAME[session.purpose];
  const mock = session.purpose.startsWith("mock_");
  /* a mock goes back to the list of mocks, the check to the harbour */
  const home = mock ? "/home/english/mocks" : ENGLISH_HOME;
  if (t.finished || !t.question)
    return (
      <EnglishTestResult
        composition={mock ? <CompositionPaper key={sessionId} session={session} /> : null}
        name={name}
        right={session.correct_parts}
        total={session.total_parts}
        pct={session.percentage ?? null}
        band={session.band ?? null}
        skills={session.task_scores.map((s) => ({
          name: SKILL[s.task_type],
          right: s.correct_parts,
          total: s.total_parts,
          pct: s.percentage,
          lessonKey: s.recommended_lesson_key,
          lessonTitle: s.recommended_lesson_title,
        }))}
        onLesson={(key) =>
          go(`/home/english/lessons/${encodeURIComponent(key)}`)
        }
        homeLabel={mock ? "Back to the mocks" : "Back to harbour"}
        onHarbour={() => go(home)}
      />
    );
  return (
    <EnglishTestLive
      test={{ name, leave: mock ? "Leave (timer continues)" : "Leave and finish later", clock: mock ? timer.label : elapsed }}
      question={t.question}
      place={`${t.current.position ?? session.resolved_count + 1} of ${session.question_count}`}
      answers={t.answers}
      ready={t.ready}
      busy={t.busy}
      error={t.error}
      onAnswer={t.answer}
      onSubmit={() => void t.submit()}
      onReload={() => void t.reload()}
      onBack={() => go(home)}
    />
  );
}
