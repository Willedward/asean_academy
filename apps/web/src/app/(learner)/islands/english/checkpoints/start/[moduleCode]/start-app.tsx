"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createEnglishCheckpointSession } from "@/lib/api/english";
import { ApiRequestError } from "@/lib/api/errors";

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
            `/islands/english/checkpoints/${encodeURIComponent(session.session_id)}`,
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

  return error ? (
    <div role="alert" className="p-8 text-center">
      <p className="text-lg font-bold">{error}</p>
      <a
        className="underline"
        href={`/islands/english/${encodeURIComponent(moduleCode)}`}
      >
        Back to the stop
      </a>
    </div>
  ) : (
    <p role="status" className="p-8 text-center">
      Getting your checkpoint ready
    </p>
  );
}
