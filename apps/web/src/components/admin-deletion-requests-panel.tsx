"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { adminRequest } from "@/lib/api/admin-dashboard";
import type { components } from "@/lib/api/schema";

type List = components["schemas"]["DeletionRequestList"];

/** Parents' deletion requests. Staff check the request is genuine, delete from the student's page, then close it here. */
export function AdminDeletionRequestsPanel() {
  const [data, setData] = useState<List>();
  const [error, setError] = useState<string>();
  const load = useCallback(
    () => adminRequest<List>("deletion-requests").then(setData, (caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load.")),
    [],
  );
  useEffect(() => void load(), [load]);

  async function close(id: string, status: "done" | "declined") {
    setError(undefined);
    try {
      await adminRequest(`deletion-requests/${encodeURIComponent(id)}`, { status });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The change failed.");
    }
  }

  if (!data) return <p role={error ? "alert" : "status"}>{error ?? "Loading requests…"}</p>;
  return (
    <div className="space-y-4">
      <p className="m-0">
        Confirm each request with the parent first. Then delete the account from the student&apos;s page in Students, and mark the request done.
      </p>
      {error ? <p className="m-0 text-rose-700" role="alert">{error}</p> : null}
      <ul className="m-0 list-none space-y-3 p-0">
        {data.requests.map((r) => (
          <li className="rounded-xl border p-4" key={r.request_id}>
            <p className="m-0 font-semibold">{r.student_name ?? "Student"} · {r.student_email ?? "account already deleted"}</p>
            <p className="m-0 text-sm">From {r.guardian_email ?? "unknown"} on {new Date(r.created_at).toLocaleDateString("en-GB")} · {r.status}</p>
            {r.note ? <p className="m-0 mt-1 text-sm">“{r.note}”</p> : null}
            {r.status === "open" ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {r.student_id ? <a className="underline" href={`/admin/students/${r.student_id}`}>Open the student</a> : null}
                <Button onClick={() => void close(r.request_id, "done")} type="button" variant="outline">Mark done</Button>
                <Button onClick={() => void close(r.request_id, "declined")} type="button" variant="outline">Decline</Button>
              </div>
            ) : null}
          </li>
        ))}
        {!data.requests.length ? <li>No requests.</li> : null}
      </ul>
    </div>
  );
}
