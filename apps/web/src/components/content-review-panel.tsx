"use client";

import { useEffect, useRef, useState } from "react";

import {
  MathContent,
  type ContentAsset,
  type ContentBlock,
} from "@/components/math-content";
import { ContentPublicationPanel } from "@/components/content-publication-panel";
import { GatReviewPreview } from "@/components/gat-review-preview";
import { Button } from "@/components/ui/button";
import {
  adminRequest,
  type BulkReviewInput,
  type BulkReviewPreview,
  type BulkReviewPreviewInput,
  type BulkReviewResponse,
  type ContentItem,
  type ContentPreview,
  type ContentQueue,
  type LifecycleInput,
  type ReviewInput,
  type RouteReleaseManifest,
} from "@/lib/api/admin-dashboard";
import { ApiRequestError } from "@/lib/api/errors";

function errorMessage(error: unknown) {
  if (error instanceof ApiRequestError) {
    return `${error.message}${error.requestId ? ` Request ID: ${error.requestId}` : ""}`;
  }
  return error instanceof Error
    ? error.message
    : "The operation could not be completed.";
}

function label(value: string) {
  return value.replaceAll("_", " ");
}

function Blocks({
  assets,
  kind,
  stableKey,
  value,
}: {
  assets?: ContentAsset[];
  kind?: "lesson" | "question";
  stableKey?: string;
  value: unknown;
}) {
  return (
    <MathContent
      assets={assets}
      assetScope={kind && stableKey ? { kind, stableKey } : undefined}
      blocks={(Array.isArray(value) ? value : []) as ContentBlock[]}
    />
  );
}

type ReviewResponse = {
  type: string;
  canonical_answer?: string;
  canonical_expression?: string;
};
type ReviewQuestion = {
  stable_key: string;
  title: string;
  stem: ContentBlock[];
  difficulty: number;
  primary_outcome: string;
  total_marks: number;
  calculator_allowed: boolean;
  assets: ContentAsset[];
  parts: {
    position: number;
    label?: string | null;
    marks: number;
    prompt: ContentBlock[];
    response: ReviewResponse;
    hints: { stage: number; content: ContentBlock[] }[];
    solution: {
      position: number;
      content: ContentBlock[];
      mark_type?: string | null;
      mark_value?: number | null;
    }[];
  }[];
};
type ReviewLesson = {
  stable_key: string;
  title: string;
  summary: string;
  objectives: string[];
  sections: Record<string, unknown>[];
  assets: ContentAsset[];
};
type ReviewCourse = {
  title: string;
  description: string;
  subject: string;
  school_level: string;
  units: { title: string; lessons: { title: string; outcomes: string[] }[] }[];
};
type GroundingBlock = {
  type: "text" | "inline_math" | "display_math";
  text?: string;
  latex?: string;
  content?: string;
};
type GroundingSection = {
  section_key: string;
  section_type: string;
  title: string;
  content: {
    blocks?: GroundingBlock[];
    prompt?: GroundingBlock[];
    steps?: {
      position: number;
      content: GroundingBlock[];
    }[];
  };
};
type ReviewTutorGrounding = {
  grounding_id: string;
  revision: number;
  status: string;
  title: string;
  topic_code: string;
  scope: string;
  source_references: { path: string; role: string }[];
  sections_by_outcome: Record<string, GroundingSection[]>;
};
type ReviewEnglishQuestion = {
  stable_key: string;
  title: string;
  outcome_code: string;
  difficulty: number;
  question_type: string;
  exposure_pool: string;
  instructions: string;
  passage_ref?: {
    stable_key: string;
    revision: number;
    content_sha256: string;
  } | null;
  parts: {
    position: number;
    prompt: string;
    hint: string;
    correct_explanation: string;
    response: {
      type: string;
      options?: { key: string; text: string }[];
      correct_key?: string;
      correct_keys?: string[];
      canonical_answer?: string;
      accepted_alternatives?: string[];
      choice_rationales?: Record<string, string>;
      rationale?: string;
    };
  }[];
};
type ReviewEnglishLesson = {
  stable_key: string;
  lesson_code: string;
  outcome_code: string;
  title: string;
  summary: string;
  estimated_minutes: number;
  sections: {
    position: number;
    section_type: string;
    title: string;
    content: string[];
    question_keys: string[];
  }[];
};
type ReviewEnglishPassage = {
  stable_key: string;
  revision: number;
  title: string;
  text_type: string;
  paragraphs: string[];
  attribution: string;
  content_sha256: string;
};
type ReviewEnglishCheckpointForm = {
  form_key: string;
  revision: number;
  form_type: string;
  title: string;
  status: string;
  expected_scored_part_count: number;
  task_part_distribution: Record<string, number>;
  question_keys: string[];
  paired_form_key?: string | null;
  module_code?: string | null;
  mastery_lesson_keys: string[];
};
type ReviewDependency = { kind: string; content: Record<string, unknown> };

function ReviewDependencies({
  preview,
  open = false,
}: {
  preview: ContentPreview;
  open?: boolean;
}) {
  const dependencies = (preview.review_content.review_dependencies ??
    []) as ReviewDependency[];
  return dependencies.map((dependency, index) => (
    <details
      className="rounded-xl border bg-white p-4"
      key={`${dependency.kind}-${index}`}
      open={open}
    >
      <summary className="cursor-pointer font-semibold">
        Review dependency: {label(dependency.kind)} ·{" "}
        {String(dependency.content.title ?? "Exam profile")}
      </summary>
      {["english_question", "english_passage", "english_essay_rubric"].includes(
        dependency.kind,
      ) ? (
        <ReviewerPreview
          preview={{
            ...preview,
            content_kind: dependency.kind as ContentPreview["content_kind"],
            stable_key: String(dependency.content.stable_key),
            revision: Number(dependency.content.revision),
            review_content: dependency.content,
          }}
        />
      ) : (
        <pre className="overflow-x-auto whitespace-pre-wrap text-sm">
          {JSON.stringify(dependency.content, null, 2)}
        </pre>
      )}
    </details>
  ));
}
type ReviewDimension = "mathematics" | "english" | "gat" | "editorial";
const SUBJECT_LABELS = {
  mathematics: "Mathematics",
  english: "English",
  gat: "GAT",
} as const;

function academicDimension(item: Pick<ContentItem, "content_kind">) {
  if (item.content_kind.startsWith("gat_")) return "gat";
  return item.content_kind.startsWith("english_") ? "english" : "mathematics";
}

