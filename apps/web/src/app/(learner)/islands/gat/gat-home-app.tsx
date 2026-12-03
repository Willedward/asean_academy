"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { ApiRequestError } from "@/lib/api/errors";
import {
  gatLiveRequest,
  gatRequest,
  type GatPracticeSession,
  type GatSession,
  type GatSetSession,
} from "@/lib/api/gat-preview";
import type { GatHomeView } from "@/living-islands/screens/gat/gat-live-view";
import { GatHomeLive } from "@/living-islands/screens/gat/gat-test-live";

import { GatFrame } from "./gat-frame";

/** Opening this page never starts anything: only its buttons do. */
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
  /* one key per button until it opens, so pressing it again after a lost reply
     opens the same session instead of asking for another */
  const keys = useRef(new Map<string, string>());

  const open = (id: string) =>
    router.push(`/islands/gat/${encodeURIComponent(id)}`);

  async function start(
    button: string,
    request: (key: string) => Promise<{ session_id: string }>,
    go: (id: string) => void,
  ) {
    if (busy) return;
    setBusy(button);
    setError(null);
    const key = keys.current.get(button) ?? crypto.randomUUID();
    keys.current.set(button, key);
    try {
      const session = await request(key);
      keys.current.delete(button);
      go(session.session_id);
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
        onStart={(form) =>
          void start(
            form,
            (key) =>
              home.synthetic
                ? gatRequest<GatSession>(
                    "sessions",
                    "POST",
                    { form_key: form },
                    key,
                  )
                : gatLiveRequest<GatSetSession>(
                    "test-sessions",
                    "POST",
                    undefined,
                    key,
                  ),
            open,
          )
        }
        onPractise={(type) =>
          void start(
            type,
            (key) =>
              gatLiveRequest<GatPracticeSession>(
                "practice-sessions",
                "POST",
                { type_key: type },
                key,
              ),
            (id) =>
              router.push(`/islands/gat/practice/${encodeURIComponent(id)}`),
          )
        }
        onOpen={open}
        onBack={() => router.push("/islands")}
      />
    </GatFrame>
  );
}
