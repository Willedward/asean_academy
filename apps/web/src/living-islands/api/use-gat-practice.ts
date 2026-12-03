"use client";
/* ------------------------------------------------------------------------------------------------
 * One untimed GAT practice on the server (4 Dec 2026). App only.
 * The server marks each answer and only then sends the right one. An answer is final, and sending the same one again
 * gives the same marking, so "Check" can always be pressed again after a lost reply.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import { gatLiveRequest, type GatPracticeAnswer, type GatPracticeSession } from "@/lib/api/gat-preview";

import type { GatPracticeState } from "../screens/gat/gat-live-view";
import { gatPracticeFromApi } from "./gat";

export function useGatPractice(sessionId: string, request: typeof gatLiveRequest = gatLiveRequest): GatPracticeState {
  const [session, setSession] = useState<GatPracticeSession | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const path = `practice-sessions/${encodeURIComponent(sessionId)}`;

  const run = useCallback(async (work: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    try { await work(); } catch (e) {
      setError(e instanceof ApiRequestError
        ? e.code === "gat_session_not_found" ? "We could not find this practice." : e.message
        : "We could not reach the server. Check your connection, then try again.");
    } finally { inFlight.current = false; setBusy(false); }
  }, []);
  const load = useCallback(async () => setSession(await request<GatPracticeSession>(path)), [path, request]);
  useEffect(() => { void run(load); }, [load, run]);

  return {
    title: session?.type_name ?? null,
    items: session ? gatPracticeFromApi(session) : [],
    busy, error,
    reload: () => void run(load),
    answer: (position, choice) => void run(async () => {
      try {
        const marked = await request<GatPracticeAnswer>(`${path}/answers/${position}`, "PUT", { choice });
        setSession((s) => s && { ...s, status: marked.status, items: s.items.map((i) => (i.position === position ? { ...i, feedback: marked.feedback } : i)) });
      } catch (e) {
        /* answered before, in another tab or by a lost reply: show what the server marked */
        if (e instanceof ApiRequestError && e.code === "gat_answer_final") await load();
        else throw e;
      }
    }),
  };
}
