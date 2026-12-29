"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getEnglishDiagnosticResult,
  saveEnglishMockComposition,
  type EnglishDiagnosticSessionResponse as Session,
} from "@/lib/api/english";

function formatClock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

// Anchor to the API clock. A sleeping tab catches up on its next tick.
// Neither the device's timezone nor refreshing the page sets a new deadline.
function useServerTime(serverNow?: string | null) {
  const [sample, setSample] = useState({ stamp: serverNow, elapsed: 0 });
  useEffect(() => {
    if (!serverNow) return;
    const start = Date.now();
    const tick = () =>
      setSample({ stamp: serverNow, elapsed: Date.now() - start });
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [serverNow]);
  return serverNow
    ? Date.parse(serverNow) + (sample.stamp === serverNow ? sample.elapsed : 0)
    : 0;
}

export function useMockClock(
  session: Session | undefined,
  busy: boolean,
  reload: () => void,
) {
  const deadline = session?.status === "active" && session.deadline_at;
  const now = useServerTime(deadline ? session?.server_now : null);
  const seconds =
    deadline && now
      ? Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000))
      : null;
  const expired = seconds === 0;
  const requested = useRef(false);
  useEffect(() => {
    if (!expired) requested.current = false;
    else if (!busy && !requested.current) {
      requested.current = true;
      reload();
    }
  }, [busy, expired, reload]);
  return {
    expired,
    label: seconds === null ? undefined : formatClock(seconds) + " left",
  };
}

export function CompositionPaper({ session }: { session: Session }) {
  const [updated, setUpdated] = useState<Session | null>(null);
  const current =
    updated?.session_id === session.session_id ? updated : session;
  const paper = current.composition;
  const now = useServerTime(paper ? current.server_now : null);
  const starts = paper ? Date.parse(paper.starts_at) : 0;
  const ends = paper ? Date.parse(paper.ends_at) : 0;
  const waiting = now < starts;
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const fetchTopics = paper && !waiting && now < ends && !paper.narrative;
  useEffect(() => {
    if (!fetchTopics) return;
    let live = true;
    getEnglishDiagnosticResult(session.session_id).then(
      (result) => {
        if (!live) return;
        setUpdated(result);
        setError(!result.composition?.narrative);
      },
      () => {
        if (live) setError(true);
      },
    );
    return () => {
      live = false;
    };
  }, [fetchTopics, session.session_id, retry]);
  if (!paper) return null;
  const time = formatClock(
    Math.max(0, Math.ceil(((waiting ? starts : ends) - now) / 1000)),
  );
  return (
    <section
      className="rounded-2xl border-2 border-[#0f3d40] bg-white p-5 text-[#0f3d40]"
      aria-label="Composition"
    >
      <h2 className="text-xl font-bold">Paper 2 · Composition</h2>
      {waiting ? (
        <>
          <p className="font-bold tabular-nums" role="timer">
            Break · {time} until writing begins
          </p>
          <p>
            Stay here for the two topics. After the 10-minute break you have 30
            minutes to type about 300 words. Leaving this page won’t pause the
            clock.
          </p>
        </>
      ) : paper.narrative || now >= ends || paper.submitted_at ? (
        <WritingDesk
          sessionId={session.session_id}
          paper={paper}
          time={time}
          remaining={ends - now}
        />
      ) : error ? (
        <button
          type="button"
          className="underline"
          onClick={() => {
            setError(false);
            setRetry((n) => n + 1);
          }}
        >
          Topics unavailable. Try again
        </button>
      ) : (
        <p>Loading topics…</p>
      )}
    </section>
  );
}

