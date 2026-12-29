"use client";

import { useEffect, useState } from "react";

import { Button, Callout, Card, H2, Muted, Tag } from "@/beta-kit/components/ui";
import {
  adminRequest,
  type EssayMark,
  type EssayMarkComparison,
  type EssayMarkingSample,
  type EssayMarkingSampleList,
  type SaveEssayMarkInput,
} from "@/lib/api/admin-dashboard";
import { ApiRequestError } from "@/lib/api/errors";

export type EssayMarkingApi = {
  list: () => Promise<EssayMarkingSampleList>;
  sample: (id: string) => Promise<EssayMarkingSample>;
  save: (id: string, body: SaveEssayMarkInput) => Promise<EssayMark>;
  comparison: (id: string) => Promise<EssayMarkComparison>;
  resolve: (id: string, body: SaveEssayMarkInput) => Promise<EssayMarkComparison>;
};

const path = (id: string) => `essay-marking/samples/${encodeURIComponent(id)}`;

const defaultApi: EssayMarkingApi = {
  list: () => adminRequest("essay-marking/samples"),
  sample: (id) => adminRequest(path(id)),
  save: (id, body) => adminRequest(`${path(id)}/my-mark`, body, "PUT"),
  comparison: (id) => adminRequest(`${path(id)}/comparison`),
  resolve: (id, body) => adminRequest(`${path(id)}/resolution`, body, "PUT"),
};

type Criterion = EssayMarkingSample["rubric_criteria"][number];
type Draft = { bands: Record<string, number>; overall: number | null; notes: string };

function errorMessage(error: unknown) {
  if (error instanceof ApiRequestError)
    return `${error.message}${error.requestId ? ` Request ID: ${error.requestId}` : ""}`;
  return error instanceof Error ? error.message : "The request failed.";
}

function label(value: string) {
  return value.replaceAll("_", " ");
}

function draftFrom(mark: { criterion_bands: Record<string, number>; overall_band: number; notes?: string } | null): Draft {
  return mark
    ? { bands: { ...mark.criterion_bands }, overall: mark.overall_band, notes: mark.notes ?? "" }
    : { bands: {}, overall: null, notes: "" };
}

function isComplete(draft: Draft, criteria: Criterion[]) {
  return draft.overall !== null && criteria.every((c) => draft.bands[c.criterion_key]);
}

function toInput(draft: Draft): SaveEssayMarkInput {
  return { criterion_bands: draft.bands, overall_band: draft.overall ?? 0, notes: draft.notes.trim() };
}

