"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiRequestError } from "@/lib/api/errors";
import {
  gatRequest,
  type GatForms,
  type GatProgress,
  type GatSession,
  type GatResult,
  type GatSaveReceipt,
} from "@/lib/api/gat-preview";

const button =
  "rounded border border-teal-900 px-4 py-2 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2";
function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The request failed. Please retry.";
}
type PendingSave = {
  position: number;
  choice: string;
  expected_revision: number;
  key: string;
};

export function GatPreview({ sessionId }: { sessionId?: string }) {
  const router = useRouter();
  const [forms, setForms] = useState<GatForms | null>(null);
  const [progress, setProgress] = useState<GatProgress | null>(null);
  const [session, setSession] = useState<GatSession | null>(null);
  const [result, setResult] = useState<GatResult | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const confirmedNavigation = useRef(false);
  const [pending, setPending] = useState<PendingSave | null>(null);
  const [conflict, setConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [startPending, setStartPending] = useState<{
    form: string;
    key: string;
  } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const deadline = useRef(0);

  const load = useCallback(async () => {
    const began = performance.now();
    if (sessionId) {
      const value = await gatRequest<GatSession>(`sessions/${sessionId}`);
      deadline.current =
        began +
        Math.max(
          0,
          Date.parse(value.deadline_at) - Date.parse(value.server_time),
        );
      setSeconds(
        Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000)),
      );
      setSession(value);
      setResult(value.result);
    } else {
      const [catalogue, activity] = await Promise.all([
        gatRequest<GatForms>("forms"),
        gatRequest<GatProgress>("progress"),
      ]);
      setForms(catalogue);
      setProgress(activity);
    }
  }, [sessionId]);

  useEffect(() => {
    let active = true;
    load().catch((e) => {
      if (active) setError(message(e));
    });
    return () => {
      active = false;
    };
  }, [load]);
  useEffect(() => {
    if (!session || result) return;
    const timer = setInterval(
      () =>
        setSeconds(
          Math.max(0, Math.ceil((deadline.current - performance.now()) / 1000)),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, [session, result]);
  useEffect(() => {
    if (!pending && !submitting && !startPending) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!confirmedNavigation.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending, submitting, startPending]);

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function start(form: string) {
    const action = startPending ?? { form, key: crypto.randomUUID() };
    setStartPending(action);
    await run(async () => {
      const value = await gatRequest<GatSession>(
        "sessions",
        "POST",
        { form_key: action.form },
        action.key,
      );
      // Replace the landing URL only after the server has acknowledged the pinned session.
      confirmedNavigation.current = true;
      router.push(`/gat-test/${value.session_id}`);
    });
  }

  async function save(action: PendingSave) {
    setPending(action);
    await run(async () => {
      try {
        await gatRequest<GatSaveReceipt>(
          `sessions/${sessionId}/responses/${action.position}`,
          "PUT",
          {
            choice: action.choice,
            expected_revision: action.expected_revision,
          },
          action.key,
        );
        // Fetch the latest version even on receipt replay: a different device may have since saved.
        await load();
        setPending(null);
        setNotice("Saved answers refreshed from the server.");
      } catch (e) {
        if (
          e instanceof ApiRequestError &&
          [
            "gat_response_conflict",
            "gat_idempotency_conflict",
            "gat_session_expired",
            "gat_session_submitted",
          ].includes(e.code)
        )
          setConflict(true);
        throw e;
      }
    });
  }

  async function reload() {
    await run(async () => {
      await load();
      setPending(null);
      setConflict(false);
      setSubmitting(false);
      setConfirmSubmit(false);
      setNotice(
        "Loaded saved answers. Any unconfirmed selection was discarded.",
      );
    });
  }

  async function submit() {
    setSubmitting(true);
    setConfirmSubmit(false);
    await run(async () => {
      const value = await gatRequest<GatResult>(
        `sessions/${sessionId}/submit`,
        "POST",
      );
      setResult(value);
      setSubmitting(false);
    });
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-3xl space-y-6 px-5 py-10"
    >
      <h1 className="text-3xl font-bold">GAT test preview</h1>
      <p className="rounded bg-amber-100 p-4">
        Synthetic questions only. This is a software test, not a validated GAT
        assessment. No live release, readiness band or official equivalence.
      </p>
      <Link
        href="/gat-test"
        className="underline"
        onNavigate={(event) => {
          if (pending || submitting) {
            event.preventDefault();
            setError(
              "Resolve the unconfirmed save or submission before leaving this test.",
            );
          }
        }}
      >
        Test forms and saved sessions
      </Link>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <p>
            Saved answers remain on the server. Unconfirmed selections are not
            stored on this device after leaving the page.
          </p>
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {!session && !forms && (
        <>
          <p>Loading test content…</p>
          {error && (
            <button className={button} disabled={busy} onClick={reload}>
              Retry loading
            </button>
          )}
        </>
      )}
      {!sessionId && forms && (
        <>
          <h2 className="text-xl font-bold">Synthetic test forms</h2>
          <p>
            Test policy: one baseline and one endline attempt; one active
            practice session. These are not approved production eligibility or
            retake rules.
          </p>
          {forms.forms.map((f) => (
            <section key={f.form_key} className="space-y-2 rounded border p-4">
              <h3>{f.title}</h3>
              <p>
                {f.question_count} questions · {f.duration_seconds / 60} minutes
              </p>
              <button
                className={button}
                disabled={
                  busy || (!!startPending && startPending.form !== f.form_key)
                }
                onClick={() => start(f.form_key)}
              >
                {startPending?.form === f.form_key
                  ? "Retry start/resume"
                  : `Start/resume ${f.purpose}`}
              </button>
            </section>
          ))}
          <h2 className="text-xl font-bold">Saved test sessions</h2>
          {progress?.sessions.length === 0 && <p>No sessions yet.</p>}
          <ul>
            {progress?.sessions.map((s) => (
              <li key={s.session_id}>
                <Link className="underline" href={`/gat-test/${s.session_id}`}>
                  {s.purpose} —{" "}
                  {s.status === "submitted" ? "View result" : "Resume"}
                </Link>
                {s.result && ` · ${s.result.score}/${s.result.max_score}`}
              </li>
            ))}
          </ul>
        </>
      )}
      {session && !result && (
        <>
          <h2 className="text-xl font-bold">{session.title}</h2>
          <p>{session.instructions}</p>
          <p aria-label="Time remaining">
            Time remaining: {Math.floor(seconds / 60)}:
            {String(seconds % 60).padStart(2, "0")}
          </p>
          {seconds === 0 && (
            <p role="status">
              Time has ended. Submit the answers already saved on the server.
            </p>
          )}
          {pending && (
            <div role="status">
              <p>
                Unconfirmed selection: question {pending.position}, option{" "}
                {pending.choice}. Saving must be resolved before submission.
              </p>
              {!conflict && (
                <button
                  className={button}
                  disabled={busy}
                  onClick={() => save(pending)}
                >
                  Retry same save
                </button>
              )}
            </div>
          )}
          {conflict && (
            <p role="alert">
              The server state changed. Load saved answers and review them
              before making another selection.
            </p>
          )}
          <button className={button} disabled={busy} onClick={reload}>
            {pending
              ? "Discard unconfirmed selection and load saved answers"
              : "Reload saved answers"}
          </button>
          {session.items.map((item) => (
            <fieldset
              key={item.position}
              disabled={busy || !!pending || submitting || seconds === 0}
              className="space-y-3 rounded border p-4"
            >
              <legend>
                Question {item.position} · {item.marks} marks
              </legend>
              <p>{item.prompt}</p>
              {item.choices.map((c) => (
                <label key={c.key} className="flex min-h-11 items-center gap-3">
                  <input
                    type="radio"
                    name={`question-${item.position}`}
                    value={c.key}
                    checked={
                      (pending?.position === item.position
                        ? pending.choice
                        : item.saved_choice) === c.key
                    }
                    onChange={() =>
                      save({
                        position: item.position,
                        choice: c.key,
                        expected_revision: session.response_revision,
                        key: crypto.randomUUID(),
                      })
                    }
                  />
                  {c.key}: {c.text}
                </label>
              ))}
            </fieldset>
          ))}
          <p>
            {session.items.filter((i) => i.saved_choice !== null).length} of{" "}
            {session.items.length} answers saved.
          </p>
          {submitting ? (
            <button className={button} disabled={busy} onClick={submit}>
              Retry submission
            </button>
          ) : confirmSubmit ? (
            <div>
              <p>
                Submit now? Unanswered questions score zero. Submission freezes
                this attempt.
              </p>
              <button
                className={button}
                disabled={busy || !!pending}
                onClick={submit}
              >
                Confirm submission
              </button>
              <button
                className={button}
                onClick={() => setConfirmSubmit(false)}
              >
                Keep working
              </button>
            </div>
          ) : (
            <button
              className={button}
              disabled={busy || !!pending}
              onClick={() => setConfirmSubmit(true)}
            >
              Finish test
            </button>
          )}
        </>
      )}
      {result && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Synthetic test result</h2>
          <p>
            Score: {result.score} / {result.max_score} ({result.percentage}%)
          </p>
          <p>
            {result.answered} answered; {result.unanswered} unanswered.
          </p>
          {result.timed_out && (
            <p>
              Submitted after the deadline; only previously saved answers were
              scored.
            </p>
          )}
          <ul>
            {result.families.map((f) => (
              <li key={f.family}>
                {f.family}: {f.score}/{f.max_score}
              </li>
            ))}
          </ul>
          <p>This result is for software verification only.</p>
        </section>
      )}
    </main>
  );
}
