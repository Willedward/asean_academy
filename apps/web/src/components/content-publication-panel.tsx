"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { BulkPublicationResponse } from "@/lib/api/admin-dashboard";

const KIND_NAMES: Record<string, string> = {
  course: "maths courses",
  lesson: "maths lessons",
  question: "maths questions",
  gat_set: "GAT tests and practice sets",
};
const kindName = (kind: string) =>
  KIND_NAMES[kind] ?? `${kind.replace("english_", "English ").replaceAll("_", " ")} items`;

/** Requests publication of everything both reviewers approved, after showing the total. */
export function ContentPublicationPanel({
  onChanged,
  request,
}: {
  onChanged: () => void;
  request: (body: {
    reason: string;
    expected_count?: number;
  }) => Promise<BulkPublicationResponse>;
}) {
  const [reason, setReason] = useState("");
  const [found, setFound] = useState<BulkPublicationResponse>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string }>();

  async function send(expectedCount?: number) {
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await request({
        reason,
        ...(expectedCount ? { expected_count: expectedCount } : {}),
      });
      if (result.recorded) {
        setFound(undefined);
        setReason("");
        setMessage({
          error: false,
          text: `${result.total} publication requests were recorded. Students see nothing until the release is deployed.`,
        });
        onChanged();
      } else setFound(result);
    } catch (caught) {
      setFound(undefined);
      setMessage({
        error: true,
        text: caught instanceof Error ? caught.message : "The request failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="publication-heading"
      className="space-y-3 rounded-2xl border bg-white p-4"
    >
      <h2 className="m-0 text-lg font-bold" id="publication-heading">
        Publish approved content
      </h2>
      <p className="m-0 text-sm">
        Requests publication of everything with both approvals. Items still
        waiting for review are left out.
      </p>
      <label className="block">
        Reason for this release
        <textarea
          className="mt-1 block min-h-16 w-full rounded-lg border bg-white p-2"
          maxLength={2000}
          onChange={(event) => {
            setReason(event.target.value);
            setFound(undefined);
          }}
          value={reason}
        />
      </label>
      {found ? (
        <div className="space-y-2">
          <p className="m-0 font-semibold">{found.total} items are ready.</p>
          <ul className="m-0 pl-5 text-sm">
            {Object.entries(found.counts).map(([kind, count]) => (
              <li key={kind}>
                {count} {kindName(kind)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={busy || reason.trim().length < 10}
          onClick={() => void send()}
          type="button"
          variant="outline"
        >
          Check what is ready
        </Button>
        {found?.total ? (
          <Button
            disabled={busy}
            onClick={() => void send(found.total)}
            type="button"
          >
            Request publication of {found.total} items
          </Button>
        ) : null}
      </div>
      {message ? (
        <p
          className={`m-0 text-sm ${message.error ? "text-rose-700" : "text-teal-800"}`}
          role={message.error ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
