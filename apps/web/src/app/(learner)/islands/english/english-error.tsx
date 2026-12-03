import { ENGLISH_HOME } from "@/living-islands/api/english";

/** Shown when an English page cannot load; the learner's progress is untouched. */
export function EnglishLoadError({ requestId }: { requestId?: string }) {
  return (
    <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-xl font-bold">We could not open this page</h1>
      <p className="mt-2">
        Your progress is safe.{" "}
        <a className="underline" href={ENGLISH_HOME}>
          Back to the map
        </a>
      </p>
      {requestId && <p className="mt-2 text-sm">Reference: {requestId}</p>}
    </main>
  );
}
