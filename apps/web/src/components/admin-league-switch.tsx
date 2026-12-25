"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { getLeagueSwitch, resetLeagueSwitch, setLeagueSwitch, type LeagueSwitch } from "@/lib/api/admin";

type Api = {
  get: () => Promise<LeagueSwitch>;
  set: (enabled: boolean) => Promise<LeagueSwitch>;
  /** Stop using the staff switch, so the deploy setting decides again. */
  reset: () => Promise<LeagueSwitch>;
};
const defaultApi: Api = { get: getLeagueSwitch, set: setLeagueSwitch, reset: resetLeagueSwitch };

export function AdminLeagueSwitch({ api = defaultApi }: { api?: Api }) {
  const [current, setCurrent] = useState<LeagueSwitch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<"switch" | "reset" | null>(null);

  useEffect(() => {
    api.get().then(setCurrent, () => setError("Could not read the switch. Refresh to try again."));
  }, [api]);

  async function change(enabled: boolean | null) {
    setSaving(true);
    setError(null);
    try {
      setCurrent(await (enabled === null ? api.reset() : api.set(enabled)));
      setConfirming(null);
    } catch {
      setError("The change was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!current && !error) {
    return <p className="flex items-center gap-2 text-sm"><LoaderCircle aria-hidden className="size-4 animate-spin" />Loading…</p>;
  }

  return (
    <section aria-labelledby="league-switch-title" className="max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      {error && (
        <p className="mb-4 flex gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-950" role="alert">
          <CircleAlert aria-hidden className="size-4 shrink-0" />{error}
        </p>
      )}
      {current && (
        <>
          <h2 id="league-switch-title" className="text-xl font-bold">
            The league is <span data-testid="league-state">{current.enabled ? "open" : "closed"}</span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {current.source === "staff" && current.updated_at
              ? `Last changed ${new Date(current.updated_at).toLocaleString()}.`
              : "Following the deploy setting until someone uses this switch."}
          </p>
          <p className="mt-4 text-sm">
            {current.enabled
              ? "Students can see their points and choose to join the table under a made-up name."
              : "Students see no league."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {!confirming ? (
              <>
                <Button disabled={saving} onClick={() => setConfirming("switch")}>
                  {current.enabled ? "Close the league" : "Open the league"}
                </Button>
                {current.source === "staff" ? (
                  <Button disabled={saving} variant="outline" onClick={() => setConfirming("reset")}>
                    Follow the deploy setting again
                  </Button>
                ) : null}
              </>
            ) : confirming === "reset" ? (
              <>
                <p className="m-0 w-full text-sm">The deploy setting will decide again. That may open or close the league for students straight away.</p>
                <Button disabled={saving} onClick={() => change(null)}>
                  {saving ? "Saving…" : "Yes, follow the deploy setting"}
                </Button>
                <Button disabled={saving} variant="outline" onClick={() => setConfirming(null)}>Cancel</Button>
              </>
            ) : (
              <>
                <Button disabled={saving} onClick={() => change(!current.enabled)}>
                  {saving ? "Saving…" : current.enabled ? "Yes, close it" : "Yes, open it to students"}
                </Button>
                <Button disabled={saving} variant="outline" onClick={() => setConfirming(null)}>Cancel</Button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
