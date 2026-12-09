"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  MathContent,
  type ContentAsset,
  type ContentBlock,
} from "@/components/math-content";

type Result = {
  marks_awarded: number;
  marks_available: number;
  expired: boolean;
};
type Saved = { answers: Record<string, string>; flagged: boolean };
type Item = {
  stem: ContentBlock[];
  assets: ContentAsset[];
  total_marks: number;
  parts: {
    position: number;
    label: string;
    prompt: ContentBlock[];
    marks: number;
    input_placeholder: string;
    exact_form: boolean;
  }[];
};
type Session = {
  session_id: string;
  title: string;
  instructions: string;
  status: string;
  deadline_at: string;
  server_time: string;
  response_revision: number;
  items: Item[];
  answers: Record<string, Saved>;
  result: Result | null;
};
type Availability = {
  available: boolean;
  open_session_id?: string | null;
  paper?: {
    title: string;
    question_count: number;
    marks: number;
    duration_seconds: number;
  };
  history: { session_id: string; started_at: string; result: Result }[];
};
const EMPTY: Saved = { answers: {}, flagged: false };
const BUTTON =
  "min-h-11 rounded-xl border border-[#0f3d40] px-4 py-2 font-semibold disabled:opacity-50";

async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const response = await fetch(`/api/v1/maths-mocks${path}`, {
    method,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(
      data.error?.message ??
        data.detail?.message ??
        "The request failed. Try again.",
    );
  return data as T;
}

/** Shared entry for each year's island and the live Practise page; absent while closed. */
export function MathsMockLink() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    api<Availability>("/availability")
      .then((data) => {
        if (active) setAvailable(data.available || !!data.open_session_id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!available) return null;
  return (
    <section className="space-y-3 rounded-3xl border bg-white p-6">
      <h2 className="text-xl font-bold">Maths mock: Sec 3 entry</h2>
      <p>A timed paper covering both years, including mixed problems.</p>
      <Link className={`${BUTTON} inline-block`} href="/islands/maths/mocks">
        Open maths mock
      </Link>
    </section>
  );
}

export function MathsMockLive() {
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [position, setPosition] = useState(1);
  const [draft, setDraft] = useState<Saved>(EMPTY);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const busyRef = useRef(false);
  const startKey = useRef<string | null>(null);

  const receive = useCallback((next: Session, at = 1) => {
    setSession(next);
    setPosition(at);
    setDraft(next.answers[String(at)] ?? EMPTY);
    setDirty(false);
    window.history.replaceState(
      null,
      "",
      `?session=${encodeURIComponent(next.session_id)}`,
    );
  }, []);
  const run = useCallback(async (action: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try again.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);
  const load = useCallback(
    () =>
      run(async () => {
        const id = new URLSearchParams(window.location.search).get("session");
        if (id)
          receive(await api<Session>(`/sessions/${encodeURIComponent(id)}`));
        else setAvailability(await api<Availability>("/availability"));
      }),
    [receive, run],
  );
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!session || session.status !== "in_progress") return;
    const end =
      performance.now() +
      Math.max(
        0,
        Date.parse(session.deadline_at) - Date.parse(session.server_time),
      );
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setSeconds(left);
      if (!left && !busyRef.current)
        void run(async () =>
          receive(
            await api<Session>(`/sessions/${session.session_id}`),
            position,
          ),
        );
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session, position, receive, run]);

  async function save() {
    if (!session) throw new Error("Open the paper first.");
    if (!dirty) {
      const refreshed = await api<Session>(`/sessions/${session.session_id}`);
      receive(refreshed, position);
      return refreshed;
    }
    const next = await api<Session>(
      `/sessions/${session.session_id}/responses/${position}`,
      "PUT",
      { ...draft, expected_revision: session.response_revision },
    );
    receive(next, position);
    return next;
  }
  function move(at: number) {
    void run(async () => {
      const next = await save();
      receive(next, at);
    });
  }
  const item = session?.items[position - 1];
  const scope = session
    ? { kind: "maths_mock" as const, stableKey: session.session_id }
    : undefined;
  const answered =
    session?.items.filter((q, index) =>
      q.parts.every((part) =>
        session.answers[String(index + 1)]?.answers[
          String(part.position)
        ]?.trim(),
      ),
    ).length ?? 0;

  return (
    <main
      id="main-content"
      className="mx-auto max-w-4xl space-y-6 p-4 text-[#0f3d40] sm:p-8"
    >
      <Link href="/islands" className="underline">
        Back to the map
      </Link>
      <h1 className="text-3xl font-bold">Maths mock: Sec 3 entry</h1>
      {error && (
        <div role="alert" className="space-y-2 rounded-xl bg-red-50 p-4">
          <p>{error}</p>
          <button
            className={BUTTON}
            disabled={busy}
            onClick={() => void load()}
          >
            Reload saved paper
          </button>
        </div>
      )}
      {!session && !availability && !error && (
        <p role="status">Loading maths mocks…</p>
      )}
      {!session && availability && (
        <section className="space-y-4 rounded-3xl border bg-white p-6">
          {availability.paper && (
            <>
              <h2 className="text-xl font-bold">{availability.paper.title}</h2>
              <p>
                {availability.paper.question_count} questions ·{" "}
                {availability.paper.marks} marks ·{" "}
                {availability.paper.duration_seconds / 60} minutes
              </p>
              <p>
                Use paper for working and enter final answers for every part. No
                calculator, hints or tutor. The timer continues if you leave.
                Some ordinary practice questions may appear again.
              </p>
              <p>
                Results score final answers only; written working is not marked.
                This practice format follows past candidates’ reports.
              </p>
            </>
          )}
          {availability.open_session_id ? (
            <button
              className={BUTTON}
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  receive(
                    await api<Session>(
                      `/sessions/${availability.open_session_id}`,
                    ),
                  ),
                )
              }
            >
              Resume maths mock
            </button>
          ) : availability.available ? (
            <button
              className={BUTTON}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  startKey.current ??= crypto.randomUUID();
                  receive(
                    await api<Session>(
                      "/sessions",
                      "POST",
                      undefined,
                      startKey.current,
                    ),
                  );
                })
              }
            >
              Start timed mock
            </button>
          ) : (
            <p>Maths mocks are not open yet.</p>
          )}
          {availability.history.length > 0 && (
            <>
              <h2 className="text-xl font-bold">Previous attempts</h2>
              <ul className="space-y-2">
                {availability.history.map((attempt) => (
                  <li key={attempt.session_id}>
                    <button
                      className={`${BUTTON} text-left`}
                      disabled={busy}
                      onClick={() =>
                        void run(async () =>
                          receive(
                            await api<Session>(
                              `/sessions/${attempt.session_id}`,
                            ),
                          ),
                        )
                      }
                    >
                      {new Date(attempt.started_at).toLocaleDateString()} ·{" "}
                      {attempt.result.marks_awarded}/
                      {attempt.result.marks_available} marks
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      {session?.result && (
        <section
          className="space-y-4 rounded-3xl border bg-white p-6"
          aria-label="Mock result"
        >
          <h2 className="text-2xl font-bold">
            {session.result.expired ? "Time is up" : "Mock complete"}
          </h2>
          <p className="text-2xl">
            {session.result.marks_awarded} / {session.result.marks_available}{" "}
            marks
          </p>
          <p>
            Final answers scored. Your written working has not been marked. This
            result does not change lesson mastery, checkpoints, your plan or Try
            again.
          </p>
          <Link href="/islands/mixed/1" className="block underline">
            Secondary 1 Mixed problems
          </Link>
          <Link href="/islands/mixed/2" className="block underline">
            Secondary 2 Mixed problems
          </Link>
          <a href="/islands/maths/mocks" className="block underline">
            Back to maths mocks
          </a>
        </section>
      )}
      {session?.status === "in_progress" && item && (
        <>
          <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#e5f1ef] p-4">
            <p aria-label="Time remaining">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}{" "}
              remaining
            </p>
            <p>
              {answered}/{session.items.length} questions saved with all parts
              answered
            </p>
          </div>
          <p className="text-sm">
            {session.instructions} Save your answer before leaving this page.
          </p>
          <nav aria-label="Questions" className="flex flex-wrap gap-2">
            {session.items.map((_, index) => (
              <button
                className={BUTTON}
                disabled={busy}
                key={index}
                aria-current={position === index + 1 ? "step" : undefined}
                onClick={() => move(index + 1)}
              >
                {index + 1}
                {session.answers[String(index + 1)]?.flagged ? " ⚑" : ""}
              </button>
            ))}
          </nav>
          <section className="space-y-5 rounded-3xl border bg-white p-5 sm:p-8">
            <h2 className="text-2xl font-bold">
              Question {position} of {session.items.length}
            </h2>
            <p>{item.total_marks} marks</p>
            <div>
              <MathContent
                blocks={item.stem}
                assets={item.assets}
                assetScope={scope}
              />
            </div>
            <fieldset disabled={busy} className="space-y-5">
              {item.parts.map((part) => (
                <div className="space-y-2" key={part.position}>
                  <div>
                    <strong>{part.label} </strong>
                    <MathContent
                      blocks={part.prompt}
                      assets={item.assets}
                      assetScope={scope}
                    />
                    <span> ({part.marks} marks)</span>
                  </div>
                  <label className="block" htmlFor={`answer-${part.position}`}>
                    Answer {part.label || part.position}
                    {part.exact_form ? " (exact form)" : ""}
                  </label>
                  <input
                    id={`answer-${part.position}`}
                    className="min-h-12 w-full rounded-xl border border-[#819b99] px-4"
                    maxLength={500}
                    value={draft.answers[String(part.position)] ?? ""}
                    placeholder={part.input_placeholder}
                    onChange={(event) => {
                      setDraft({
                        ...draft,
                        answers: {
                          ...draft.answers,
                          [String(part.position)]: event.target.value,
                        },
                      });
                      setDirty(true);
                    }}
                  />
                </div>
              ))}
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={draft.flagged}
                  onChange={(event) => {
                    setDraft({ ...draft, flagged: event.target.checked });
                    setDirty(true);
                  }}
                />
                Flag to revisit
              </label>
            </fieldset>
            <p role="status">
              {busy ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className={BUTTON}
                disabled={busy || position === 1}
                onClick={() => move(position - 1)}
              >
                Previous
              </button>
              <button
                className={`${BUTTON} bg-[#0f3d40] text-white`}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await save();
                  })
                }
              >
                Save answer
              </button>
              <button
                className={BUTTON}
                disabled={busy || position === session.items.length}
                onClick={() => move(position + 1)}
              >
                Save and next
              </button>
            </div>
          </section>
          {!confirm ? (
            <button
              className={BUTTON}
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Finish mock
            </button>
          ) : (
            <section
              aria-label="Confirm submission"
              className="space-y-3 rounded-xl border p-5"
            >
              <p>
                Submit all saved answers? Unanswered parts receive zero marks.
                You cannot change answers afterwards.
              </p>
              <button
                className={`${BUTTON} mr-3 bg-[#0f3d40] text-white`}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const current = await save();
                    receive(
                      await api<Session>(
                        `/sessions/${current.session_id}/submit`,
                        "POST",
                      ),
                    );
                    setConfirm(false);
                  })
                }
              >
                Submit mock
              </button>
              <button
                className={BUTTON}
                disabled={busy}
                onClick={() => setConfirm(false)}
              >
                Keep working
              </button>
            </section>
          )}
        </>
      )}
    </main>
  );
}
