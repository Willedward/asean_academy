"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { TutorContent } from "@/components/tutor-content";
import { createQuestionReport } from "@/lib/api/question-reports";
import { getReviewQueue } from "@/lib/api/review-queue";
import { useLiveTutor } from "@/living-islands/api/use-live-tutor";
import { usePracticeSession } from "@/living-islands/api/use-practice-session";
import { AssetContext } from "@/living-islands/components/blocks";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { introSeen, markIntroSeen } from "@/living-islands/lib/intro-seen";
import { StudentSession } from "@/living-islands/lib/student-session";
import type { ServerAccess } from "@/living-islands/billing/plan-store";
import { PlanLockLayer } from "@/living-islands/components/plan-lock-layer";
import {
  LiveReportSheet,
  type ReportTarget,
} from "@/living-islands/screens/misc/report-live";
import { PracticePaper } from "@/living-islands/screens/practice-paper";
import { LiveTutorPanel } from "@/living-islands/screens/tutor-panel-live";
import { whenLabel } from "@/living-islands/api/review-queue";

/** The practice paper on a real session, inside a StudentSession (audit F-024). */
export function PracticeApp({
  studentId,
  today,
  access = null,
  sessionId,
}: {
  studentId: string;
  today: string;
  /** The plan from /me, only while the paywall is on. */
  access?: ServerAccess | null;
  sessionId: string;
}) {
  return (
    <StudentSession
      studentId={studentId}
      today={today}
      access={access}
      fallback={
        <p role="status" className="p-8 text-center">
          Loading
        </p>
      }
    >
      <LivePractice studentId={studentId} sessionId={sessionId} />
      <PlanLockLayer />
    </StudentSession>
  );
}

/** Keyed by question, so each question has its own conversation. */
function QuestionTutor({
  sessionId,
  questionKey,
  revision,
  open,
  onClose,
}: {
  sessionId: string;
  questionKey: string;
  revision: number;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const tutor = useLiveTutor(
    {
      practiceSessionId: sessionId,
      questionKey,
      questionRevision: revision,
    },
    open,
    () =>
      router.push(
        `/login?next=${encodeURIComponent(`/home/practice/${sessionId}`)}`,
      ),
  );
  if (!open) return null;
  return (
    <LiveTutorPanel
      tutor={tutor}
      content={(blocks) => <TutorContent blocks={blocks} />}
      onClose={onClose}
    />
  );
}

function LivePractice({
  studentId,
  sessionId,
}: {
  studentId: string;
  sessionId: string;
}) {
  const router = useRouter();
  const live = usePracticeSession(sessionId);
  const [report, setReport] = useState<ReportTarget | null>(null);
  const [reviewReturns, setReviewReturns] = useState<Record<string, string>>({});
  const tutorTip = useMemo(
    () => ({
      due: () => !introSeen(studentId, "tutor-tip"),
      seen: () => markIntroSeen(studentId, "tutor-tip"),
    }),
    [studentId],
  );
  const question = live.question;
  const revision = question?.revision;
  useEffect(() => {
    if (!live.completed) return;
    let active = true;
    void getReviewQueue({ limit: 100 }).then((queue) => {
      if (active) setReviewReturns(Object.fromEntries(queue.items.map((item) => [item.question_key, whenLabel(item)])));
    }).catch(() => { /* The saved result still works if the review queue is temporarily unavailable. */ });
    return () => { active = false; };
  }, [live.completed]);
  /* a question bank set goes back to the bank; the bank's questions have no lesson for the tutor to ground on */
  const fromBank = live.mode === "question_bank";
  const back = useCallback(() => {
    const year = /^mixed([12])-/.exec(live.lessonKey ?? "")?.[1];
    router.push(fromBank ? "/home/question-bank" : year ? `/home/mixed/${year}` : "/home");
    router.refresh();
  }, [router, live.lessonKey, fromBank]);
  if (live.loading)
    return (
      <p role="status" className="p-8 text-center">
        Loading
      </p>
    );

  return (
    <LiveFrame>
      <AssetContext.Provider value={live.assets}>
        <PracticePaper
          questions={[]}
          mode="lesson"
          pill={live.mode === "retry_review" ? "Review" : fromBank ? "Question bank" : "Practice"}
          stage={0}
          xp={0}
          onClose={back}
          onFinish={back}
          live={live}
          reviewReturns={reviewReturns}
          tutorTip={tutorTip}
          onReport={
            question && revision !== undefined
              ? () =>
                  setReport({
                    key: question.key,
                    title: question.title,
                    revision,
                  })
              : undefined
          }
          tutor={
            question && revision !== undefined && !fromBank
              ? (panel) => (
                  <QuestionTutor
                    key={`${question.key}:${revision}`}
                    sessionId={sessionId}
                    questionKey={question.key}
                    revision={revision}
                    {...panel}
                  />
                )
              : undefined
          }
        />
        {report && (
          <LiveReportSheet
            question={report}
            onClose={() => setReport(null)}
            send={async (r) => {
              await createQuestionReport({
                session_id: sessionId,
                question_key: report.key,
                question_revision: report.revision,
                ...r,
              });
            }}
          />
        )}
      </AssetContext.Provider>
    </LiveFrame>
  );
}
