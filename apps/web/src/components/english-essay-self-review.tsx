"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  LockKeyhole,
} from "lucide-react";
import { useEffect, useState } from "react";

import {
  Button,
  Callout,
  Card,
  Divider,
  Eyebrow,
  H3,
  Muted,
  Tag,
} from "@/beta-kit/components/ui";
import {
  createEnglishEssaySelfReview,
  type EnglishEssaySelfReviewCriterionRequest,
  type EnglishEssaySelfReviewResponse,
  type EnglishEssaySelfReviewWorkspaceResponse,
  type EnglishEssaySubmissionResponse,
  getEnglishEssaySelfReviewWorkspace,
} from "@/lib/api/english";

import { EssayJobPreview } from "./essay-job-preview";
import { useEssayLearnerView } from "@/components/essay-learner-view";
import { EnglishEssayMarking } from "./english-essay-marking";
import { EssayFeedbackStatus } from "./essay-feedback-status";

type ReflectionDraft = {
  selectedBandLevel: number | null;
  evidenceNote: string;
  improvementAction: string;
};

function emptyReflection(): ReflectionDraft {
  return {
    selectedBandLevel: null,
    evidenceNote: "",
    improvementAction: "",
  };
}

function emptyReflections(
  workspace: EnglishEssaySelfReviewWorkspaceResponse,
): Record<string, ReflectionDraft> {
  return Object.fromEntries(
    workspace.criteria.map((criterion) => [
      criterion.criterion_key,
      emptyReflection(),
    ]),
  );
}

/* A half-filled review stays on this device until it is saved, so a refresh doesn't clear 4 choices and 9 notes. */
type ReviewDraft = {
  reflections: Record<string, ReflectionDraft>;
  overallReflection: string;
};
const reviewDraftKey = (submissionId: string) =>
  `nextscholar:english-essay-self-review:${submissionId}`;

function readReviewDraft(submissionId: string): ReviewDraft | null {
  try {
    const draft = JSON.parse(
      window.localStorage.getItem(reviewDraftKey(submissionId)) ?? "null",
    ) as ReviewDraft | null;
    return draft && typeof draft.reflections === "object" ? draft : null;
  } catch {
    return null;
  }
}

function writeReviewDraft(submissionId: string, draft: ReviewDraft | null) {
  try {
    if (draft)
      window.localStorage.setItem(
        reviewDraftKey(submissionId),
        JSON.stringify(draft),
      );
    else window.localStorage.removeItem(reviewDraftKey(submissionId));
  } catch {
    /* private mode: the review still works, it just isn't kept */
  }
}

function completedReview(
  review: EnglishEssaySelfReviewResponse,
  completedAt: string,
  learner: boolean,
) {
  return (
    <div
      className="flex flex-col gap-4"
      role="region"
      aria-label="Completed self-review"
    >
      <Callout role="status" tone="success" icon={CheckCircle2}>
        <strong>{learner ? "Your review is saved." : "Your self-review is saved permanently."}</strong>
        <span>
          Completed{" "}
          {new Intl.DateTimeFormat("en-SG", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Singapore",
          }).format(new Date(completedAt))}
          .{" "}
          {learner
            ? "You wrote this review yourself. It isn't a mark."
            : "It is learner-authored and contains no AI feedback or official score."}
        </span>
      </Callout>
      {review.criterion_reflections.map((reflection) => (
        <Card key={reflection.criterion_key} tone="sunken" shadow={false}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <H3>{reflection.criterion_title}</H3>
            <Tag>
              {learner ? null : `Descriptor ${reflection.selected_band_level}: `}
              {reflection.selected_band_label}
            </Tag>
          </div>
          <Muted>{reflection.selected_band_descriptor}</Muted>
          <Divider />
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="m-0 text-sm font-semibold text-ns-ink">
                Your evidence
              </p>
              <p className="m-0 mt-1 text-sm leading-6 text-ns-muted">
                {reflection.evidence_note}
              </p>
            </div>
            <div>
              <p className="m-0 text-sm font-semibold text-ns-ink">
                Your next action
              </p>
              <p className="m-0 mt-1 text-sm leading-6 text-ns-muted">
                {reflection.improvement_action}
              </p>
            </div>
          </div>
        </Card>
      ))}
      <Card tone="brand" shadow={false}>
        <Eyebrow>OVERALL REFLECTION</Eyebrow>
        <p className="m-0 leading-7">{review.overall_reflection}</p>
      </Card>
    </div>
  );
}

function SubmittedEssayCard({
  workspace,
}: {
  workspace: EnglishEssaySelfReviewWorkspaceResponse;
}) {
  const learner = useEssayLearnerView();
  return (
    <Card
      tone="sunken"
      shadow={false}
      className="lg:sticky lg:top-5 lg:max-h-[720px] lg:overflow-y-auto"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <H3>Submitted essay</H3>
        <Tag>{learner ? "Version" : "Submission"} {workspace.submission.submission_revision}</Tag>
      </div>
      <Muted>
        {learner
          ? "This is the version you handed in, not your current draft."
          : "This is the permanent snapshot you are reviewing, not your current editable draft."}
      </Muted>
      <Divider />
      <p className="m-0 whitespace-pre-wrap text-[15px] leading-7 text-ns-ink">
        {workspace.submission.body}
      </p>
    </Card>
  );
}