function SampleList({
  list,
  onOpen,
}: {
  list: EssayMarkingSampleList;
  onOpen: (id: string) => void;
}) {
  if (!list.samples.length)
    return (
      <Callout tone="neutral">
        No sample essays have been imported yet. Run{" "}
        <code>import_essay_calibration_samples.py</code> against this database.
      </Callout>
    );
  const mine = list.samples.filter((s) => s.marked_by_me).length;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <H2>Sample essays</H2>
        <Muted>
          You have marked {mine} of {list.samples.length}. Each essay needs {list.required_markers} markers.
        </Muted>
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-ns-line">
              <th className="py-2 pr-3">Essay</th>
              <th className="py-2 pr-3">Prompt</th>
              <th className="py-2 pr-3">Words</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {list.samples.map((sample) => (
              <tr key={sample.sample_id} className="border-b border-ns-line last:border-0">
                <td className="py-2 pr-3 font-mono">{sample.sample_key}</td>
                <td className="py-2 pr-3">{sample.prompt_title}</td>
                <td className="py-2 pr-3">{sample.word_count}</td>
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap gap-1">
                    <Tag tone={sample.marked_by_me ? "success" : "amber"}>
                      {sample.marked_by_me ? "Marked by you" : "Not marked by you"}
                    </Tag>
                    <Tag tone="neutral">
                      {sample.marker_count}/{list.required_markers} markers
                    </Tag>
                    {sample.resolved ? <Tag tone="brand">Agreed</Tag> : sample.marking_complete ? <Tag tone="success">Complete</Tag> : null}
                  </div>
                </td>
                <td className="py-2 text-right">
                  <Button size="sm" onClick={() => onOpen(sample.sample_id)} ariaLabel={`Open ${sample.sample_key}`}>
                    {sample.marked_by_me ? "Review" : "Mark"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function BandPicker({
  name,
  legend,
  description,
  bands,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  description?: string;
  bands: { level: number; label: string; descriptor?: string }[];
  value: number | undefined | null;
  onChange: (level: number) => void;
}) {
  return (
    <fieldset className="space-y-2 rounded-xl border border-ns-line p-3">
      <legend className="px-1 font-semibold">{legend}</legend>
      {description ? <Muted>{description}</Muted> : null}
      {bands.map((band) => (
        <label
          key={band.level}
          className={`flex cursor-pointer items-start gap-2 rounded-lg p-2 text-sm ${value === band.level ? "bg-ns-brand-soft" : "hover:bg-ns-sunken"}`}
        >
          <input
            type="radio"
            name={name}
            value={band.level}
            checked={value === band.level}
            onChange={() => onChange(band.level)}
            className="mt-1"
          />
          <span>
            <strong>
              {band.level} · {band.label}
            </strong>
            {band.descriptor ? <span className="block text-ns-muted">{band.descriptor}</span> : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function MarkForm({
  idPrefix,
  criteria,
  draft,
  setDraft,
  compact,
}: {
  idPrefix: string;
  criteria: Criterion[];
  draft: Draft;
  setDraft: (draft: Draft) => void;
  compact?: boolean;
}) {
  const overallBands = (criteria[0]?.bands ?? []).map((b) => ({ level: b.level, label: b.label }));
  return (
    <div className="space-y-3">
      {criteria.map((criterion) => (
        <BandPicker
          key={criterion.criterion_key}
          name={`${idPrefix}-${criterion.criterion_key}`}
          legend={criterion.title}
          description={compact ? undefined : criterion.description}
          bands={compact ? criterion.bands.map((b) => ({ level: b.level, label: b.label })) : criterion.bands}
          value={draft.bands[criterion.criterion_key]}
          onChange={(level) =>
            setDraft({ ...draft, bands: { ...draft.bands, [criterion.criterion_key]: level } })
          }
        />
      ))}
      <BandPicker
        name={`${idPrefix}-overall`}
        legend="Overall band"
        bands={overallBands}
        value={draft.overall}
        onChange={(level) => setDraft({ ...draft, overall: level })}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-notes`} className="font-semibold">
          Notes
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          value={draft.notes}
          maxLength={4000}
          rows={4}
          onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          className="w-full rounded-lg border-[1.5px] border-ns-line-strong bg-ns-raised p-3 text-base"
        />
      </div>
    </div>
  );
}

function Comparison({
  comparison,
  criteria,
  api,
  sampleId,
  onResolved,
}: {
  comparison: EssayMarkComparison;
  criteria: Criterion[];
  api: EssayMarkingApi;
  sampleId: string;
  onResolved: (value: EssayMarkComparison) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(
      comparison.resolution ?? {
        criterion_bands: comparison.suggested_bands,
        overall_band: comparison.suggested_overall_band,
        notes: "",
      },
    ),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const rows = [...comparison.criteria, comparison.overall];

  async function saveResolution() {
    setBusy(true);
    setMessage(null);
    try {
      const value = await api.resolve(sampleId, toInput(draft));
      onResolved(value);
      setMessage({ tone: "success", text: "Agreed mark saved." });
    } catch (error) {
      setMessage({ tone: "danger", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <H2>Comparison</H2>
      <div className="flex flex-wrap gap-2 text-sm">
        <Tag tone="brand">Intended level: {comparison.intended_level}</Tag>
        {comparison.case_tags.length ? (
          comparison.case_tags.map((tag) => (
            <Tag key={tag} tone="amber">
              {label(tag)}
            </Tag>
          ))
        ) : (
          <Tag tone="neutral">No special case</Tag>
        )}
      </div>
      {!comparison.marking_complete ? (
        <Callout tone="neutral">
          {comparison.markers.length} of {comparison.required_markers} markers have marked this essay. The comparison
          fills in as others mark.
        </Callout>
      ) : comparison.flagged_count ? (
        <Callout tone="amber">
          {comparison.flagged_count} band{comparison.flagged_count === 1 ? "" : "s"} differ by more than{" "}
          {comparison.disagreement_threshold}. Discuss and record an agreed mark below.
        </Callout>
      ) : (
        <Callout tone="success">All bands are within {comparison.disagreement_threshold} of each other.</Callout>
      )}
      <div className="relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-ns-line">
              <th className="py-2 pr-3">Criterion</th>
              {comparison.markers.map((marker) => (
                <th key={marker.marker_user_id} className="py-2 pr-3">
                  {marker.is_me ? "You" : marker.marker_label}
                </th>
              ))}
              <th className="py-2 pr-3">Mean (rounded)</th>
              <th className="py-2">Spread</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.key} className={`border-b border-ns-line last:border-0 ${row.flagged ? "bg-ns-amber-soft" : ""}`}>
                <th scope="row" className="py-2 pr-3 font-semibold">
                  {row.title}
                </th>
                {row.bands.map((band, i) => (
                  <td key={`${row.key}-${comparison.markers[i]?.marker_user_id ?? index}`} className="py-2 pr-3">
                    {band}
                  </td>
                ))}
                <td className="py-2 pr-3">{row.rounded_mean}</td>
                <td className="py-2">
                  {row.flagged ? <Tag tone="danger">Differs by {row.spread}</Tag> : row.spread}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {comparison.markers.some((m) => m.notes) ? (
        <div className="space-y-2">
          <h3 className="font-semibold">Notes</h3>
          {comparison.markers
            .filter((m) => m.notes)
            .map((m) => (
              <p key={m.marker_user_id} className="text-sm">
                <strong>{m.is_me ? "You" : m.marker_label}:</strong> {m.notes}
              </p>
            ))}
        </div>
      ) : null}
      {comparison.marking_complete ? (
        <div className="space-y-3 border-t border-ns-line pt-3">
          <h3 className="font-semibold">Agreed mark</h3>
          <Muted>
            {comparison.resolution
              ? `Recorded by ${comparison.resolution.resolved_by_label}. The export uses this mark.`
              : "Optional. Without an agreed mark, the export uses the rounded mean shown above."}
          </Muted>
          <MarkForm idPrefix="resolution" criteria={criteria} draft={draft} setDraft={setDraft} compact />
          <Button variant="secondary" disabled={busy || !isComplete(draft, criteria)} onClick={saveResolution}>
            Save agreed mark
          </Button>
          {message ? (
            <Callout tone={message.tone} role={message.tone === "danger" ? "alert" : "status"}>
              {message.text}
            </Callout>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function MarkingScreen({
  api,
  sampleId,
  onBack,
}: {
  api: EssayMarkingApi;
  sampleId: string;
  onBack: () => void;
}) {
  const [sample, setSample] = useState<EssayMarkingSample | null>(null);
  const [draft, setDraft] = useState<Draft>(draftFrom(null));
  const [comparison, setComparison] = useState<EssayMarkComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .sample(sampleId)
      .then(async (value) => {
        if (!active) return;
        setSample(value);
        setDraft(draftFrom(value.my_mark ?? null));
        if (value.my_mark) {
          const compared = await api.comparison(sampleId);
          if (active) setComparison(compared);
        }
      })
      .catch((reason) => active && setError(errorMessage(reason)));
    return () => {
      active = false;
    };
  }, [api, sampleId]);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await api.save(sampleId, toInput(draft));
      setSaved(true);
      setComparison(await api.comparison(sampleId));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  if (!sample)
    return error ? <Callout tone="danger" role="alert">{error}</Callout> : <Muted>Loading essay…</Muted>;
  const criteria = sample.rubric_criteria;
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        ← All essays
      </Button>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <Muted>
              {sample.sample_key} · {sample.prompt_key} r{sample.prompt_revision}
            </Muted>
            <H2>{sample.prompt_title}</H2>
            <p className="font-semibold">{sample.prompt_text}</p>
            {sample.prompt_instructions.length ? (
              <ul className="list-disc pl-5 text-sm">
                {sample.prompt_instructions.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
            {sample.word_count_guidance ? <Muted>Word guidance: about {sample.word_count_guidance} words</Muted> : null}
          </Card>
          <Card>
            <div className="flex items-center justify-between gap-2">
              <H2>Essay</H2>
              <Tag tone="neutral">{sample.word_count} words</Tag>
            </div>
            <div className="whitespace-pre-wrap leading-7">{sample.essay_text}</div>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <H2>{sample.my_mark || saved ? "Your mark" : "Mark this essay"}</H2>
            <Muted>
              Mark on your own first. Other markers&apos; bands, the intended level and case tags appear after you
              save.
            </Muted>
            <MarkForm idPrefix="mark" criteria={criteria} draft={draft} setDraft={setDraft} />
            <Button variant="primary" disabled={busy || !isComplete(draft, criteria)} onClick={save}>
              {busy ? "Saving…" : "Save my mark"}
            </Button>
            {saved ? (
              <Callout tone="success" role="status">
                Your mark is saved.
              </Callout>
            ) : null}
            {error ? (
              <Callout tone="danger" role="alert">
                {error}
              </Callout>
            ) : null}
          </Card>
          {comparison ? (
            <Comparison
              key={`${comparison.markers.length}-${comparison.resolution?.updated_at ?? "none"}`}
              comparison={comparison}
              criteria={criteria}
              api={api}
              sampleId={sampleId}
              onResolved={setComparison}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function EssayMarkingPanel({ api = defaultApi }: { api?: EssayMarkingApi }) {
  const [list, setList] = useState<EssayMarkingSampleList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (open) return;
    let active = true;
    api
      .list()
      .then((value) => {
        if (!active) return;
        setError(null);
        setList(value);
      })
      .catch((reason) => active && setError(errorMessage(reason)));
    return () => {
      active = false;
    };
  }, [api, open]);

  if (open) return <MarkingScreen api={api} sampleId={open} onBack={() => setOpen(null)} />;
  if (error)
    return (
      <Callout tone="danger" role="alert">
        {error}
      </Callout>
    );
  if (!list) return <Muted>Loading sample essays…</Muted>;
  return <SampleList list={list} onOpen={setOpen} />;
}
