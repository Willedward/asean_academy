"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createEnglishCheckpointSession } from "@/lib/api/english";
import { ApiRequestError } from "@/lib/api/errors";
import { StartNotice } from "@/living-islands/components/start-notice";

import { EnglishFrame } from "../../../english-frame";

const SAY: Record<string, string> = {
  english_checkpoint_locked:
    "Learn every lesson at this stop first. Then the checkpoint opens.",
  english_checkpoint_already_passed: "You have already passed this checkpoint.",
  english_checkpoint_not_found: "This checkpoint is still being written.",
};

export function StartCheckpointApp({
  studentId,
  today,
  moduleCode,
}: {
  studentId: string;
  today: string;
  moduleCode: string;
}) {
  return (
    <EnglishFrame studentId={studentId} today={today}>
      <Start moduleCode={moduleCode} />
    </EnglishFrame>
  );
}

function Start({ moduleCode }: { moduleCode: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    createEnglishCheckpointSession(moduleCode).then(
      (session) => {
        if (live)
          router.replace(
            `/home/english/checkpoints/${encodeURIComponent(session.session_id)}`,
          );
      },
      (caught: unknown) => {
        if (!live) return;
        const said =
          caught instanceof ApiRequestError ? SAY[caught.code ?? ""] : undefined;
        setError(said ?? "The checkpoint could not be opened. Try again.");
      },
    );
    return () => {
      live = false;
    };
  }, [moduleCode, router]);

  return (
    <StartNotice
      error={error}
      backHref={`/home/english/${encodeURIComponent(moduleCode)}`}
      backLabel="Back to the stop"
      place="absolute inset-0"
    />
  );
}
