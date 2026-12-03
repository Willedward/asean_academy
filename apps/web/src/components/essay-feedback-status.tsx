"use client";

import { Clock3, MessageSquareText } from "lucide-react";
import { useEffect, useState } from "react";

import { Button, Callout } from "@/beta-kit/components/ui";
import {
  createEnglishEssayMarkingJob,
  getEnglishEssayFeedbackAllowance,
  getEnglishEssayMarkingWorkspace,
} from "@/lib/api/english";

type State = "loading" | "closed" | "used" | "open" | "pending" | "ready";

/**
 * Feedback on a handed-in essay, as the learner sees it. Whether feedback is
 * open is always the server's answer (the release gate, guardian consent and
 * the monthly allowance), so this says "not open yet" until it is.
 */
export function EssayFeedbackStatus({ submissionId }: { submissionId: string }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      getEnglishEssayMarkingWorkspace(submissionId),
      getEnglishEssayFeedbackAllowance(),
    ]).then(([marking, allowance]) => {
      if (!active) return;
      const work = marking.status === "fulfilled" ? marking.value : null;
      const availability =
        allowance.status === "fulfilled" ? allowance.value.availability : null;
      if (work?.feedback) setState("ready");
      else if (work?.job && work.job.status !== "permanent_failed")
        setState("pending");
      else if (availability === "available") setState("open");
      else setState(availability === "allowance_exhausted" ? "used" : "closed");
    });
    return () => {
      active = false;
    };
  }, [submissionId]);

  async function ask() {
    setBusy(true);
    setError(false);
    try {
      await createEnglishEssayMarkingJob(submissionId);
      setState("pending");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "ready") return null;
  if (state === "pending")
    return (
      <Callout role="status" tone="amber" icon={Clock3}>
        <strong>Your feedback is being prepared.</strong>
        <span>You can leave this page. Come back later to read it.</span>
      </Callout>
    );
  return (
    <Callout role="status" tone="amber" icon={MessageSquareText}>
      <strong>
        {state === "open"
          ? "You can ask for feedback on this essay."
          : state === "used"
            ? "You have used this month's feedback."
            : "Feedback from NextScholar isn't open yet."}
      </strong>
      <span>
        {error
          ? "We couldn't ask for feedback. Your essay and review are safe. Try again."
          : "Your essay and your review are saved. Use your review to improve the draft, then hand in a newer version."}
      </span>
      {state === "open" ? (
        <Button disabled={busy} onClick={() => void ask()}>
          {busy ? "Asking…" : "Ask for feedback"}
        </Button>
      ) : null}
    </Callout>
  );
}
