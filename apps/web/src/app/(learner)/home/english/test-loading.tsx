import { ENGLISH_HOME } from "@/living-islands/api/english";

/** Shown while a test loads, or when it can't. Saved answers stay on the server. */
export function TestLoading({
  error,
  busy,
  onRetry,
}: {
  error: string | null;
  busy: boolean;
  onRetry: () => void;
}) {
  if (!error)
    return (
      <p role="status" className="p-8 text-center">
        Loading
      </p>
    );
  return (
    <div role="alert" className="p-8 text-center">
      <p>{error}</p>
      <button
        type="button"
        className="mt-3 underline"
        disabled={busy}
        onClick={onRetry}
      >
        Try again
      </button>{" "}
      <a className="ml-3 underline" href={ENGLISH_HOME}>
        Back to the map
      </a>
    </div>
  );
}
