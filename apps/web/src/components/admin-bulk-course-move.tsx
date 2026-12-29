"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { components } from "@/lib/api/schema";

type Preview = components["schemas"]["BulkCurriculumPreviewResponse"];
type Result = components["schemas"]["BulkCurriculumMigrationResponse"];
export type BulkCourseMoveResult = Result;
type Api = {
  preview: (courseKey: string) => Promise<Preview>;
  move: (body: components["schemas"]["BulkCurriculumMigrationRequest"]) => Promise<Result>;
};

const COURSES = [
  ["g3-sec1-math", "Secondary 1 Mathematics"],
  ["g3-sec2-math", "Secondary 2 Mathematics"],
] as const;

/** Moves every ready learner to the course revision this release serves. Each is checked again on the server. */
export function AdminBulkCourseMove({ api }: { api: Api }) {
  const [courseKey, setCourseKey] = useState<string>(COURSES[0][0]);
  const [preview, setPreview] = useState<Preview>();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<Result>();

  async function run<T>(work: () => Promise<T>, then: (value: T) => void) {
    setBusy(true);
    setError(undefined);
    try {
      then(await work());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The request failed.");
    } finally {
      setBusy(false);
    }
  }

  const check = () =>
    run(
      () => api.preview(courseKey),
      (value) => {
        setPreview(value);
        setResult(undefined);
        setChosen(new Set(value.learners.filter((l) => l.allowed).map((l) => l.learner_id)));
      },
    );

  return (
    <section aria-labelledby="bulk-move-heading" className="space-y-3 rounded-2xl border bg-white p-4">
      <h2 className="m-0 text-lg font-bold" id="bulk-move-heading">
        Move students to the latest course version
      </h2>
      <p className="m-0 text-sm">
        Needed after lesson text changes. Students in the middle of a practice, or who studied a lesson that changed,
        are left where they are, with the reason shown.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-semibold">
          Course
          <select
            className="mt-1 block rounded-lg border bg-white p-2"
            onChange={(event) => {
              setCourseKey(event.target.value);
              setPreview(undefined);
              setResult(undefined);
            }}
            value={courseKey}
          >
            {COURSES.map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Button disabled={busy} onClick={() => void check()} type="button" variant="outline">
          Check who needs it
        </Button>
      </div>
      {preview ? (
        preview.learners.length ? (
          <div className="space-y-3">
            <p className="m-0 font-semibold">
              {preview.learners.length} students are on an older version. {preview.ready} can move to revision{" "}
              {preview.target_revision} now.
            </p>
            <ul className="m-0 list-none space-y-2 p-0">
              {preview.learners.map((learner) => (
                <li className="flex items-start gap-3" key={learner.learner_id}>
                  <input
                    aria-label={`Move ${learner.email ?? learner.learner_id}`}
                    checked={chosen.has(learner.learner_id)}
                    className="mt-1"
                    disabled={!learner.allowed}
                    onChange={() =>
                      setChosen((current) => {
                        const next = new Set(current);
                        if (next.has(learner.learner_id)) next.delete(learner.learner_id);
                        else next.add(learner.learner_id);
                        return next;
                      })
                    }
                    type="checkbox"
                  />
                  <span className="text-sm">
                    <strong>{learner.display_name ?? learner.email ?? learner.learner_id}</strong> · revision{" "}
                    {learner.from_revision}
                    {learner.allowed ? null : <span className="block text-rose-700">{learner.blockers.join(" ")}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <label className="block text-sm font-semibold">
              Reason
              <input
                className="mt-1 block w-full rounded-lg border p-2"
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                value={reason}
              />
            </label>
            <Button
              disabled={busy || !chosen.size || reason.trim().length < 10}
              onClick={() =>
                void run(
                  () =>
                    api.move({
                      course_key: preview.course_key,
                      target_revision: preview.target_revision,
                      learner_ids: [...chosen],
                      reason,
                    }),
                  (value) => {
                    setResult(value);
                    setPreview(undefined);
                    setReason("");
                  },
                )
              }
              type="button"
            >
              Move {chosen.size} students
            </Button>
          </div>
        ) : (
          <p className="m-0 text-sm">Everyone is already on revision {preview.target_revision}.</p>
        )
      ) : null}
      {result ? (
        <div className="text-sm" role="status">
          <p className="m-0">
            {result.moved.length} moved to revision {result.target_revision}. {result.skipped.length} left where they
            were.
          </p>
          {result.skipped.length ? (
            <ul className="m-0 pl-5">
              {result.skipped.map((skip) => (
                <li key={skip.learner_id}>{skip.reason}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p className="m-0 text-sm text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
