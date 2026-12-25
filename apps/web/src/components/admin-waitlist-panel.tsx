"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { adminRequest } from "@/lib/api/admin-dashboard";
import type { components } from "@/lib/api/schema";

type List = components["schemas"]["WaitlistList"];
type Entry = components["schemas"]["WaitlistEntry"];

const GRADES: Record<string, string> = { sd5: "SD 5", sd6: "SD 6", smp7: "SMP 7", smp8: "SMP 8", other: "Other" };

/** Staff view of the landing page's waiting list. Withdrawing erases the name and number. */
export function AdminWaitlistPanel({
  api = {
    list: () => adminRequest<List>("waitlist"),
    update: (id: string, status: "invited" | "withdrawn") =>
      adminRequest<Entry>(`waitlist/${encodeURIComponent(id)}/status`, { status }),
  },
}: {
  api?: { list: () => Promise<List>; update: (id: string, status: "invited" | "withdrawn") => Promise<Entry> };
}) {
  const [data, setData] = useState<List>();
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<string>();
  const load = useCallback(
    () => api.list().then(setData, (caught: unknown) => setError(caught instanceof Error ? caught.message : "Could not load.")),
    [api],
  );
  useEffect(() => void load(), [load]);

  async function change(id: string, status: "invited" | "withdrawn") {
    setError(undefined);
    try {
      await api.update(id, status);
      setConfirm(undefined);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The change failed.");
    }
  }

  if (!data) return <p role={error ? "alert" : "status"}>{error ?? "Loading the waiting list…"}</p>;
  return (
    <div className="space-y-4">
      <p className="m-0">
        {data.total} on the list · {data.early_total} want the early version. Invite them from the Invitations page after their parent agrees, then mark them invited here. Details are erased
        when someone is invited, removed, or 12 months after joining.
      </p>
      {error ? <p className="m-0 text-rose-700" role="alert">{error}</p> : null}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr>
              <th className="p-2">Parent</th><th className="p-2">WhatsApp</th><th className="p-2">Grade</th>
              <th className="p-2">Early</th><th className="p-2">Status</th><th className="p-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {data.entries.map((entry) => (
              <tr className="border-t" key={entry.entry_id}>
                <td className="p-2">{entry.parent_name ?? "Details erased"}{entry.who === "student" ? " (sent by the student)" : ""}</td>
                <td className="p-2">{entry.whatsapp ?? "—"}</td>
                <td className="p-2">{GRADES[entry.grade] ?? entry.grade}</td>
                <td className="p-2">{entry.wants_early ? "Yes" : "No"}</td>
                <td className="p-2 capitalize">{entry.status}</td>
                <td className="p-2 text-right">
                  {entry.status === "queued" ? (
                    <Button onClick={() => void change(entry.entry_id, "invited")} type="button" variant="outline">Invited: erase details</Button>
                  ) : null}{" "}
                  {entry.status !== "withdrawn" ? (
                    confirm === entry.entry_id ? (
                      <Button onClick={() => void change(entry.entry_id, "withdrawn")} type="button">Erase their details</Button>
                    ) : (
                      <Button onClick={() => setConfirm(entry.entry_id)} type="button" variant="outline">Withdraw</Button>
                    )
                  ) : null}
                </td>
              </tr>
            ))}
            {!data.entries.length ? <tr><td className="p-4 text-center" colSpan={6}>Nobody has joined yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
