"use client";

import { ENGLISH_HOME } from "@/living-islands/api/english";
import { useRouter } from "next/navigation";

import { englishErrorOptions } from "@/components/english-error-options";
import { useEnglishPractice } from "@/living-islands/api/use-english-practice";
import {
  EnglishPaperDone,
  EnglishPaperLive,
} from "@/living-islands/screens/english/english-live";

import { EnglishFrame } from "../../english-frame";

export function EnglishPracticeApp({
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
      <Paper sessionId={sessionId} />
    </EnglishFrame>
  );
}

function Paper({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const p = useEnglishPractice(sessionId);
  const go = (href: string) => {
    router.push(href);
    router.refresh();
  };

  if (!p.current) {
    return p.error ? (
      <div role="alert" className="p-8 text-center">
        <p>{p.error}</p>
        <button
          type="button"
          className="mt-3 underline"
          disabled={p.busy}
          onClick={() => void p.next()}
        >
          Try again
        </button>{" "}
        <a className="ml-3 underline" href={ENGLISH_HOME}>
          Back to the map
        </a>
      </div>
    ) : (
      <p role="status" className="p-8 text-center">
        Loading
      </p>
    );
  }

  const { session } = p.current;
  const lessonHref = `/islands/english/lessons/${encodeURIComponent(session.lesson_key)}`;
  if (p.finished || !p.question) {
    return (
      <EnglishPaperDone
        right={session.correct_count}
        total={session.question_count}
        onLesson={() => go(lessonHref)}
        onHarbour={() => go(ENGLISH_HOME)}
      />
    );
  }
  return (
    <EnglishPaperLive
      question={p.question}
      place={`${p.current.position ?? session.resolved_count + 1} of ${session.question_count}`}
      answers={p.answers}
      verdict={p.verdict}
      hints={p.hints}
      mistakes={englishErrorOptions(p.question.question_type)}
      classified={p.classified}
      ready={p.ready}
      canContinue={p.canContinue}
      busy={p.busy}
      error={p.error}
      onAnswer={p.answer}
      onCheck={() => void p.check()}
      onHint={() => void p.hint()}
      onClassify={(category) => void p.classify(category)}
      onNext={() => void p.next()}
      onBack={() => go(lessonHref)}
    />
  );
}
