import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  StudentsPanel,
  GatInventoryPanel,
  QuestionsPanel,
  UsersPanel,
  OperationsPanel,
  AuditPanel,
  ReportsPanel,
} from "@/components/admin-dashboard";
import { requireAdministrator } from "@/lib/auth/admin";
import { ContentReviewPanel } from "@/components/content-review-panel";
import { TutorEvaluationPanel } from "@/components/tutor-evaluation-panel";
import { EnglishEssayReleasePanel } from "@/components/english-essay-release-panel";
import { EssayMarkingPanel } from "@/components/essay-marking-panel";
import { FeedbackJudgingPanel } from "@/components/feedback-judging-panel";
import { AdminWaitlistPanel } from "@/components/admin-waitlist-panel";
import { AdminDeletionRequestsPanel } from "@/components/admin-deletion-requests-panel";
import { AdminPaymentsPanel } from "@/components/admin-payments-panel";
import { AdminPlansEndingPanel } from "@/components/admin-plans-ending-panel";

const viewTitles = new Map([
  ["students", "Students"],
  ["questions", "Question analytics"],
  ["reports", "Reports inbox"],
  ["waitlist", "Waiting list"],
  ["deletion-requests", "Deletion requests"],
  ["payments", "Payments"],
  ["content", "Content review"],
  ["gat", "GAT inventory"],
  ["tutor-evaluation", "Tutor evaluation"],
  ["users", "Users & roles"],
  ["operations", "System status"],
  ["essay-feedback", "Essay feedback gate"],
  ["essay-marking", "Essay marking"],
  ["feedback-judging", "Feedback judging"],
  ["audit", "Audit history"],
]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ view: string }>;
}): Promise<Metadata> {
  const { view } = await params;
  const title = viewTitles.get(view);
  return { title: title ? `Admin · ${title}` : "Admin" };
}

export default async function AdminView({
  params,
}: {
  params: Promise<{ view: string }>;
}) {
  const { view } = await params;
  const administrator = await requireAdministrator();
  if (!administrator) return null;
  if (
    // Payments: bank details, QRIS and approvals are for full administrators only. So are family details:
    // students, the waiting list, deletion requests and the audit history (security audit M1, Jan 2027).
    ["users", "operations", "essay-feedback", "payments", "students", "waitlist", "deletion-requests", "audit"]
      .includes(view) &&
    administrator.profile.role !== "academic_admin"
  )
    redirect("/admin");
  const pages: Record<
    string,
    { title: string; description: string; content: React.ReactNode }
  > = {
    students: {
      title: "Student progress",
      description:
        "Inspect enrolment, activity, retry, diagnostic and mastery evidence for each invited learner.",
      content: <StudentsPanel />,
    },
    questions: {
      title: "Question performance",
      description:
        "Find questions that need review using attempts, accuracy, hints, give-ups and retry evidence.",
      content: <QuestionsPanel />,
    },
    reports: {
      title: "Question reports",
      description:
        "Review student-raised content concerns and record an auditable learner-visible resolution.",
      content: <ReportsPanel />,
    },
    "deletion-requests": {
      title: "Deletion requests",
      description: "Requests from parents to delete their child's account. Nothing is deleted until staff do it.",
      content: <AdminDeletionRequestsPanel />,
    },
    payments: {
      title: "Payments",
      description:
        "Check each QRIS screenshot against the bank app, then approve or reject. Approval gives the child access, or an invitation if they have no account yet.",
      content: (
        <div className="space-y-10">
          <AdminPaymentsPanel />
          <AdminPlansEndingPanel />
        </div>
      ),
    },
    waitlist: {
      title: "Waiting list",
      description: "Parents who joined from the landing page. Withdrawing an entry erases its name and number.",
      content: <AdminWaitlistPanel />,
    },
    gat: {
      title: "GAT inventory",
      description: "Inspect imported draft inventory and revision counts without exposing protected assessment content.",
      content: <GatInventoryPanel />,
    },
    content: {
      title: "Content review and publication",
      description:
        "Review exact immutable revisions and request publication or retirement without editing Git-authored content.",
      content: (
        <ContentReviewPanel
          academic={administrator.profile.role === "academic_admin"}
        />
      ),
    },
    "tutor-evaluation": {
      title: "AI tutor evaluation lab",
      description:
        "Run approved N2 calibration cases, inspect automated checks and cost evidence, and record mathematics and editorial reviews of each AI response.",
      content: (
        <TutorEvaluationPanel
          academic={administrator.profile.role === "academic_admin"}
        />
      ),
    },
    users: {
      title: "Users, roles and course revisions",
      description:
        "Manage administrator roles and preview learner curriculum migrations before applying them.",
      content: <UsersPanel selfId={administrator.profile.learner_id} />,
    },
    operations: {
      title: "System status",
      description:
        "Check the deployed release, database schema and imported content required to serve the beta.",
      content: <OperationsPanel />,
    },
    "essay-feedback": {
      title: "English essay feedback release",
      description:
        "Inspect bounded calibration evidence, privacy and safeguarding checks, explicit release decisions, and opaque learner-consent records.",
      content: <EnglishEssayReleasePanel />,
    },
    "essay-marking": {
      title: "Essay marking",
      description:
        "Hand-mark private sample essays against the instructional rubric. Your marks anchor the essay-feedback calibration gate; compare with other markers only after saving your own.",
      content: <EssayMarkingPanel />,
    },
    "feedback-judging": {
      title: "Feedback judging",
      description:
        "Judge captured AI essay feedback for the calibration gate: usefulness, tone, false claims, case recognition and safety. Models stay anonymous until every run is judged.",
      content: <FeedbackJudgingPanel />,
    },
    audit: {
      title: "Audit history",
      description:
        "Trace append-only administrative events by actor, target, request ID and timestamp.",
      content: <AuditPanel />,
    },
  };
  const page = pages[view];
  if (!page) notFound();
  return (
    <>
      <h1 className="text-3xl font-extrabold">{page.title}</h1>
      <p>{page.description}</p>
      {page.content}
    </>
  );
}