type Paper = NonNullable<Session["composition"]>;
function WritingDesk({
  sessionId,
  paper,
  time,
  remaining,
}: {
  sessionId: string;
  paper: Paper;
  time: string;
  remaining: number;
}) {
  const [saved, setSaved] = useState(paper);
  const [topic, setTopic] = useState(paper.topic);
  const [text, setText] = useState(paper.text ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const closed = remaining <= 0 || !!saved.submitted_at;
  const dirty = !!topic && (text !== saved.text || topic !== saved.topic);
  const latest = useRef({ topic, text });
  useEffect(() => {
    latest.current = { topic, text };
  }, [topic, text]);
  const save = useCallback(
    async (submit: boolean) => {
      const draft = latest.current;
      if (!draft.topic || busy || closed) return;
      setBusy(true);
      setError("");
      try {
        const result = await saveEnglishMockComposition(sessionId, {
          topic: draft.topic,
          text: draft.text,
          version: saved.version ?? 0,
          submit,
        });
        if (!result.composition) throw new Error("Could not confirm the save.");
        setSaved(result.composition);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Check your connection.");
      } finally {
        setBusy(false);
        setConfirm(false);
      }
    },
    [sessionId, busy, closed, saved.version],
  );

  // Throttle rather than debounce so continuous typing is saved too.
  const urgent = remaining < 5000;
  useEffect(() => {
    if (!dirty || busy || closed || error) return;
    const timer = window.setTimeout(
      () => void save(false),
      urgent ? 100 : 1000,
    );
    return () => window.clearTimeout(timer);
  }, [dirty, busy, closed, error, urgent, save]);

  if (closed)
    return (
      <>
        <p role="status">
          {busy
            ? "Checking submission…"
            : saved.text?.trim()
              ? "Composition submitted."
              : "Time is up. No composition was saved."}
        </p>
        {dirty && (
          <p>
            Some changes were not confirmed. Reload to check the final text.
          </p>
        )}
        {saved.text && (
          <details>
            <summary>View saved composition · {saved.topic}</summary>
            <p className="whitespace-pre-wrap break-words">{saved.text}</p>
          </details>
        )}
      </>
    );
  return (
    <>
      <div className="sticky top-0 z-10 bg-white py-2 font-bold tabular-nums">
        <span role="timer">{time} left to write</span> ·{" "}
        {text.trim() ? text.trim().split(/\s+/).length : 0} words
      </div>
      <p>
        Choose one topic and type about 300 words. Your last saved draft is
        submitted when time runs out. This paper is separate from the 60 marks
        for Paper 1.
      </p>
      <fieldset disabled={confirm} className="my-4 space-y-3">
        <legend className="sr-only">Composition topic</legend>
        {(["narrative", "discursive"] as const).map((key) => (
          <label
            key={key}
            className="block cursor-pointer rounded-xl border p-3"
          >
            <input
              type="radio"
              name="composition-topic"
              checked={topic === key}
              onChange={() => setTopic(key)}
            />{" "}
            <strong>
              {key === "narrative"
                ? "Narrative / descriptive"
                : "Expository / discursive"}
            </strong>
            <span className="block">{paper[key]}</span>
          </label>
        ))}
      </fieldset>
      <textarea
        aria-label="Your composition"
        className="w-full rounded-xl border p-3"
        rows={14}
        disabled={!topic || confirm}
        spellCheck={false}
        autoCorrect="off"
        maxLength={12000}
        placeholder={topic ? "Begin writing here…" : "Choose a topic first"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p role="status">
        {busy
          ? "Saving…"
          : error
            ? "Not saved. " + error
            : dirty
              ? "Unsaved changes"
              : saved.version
                ? "Draft saved"
                : ""}
      </p>
      {error && (
        <button
          type="button"
          className="underline"
          onClick={() => void save(false)}
        >
          Retry save
        </button>
      )}
      {confirm && (
        <p>Submit now? You won’t be able to edit your composition again.</p>
      )}
      <button
        type="button"
        className="mt-3 rounded-xl bg-[#0f3d40] px-5 py-3 text-white disabled:opacity-50"
        disabled={busy || !topic || !text.trim()}
        onClick={() => (confirm ? void save(true) : setConfirm(true))}
      >
        {confirm ? "Confirm submission" : "Submit composition"}
      </button>
      {confirm && (
        <button
          type="button"
          className="ml-4 underline"
          disabled={busy}
          onClick={() => setConfirm(false)}
        >
          Keep writing
        </button>
      )}
    </>
  );
}
