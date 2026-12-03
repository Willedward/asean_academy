"use client";
/* ------------------------------------------------------------------------------------------------
 * One timed GAT test on the server (port slice 10, 3 Dec 2026). App only. The same rules for the real sets ("live") and
 * the synthetic test preview: only the paths and the shape of a question differ.
 * - The server holds the deadline. The countdown starts when the request was sent, so it never shows more time than
 *   there is, and a reload cannot add any.
 * - Every choice is saved at once. Until the server confirms it nothing else can change, and Retry sends exactly the
 *   same request (same idempotency key), so a lost reply can't save twice.
 * - If another device changed the answers, or time ran out, the server's answers are loaded before going on.
 * ---------------------------------------------------------------------------------------------- */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import { gatLiveRequest, gatRequest, type GatResult, type GatSaveReceipt, type GatSession, type GatSetResult, type GatSetSession } from "@/lib/api/gat-preview";

import type { GatSessionState } from "../screens/gat/gat-live-view";
import { gatResultFromApi, gatSetFromApi, gatSetResultFromApi, gatTestFromApi } from "./gat";

type Session = GatSession | GatSetSession;
type Result = GatResult | GatSetResult;
/* each source answers with its own shape, so the field that only one of them has tells them apart */
const testView = (s: Session) => ("is_retake" in s ? gatSetFromApi(s) : gatTestFromApi(s));
const resultView = (r: Result) => ("is_retake" in r ? gatSetResultFromApi(r) : gatResultFromApi(r));

type Request = typeof gatRequest;
interface PendingSave { position: number; choice: string; expected_revision: number; key: string }

/** The saved answers on the server are not what this tab thought. */
const STALE = new Set(["gat_response_conflict", "gat_idempotency_conflict", "gat_session_expired", "gat_session_submitted"]);

export const GAT_NOT_FOUND = "We could not find this test.";
function message(error: unknown): string {
  if (error instanceof ApiRequestError) return error.code === "gat_session_not_found" ? GAT_NOT_FOUND : error.message;
  return "We could not reach the server. Check your connection, then try again.";
}

export function useGatSession(sessionId: string, source: "live" | "preview" = "preview", request: Request = source === "live" ? gatLiveRequest : gatRequest): GatSessionState {
  const [session, setSession] = useState<Session | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingSave | null>(null);
  const [conflict, setConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const deadline = useRef(0);
  const path = `${source === "live" ? "test-sessions" : "sessions"}/${encodeURIComponent(sessionId)}`;

  const tick = useCallback(() => setSeconds(Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000))), []);

  const load = useCallback(async () => {
    const began = performance.now();
    const value = await request<Session>(path);
    deadline.current = began + Math.max(0, Date.parse(value.deadline_at) - Date.parse(value.server_time));
    tick();
    setSession(value);
    setResult(value.result ?? null);
  }, [path, request, tick]);

  const run = useCallback(async (work: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    try { await work(); } catch (e) { setError(message(e)); } finally { inFlight.current = false; setBusy(false); }
  }, []);

  useEffect(() => { void run(load); }, [load, run]);

  const running = !!session && !result;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [running, tick]);

  /* an answer or a hand-in the server has not confirmed: warn before the page closes */
  const unconfirmed = !!pending || submitting;
  useEffect(() => {
    if (!unconfirmed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unconfirmed]);

  const save = (action: PendingSave) => {
    if (inFlight.current) return;
    setPending(action);
    void run(async () => {
      try {
        await request<GatSaveReceipt>(`${path}/responses/${action.position}`, "PUT", { choice: action.choice, expected_revision: action.expected_revision }, action.key);
        /* read it back: another device may have saved since, also when this was a replay */
        await load();
        setPending(null);
      } catch (e) {
        if (e instanceof ApiRequestError && STALE.has(e.code)) setConflict(true);
        throw e;
      }
    });
  };

  return {
    test: session ? testView(session) : null,
    result: result ? resultView(result) : null,
    seconds, busy, error, conflict, submitting,
    pending: pending ? { position: pending.position, choice: pending.choice } : null,
    choose: (position, choice) => {
      if (!session || result || pending || submitting || conflict || seconds <= 0) return;
      save({ position, choice, expected_revision: session.response_revision, key: crypto.randomUUID() });
    },
    retrySave: () => { if (pending && !conflict) save(pending); },
    reload: () => void run(async () => { await load(); setPending(null); setConflict(false); setSubmitting(false); }),
    submit: () => {
      if (pending || inFlight.current) return;
      setSubmitting(true);
      void run(async () => { setResult(await request<Result>(`${path}/submit`, "POST")); setSubmitting(false); });
    },
  };
}
