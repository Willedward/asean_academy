import type { Metadata } from "next";
import { coreLearnerFromProfile } from "@/beta-kit/live/core-learner";
import { CoreLearningShell } from "@/beta-kit/live/core-learning-shell";
import { DiagnosticResultPanel } from "@/components/diagnostic-result";
import { LearnerHeader } from "@/components/learner-header";
import { hasActiveEnrolment, learnerCourseHref } from "@/lib/auth/learner-state";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { betaLearningUiEnabled } from "@/lib/features/beta-learning-ui";

export const metadata: Metadata = { title: "Readiness check result" };

function EstablishedDiagnosticResultPage({ sessionId }: { sessionId: string }) {
  return (
    <>
      <LearnerHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-8">
        <DiagnosticResultPanel sessionId={sessionId} />
      </main>
    </>
  );
}

export default async function DiagnosticResultPage({
  params,
}: PageProps<"/diagnostics/[sessionId]/result">) {
  const { sessionId } = await params;
  if (!betaLearningUiEnabled()) {
    return <EstablishedDiagnosticResultPage sessionId={sessionId} />;
  }

  const learner = await requireEnrolledLearner();
  if (!learner || !hasActiveEnrolment(learner)) {
    return <EstablishedDiagnosticResultPage sessionId={sessionId} />;
  }

  return (
    <CoreLearningShell
      active="readiness"
      learner={coreLearnerFromProfile(learner.profile)}
      courseHref={learnerCourseHref(learner)}
      maxWidth={920}
    >
      <DiagnosticResultPanel appearance="nextscholar" sessionId={sessionId} />
    </CoreLearningShell>
  );
}
