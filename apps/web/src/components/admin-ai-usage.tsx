"use client";

import { CircleAlert, Download, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { getAiUsage, getAiUsageCsv, type AiUsageQuery, type AiUsageReport } from "@/lib/api/admin";

type Api = { get: typeof getAiUsage; csv: typeof getAiUsageCsv };
const defaultApi: Api = { get: getAiUsage, csv: getAiUsageCsv };
type Grain = AiUsageQuery["grain"];

const RANGES: Record<Grain, { days: number; label: string }> = {
  day: { days: 30, label: "Daily, last 30 days" },
  week: { days: 7 * 12, label: "Weekly, last 12 weeks" },
  month: { days: 365, label: "Monthly, last 12 months" },
};

const number = new Intl.NumberFormat("en-SG");
const tokens = (n: number) => number.format(n);
const sgd = (micros: number) =>
  `S$${(micros / 1_000_000).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: micros < 10_000 ? 4 : 2 })}`;

const FEATURE_LABELS: Record<AiUsageReport["academy_caps"][number]["feature"], string> = {
  tutor: "AI tutor",
  essay_feedback: "Essay feedback",
};

function CapWarnings({ caps }: { caps: AiUsageReport["academy_caps"] }) {
  const near = caps.filter((cap) => cap.status !== "ok");
  if (near.length === 0) return null;
  return (
    <div className="space-y-2">
      {near.map((cap) => {
        const label = FEATURE_LABELS[cap.feature];
        const spent = `${label}: ${sgd(cap.spent_micros_sgd)} of ${sgd(cap.limit_micros_sgd)} this month (${cap.percent_used}%).`;
        return cap.status === "capped" ? (
          <p key={cap.feature} role="alert" data-testid={`cap-${cap.feature}`}
            className="flex gap-2 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-950">
            <CircleAlert aria-hidden className="size-4 shrink-0" />
            <span>{spent} The cap is reached: it is paused for all students until next month.</span>
          </p>
        ) : (
          <p key={cap.feature} role="status" data-testid={`cap-${cap.feature}`}
            className="flex gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <CircleAlert aria-hidden className="size-4 shrink-0" />
            <span>{spent} It pauses for all students at {sgd(cap.limit_micros_sgd)}.</span>
          </p>
        );
      })}
    </div>
  );
}

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toLocaleDateString("en-CA");
}

function periodLabel(start: string, grain: Grain) {
  const date = new Date(`${start}T00:00:00`);
  if (grain === "month") return date.toLocaleDateString("en-SG", { month: "short", year: "2-digit" });
  return date.toLocaleDateString("en-SG", { day: "numeric", month: "short" });
}

