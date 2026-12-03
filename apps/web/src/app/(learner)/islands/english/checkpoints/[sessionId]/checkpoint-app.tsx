"use client";

import { ENGLISH_HOME } from "@/living-islands/api/english";
import { useRouter } from "next/navigation";

import { englishCheckpointHref } from "@/living-islands/api/english";
import {
  CHECKPOINT_API,
  useEnglishForm,
} from "@/living-islands/api/use-english-form";
import {
  EnglishCheckpointDone,
  EnglishTestLive,
} from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../../english-frame";
import { TestLoading } from "../../test-loading";

export function EnglishCheckpointApp({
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
      <Checkpoint sessionId={sessionId} />
    </EnglishFrame>
  );
}

function Checkpoint({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const t = useEnglishForm(sessionId, CHECKPOINT_API);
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
  const stopHref = `/islands/english/${encodeURIComponent(session.module_code)}`;
  if (t.finished || !t.question)
    return (
      <EnglishCheckpointDone
        passed={session.passed === true}
        right={session.correct_parts}
        total={session.total_parts}
        moduleCode={session.module_code}
        onHarbour={() => go(ENGLISH_HOME)}
        onStop={() => go(stopHref)}
        onRetry={() => go(englishCheckpointHref(session.module_code))}
      />
    );
  return (
    <EnglishTestLive
      test={{
        name: `${session.module_code} checkpoint`,
        leave: "Leave the checkpoint",
      }}
      question={t.question}
      place={`${t.current.position ?? session.resolved_count + 1} of ${session.question_count}`}
      answers={t.answers}
      ready={t.ready}
      busy={t.busy}
      error={t.error}
      onAnswer={t.answer}
      onSubmit={() => void t.submit()}
      onReload={() => void t.reload()}
      onBack={() => go(stopHref)}
    />
  );
}
