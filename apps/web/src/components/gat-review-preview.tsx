/* eslint-disable @next/next/no-img-element -- inline SVG, no optimiser */
import type { ContentPreview } from "@/lib/api/admin-dashboard";

type ReviewPicture = { asset_key: string; alt_text?: string; svg: string };
type ReviewGatQuestion = {
  stable_key: string;
  revision: number;
  pool: string;
  type_name: string;
  difficulty: number;
  prompt: string;
  picture?: ReviewPicture | null;
  choices: { key: string; text: string; picture?: ReviewPicture | null }[];
  correct_choice: string;
  explanation: string;
  provenance: Record<string, unknown>;
};
type ReviewGatSet = {
  title: string;
  instructions: string;
  pool: string;
  rotation?: number | null;
  duration_seconds?: number | null;
  items: unknown[];
  review_dependencies?: {
    stable_key: string;
    pinned_revision: number;
    content: { type_name: string; difficulty: number; correct_choice: string };
  }[];
};

// Pictures come inside the packet. An <img> never runs scripts in an SVG.
const source = (picture: ReviewPicture) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.svg)}`;

function GatQuestionReview({ preview }: { preview: ContentPreview }) {
  const question = preview.review_content as unknown as ReviewGatQuestion;
  return (
    <article className="space-y-5 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
      <div>
        <p className="m-0 text-sm font-semibold uppercase text-teal-700">
          GAT reviewer preview · {question.type_name} · Difficulty{" "}
          {question.difficulty} · {question.pool}
        </p>
        <h3 className="mt-1 text-xl font-bold">{question.prompt}</h3>
        {preview.batch_id ? (
          <p className="text-sm text-slate-600">Set {preview.batch_id}</p>
        ) : null}
      </div>
      {question.picture ? (
        <figure className="m-0 space-y-2 rounded-xl border bg-white p-4">
          <img
            alt={question.picture.alt_text ?? ""}
            className="max-h-96 w-full max-w-lg object-contain"
            src={source(question.picture)}
          />
          <figcaption className="text-sm text-slate-700">
            <strong>Read out to learners who cannot see it:</strong>{" "}
            {question.picture.alt_text}
          </figcaption>
        </figure>
      ) : null}
      <ol className="grid gap-3 sm:grid-cols-2">
        {question.choices.map((choice) => (
          <li className="rounded-lg border bg-white p-3" key={choice.key}>
            <strong>{choice.key}.</strong>{" "}
            {choice.picture ? (
              <>
                <img
                  alt={choice.text}
                  className="my-2 h-24 w-24 object-contain"
                  src={source(choice.picture)}
                />
                <span className="text-sm text-slate-700">
                  Read out as: {choice.text}
                </span>
              </>
            ) : (
              choice.text
            )}
          </li>
        ))}
      </ol>
      <details className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <summary className="cursor-pointer font-bold">
          Show the right answer (solve it yourself first)
        </summary>
        <p className="font-bold">Right answer: {question.correct_choice}</p>
        <p className="mb-0">{question.explanation}</p>
      </details>
      <details>
        <summary className="cursor-pointer text-sm font-semibold">
          Where this question came from
        </summary>
        <pre className="overflow-x-auto whitespace-pre-wrap text-sm">
          {JSON.stringify(question.provenance, null, 2)}
        </pre>
      </details>
    </article>
  );
}

function GatSetReview({ preview }: { preview: ContentPreview }) {
  const set = preview.review_content as unknown as ReviewGatSet;
  return (
    <article className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
      <p className="m-0 text-sm font-semibold uppercase text-teal-700">
        {set.pool === "test"
          ? `GAT timed set · place ${set.rotation} in the rotation`
          : "GAT practice set · untimed"}
      </p>
      <h3 className="text-xl font-bold">{set.title}</h3>
      <p>{set.instructions}</p>
      <p>
        {set.items.length} questions
        {set.duration_seconds ? ` in ${set.duration_seconds / 60} minutes` : ""}
        . A set is released only when every question below is approved at this
        revision. Filter the queue by batch <code>{preview.stable_key}</code> to
        open them.
      </p>
      <ol className="list-decimal pl-5">
        {set.review_dependencies?.map((question) => (
          <li key={question.stable_key}>
            {question.content.type_name} · difficulty{" "}
            {question.content.difficulty} · answer{" "}
            {question.content.correct_choice} ·{" "}
            <code>{question.stable_key}</code> revision{" "}
            {question.pinned_revision}
          </li>
        ))}
      </ol>
    </article>
  );
}

export function GatReviewPreview({ preview }: { preview: ContentPreview }) {
  return preview.content_kind === "gat_set" ? (
    <GatSetReview preview={preview} />
  ) : (
    <GatQuestionReview preview={preview} />
  );
}
