"use client";

import { useEffect, useRef, useState } from "react";
import { apiRequestError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";

type Progress = components["schemas"]["TestEngagementProgress"];
type Standings = components["schemas"]["TestLeagueStandings"];
const button =
  "rounded border border-teal-900 px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

async function request<T>(
  path: string,
  signal: AbortSignal,
  optedIn?: boolean,
): Promise<T> {
  const response = await fetch(`/api/v1/test/engagement/${path}`, {
    cache: "no-store",
    signal,
    headers: {
      Accept: "application/json",
      ...(optedIn !== undefined && { "Content-Type": "application/json" }),
    },
    ...(optedIn !== undefined && {
      method: "PUT",
      body: JSON.stringify({ opted_in: optedIn }),
    }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null)
    throw apiRequestError(data, response.ok ? 502 : response.status);
  return data as T;
}

export function EngagementPreview() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [standings, setStandings] = useState<Standings | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activeRequest = useRef<AbortController | null>(null);

  async function showProgress(latest: Progress, signal: AbortSignal) {
    if (signal.aborted) return;
    setProgress(latest);
    if (
      latest.league.assigned &&
      latest.league.eligible &&
      latest.league.opted_in
    ) {
      const board = await request<Standings>("standings", signal);
      if (!signal.aborted) setStandings(board);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    activeRequest.current = controller;
    void request<Progress>("progress", controller.signal)
      .then((latest) => showProgress(latest, controller.signal))
      .catch((failure: Error) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          activeRequest.current = null;
          setBusy(false);
        }
      });
    return () => {
      controller.abort();
      activeRequest.current?.abort();
    };
  }, []);

  async function refresh(optedIn?: boolean) {
    if (activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setBusy(true);
    setError("");
    setNotice("");
    setStandings(null);
    // A lost response may leave membership state unknown. Load it before offering another change.
    setProgress(null);
    try {
      if (optedIn !== undefined) {
        await request("opt-in", controller.signal, optedIn);
      }
      const latest = await request<Progress>("progress", controller.signal);
      await showProgress(latest, controller.signal);
      if (!controller.signal.aborted)
        setNotice(
          optedIn === undefined
            ? "Progress refreshed."
            : "League preference saved.",
        );
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(
          failure instanceof Error
            ? failure.message
            : "Unable to load test progress.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        activeRequest.current = null;
        setBusy(false);
      }
    }
  }

  const league = progress?.league;
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-3xl space-y-6 px-5 py-10"
    >
      <h1 className="text-3xl font-bold">Engagement test preview</h1>
      <p className="rounded bg-amber-100 p-4">
        Synthetic XP rules and league. Use a test learner account.
      </p>
      {busy && <p role="status">Loading progress…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error} Refresh to check your saved state.</p>}
      <button className={button} disabled={busy} onClick={() => refresh()}>
        Refresh progress and standings
      </button>
      {progress && league && (
        <>
          <section
            aria-labelledby="private-xp"
            className="space-y-3 rounded border p-4"
          >
            <h2 id="private-xp" className="text-xl font-bold">
              Private XP and streak
            </h2>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <dt>Total XP</dt>
                <dd className="font-bold">{progress.total_xp}</dd>
              </div>
              <div>
                <dt>This week</dt>
                <dd className="font-bold">{progress.week_xp} XP</dd>
              </div>
              <div>
                <dt>Today</dt>
                <dd className="font-bold">
                  {progress.day_xp} / {progress.daily_xp_cap} XP
                </dd>
              </div>
              <div>
                <dt>Current streak</dt>
                <dd className="font-bold">
                  {progress.streak.current_days} days
                </dd>
              </div>
              <div>
                <dt>Longest streak</dt>
                <dd className="font-bold">
                  {progress.streak.longest_days} days
                </dd>
              </div>
            </dl>
            <p>
              {progress.streak.active_today
                ? "Activity counted today."
                : "No qualifying activity today."}{" "}
              Dates use {progress.timezone}.
            </p>
          </section>
          <section
            aria-labelledby="test-league"
            className="space-y-3 rounded border p-4"
          >
            <h2 id="test-league" className="text-xl font-bold">
              {league.title}
            </h2>
            {!league.assigned ? (
              <p>No league has been assigned to this test account.</p>
            ) : (
              <>
                {!league.eligible && (
                  <p>This account is excluded from league standings.</p>
                )}
                {league.eligible &&
                  (league.opted_in ? (
                    <p>
                      Sharing as <strong>{league.alias}</strong>.
                    </p>
                  ) : (
                    <p>Your league participation is off.</p>
                  ))}
                <p>
                  Opt in to share a generated alias and eligible XP earned after
                  joining. Opt out to remove your entry. Your private XP and
                  streak stay available.
                </p>
                {(league.eligible || league.opted_in) && (
                  <button
                    className={button}
                    disabled={busy}
                    onClick={() => refresh(!league.opted_in)}
                  >
                    {league.opted_in ? "Opt out of league" : "Opt in to league"}
                  </button>
                )}
                {standings && (
                  <>
                    <h3 className="font-bold">Weekly standings</h3>
                    <p>
                      Week of {standings.week_start}. Resets Monday at midnight
                      ({standings.timezone}). Equal XP shares a rank.
                    </p>
                    {standings.entries.length ? (
                      <table className="w-full text-left">
                        <caption className="sr-only">
                          Synthetic weekly league standings
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Rank</th>
                            <th scope="col">Alias</th>
                            <th scope="col">XP</th>
                          </tr>
                        </thead>
                        <tbody>
                          {standings.entries.map((entry) => (
                            <tr key={entry.entry_id} className="border-t">
                              <td className="py-2">{entry.rank}</td>
                              <th
                                scope="row"
                                className="break-all px-2 font-normal"
                              >
                                {entry.alias}
                                {entry.is_you && " (you)"}
                              </th>
                              <td>{entry.xp}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p>No entries this week.</p>
                    )}
                  </>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
