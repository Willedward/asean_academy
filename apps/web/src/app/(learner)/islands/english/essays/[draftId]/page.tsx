import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EnglishEssayDraftEditor } from "@/components/english-essay-draft-editor";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { getVerifiedSession } from "@/lib/auth/session";
import { livingIslandsUiEnabled } from "@/lib/features/living-islands-ui";
import { getServerEnglishEssayDraft, ServerLearningApiError } from "@/lib/server/learning-api";

import { pilotDay } from "../../../pilot-day";
import { EnglishLoadError } from "../../english-error";
import { EnglishFrame } from "../../english-frame";

export const metadata: Metadata = { title: "Essay draft" };
export const dynamic = "force-dynamic";

export default async function EnglishEssayDraftPage({ params }: PageProps<"/islands/english/essays/[draftId]">) {
  if (!livingIslandsUiEnabled()) notFound();
  const { draftId } = await params;
  const path = `/islands/english/essays/${encodeURIComponent(draftId)}`;
  const learner = await requireEnrolledLearner(path);
  const session = await getVerifiedSession();
  if (!learner || !session) return null;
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
          <Link href="/islands/english/essays" className="mb-4 inline-block rounded-lg border border-[#0f3d40] px-4 py-2 font-bold">‹ Essay practice</Link>
          <EnglishEssayDraftEditor initialDraft={draft} />
        </div>
      </div>
    </EnglishFrame>
  );
}
