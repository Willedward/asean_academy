"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, H3 } from "@/beta-kit/components/ui";
import { createApiClient } from "@/lib/api/client";
import { apiRequestError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

type Job = components["schemas"]["EssaySimulationStatus"];
const labels: Record<Job["status"], string> = {
  self_review_required: "Complete your self-review first.",
  ready: "Ready to simulate marking.",
  queued: "Waiting for the test worker.",
  processing: "The test worker is processing your essay.",
  succeeded: "Simulation complete. No grade was issued.",
  permanent_failed: "The simulation stopped. You can retry this essay.",
};

async function fetchJob(
  submissionId: string,
  signal: AbortSignal,
  request?: { retry_of?: string },
) {
  const client = createApiClient();
  const path = "/api/v1/test/essay-jobs/{submission_id}";
  const options = {
    params: { path: { submission_id: submissionId } },
    signal: signal,
    cache: "no-store" as const,
  };
  const { data, error, response } = request
    ? await client.POST(path, { ...options, body: request })
    : await client.GET(path, options);
  if (!data || error) throw apiRequestError(error, response.status);
  return data;
}

export function EssayJobPreview({ submissionId }: { submissionId: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const active = useRef<AbortController | null>(null);
  const load = useCallback(
    (request?: { retry_of?: string }) => {
      active.current?.abort();
      const controller = new AbortController();
      active.current = controller;
      return fetchJob(submissionId, controller.signal, request).then(
        (data) => {
          if (controller.signal.aborted) return;
          setJob(data);
          setBusy(false);
        },
        (failure: unknown) => {
          if (controller.signal.aborted) return;
          setJob(null);
          setError(
            failure instanceof Error
              ? failure.message
              : "Could not check the simulation.",
          );
          setBusy(false);
        },
      );
    },
    [submissionId],
  );

  useEffect(() => {
    void load();
    return () => active.current?.abort();
  }, [load]);

  function update(request?: { retry_of?: string }) {
    setBusy(true);
    setError("");
    void load(request);
  }

  const failedJob = job?.status === "permanent_failed" ? job.job_id : null;
  return (
    <section aria-label="Essay marking simulation">
      <Card>
        <H3>Essay marking simulation</H3>
        <p role="status">
          {error || (job ? labels[job.status] : "Checking the simulation…")}
        </p>
        {job?.status === "ready" ? (
          <Button disabled={busy} onClick={() => update({})}>
            Start simulation
          </Button>
        ) : failedJob ? (
          <Button
            disabled={busy}
            onClick={() => update({ retry_of: failedJob })}
          >
            Retry simulation
          </Button>
        ) : job?.status !== "succeeded" ? (
          <Button disabled={busy} onClick={() => update()}>
            Refresh simulation status
          </Button>
        ) : null}
      </Card>
    </section>
  );
}
