"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  MathContent,
  type ContentAsset,
  type ContentBlock,
} from "@/components/math-content";

import { RS } from "../../components/route-shell-styles";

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
  paper_key: string;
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
type Paper = {
  paper_key: string;
  title: string;
  available: boolean;
  question_count: number;
  marks: number;
  duration_seconds: number;
  open_session_id?: string | null;
  history: { session_id: string; started_at: string; result: Result }[];
};
type Availability = { available: boolean; papers: Paper[] };
const EMPTY: Saved = { answers: {}, flagged: false };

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

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The entry on the live Practise page; absent while mocks are closed. Never shown on an island. */
export function MathsMockLink() {
  const [papers, setPapers] = useState<Paper[] | null>(null);
  useEffect(() => {
    let active = true;
    api<Availability>("/availability")
      .then((data) => {
        if (active && data.available) setPapers(data.papers);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!papers?.length) return null;
  const open = papers.filter((p) => p.open_session_id).length;
  return (
    <div className="rounded-[18px] border border-[#e4e1d8] bg-white p-5">
      <h2 className="text-[21px] font-bold">Maths mocks</h2>
      <p className="mt-2 text-[15px]">
        {papers.length} timed Sec 3-entry papers covering both years, including
        mixed problems.
        {open ? ` ${open} in progress.` : ""}
      </p>
      <Link
        className="mt-4 inline-flex min-h-11 items-center rounded-[12px] bg-[#0f3d40] px-5 font-bold text-white"
        href="/islands/maths/mocks"
      >
        Open maths mocks
      </Link>
    </div>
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
  const startKeys = useRef<Record<string, string>>({});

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
  const openSession = (id: string) =>
    void run(async () =>
      receive(await api<Session>(`/sessions/${encodeURIComponent(id)}`)),
    );
  const start = (paper: string) =>
    void run(async () => {
      startKeys.current[paper] ??= crypto.randomUUID();
      receive(
        await api<Session>(
          "/sessions",
          "POST",
          { paper_key: paper },
          startKeys.current[paper],
        ),
      );
    });
  const item = session?.items[position - 1];
  const scope = session
    ? { kind: "maths_mock" as const, stableKey: session.session_id }
    : undefined;
  const isAnswered = (index: number) =>
    !!session?.items[index]?.parts.every((part) =>
      session.answers[String(index + 1)]?.answers[
        String(part.position)
      ]?.trim(),
    );
  const answered =
    session?.items.filter((_, index) => isAnswered(index)).length ?? 0;
  const lowTime = seconds > 0 && seconds <= 300;

  return (
    <div className={RS.page}>
      {!session?.status || session.status !== "in_progress" ? (
        <a
          href={session ? "/islands/maths/mocks" : "/islands?page=practise"}
          className={RS.back}
        >
          ‹ Back to {session ? "maths mocks" : "Practise"}
        </a>
      ) : null}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-[1rem] border border-[#f0c4b4] bg-[#fbe4dc] px-4 py-3 text-[#8a3418]"
        >
          <p className="m-0">{error}</p>
          <button
            type="button"
            className={RS.quiet}
            disabled={busy}
            onClick={() => void load()}
          >
            Reload saved paper
          </button>
        </div>
      )}
      {!session && (
        <div className="flex flex-col gap-1">
          <p className={RS.eyebrow}>Practise · Sec 3 entry</p>
          <h1 className={RS.title}>Maths mocks</h1>
          <p className={RS.lead}>
            Four timed papers. Each is 120 minutes and 80 marks, half Secondary 1
            and half Secondary 2, with easy, mixed and hard questions.
          </p>
        </div>
      )}
      {!session && !availability && !error && (
        <p role="status" className={RS.small}>
          Loading maths mocks…
        </p>
      )}
      {!session && availability && (
        <>
          {availability.papers.length === 0 && (
            <section className={RS.card}>
              <p className={RS.text}>Maths mocks are not open yet.</p>
            </section>
          )}
          <ul
            aria-label="Maths mock papers"
            className="m-0 grid list-none gap-4 p-0 md:grid-cols-2"
          >
            {availability.papers.map((paper) => {
              const best = paper.history.reduce<Result | null>(
                (top, attempt) =>
                  !top || attempt.result.marks_awarded > top.marks_awarded
                    ? attempt.result
                    : top,
                null,
              );
              return (
                <li key={paper.paper_key} className={RS.card}>
                  <span className={paper.open_session_id ? RS.chip : best ? RS.done : RS.chip}>
                    {paper.open_session_id
                      ? "In progress"
                      : best
                        ? `Best ${best.marks_awarded} / ${best.marks_available}`
                        : "Not started"}
                  </span>
                  <h2 className={RS.h2}>{paper.title}</h2>
                  <p className={RS.small}>
                    {paper.question_count} questions · {paper.marks} marks ·{" "}
                    {paper.duration_seconds / 60} minutes
                  </p>
                  {paper.open_session_id ? (
                    <button
                      type="button"
                      className={RS.primary}
                      disabled={busy}
                      onClick={() => openSession(paper.open_session_id!)}
                    >
                      Resume {paper.title.split(":")[0]}
                    </button>
                  ) : paper.available ? (
                    <button
                      type="button"
                      className={RS.primary}
                      disabled={busy}
                      onClick={() => start(paper.paper_key)}
                    >
                      Start {paper.title.split(":")[0]}
                    </button>
                  ) : (
                    <p className={RS.small}>This paper is closed.</p>
                  )}
                  {paper.history.length > 0 && (
                    <div className="flex flex-col gap-1.5 border-t border-[#e4e1d8] pt-2.5">
                      <h3 className="m-0 text-[13px] font-extrabold text-[#4e6667]">
                        Past attempts
                      </h3>
                      <ul className="m-0 flex list-none flex-col gap-1 p-0">
                        {paper.history.map((attempt) => (
                          <li key={attempt.session_id}>
                            <button
                              type="button"
                              className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] bg-[#fbfaf7] px-3 text-left text-[14px] font-bold text-[#0f3d40] hover:bg-[#f6f4ee] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink"
                              disabled={busy}
                              onClick={() => openSession(attempt.session_id)}
                            >
                              <span>
                                {new Date(attempt.started_at).toLocaleDateString()}
                              </span>
                              <span>
                                {attempt.result.marks_awarded} /{" "}
                                {attempt.result.marks_available} marks
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <section className={RS.sea}>
            <h2 className={RS.h2}>Before you start</h2>
            <p className={RS.text}>
              Use paper for working and enter the final answer for every part.
              No calculator, hints or tutor. The timer keeps running if you
              leave, and you can resume where you stopped. Only final answers
              are marked; your working is not. Results do not change your
              lessons, checkpoints or plan.
            </p>
          </section>
        </>
      )}
      {session?.result && (
        <section className={RS.card} aria-label="Mock result">
          <p className={RS.eyebrow}>{session.title}</p>
          <h1 className={`${RS.title}`}>
            {session.result.expired ? "Time is up" : "Mock complete"}
          </h1>
          <p className="li-display m-0 text-[44px] leading-none text-[#0f3d40]">
            {session.result.marks_awarded}
            <span className="text-[24px] text-[#4e6667]">
              {" "}
              / {session.result.marks_available} marks
            </span>
          </p>
          <p className={RS.text}>
            Final answers scored. Your written working has not been marked. This
            result does not change lesson mastery, checkpoints, your plan or Try
            again.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <a href="/islands/maths/mocks" className={RS.primary}>
              Back to maths mocks
            </a>
            <a href="/islands?page=practise" className={RS.quiet}>
              Back to Practise
            </a>
          </div>
        </section>
      )}
      {session?.status === "in_progress" && item && (
        <>
          <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e1d8] bg-[#fffaf0]/95 px-4 py-2.5 md:-mx-8 md:px-8">
            <div className="flex min-w-0 flex-col">
              <p className={RS.eyebrow}>{session.title}</p>
              <p className="m-0 text-[14px] font-bold text-[#4e6667]">
                {answered} of {session.items.length} questions fully answered
              </p>
            </div>
            <p
              aria-label="Time remaining"
              className={`m-0 rounded-full px-3.5 py-1.5 text-[18px] font-black tabular-nums ${lowTime ? "bg-[#fbe4dc] text-[#8a3418]" : "bg-[#e6f0ef] text-[#0f3d40]"}`}
            >
              {clock(seconds)} remaining
            </p>
          </div>
          <nav
            aria-label="Questions"
            className="flex flex-wrap gap-1.5"
          >
            {session.items.map((_, index) => {
              const current = position === index + 1;
              const flagged = session.answers[String(index + 1)]?.flagged;
              return (
                <button
                  type="button"
                  disabled={busy}
                  key={index}
                  aria-current={current ? "step" : undefined}
                  aria-label={`Question ${index + 1}${isAnswered(index) ? ", answered" : ""}${flagged ? ", flagged" : ""}`}
                  onClick={() => move(index + 1)}
                  className={`relative flex size-11 cursor-pointer items-center justify-center rounded-full border-2 text-[14px] font-black focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ns-ink ${current ? "border-ns-dark bg-[#f2a93b] text-ns-ink" : isAnswered(index) ? "border-[#17796f] bg-[#e6f0ef] text-[#17796f]" : "border-[#e2d5b8] bg-white text-[#0f3d40]"}`}
                >
                  {index + 1}
                  {flagged ? (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1 size-3.5 rounded-full border-2 border-white bg-[#b5462d]"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>
          <section
            className={`${RS.card} gap-4 px-5 py-5 md:px-7`}
            aria-labelledby="mock-question"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="mock-question" className={RS.h2}>
                Question {position} of {session.items.length}
              </h2>
              <span className={RS.chip}>{item.total_marks} marks</span>
            </div>
            <div className="rounded-[0.75rem] border-l-[3px] border-[#1b7f88] bg-[#fbfaf7] px-3.5 py-2.5 text-[16px] leading-[1.6]">
              <MathContent
                blocks={item.stem}
                assets={item.assets}
                assetScope={scope}
              />
            </div>
            <fieldset disabled={busy} className="m-0 flex flex-col gap-4 border-0 p-0">
              {item.parts.map((part) => (
                <div className="flex flex-col gap-2" key={part.position}>
                  <div className="text-[16px] leading-[1.6]">
                    <strong>{part.label} </strong>
                    <MathContent
                      blocks={part.prompt}
                      assets={item.assets}
                      assetScope={scope}
                    />
                    <span className="text-[14px] text-[#4e6667]">
                      {" "}
                      ({part.marks} {part.marks === 1 ? "mark" : "marks"})
                    </span>
                  </div>
                  <label
                    className="text-[14px] font-extrabold text-[#0f3d40]"
                    htmlFor={`answer-${part.position}`}
                  >
                    Answer {part.label || part.position}
                    {part.exact_form ? " (exact form)" : ""}
                  </label>
                  <input
                    id={`answer-${part.position}`}
                    className="min-h-12 w-full rounded-[12px] border-2 border-[#e2d5b8] bg-white px-4 text-[16px] text-[#0f3d40] focus-visible:border-[#1b7f88] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#9bdccf]"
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
              <label className="flex min-h-11 items-center gap-3 text-[15px] font-bold">
                <input
                  type="checkbox"
                  className="size-5 accent-[#b5462d]"
                  checked={draft.flagged}
                  onChange={(event) => {
                    setDraft({ ...draft, flagged: event.target.checked });
                    setDirty(true);
                  }}
                />
                Flag to revisit
              </label>
            </fieldset>
            <p role="status" className={RS.small}>
              {busy ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                className={RS.quiet}
                disabled={busy || position === 1}
                onClick={() => move(position - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className={RS.teal}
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
                type="button"
                className={RS.primary}
                disabled={busy || position === session.items.length}
                onClick={() => move(position + 1)}
              >
                Save and next
              </button>
            </div>
          </section>
          <p className={RS.small}>
            {session.instructions} Save your answer before leaving this page.
          </p>
          {!confirm ? (
            <button
              type="button"
              className={RS.quiet}
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Finish mock
            </button>
          ) : (
            <section aria-label="Confirm submission" className={RS.sea}>
              <p className={RS.text}>
                Submit all saved answers? Unanswered parts receive zero marks.
                You cannot change answers afterwards.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  className={RS.primary}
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
                  type="button"
                  className={RS.quiet}
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  Keep working
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