function dimensionReview(item: ContentItem, dimension: ReviewDimension) {
  if (dimension === "english") return item.english_review;
  if (dimension === "gat") return item.gat_review;
  if (dimension === "mathematics") return item.mathematics_review;
  return item.editorial_review;
}

function GroundingBlocks({ value }: { value?: GroundingBlock[] }) {
  const blocks = (value ?? []).flatMap<ContentBlock>((block) => {
    if (block.type === "text" && block.text) {
      return [{ type: "text", text: block.text }];
    }
    const latex = block.latex ?? block.content;
    if (block.type === "inline_math" && latex) {
      return [{ type: "inline_math", latex }];
    }
    if (block.type === "display_math" && latex) {
      return [{ type: "display_math", latex }];
    }
    return [];
  });
  return <MathContent blocks={blocks} />;
}

function canonicalAnswer(response: ReviewResponse) {
  return (
    response.canonical_answer ??
    response.canonical_expression ??
    "Not configured"
  );
}

function DiagramReviewReferences({
  assets,
  onComment,
}: {
  assets: ContentAsset[];
  onComment?: (assetKey: string) => void;
}) {
  if (!assets.length) return null;
  return (
    <aside className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <div>
        <p className="m-0 font-bold">Diagram feedback references</p>
        <p className="mb-0 text-sm text-slate-700">
          Diagram feedback remains part of the immutable review note. Identify
          the asset key so the correction export can route the comment to the
          exact SVG.
        </p>
      </div>
      <ul className="space-y-2">
        {assets.map((asset) => (
          <li
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white p-3"
            key={asset.asset_key}
          >
            <span>
              <code>{asset.asset_key}</code>
              <span className="block text-xs text-slate-600">
                {asset.alt_text}
              </span>
            </span>
            {onComment ? (
              <Button
                onClick={() => onComment(asset.asset_key)}
                type="button"
                variant="outline"
              >
                Comment on diagram
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function ReviewerPreview({
  preview,
  onDiagramComment,
}: {
  preview: ContentPreview;
  onDiagramComment?: (assetKey: string) => void;
}) {
  const content = preview.review_content;
  if (preview.content_kind.startsWith("gat_"))
    return <GatReviewPreview preview={preview} />;
  if (preview.content_kind === "english_essay_prompt") {
    const prompt = content as unknown as {
      title: string;
      prompt_text: string;
      instructions: string[];
      time_limit_minutes: number;
      word_count_guidance?: number | null;
      word_count_status: string;
      rubric_key: string;
      rubric_revision: number;
    };
    return (
      <article className="space-y-4 rounded-2xl border bg-slate-50 p-5">
        <h3 className="text-xl font-bold">{prompt.title}</h3>
        <p>{prompt.prompt_text}</p>
        <ul className="list-disc pl-5">
          {prompt.instructions.map((instruction) => (
            <li key={instruction}>{instruction}</li>
          ))}
        </ul>
        <p>
          {prompt.time_limit_minutes} minutes ·{" "}
          {prompt.word_count_guidance ?? "No stated"} word count ·{" "}
          {label(prompt.word_count_status)}
        </p>
        <p>
          Rubric: {prompt.rubric_key} · revision {prompt.rubric_revision}
        </p>
        <ReviewDependencies preview={preview} />
      </article>
    );
  }
  if (preview.content_kind === "english_essay_rubric") {
    const rubric = content as unknown as {
      title: string;
      purpose: string;
      learner_disclaimer: string;
      criteria: {
        criterion_key: string;
        title: string;
        description: string;
        weight_percent: number;
        bands: { level: number; label: string; descriptor: string }[];
      }[];
    };
    return (
      <article className="space-y-4 rounded-2xl border bg-slate-50 p-5">
        <h3 className="text-xl font-bold">{rubric.title}</h3>
        <p>{rubric.purpose}</p>
        {rubric.criteria.map((criterion) => (
          <section key={criterion.criterion_key}>
            <h4 className="font-bold">
              {criterion.title} · {criterion.weight_percent}%
            </h4>
            <p>{criterion.description}</p>
            <ol className="list-decimal pl-5">
              {criterion.bands.map((band) => (
                <li key={band.level}>
                  <strong>{band.label}</strong>: {band.descriptor}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p>{rubric.learner_disclaimer}</p>
        <ReviewDependencies preview={preview} />
      </article>
    );
  }
  if (preview.content_kind === "english_question") {
    const question = content as unknown as ReviewEnglishQuestion;
    const bankedCloze = question.question_type === "banked_cloze";
    const sharedWordBank = bankedCloze
      ? (question.parts[0]?.response.options ?? [])
      : [];
    return (
      <article className="space-y-5 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
        <div>
          <p className="m-0 text-sm font-semibold text-teal-700">
            English reviewer preview · Difficulty {question.difficulty} ·
            Outcome {question.outcome_code} · {label(question.exposure_pool)}
          </p>
          <h3 className="mt-1 text-xl font-bold">{question.title}</h3>
          <p>{question.instructions}</p>
          {preview.batch_id ? (
            <p className="text-sm text-slate-600">Batch {preview.batch_id}</p>
          ) : null}
          {question.passage_ref ? (
            <p className="break-all text-sm text-slate-600">
              Passage {question.passage_ref.stable_key} · revision{" "}
              {question.passage_ref.revision} · SHA-256{" "}
              {question.passage_ref.content_sha256}
            </p>
          ) : null}
        </div>
        {bankedCloze ? (
          <section className="rounded-xl border bg-white p-4">
            <p className="m-0 font-bold">Shared word bank</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {sharedWordBank.map((option) => (
                <span
                  className="rounded-full border px-3 py-1 text-sm"
                  key={option.key}
                >
                  <strong>{option.key}.</strong> {option.text}
                </span>
              ))}
            </div>
          </section>
        ) : null}
        {question.parts.map((part) => (
          <section className="space-y-4 border-t pt-4" key={part.position}>
            <p className="font-medium">{part.prompt}</p>
            {!bankedCloze && part.response.options?.length ? (
              <ol className="space-y-2">
                {part.response.options.map((option) => (
                  <li
                    className="rounded-lg border bg-white p-3"
                    key={option.key}
                  >
                    <strong>{option.key}.</strong> {option.text}
                    {part.response.choice_rationales?.[option.key] ? (
                      <p className="mb-0 mt-1 text-sm text-slate-600">
                        {part.response.choice_rationales[option.key]}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : null}
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="m-0 font-bold">Approved answer</p>
              <code>
                {part.response.correct_key ??
                  part.response.correct_keys?.join(", ") ??
                  part.response.canonical_answer}
              </code>
              {part.response.accepted_alternatives?.length ? (
                <p className="mb-0 text-sm">
                  Alternatives: {part.response.accepted_alternatives.join(", ")}
                </p>
              ) : null}
              {part.response.rationale ? (
                <p className="mb-0 text-sm">
                  Rationale: {part.response.rationale}
                </p>
              ) : null}
            </div>
            <p>
              <strong>Hint:</strong> {part.hint}
            </p>
            <p>
              <strong>Explanation:</strong> {part.correct_explanation}
            </p>
          </section>
        ))}
      </article>
    );
  }
  if (preview.content_kind === "english_lesson") {
    const lesson = content as unknown as ReviewEnglishLesson;
    return (
      <article className="space-y-5 rounded-2xl border bg-slate-50 p-5">
        <p className="m-0 text-sm font-semibold text-teal-700">
          {lesson.lesson_code} · {lesson.outcome_code} ·{" "}
          {lesson.estimated_minutes} minutes
        </p>
        <h3 className="text-xl font-bold">{lesson.title}</h3>
        <p>{lesson.summary}</p>
        {lesson.sections.map((section) => (
          <section
            className="rounded-xl border bg-white p-4"
            key={section.position}
          >
            <p className="m-0 text-xs font-semibold text-teal-700">
              {section.position}. {label(section.section_type)}
            </p>
            <h4 className="font-bold">{section.title}</h4>
            {section.content.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.question_keys.length ? (
              <p className="mb-0 text-sm text-slate-600">
                Questions: {section.question_keys.join(", ")}
              </p>
            ) : null}
          </section>
        ))}
      </article>
    );
  }
  if (
    preview.content_kind === "english_checkpoint_form" ||
    preview.content_kind === "english_assessment_form"
  ) {
    const form = content as unknown as ReviewEnglishCheckpointForm;
    return (
      <article className="space-y-5 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
        <div>
          <p className="m-0 text-sm font-semibold text-teal-700">
            {preview.content_kind === "english_checkpoint_form"
              ? `English checkpoint form · ${form.module_code}`
              : `English assessment form · ${label(form.form_type ?? "assessment")}`}{" "}
            · revision {form.revision}
          </p>
          <h3 className="mt-1 text-xl font-bold">{form.title}</h3>
          <p>
            {form.expected_scored_part_count} scored parts · paired with{" "}
            <code>{form.paired_form_key}</code>
          </p>
        </div>
        <section className="rounded-xl border bg-white p-4">
          <h4 className="mt-0 font-bold">Mastery scope</h4>
          <p>{form.mastery_lesson_keys.join(", ")}</p>
          <h4 className="font-bold">Task distribution</h4>
          <ul className="list-disc pl-5">
            {Object.entries(form.task_part_distribution).map(
              ([task, count]) => (
                <li key={task}>
                  {label(task)}: {count}
                </li>
              ),
            )}
          </ul>
          <h4 className="font-bold">Protected question order</h4>
          <ol className="list-decimal pl-5">
            {form.question_keys.map((key) => (
              <li key={key}>
                <code>{key}</code>
              </li>
            ))}
          </ol>
        </section>
        <ReviewDependencies
          open={preview.content_kind === "english_checkpoint_form"}
          preview={preview}
        />
      </article>
    );
  }
  if (preview.content_kind === "english_passage") {
    const passage = content as unknown as ReviewEnglishPassage;
    return (
      <article className="space-y-4 rounded-2xl border bg-slate-50 p-5">
        <p className="m-0 text-sm font-semibold text-teal-700">
          English passage · {label(passage.text_type)} · revision{" "}
          {passage.revision}
        </p>
        <h3 className="text-xl font-bold">{passage.title}</h3>
        {passage.paragraphs.map((paragraph, index) => (
          <p key={`${index}-${paragraph}`}>{paragraph}</p>
        ))}
        <p className="text-sm text-slate-600">{passage.attribution}</p>
        <p className="break-all text-xs text-slate-500">
          SHA-256: {passage.content_sha256}
        </p>
      </article>
    );
  }
  if (preview.content_kind === "question") {
    const question = content as unknown as ReviewQuestion;
    return (
      <article className="space-y-5 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
        <div>
          <p className="m-0 text-sm font-semibold text-teal-700">
            Reviewer preview · Difficulty {question.difficulty} · Outcome{" "}
            {question.primary_outcome} · {question.total_marks} marks
          </p>
          <h3 className="mt-1 text-xl font-bold">{question.title}</h3>
          <p className="text-sm text-slate-600">
            Calculator {question.calculator_allowed ? "allowed" : "not allowed"}
            {preview.batch_id ? ` · Batch ${preview.batch_id}` : ""}
          </p>
          <Blocks
            assets={question.assets}
            kind="question"
            stableKey={question.stable_key}
            value={question.stem}
          />
          <DiagramReviewReferences
            assets={question.assets ?? []}
            onComment={onDiagramComment}
          />
        </div>
        {question.parts.map((part) => (
          <section className="space-y-4 border-t pt-4" key={part.position}>
            <div>
              <h4 className="font-bold">
                {part.label ? `Part (${part.label})` : `Part ${part.position}`}{" "}
                · {part.marks} marks
              </h4>
              <Blocks
                assets={question.assets}
                kind="question"
                stableKey={question.stable_key}
                value={part.prompt}
              />
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="m-0 text-xs font-semibold text-teal-700">
                Canonical answer
              </p>
              <code>{canonicalAnswer(part.response)}</code>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="mt-0 font-bold">Authored hints</p>
              <ol className="list-decimal space-y-2 pl-5">
                {part.hints.map((hint) => (
                  <li key={hint.stage}>
                    <Blocks
                      assets={question.assets}
                      kind="question"
                      stableKey={question.stable_key}
                      value={hint.content}
                    />
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="mt-0 font-bold">Worked solution</p>
              <ol className="list-decimal space-y-2 pl-5">
                {part.solution.map((step) => (
                  <li key={step.position}>
                    <Blocks
                      assets={question.assets}
                      kind="question"
                      stableKey={question.stable_key}
                      value={step.content}
                    />
                    {step.mark_type || step.mark_value ? (
                      <span className="ml-2 text-xs text-slate-600">
                        {step.mark_type ?? ""}
                        {step.mark_value ?? ""}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ))}
      </article>
    );
  }
  if (preview.content_kind === "tutor_grounding") {
    const grounding = content as unknown as ReviewTutorGrounding;
    return (
      <article className="space-y-5 rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
        <div>
          <p className="m-0 text-sm font-semibold text-amber-800">
            AI tutor calibration grounding · {grounding.topic_code} · revision{" "}
            {grounding.revision}
          </p>
          <h3 className="mt-1 text-xl font-bold">{grounding.title}</h3>
          <p>{grounding.scope}</p>
          <p className="rounded-xl border border-amber-200 bg-white p-3 text-sm">
            This protected material is supplied to the model during calibration.
            Approval unlocks model evaluation; it does not publish content to
            learners.
          </p>
        </div>
        {Object.entries(grounding.sections_by_outcome).map(
          ([outcome, sections]) => (
            <section className="space-y-4" key={outcome}>
              <h4 className="text-lg font-bold">Outcome {outcome}</h4>
              {sections.map((section) => (
                <article
                  className="space-y-3 rounded-xl border bg-white p-4"
                  key={section.section_key}
                >
                  <p className="m-0 text-xs font-semibold text-teal-700">
                    {label(section.section_type)} · {section.section_key}
                  </p>
                  <h5 className="font-bold">{section.title}</h5>
                  <GroundingBlocks value={section.content.blocks} />
                  {section.content.prompt ? (
                    <div>
                      <p className="font-semibold">Example prompt</p>
                      <GroundingBlocks value={section.content.prompt} />
                    </div>
                  ) : null}
                  {section.content.steps?.length ? (
                    <ol className="list-decimal space-y-2 pl-5">
                      {section.content.steps.map((step) => (
                        <li key={step.position}>
                          <GroundingBlocks value={step.content} />
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </article>
              ))}
            </section>
          ),
        )}
        <section>
          <h4 className="font-bold">Source references</h4>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {grounding.source_references.map((source) => (
              <li key={source.path}>
                <code>{source.path}</code> · {label(source.role)}
              </li>
            ))}
          </ul>
        </section>
      </article>
    );
  }
  if (preview.content_kind === "lesson") {
    const lesson = content as unknown as ReviewLesson;
    return (
      <article className="space-y-5 rounded-2xl border bg-slate-50 p-5">
        <h3 className="text-xl font-bold">{lesson.title}</h3>
        <p>{lesson.summary}</p>
        <ul className="list-disc pl-5">
          {lesson.objectives.map((objective) => (
            <li key={objective}>{objective}</li>
          ))}
        </ul>
        {lesson.sections.map((section) => (
          <section
            className="rounded-xl border bg-white p-4"
            key={String(section.stable_key)}
          >
            <p className="text-xs font-semibold text-teal-700">
              {label(String(section.type))}
            </p>
            <h4 className="font-bold">{String(section.title)}</h4>
            <Blocks
              assets={lesson.assets}
              kind="lesson"
              stableKey={lesson.stable_key}
              value={section.blocks ?? section.prompt}
            />
            {Array.isArray(section.steps)
              ? section.steps.map((step) => (
                  <p
                    className="border-l-2 border-teal-200 pl-3"
                    key={String(step.position)}
                  >
                    <Blocks
                      assets={lesson.assets}
                      kind="lesson"
                      stableKey={lesson.stable_key}
                      value={step.content}
                    />
                  </p>
                ))
              : null}
          </section>
        ))}
      </article>
    );
  }
  if (preview.content_kind === "maths_mock") {
    return <article className="space-y-4 rounded-2xl border p-5"><h3 className="text-xl font-bold">{String(content.title)}</h3><p>{Number(content.duration_seconds) / 60} minutes</p><p>{String(content.instructions)}</p><p>Review every pinned question before requesting publication of this paper.</p><ol className="list-decimal pl-5">{(content.items as { key: string; revision: number }[]).map((item) => <li key={item.key}>{item.key} · revision {item.revision}</li>)}</ol></article>;
  }
  if (preview.content_kind === "mixed_island") {
    return (
      <article className="space-y-4 rounded-2xl border bg-slate-50 p-5">
        <h3 className="text-xl font-bold">{String(content.title)}</h3>
        <p>Year-end mixed island. Approve the linked lesson and every selected question before requesting publication.</p>
        {(["practice", "checkpoint", "mock"] as const).map((role) => (
          <section key={role}>
            <h4 className="font-bold capitalize">{role === "mock" ? "Reserved for mocks" : role}</h4>
            <ul>{(content[role] as { key: string; revision: number }[]).map((item) => <li key={item.key}>{item.key} · revision {item.revision}</li>)}</ul>
          </section>
        ))}
      </article>
    );
  }
  const course = content as unknown as ReviewCourse;
  return (
    <article className="space-y-4 rounded-2xl border bg-slate-50 p-5">
      <p className="m-0 text-sm font-semibold text-teal-700">
        {course.school_level.replaceAll("_", " ")} · {course.subject}
      </p>
      <h3 className="text-xl font-bold">{course.title}</h3>
      <p>{course.description}</p>
      {course.units.map((unit) => (
        <section key={unit.title}>
          <h4 className="font-bold">{unit.title}</h4>
          <ol className="list-decimal pl-5">
            {unit.lessons.map((lesson) => (
              <li key={lesson.title}>
                {lesson.title} · {lesson.outcomes.join(", ")}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </article>
  );
}

function ReviewSummary({ item }: { item: ContentItem }) {
  const subject = academicDimension(item);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([subject, "editorial"] as ReviewDimension[]).map((dimension) => {
        const review = dimensionReview(item, dimension);
        return (
          <div className="rounded-xl border p-3" key={dimension}>
            <p className="m-0 font-bold capitalize">
              {dimension === "gat" ? "GAT" : dimension}
            </p>
            {review ? (
              <>
                <p className="my-1 capitalize">{label(review.decision)}</p>
                <p className="m-0 text-xs text-slate-600">
                  {review.reviewer_email} ·{" "}
                  {new Date(review.created_at).toLocaleString("en-SG")}
                </p>
                <p className="mb-0 text-sm">{review.notes}</p>
              </>
            ) : (
              <p className="mb-0 text-sm text-slate-600">Awaiting review</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function itemIdentity(item: ContentItem) {
  return `${item.content_kind}:${item.stable_key}`;
}

function bulkTarget(item: ContentItem) {
  return {
    content_kind: item.content_kind,
    stable_key: item.stable_key,
    source_revision: item.revision,
    source_content_sha256: item.source_content_sha256,
    review_fingerprint: item.review_fingerprint,
  };
}

function BulkReviewSession({
  academic,
  items,
  onChanged,
  scope,
  scopeKey,
}: {
  academic: boolean;
  items: ContentItem[];
  onChanged: () => void;
  scope: "batch" | "unit" | "route";
  scopeKey: string;
}) {
  const subjects = items.map(academicDimension);
  const subjectDimension =
    subjects.find((subject) => subject !== "mathematics") ?? "mathematics";
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(items.map(itemIdentity)),
  );
  const [dimension, setDimension] = useState<ReviewDimension>(
    academic ? subjectDimension : "editorial",
  );
  const [decision, setDecision] = useState<"approved" | "changes_requested">(
    "approved",
  );
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [preview, setPreview] = useState<BulkReviewPreview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  const selectedItems = items.filter((item) =>
    selected.has(itemIdentity(item)),
  );
  const targets = selectedItems.map(bulkTarget);
  const excluded = items.length - selectedItems.length;

  function toggle(item: ContentItem) {
    const identity = itemIdentity(item);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(identity)) next.delete(identity);
      else next.add(identity);
      return next;
    });
    setPreview(undefined);
    setConfirmed(false);
    setSuccess(undefined);
  }

  function selectAwaiting() {
    setSelected(
      new Set(
        items
          .filter((item) => {
            const review = dimensionReview(item, dimension);
            return review?.decision !== "approved";
          })
          .map(itemIdentity),
      ),
    );
    setPreview(undefined);
    setConfirmed(false);
    setSuccess(undefined);
  }

  async function openPreview() {
    const body: BulkReviewPreviewInput = {
      scope,
      scope_key: scopeKey,
      targets,
    };
    setBusy(true);
    try {
      setPreview(
        await adminRequest<BulkReviewPreview>(
          "content/bulk-review-preview",
          body,
        ),
      );
      setError(undefined);
      setSuccess(undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitReviews() {
    const body: BulkReviewInput = {
      scope,
      scope_key: scopeKey,
      targets,
      dimension,
      decision,
      notes,
      confirmed: true,
    };
    setBusy(true);
    try {
      const result = await adminRequest<BulkReviewResponse>(
        "content/bulk-reviews",
        body,
      );
      setSuccess(
        `${result.recorded_count} immutable ${dimension} review records were added.`,
      );
      setNotes("");
      setConfirmed(false);
      setPreview(undefined);
      setError(undefined);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="bulk-review-heading"
      className="space-y-5 rounded-2xl border-2 border-teal-200 bg-teal-50/50 p-5"
    >
      <div>
        <p className="m-0 text-xs font-semibold text-teal-700">
          {scope} review session
        </p>
        <h2 className="mt-1 text-xl font-bold" id="bulk-review-heading">
          Review {scopeKey} as one consolidated packet
        </h2>
        <p className="mb-0 text-sm text-slate-700">
          {selectedItems.length} of {items.length} matched items selected
          {excluded ? ` · ${excluded} excluded for correction` : ""}. Every
          included item receives its own append-only approval record.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSelected(new Set(items.map(itemIdentity)));
            setPreview(undefined);
            setConfirmed(false);
          }}
        >
          Select all
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSelected(new Set());
            setPreview(undefined);
            setConfirmed(false);
          }}
        >
          Clear all
        </Button>
        <Button type="button" variant="outline" onClick={selectAwaiting}>
          Select items awaiting {dimension}
        </Button>
      </div>

      <fieldset className="max-h-80 space-y-2 overflow-y-auto rounded-xl border bg-white p-4">
        <legend className="px-2 font-bold">Included content</legend>
        {items.map((item) => (
          <label
            className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-slate-50"
            key={itemIdentity(item)}
          >
            <input
              aria-label={`Include ${item.stable_key}`}
              checked={selected.has(itemIdentity(item))}
              className="mt-1"
              onChange={() => toggle(item)}
              type="checkbox"
            />
            <span>
              <span className="block font-semibold">{item.title}</span>
              <span className="text-xs text-slate-600">
                {item.content_kind} · {item.stable_key} · {subjectDimension}{" "}
                {dimensionReview(item, subjectDimension)?.decision
                  ? label(dimensionReview(item, subjectDimension)!.decision)
                  : "awaiting"}
                {" · editorial "}
                {item.editorial_review?.decision
                  ? label(item.editorial_review.decision)
                  : "awaiting"}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-[180px_220px_1fr]">
        <label>
          Review area
          <select
            aria-label="Bulk review area"
            className="mt-1 w-full rounded-lg border bg-white p-2"
            onChange={(event) => {
              setDimension(event.target.value as typeof dimension);
              setConfirmed(false);
            }}
            value={dimension}
          >
            <option disabled={!academic} value={subjectDimension}>
              {SUBJECT_LABELS[subjectDimension]}
            </option>
            <option value="editorial">Editorial</option>
          </select>
        </label>
        <label>
          Decision
          <select
            aria-label="Bulk review decision"
            className="mt-1 w-full rounded-lg border bg-white p-2"
            onChange={(event) => {
              setDecision(event.target.value as typeof decision);
              setConfirmed(false);
            }}
            value={decision}
          >
            <option value="approved">Approve selected</option>
            <option value="changes_requested">Request changes</option>
          </select>
        </label>
        <label>
          Shared review notes
          <textarea
            aria-label="Bulk review notes"
            className="mt-1 block min-h-20 w-full rounded-lg border bg-white p-2"
            maxLength={2000}
            onChange={(event) => {
              setNotes(event.target.value);
              setConfirmed(false);
            }}
            placeholder="Record the checks completed for every selected item"
            value={notes}
          />
        </label>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <input
          aria-label="Confirm bulk review"
          checked={confirmed}
          className="mt-1"
          onChange={(event) => setConfirmed(event.target.checked)}
          type="checkbox"
        />
        <span>
          I confirm that I reviewed every selected item in this exact revision
          and want to record {selectedItems.length} separate {dimension} review
          decisions.
        </span>
      </label>

      <div className="flex flex-wrap gap-3">
        <Button
          disabled={busy || !selectedItems.length}
          onClick={() => void openPreview()}
          type="button"
          variant="outline"
        >
          {preview
            ? "Refresh consolidated reviewer preview"
            : "Open consolidated reviewer preview"}
        </Button>
        <Button
          disabled={
            busy ||
            !selectedItems.length ||
            notes.trim().length < 10 ||
            !confirmed
          }
          onClick={() => void submitReviews()}
          type="button"
        >
          Record {selectedItems.length} reviews
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      {success ? <p className="text-sm text-teal-800">{success}</p> : null}
      {preview ? (
        <div className="space-y-5">
          <h3 className="text-lg font-bold">
            Consolidated reviewer preview · {preview.items.length} items
          </h3>
          {preview.items.map((itemPreview) => (
            <ReviewerPreview
              key={`${itemPreview.content_kind}:${itemPreview.stable_key}:${itemPreview.review_fingerprint}`}
              preview={itemPreview}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ItemActions({
  academic,
  item,
  onChanged,
}: {
  academic: boolean;
  item: ContentItem;
  onChanged: () => void;
}) {
  const subjectDimension = academicDimension(item);
  const [preview, setPreview] = useState<ContentPreview>();
  const [dimension, setDimension] = useState<ReviewDimension>(
    academic ? subjectDimension : "editorial",
  );
  const [decision, setDecision] = useState<"approved" | "changes_requested">(
    "approved",
  );
  const [notes, setNotes] = useState("");
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [confirmAction, setConfirmAction] = useState<
    "publish" | "retire" | null
  >(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const base = `content/${item.content_kind}/${encodeURIComponent(item.stable_key)}`;

  async function openPreview() {
    setBusy(true);
    try {
      setPreview(await adminRequest<ContentPreview>(`${base}/review-preview`));
      setError(undefined);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitReview() {
    const body: ReviewInput = {
      source_revision: item.revision,
      source_content_sha256: item.source_content_sha256,
      review_fingerprint: item.review_fingerprint,
      dimension,
      decision,
      notes,
    };
    setBusy(true);
    try {
      await adminRequest(`${base}/reviews`, body);
      setNotes("");
      setError(undefined);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitLifecycle(action: "publish" | "retire") {
    const body: LifecycleInput = {
      source_revision: item.revision,
      source_content_sha256: item.source_content_sha256,
      review_fingerprint: item.review_fingerprint,
      action,
      reason,
    };
    setBusy(true);
    try {
      await adminRequest(`${base}/lifecycle-requests`, body);
      setReason("");
      setConfirmAction(null);
      setError(undefined);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <ReviewSummary item={item} />
      <div className="grid gap-3 rounded-xl border p-4 md:grid-cols-[180px_220px_1fr_auto]">
        <label>
          Review area
          <select
            aria-label={`Review area for ${item.stable_key}`}
            className="mt-1 w-full rounded-lg border bg-white p-2"
            onChange={(event) =>
              setDimension(event.target.value as typeof dimension)
            }
            value={dimension}
          >
            <option disabled={!academic} value={subjectDimension}>
              {SUBJECT_LABELS[subjectDimension]}
            </option>
            <option value="editorial">Editorial</option>
          </select>
        </label>
        <label>
          Decision
          <select
            aria-label={`Decision for ${item.stable_key}`}
            className="mt-1 w-full rounded-lg border bg-white p-2"
            onChange={(event) =>
              setDecision(event.target.value as typeof decision)
            }
            value={decision}
          >
            <option value="approved">Approve</option>
            <option value="changes_requested">Request changes</option>
          </select>
        </label>
        <label>
          Review notes
          <textarea
            aria-label={`Review notes for ${item.stable_key}`}
            className="mt-1 min-h-20 w-full rounded-lg border bg-white p-2"
            maxLength={2000}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Record what you checked"
            ref={notesRef}
            value={notes}
          />
        </label>
        <Button
          className="self-end"
          disabled={busy || notes.trim().length < 10}
          onClick={() => void submitReview()}
        >
          Record review
        </Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void openPreview()}
        >
          {preview ? "Refresh reviewer preview" : "Open reviewer preview"}
        </Button>
        {academic && item.can_request_publication ? (
          <Button variant="outline" onClick={() => setConfirmAction("publish")}>
            Review publication request
          </Button>
        ) : null}
        {academic && item.can_request_retirement ? (
          <Button variant="outline" onClick={() => setConfirmAction("retire")}>
            Review retirement request
          </Button>
        ) : null}
      </div>
      {item.blockers.length ? (
        <ul className="list-disc pl-5 text-sm text-amber-900">
          {item.blockers.map((blocker) => (
            <li key={blocker}>{blocker}</li>
          ))}
        </ul>
      ) : null}
      {confirmAction ? (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="m-0 font-bold capitalize">
            Confirm {confirmAction} request
          </p>
          <p className="text-sm">
            This records a release request. It does not modify Git-authored
            content or publish directly to students.
          </p>
          <label className="block">
            Reason
            <textarea
              aria-label={`Reason for ${confirmAction} request`}
              className="mt-1 block min-h-24 w-full rounded-lg border bg-white p-3"
              maxLength={2000}
              onChange={(event) => setReason(event.target.value)}
              value={reason}
            />
          </label>
          <div className="flex gap-3">
            <Button
              disabled={busy || reason.trim().length < 10}
              onClick={() => void submitLifecycle(confirmAction)}
            >
              Confirm {confirmAction} request
            </Button>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      {preview ? (
        <ReviewerPreview
          onDiagramComment={(assetKey) => {
            const prefix = `Diagram ${assetKey}: `;
            setDecision("changes_requested");
            setNotes((current) =>
              current.includes(prefix)
                ? current
                : `${current.trimEnd()}${current.trim() ? "\n" : ""}${prefix}`,
            );
            notesRef.current?.focus();
          }}
          preview={preview}
        />
      ) : null}
    </div>
  );
}

export function ContentReviewPanel({ academic }: { academic: boolean }) {
  const initialFilters = {
    kind: "",
    status: "",
    state: "",
    batch: "",
    progress: "",
    unit: "",
    route: "",
    search: "",
  };
  const [filters, setFilters] = useState(initialFilters);
  const [applied, setApplied] = useState(initialFilters);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ContentQueue>();
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [batchProgress, setBatchProgress] = useState<
    Record<string, { total: number; accepted: number; progress: string }>
  >({});
  const [unitKeys, setUnitKeys] = useState<string[]>([]);
  const [routeKeys, setRouteKeys] = useState<string[]>([]);
  const [releaseManifest, setReleaseManifest] =
    useState<RouteReleaseManifest>();
  const [releaseManifestError, setReleaseManifestError] = useState<{
    routeKey: string;
    message: string;
  }>();
  const [error, setError] = useState<string>();
  const pageSize = applied.batch || applied.unit || applied.route ? 250 : 25;
  const query = new URLSearchParams({
    limit: String(pageSize),
    offset: String(offset),
  });
  if (applied.kind) query.set("kind", applied.kind);
  if (applied.status) query.set("source_status", applied.status);
  if (applied.state) query.set("review_state", applied.state);
  if (applied.batch) query.set("batch_id", applied.batch);
  if (applied.progress) query.set("batch_progress", applied.progress);
  if (applied.unit) query.set("unit_key", applied.unit);
  if (applied.route) query.set("route_key", applied.route);
  if (applied.search) query.set("search", applied.search);
  const path = `content?${query}`;
  const correctionQuery = new URLSearchParams({ limit: "250", offset: "0" });
  if (applied.kind) correctionQuery.set("kind", applied.kind);
  if (applied.batch) correctionQuery.set("batch_id", applied.batch);
  if (applied.unit) correctionQuery.set("unit_key", applied.unit);
  if (applied.route) correctionQuery.set("route_key", applied.route);
  if (applied.search) correctionQuery.set("search", applied.search);
  const correctionsHref = `/api/v1/admin/content/corrections?${correctionQuery}`;

  useEffect(() => {
    let active = true;
    void adminRequest<ContentQueue>(path).then(
      (value) => {
        if (active) {
          setData(value);
          setBatchIds(value.batch_ids);
          setBatchProgress(
            Object.fromEntries(
              (value.batch_progress ?? []).map((entry) => [
                entry.batch_id,
                entry,
              ]),
            ),
          );
          setUnitKeys(value.unit_keys);
          setRouteKeys(value.route_keys);
          setError(undefined);
        }
      },
      (caught: unknown) => {
        if (active) setError(errorMessage(caught));
      },
    );
    return () => {
      active = false;
    };
  }, [path, revision]);

  useEffect(() => {
    if (!applied.route) return;
    let active = true;
    const routeKey = applied.route;
    const releaseQuery = new URLSearchParams({ route_key: routeKey });
    void adminRequest<RouteReleaseManifest>(
      `content/release-manifest?${releaseQuery}`,
    ).then(
      (value) => {
        if (active) {
          setReleaseManifest(value);
          setReleaseManifestError(undefined);
        }
      },
      (caught: unknown) => {
        if (active) {
          setReleaseManifestError({
            routeKey,
            message: errorMessage(caught),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [applied.route, revision]);

  const activeScope = applied.batch
    ? ({ scope: "batch", key: applied.batch } as const)
    : applied.unit
      ? ({ scope: "unit", key: applied.unit } as const)
      : applied.route
        ? ({ scope: "route", key: applied.route } as const)
        : undefined;
  const subjectApproved =
    data?.items.filter(
      (item) =>
        dimensionReview(item, academicDimension(item))?.decision === "approved",
    ).length ?? 0;
  const editorialApproved =
    data?.items.filter((item) => item.editorial_review?.decision === "approved")
      .length ?? 0;
  const fullyApproved =
    data?.items.filter(
      (item) =>
        dimensionReview(item, academicDimension(item))?.decision ===
          "approved" && item.editorial_review?.decision === "approved",
    ).length ?? 0;
  const changesRequested =
    data?.items.filter(
      (item) =>
        dimensionReview(item, academicDimension(item))?.decision ===
          "changes_requested" ||
        item.editorial_review?.decision === "changes_requested",
    ).length ?? 0;
  const activeReleaseManifest =
    releaseManifest?.route_key === applied.route ? releaseManifest : undefined;
  const activeReleaseManifestError =
    releaseManifestError?.routeKey === applied.route
      ? releaseManifestError.message
      : undefined;

  return (
    <div className="space-y-6">
      <p>
        Review Mathematics, English and GAT content directly from Git-authored
        sources. Protected previews include answers, explanations, passages and
        tutor calibration material; decisions remain append-only and tied to the
        exact content hash.
      </p>
      {academic ? (
        <ContentPublicationPanel
          onChanged={() => setRevision((value) => value + 1)}
          request={(body) =>
            adminRequest("content/bulk-publication-requests", body)
          }
        />
      ) : null}
      <form
        className="grid gap-3 rounded-2xl border bg-white p-4 md:grid-cols-7"
        onSubmit={(event) => {
          event.preventDefault();
          setOffset(0);
          setApplied(filters);
          setData(undefined);
        }}
      >
        <label>
          Batch
          <select
            aria-label="Authoring batch"
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.batch}
            onChange={(event) =>
              setFilters({
                ...filters,
                batch: event.target.value,
                unit: event.target.value ? "" : filters.unit,
                route: event.target.value ? "" : filters.route,
                kind: event.target.value ? "" : filters.kind,
              })
            }
          >
            <option value="">All batches</option>
            {batchIds.map((batchId) => (
              <option key={batchId} value={batchId}>
                {batchId}
                {batchProgress[batchId]
                  ? ` (${batchProgress[batchId].accepted}/${batchProgress[batchId].total} accepted)`
                  : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Unit
          <select
            aria-label="Curriculum unit"
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.unit}
            onChange={(event) =>
              setFilters({
                ...filters,
                unit: event.target.value,
                batch: event.target.value ? "" : filters.batch,
                route: event.target.value ? "" : filters.route,
                kind: event.target.value ? "" : filters.kind,
              })
            }
          >
            <option value="">All units</option>
            {unitKeys.map((unitKey) => (
              <option key={unitKey} value={unitKey}>
                {unitKey}
              </option>
            ))}
          </select>
        </label>
        <label>
          Route
          <select
            aria-label="Learning route"
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.route}
            onChange={(event) =>
              setFilters({
                ...filters,
                route: event.target.value,
                batch: event.target.value ? "" : filters.batch,
                unit: event.target.value ? "" : filters.unit,
                kind: event.target.value ? "" : filters.kind,
              })
            }
          >
            <option value="">All routes</option>
            {routeKeys.map((routeKey) => (
              <option key={routeKey} value={routeKey}>
                {routeKey}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kind
          <select
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.kind}
            onChange={(event) =>
              setFilters({ ...filters, kind: event.target.value })
            }
          >
            <option value="">All</option>
            <option value="course">Course</option>
            <option value="lesson">Lesson</option>
            <option value="question">Question</option>
            <option value="english_lesson">English lesson</option>
            <option value="english_checkpoint_form">
              English checkpoint form
            </option>
            <option value="english_assessment_form">
              English protected assessment form
            </option>
            <option value="english_essay_prompt">English essay prompt</option>
            <option value="english_essay_rubric">English essay rubric</option>
            <option value="english_passage">English passage</option>
            <option value="english_question">English question</option>
            <option value="gat_set">GAT set</option>
            <option value="maths_mock">Maths mock</option>
            <option value="mixed_island">Mixed island</option>
            <option value="gat_question">GAT question</option>
            <option value="tutor_grounding">Tutor grounding</option>
          </select>
        </label>
        <label>
          Source status
          <select
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.status}
            onChange={(event) =>
              setFilters({ ...filters, status: event.target.value })
            }
          >
            <option value="">All</option>
            <option value="planned">Planned</option>
            <option value="draft">Draft</option>
            <option value="reviewed">Reviewed</option>
            <option value="published">Published</option>
            <option value="retired">Retired</option>
          </select>
        </label>
        <label>
          Batch progress
          <select
            aria-label="Batch progress"
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.progress}
            onChange={(event) =>
              setFilters({ ...filters, progress: event.target.value })
            }
          >
            <option value="">All batches</option>
            <option value="none">Nothing reviewed yet</option>
            <option value="partial">Partly reviewed</option>
            <option value="complete">All accepted</option>
          </select>
        </label>
        <label>
          Review state
          <select
            className="mt-1 block w-full rounded-lg border p-2"
            value={filters.state}
            onChange={(event) =>
              setFilters({ ...filters, state: event.target.value })
            }
          >
            <option value="">All</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="partially_approved">Partially approved</option>
            <option value="approved">Approved</option>
            <option value="changes_requested">Changes requested</option>
            <option value="publication_requested">Publication requested</option>
            <option value="retirement_requested">Retirement requested</option>
          </select>
        </label>
        <label>
          Search
          <input
            className="mt-1 block w-full rounded-lg border p-2"
            maxLength={100}
            type="search"
            value={filters.search}
            onChange={(event) =>
              setFilters({ ...filters, search: event.target.value })
            }
          />
        </label>
        <Button className="md:col-start-7" type="submit">
          Apply filters
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <span>
          Correction export contains exact stable keys, revisions, fingerprints
          and the latest subject or editorial notes for Codex.
        </span>
        <Button asChild variant="outline">
          <a href={correctionsHref} rel="noreferrer" target="_blank">
            Open correction export
          </a>
        </Button>
      </div>
      {activeScope && data ? (
        <div
          className="rounded-2xl border border-teal-200 bg-teal-50 p-4"
          data-testid="scope-progress"
        >
          <strong>{activeScope.key}</strong> · {data.total} matched items ·{" "}
          {subjectApproved} subject approved · {editorialApproved} editorial
          approved · {fullyApproved} fully approved · {changesRequested} with
          changes requested.
        </div>
      ) : null}
      {applied.route ? (
        activeReleaseManifest ? (
          <div
            className={`rounded-2xl border p-4 ${
              activeReleaseManifest.release_ready
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : "border-amber-300 bg-amber-50 text-amber-950"
            }`}
            data-testid="route-release-manifest"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>English Sprint release gate</strong>
              <span className="rounded-full bg-white/70 px-3 py-1 text-sm capitalize">
                {label(activeReleaseManifest.status)}
              </span>
            </div>
            <p className="mb-0 mt-2 text-sm">
              {activeReleaseManifest.approved_revision_count}/
              {activeReleaseManifest.expected_item_count} revisions
              dual-approved · {activeReleaseManifest.published_revision_count}{" "}
              published · {activeReleaseManifest.publication_request_count}{" "}
              publication requests · {activeReleaseManifest.blocked_item_count}{" "}
              blocked.
            </p>
            <p className="mb-0 mt-2 text-sm">
              {activeReleaseManifest.release_ready
                ? "Every pinned revision passed the review and publication gate."
                : "Learner routing remains disabled. This evidence does not publish content."}
            </p>
            <p className="mb-0 mt-2 break-all font-mono text-xs">
              Route fingerprint: {activeReleaseManifest.route_fingerprint}
            </p>
          </div>
        ) : (
          <div
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
            role={activeReleaseManifestError ? "alert" : "status"}
          >
            {activeReleaseManifestError ?? "Loading route release evidence…"}
          </div>
        )
      ) : null}
      {!data ? (
        <div className="status-card" role={error ? "alert" : "status"}>
          {error ?? "Loading review queue…"}
          {error ? (
            <Button
              variant="outline"
              onClick={() => setRevision((value) => value + 1)}
            >
              Retry
            </Button>
          ) : null}
        </div>
      ) : !data.items.length ? (
        <p>No content matches these filters.</p>
      ) : (
        <div className="space-y-5">
          {activeScope ? (
            <BulkReviewSession
              academic={academic}
              items={data.items}
              key={`${activeScope.scope}:${activeScope.key}:${data.items.map((item) => item.review_fingerprint).join(":")}`}
              onChanged={() => {
                setData(undefined);
                setRevision((value) => value + 1);
              }}
              scope={activeScope.scope}
              scopeKey={activeScope.key}
            />
          ) : null}
          {data.items.map((item) => (
            <article
              className="space-y-4 rounded-2xl border bg-white p-5"
              key={`${item.content_kind}:${item.stable_key}:${item.review_fingerprint}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-xs font-semibold text-teal-700 first-letter:uppercase">
                    {item.content_kind} · {item.stable_key} · revision{" "}
                    {item.revision}
                    {item.batch_id ? ` · ${item.batch_id}` : ""}
                  </p>
                  <h2 className="mt-1 text-xl font-bold">{item.title}</h2>
                </div>
                <div className="flex gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-sm capitalize">
                    {item.source_status}
                  </span>
                  <span className="rounded-full bg-teal-50 px-3 py-1 text-sm capitalize text-teal-900">
                    {label(item.review_state)}
                  </span>
                </div>
              </div>
              <ItemActions
                academic={academic}
                item={item}
                onChanged={() => {
                  setData(undefined);
                  setRevision((value) => value + 1);
                }}
              />
              {item.content_kind === "tutor_grounding" ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                  Both approvals unlock the live model-evaluation milestone.
                  This item does not use the student publication workflow.
                </p>
              ) : null}
            </article>
          ))}
        </div>
      )}
      {data ? (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => {
              setData(undefined);
              setOffset(Math.max(0, offset - pageSize));
            }}
          >
            Previous
          </Button>
          <span>
            {data.total ? offset + 1 : 0}–
            {Math.min(offset + pageSize, data.total)} of {data.total}
          </span>
          <Button
            variant="outline"
            disabled={offset + pageSize >= data.total}
            onClick={() => {
              setData(undefined);
              setOffset(offset + pageSize);
            }}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