export function AdminAiUsage({ api = defaultApi, studentId }: { api?: Api; studentId?: string }) {
  const [grain, setGrain] = useState<Grain>("day");
  const [feature, setFeature] = useState<"" | "tutor" | "essay_feedback">("");
  const [report, setReport] = useState<AiUsageReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const query = useMemo<AiUsageQuery>(
    () => ({
      grain,
      start: isoDaysAgo(RANGES[grain].days - 1),
      end: isoDaysAgo(0),
      ...(feature ? { feature } : {}),
      ...(studentId ? { student_id: studentId } : {}),
    }),
    [grain, feature, studentId],
  );

  useEffect(() => {
    let live = true;
    api.get(query).then(
      (result) => {
        if (!live) return;
        setReport(result);
        setError(null);
      },
      () => live && setError("Could not load usage. Refresh to try again."),
    );
    return () => {
      live = false;
    };
  }, [api, query]);

  async function download() {
    setDownloading(true);
    try {
      const blob = await api.csv(query);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ai-usage-${query.start}-to-${query.end}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("The download failed. Try again.");
    } finally {
      setDownloading(false);
    }
  }

  const peak = Math.max(1, ...(report?.series ?? []).map((p) => p.input_tokens + p.output_tokens));

  return (
    <div className="space-y-6">
      {report && !studentId && <CapWarnings caps={report.academy_caps} />}
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-semibold">
          Period
          <select className="rounded-xl border border-slate-300 bg-white px-3 py-2" value={grain}
            onChange={(e) => setGrain(e.target.value as Grain)}>
            {(Object.keys(RANGES) as Grain[]).map((g) => <option key={g} value={g}>{RANGES[g].label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Feature
          <select className="rounded-xl border border-slate-300 bg-white px-3 py-2" value={feature}
            onChange={(e) => setFeature(e.target.value as typeof feature)}>
            <option value="">All AI features</option>
            <option value="tutor">AI tutor</option>
            <option value="essay_feedback">Essay feedback</option>
          </select>
        </label>
        <Button variant="outline" disabled={!report || downloading} onClick={download}>
          <Download aria-hidden className="mr-2 inline size-4" />{downloading ? "Preparing…" : "Download CSV"}
        </Button>
      </div>

      {error && (
        <p className="flex gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-950" role="alert">
          <CircleAlert aria-hidden className="size-4 shrink-0" />{error}
        </p>
      )}
      {!report && !error && (
        <p className="flex items-center gap-2 text-sm"><LoaderCircle aria-hidden className="size-4 animate-spin" />Loading…</p>
      )}

      {report && (
        <>
          <section aria-label="Totals" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Tokens used", tokens(report.totals.input_tokens + report.totals.output_tokens),
                `${tokens(report.totals.input_tokens)} in · ${tokens(report.totals.output_tokens)} out`],
              ["Estimated cost", sgd(report.totals.cost_micros_sgd), "From token counts, not the bill"],
              ["AI answers", tokens(report.totals.calls),
                `${report.totals.failed_calls} failed · ${report.totals.unrecorded_calls} not recorded`],
              ["People using it", tokens(report.totals.students), studentId ? "This student" : "Students and staff"],
            ].map(([label, value, note]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-sm text-slate-600">{label}</p>
                <p className="text-2xl font-extrabold" data-testid={`usage-${label}`}>{value}</p>
                <p className="text-xs text-slate-500">{note}</p>
              </div>
            ))}
          </section>

          <section aria-labelledby="usage-chart-title" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 id="usage-chart-title" className="mb-3 text-lg font-bold">Tokens per {grain}</h2>
            <div className="flex h-40 items-end gap-[2px]" role="img"
              aria-label={`Bar chart of tokens per ${grain}; the table below has the same numbers.`}>
              {report.series.map((p) => {
                const total = p.input_tokens + p.output_tokens;
                return (
                  <div key={p.period_start} className="flex h-full min-w-0 flex-1 items-end"
                    title={`${periodLabel(p.period_start, grain)}: ${tokens(total)} tokens, ${sgd(p.cost_micros_sgd)}`}>
                    <div className="w-full rounded-t bg-teal-600" style={{ height: `${total ? Math.max(2, (total / peak) * 100) : 0}%` }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-1 flex justify-between text-xs text-slate-500">
              <span>{report.series[0] && periodLabel(report.series[0].period_start, grain)}</span>
              <span>{report.series.at(-1) && periodLabel(report.series.at(-1)!.period_start, grain)}</span>
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-semibold">Show the numbers</summary>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-600"><th className="py-1 pr-3">Period</th><th className="pr-3">Answers</th><th className="pr-3">Failed</th><th className="pr-3">Tokens</th><th>Est. cost</th></tr></thead>
                  <tbody>
                    {report.series.filter((p) => p.calls > 0).map((p) => (
                      <tr key={p.period_start} className="border-t border-slate-100">
                        <td className="py-1 pr-3">{periodLabel(p.period_start, grain)}</td>
                        <td className="pr-3">{p.calls}</td><td className="pr-3">{p.failed_calls}</td>
                        <td className="pr-3">{tokens(p.input_tokens + p.output_tokens)}</td><td>{sgd(p.cost_micros_sgd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {report.series.every((p) => p.calls === 0) && <p className="text-sm text-slate-600">No AI use in this period.</p>}
              </div>
            </details>
          </section>

          {!studentId && (
            <section aria-labelledby="usage-students-title" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 id="usage-students-title" className="mb-3 text-lg font-bold">By person, heaviest first</h2>
              {report.students.length === 0 ? (
                <p className="text-sm text-slate-600">Nobody used AI features in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-600"><th className="py-1 pr-3">Name</th><th className="pr-3">Answers</th><th className="pr-3">Failed</th><th className="pr-3">Tokens</th><th className="pr-3">Est. cost</th><th>Last used</th></tr></thead>
                    <tbody>
                      {report.students.map((s) => (
                        <tr key={s.student_id} className="border-t border-slate-100">
                          <td className="py-1 pr-3">
                            {s.role === "student" ? (
                              <Link className="font-semibold text-teal-800 underline" href={`/admin/students/${s.student_id}`}>{s.display_name || "Unnamed student"}</Link>
                            ) : (
                              <span>{s.display_name || "Unnamed"} <span className="text-xs text-slate-500">(staff)</span></span>
                            )}
                          </td>
                          <td className="pr-3">{s.calls}</td><td className="pr-3">{s.failed_calls}</td>
                          <td className="pr-3">{tokens(s.input_tokens + s.output_tokens)}</td><td className="pr-3">{sgd(s.cost_micros_sgd)}</td>
                          <td>{new Date(s.last_used_at).toLocaleDateString("en-SG")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {report.students_truncated && <p className="mt-2 text-xs text-slate-500">Showing the top 200. The CSV has the same list.</p>}
                </div>
              )}
            </section>
          )}

          {report.feature !== "essay_feedback" && (
            <section aria-labelledby="usage-off-topic-title" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 id="usage-off-topic-title" className="mb-1 text-lg font-bold">Off-topic tutor messages, by week</h2>
              <p className="mb-3 text-sm text-slate-600">Counts only: the messages themselves are not shown. Three in one chat close it for the day; ten in a day pause the tutor for that student until tomorrow.</p>
              {report.off_topic.length === 0 ? (
                <p className="text-sm text-slate-600">No off-topic tutor messages in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-slate-600"><th className="py-1 pr-3">Week of</th><th className="pr-3">Name</th><th>Off-topic messages</th></tr></thead>
                    <tbody>
                      {report.off_topic.map((row) => (
                        <tr key={`${row.week_start}-${row.student_id}`} className="border-t border-slate-100">
                          <td className="py-1 pr-3">{new Date(`${row.week_start}T00:00:00`).toLocaleDateString("en-SG")}</td>
                          <td className="pr-3">{studentId ? (row.display_name || "This student") : <Link className="font-semibold text-teal-800 underline" href={`/admin/students/${row.student_id}`}>{row.display_name || "Unnamed student"}</Link>}</td>
                          <td data-testid={`off-topic-${row.student_id}-${row.week_start}`}>{row.off_topic_messages}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
