"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { ApiRequestError } from "@/lib/api/errors";
import { gatRequest, type GatSession } from "@/lib/api/gat-preview";
import type { GatHomeView } from "@/living-islands/screens/gat/gat-live-view";
import { GatHomeLive } from "@/living-islands/screens/gat/gat-test-live";

import { GatFrame } from "./gat-frame";

/** Opening this page never starts a test: only the Start button does. */
export function GatHomeApp({
  studentId,
  today,
  home,
}: {
  studentId: string;
  today: string;
  home: GatHomeView;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /* one key per form until it opens, so pressing Start again after a lost reply
     opens the same test instead of asking for another */
  const keys = useRef(new Map<string, string>());

  const open = (id: string) =>
    router.push(`/islands/gat/${encodeURIComponent(id)}`);

  async function start(formKey: string) {
    if (busy) return;
    setBusy(formKey);
    setError(null);
    const key = keys.current.get(formKey) ?? crypto.randomUUID();
    keys.current.set(formKey, key);
    try {
      const session = await gatRequest<GatSession>(
        "sessions",
        "POST",
        { form_key: formKey },
        key,
      );
      keys.current.delete(formKey);
      open(session.session_id);
    } catch (e) {
      setError(
        e instanceof ApiRequestError
          ? e.message
          : "We could not reach the server. Press the button again to carry on.",
      );
      setBusy(null);
    }
  }

  return (
    <GatFrame studentId={studentId} today={today}>
      <GatHomeLive
        home={home}
        busy={busy}
        error={error}
        onStart={(key) => void start(key)}
        onOpen={open}
        onBack={() => router.push("/islands")}
      />
    </GatFrame>
  );
}
