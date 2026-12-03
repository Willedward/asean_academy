"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createCheckpointSession } from "@/lib/api/practice";
import { checkpointStartError } from "@/living-islands/api/use-checkpoint";
import { StudentSession } from "@/living-islands/lib/student-session";

export function StartCheckpointApp({
  studentId,
  today,
  unitKey,
}: {
  studentId: string;
  today: string;
  unitKey: string;
}) {
  return (
    <StudentSession studentId={studentId} today={today}>
      <Start unitKey={unitKey} />
    </StudentSession>
  );
}

function Start({ unitKey }: { unitKey: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    createCheckpointSession(unitKey)
      .then((session) => {
        if (live)
          router.replace(
            `/islands/checkpoints/${encodeURIComponent(session.session_id)}`,
          );
      })
      .catch((e: unknown) => {
        if (live) setError(checkpointStartError(e));
      });
    return () => {
      live = false;
    };
  }, [router, unitKey]);

  return (
    <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
      {error ? (
        <>
          <p role="alert" className="text-lg font-bold">
            {error}
          </p>
          <p className="mt-3">
            <a className="underline" href="/islands">
              Back to the map
            </a>
          </p>
        </>
      ) : (
        <p role="status">Getting your checkpoint ready</p>
      )}
    </main>
  );
}
