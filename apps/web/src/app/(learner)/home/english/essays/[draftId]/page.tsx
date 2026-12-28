import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { getServerEnglishEssayDraft, ServerLearningApiError } from "@/lib/server/learning-api";

import { pilotDay } from "../../../pilot-day";
import { EnglishLoadError } from "../../english-error";
import { EnglishFrame } from "../../english-frame";
import { EssayDraftLive } from "./essay-draft-live";
import { onFreePlan, PlanLockedPage } from "@/components/payments/plan-locked";
import { RS } from "@/living-islands/components/route-shell-styles";

export const metadata: Metadata = { title: "Essay draft" };
export const dynamic = "force-dynamic";

export default async function EnglishEssayDraftPage({ params }: PageProps<"/home/english/essays/[draftId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { draftId } = await params;
  const path = `/home/english/essays/${encodeURIComponent(draftId)}`;
  const learner = await requireEnrolledLearner(path);
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
  // The free plan (paywall on only): this part of the course shows its lock, not an error.
  if (onFreePlan(learner.access)) return <PlanLockedPage feature="english" />;
  let draft;
  try {
    draft = await getServerEnglishEssayDraft(session, draftId);
  } catch (error) {
    if (!(error instanceof ServerLearningApiError)) throw error;
    return <EnglishLoadError requestId={error.requestId} />;
  }
  return (
    <EnglishFrame studentId={learner.profile.learner_id} today={learner.clock?.local_date ?? pilotDay()}>
      <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] p-5 text-[#0f3d40]">
        <div className="mx-auto max-w-[1060px]">
          <Link href="/home/english/essays" className={`${RS.back} mb-4`}>‹ Essay practice</Link>
          <EssayDraftLive draft={draft} />
        </div>
      </div>
    </EnglishFrame>
  );
}