export function EnglishEssaySelfReview({
  submission,
  showSimulation = false,
}: {
  showSimulation?: boolean;
  submission: EnglishEssaySubmissionResponse;
}) {
  const learner = useEssayLearnerView();
  const [workspace, setWorkspace] =
    useState<EnglishEssaySelfReviewWorkspaceResponse | null>(null);
  const [reflections, setReflections] = useState<
    Record<string, ReflectionDraft>
  >({});
  const [overallReflection, setOverallReflection] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] =
    useState<EnglishEssaySelfReviewResponse | null>(null);

  useEffect(() => {
    let active = true;
    void getEnglishEssaySelfReviewWorkspace(submission.submission_id).then(
      (loaded) => {
        if (!active) return;
        setWorkspace(loaded);
        setCompleted(loaded.self_review ?? null);
        const kept = loaded.self_review
          ? null
          : readReviewDraft(submission.submission_id);
        const empty = emptyReflections(loaded);
        /* only this rubric's criteria, so a changed rubric never brings back old keys */
        setReflections(
          Object.fromEntries(
            Object.keys(empty).map((key) => [
              key,
              { ...empty[key]!, ...(kept?.reflections[key] ?? {}) },
            ]),
          ),
        );
        if (kept) setOverallReflection(kept.overallReflection ?? "");
        if (loaded.self_review) writeReviewDraft(submission.submission_id, null);
        setBusy(false);
      },
      () => {
        if (!active) return;
        setError(
          "The pinned self-review rubric could not be loaded. Try again.",
        );
        setBusy(false);
      },
    );
    return () => {
      active = false;
    };
  }, [submission.submission_id]);

  useEffect(() => {
    if (!workspace || completed) return;
    const started =
      overallReflection.trim() ||
      Object.values(reflections).some(
        (r) =>
          r.selectedBandLevel !== null ||
          r.evidenceNote.trim() ||
          r.improvementAction.trim(),
      );
    writeReviewDraft(
      submission.submission_id,
      started ? { reflections, overallReflection } : null,
    );
  }, [completed, overallReflection, reflections, submission.submission_id, workspace]);

  if (busy) {
    return <Muted>{learner ? "Loading your review…" : "Loading the exact rubric for this submission…"}</Muted>;
  }
  if (!workspace || error) {
    return (
      <Callout role="status" tone="amber" icon={AlertTriangle}>
        <strong>{learner ? "Your review can't be opened right now." : "Self-review is temporarily unavailable."}</strong>
        <span>{error}</span>
      </Callout>
    );
  }
  if (completed) {
    return (
      <div
        className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
        role="region"
        aria-label="Completed essay self-review"
      >
        <SubmittedEssayCard workspace={workspace} />
        <div className="flex flex-col gap-4">
          {completedReview(completed, completed.completed_at, learner)}
          {showSimulation && (
            <EssayJobPreview submissionId={submission.submission_id} />
          )}
          {learner ? (
            <EssayFeedbackStatus submissionId={submission.submission_id} />
          ) : (
            <EnglishEssayMarking submissionId={submission.submission_id} />
          )}
        </div>
      </div>
    );
  }

  const complete =
    workspace.criteria.every((criterion) => {
      const reflection = reflections[criterion.criterion_key];
      return Boolean(
        reflection?.selectedBandLevel &&
        reflection.evidenceNote.trim() &&
        reflection.improvementAction.trim(),
      );
    }) && Boolean(overallReflection.trim() && acknowledged);

  /* what still stops "Save my review", in the learner's words (a note of only spaces counts as empty) */
  const missing = [
    ...workspace.criteria.flatMap((criterion) => {
      const reflection = reflections[criterion.criterion_key];
      const parts = [
        reflection?.selectedBandLevel ? null : "a choice",
        reflection?.evidenceNote.trim() ? null : "evidence",
        reflection?.improvementAction.trim() ? null : "an action",
      ].filter(Boolean);
      return parts.length ? [`${criterion.title} (${parts.join(", ")})`] : [];
    }),
    ...(overallReflection.trim() ? [] : ["the overall reflection"]),
    ...(acknowledged ? [] : ["the tick box"]),
  ];

  function updateReflection(
    criterionKey: string,
    patch: Partial<ReflectionDraft>,
  ) {
    setReflections((current) => ({
      ...current,
      [criterionKey]: {
        ...(current[criterionKey] ?? emptyReflection()),
        ...patch,
      },
    }));
  }

  async function submitReview() {
    if (!complete) return;
    setBusy(true);
    setError(null);
    const payload: EnglishEssaySelfReviewCriterionRequest[] =
      workspace!.criteria.map((criterion) => {
        const reflection = reflections[criterion.criterion_key];
        if (!reflection || reflection.selectedBandLevel === null) {
          throw new Error("Every rubric criterion requires a reflection.");
        }
        return {
          criterion_key: criterion.criterion_key,
          selected_band_level: reflection.selectedBandLevel,
          evidence_note: reflection.evidenceNote.trim(),
          improvement_action: reflection.improvementAction.trim(),
        };
      });
    try {
      const created = await createEnglishEssaySelfReview(
        submission.submission_id,
        payload,
        overallReflection.trim(),
      );
      setCompleted(created);
      writeReviewDraft(submission.submission_id, null);
    } catch {
      setError(
        "The self-review could not be completed. Your essay submission is unchanged; try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="flex flex-col gap-5"
      role="region"
      aria-label="Essay self-review form"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <SubmittedEssayCard workspace={workspace} />
        <div className="flex flex-col gap-4">
          {workspace.criteria.map((criterion) => {
            const reflection =
              reflections[criterion.criterion_key] ?? emptyReflection();
            return (
              <Card key={criterion.criterion_key} className="gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <H3>{criterion.title}</H3>
                    <Muted>{criterion.description}</Muted>
                  </div>
                  {learner ? null : <Tag>{criterion.weight_percent}% instructional emphasis</Tag>}
                </div>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold text-ns-ink">
                    {learner ? "Which of these fits your essay best?" : "Which descriptor best matches this submitted response?"}
                  </legend>
                  {criterion.bands.map((band) => (
                    <label
                      key={band.level}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-ns-line p-3 text-sm leading-6 has-[:checked]:border-ns-brand has-[:checked]:bg-ns-brand-soft"
                    >
                      <input
                        type="radio"
                        name={`band-${criterion.criterion_key}`}
                        value={band.level}
                        checked={reflection.selectedBandLevel === band.level}
                        onChange={() =>
                          updateReflection(criterion.criterion_key, {
                            selectedBandLevel: band.level,
                          })
                        }
                        className="mt-1 size-4 accent-ns-brand"
                      />
                      <span>
                        <strong>
                          {band.level}. {band.label}
                        </strong>
                        <span className="mt-0.5 block text-ns-muted">
                          {band.descriptor}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ns-ink">
                  Evidence from this essay
                  <textarea
                    value={reflection.evidenceNote}
                    onChange={(event) =>
                      updateReflection(criterion.criterion_key, {
                        evidenceNote: event.target.value,
                      })
                    }
                    maxLength={1000}
                    placeholder="Point to a sentence, paragraph or pattern that supports your choice."
                    className="min-h-24 rounded-xl border-[1.5px] border-ns-line-strong bg-ns-raised p-3 font-normal leading-6 focus:border-ns-brand focus:outline-none focus:ring-2 focus:ring-ns-brand/20"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold text-ns-ink">
                  One specific improvement action
                  <textarea
                    value={reflection.improvementAction}
                    onChange={(event) =>
                      updateReflection(criterion.criterion_key, {
                        improvementAction: event.target.value,
                      })
                    }
                    maxLength={1000}
                    placeholder="State what you will change or practise in your next version."
                    className="min-h-24 rounded-xl border-[1.5px] border-ns-line-strong bg-ns-raised p-3 font-normal leading-6 focus:border-ns-brand focus:outline-none focus:ring-2 focus:ring-ns-brand/20"
                  />
                </label>
              </Card>
            );
          })}
        </div>
      </div>
      <Card tone="amber" className="gap-4">
        <div className="flex items-start gap-3">
          <ClipboardCheck
            className="mt-0.5 shrink-0 text-ns-amber-text"
            aria-hidden
          />
          <div className="flex grow flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ns-ink">
              Overall reflection
              <textarea
                value={overallReflection}
                onChange={(event) => setOverallReflection(event.target.value)}
                maxLength={2000}
                placeholder="What is the most important strength to keep and the first change to make next?"
                className="min-h-28 rounded-xl border-[1.5px] border-ns-amber-line bg-ns-raised p-3 font-normal leading-6 focus:border-ns-brand focus:outline-none focus:ring-2 focus:ring-ns-brand/20"
              />
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ns-amber-line bg-ns-raised p-4 text-sm leading-6 text-ns-ink">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
                className="mt-1 size-4 accent-ns-brand"
              />
              <span>{workspace.learner_disclaimer}</span>
            </label>
            {error ? (
              <Callout role="status" tone="danger" icon={AlertTriangle}>
                <strong>{learner ? "Your review was not saved." : "Self-review was not completed."}</strong>
                <span>{error}</span>
              </Callout>
            ) : null}
            <Button
              variant="primary"
              onClick={() => void submitReview()}
              disabled={!complete || busy}
              icon={LockKeyhole}
            >
              {learner
                ? busy
                  ? "Saving…"
                  : "Save my review"
                : busy
                  ? "Saving permanent self-review…"
                  : "Complete self-review"}
            </Button>
            {learner && missing.length ? (
              <Muted className="text-sm">
                Still to fill in: {missing.join("; ")}.
              </Muted>
            ) : null}
            <Muted className="text-xs">
              {learner
                ? "You can't change the review after saving it. If you hand in a newer version, you can review that one too."
                : "Completion is permanent for this submission. You can create a new essay submission and review that revision separately."}
            </Muted>
          </div>
        </div>
      </Card>
    </div>
  );
}
