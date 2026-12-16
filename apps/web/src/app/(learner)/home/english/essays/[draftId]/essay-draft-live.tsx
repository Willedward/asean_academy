"use client";

import type { ComponentProps } from "react";

import { EnglishEssayDraftEditor } from "@/components/english-essay-draft-editor";
import { EssayLearnerViewContext } from "@/components/essay-learner-view";

/** The current app's essay editor (autosave, backup, hand in, self-review) with the learner wording. */
export function EssayDraftLive({
  draft,
}: {
  draft: ComponentProps<typeof EnglishEssayDraftEditor>["initialDraft"];
}) {
  return (
    <EssayLearnerViewContext.Provider value={true}>
      <EnglishEssayDraftEditor initialDraft={draft} />
    </EssayLearnerViewContext.Provider>
  );
}
