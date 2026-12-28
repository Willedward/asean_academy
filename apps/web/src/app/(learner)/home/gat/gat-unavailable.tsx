/** GAT could not be reached (busy, down or offline). Not a 404: the page exists, so offer a retry. */
export function GatUnavailable({ retryHref }: { retryHref: string }) {
  return (
    <main id="main-content" className="mx-auto max-w-xl p-8 text-center">
      <h1 className="text-xl font-bold">We could not open the GAT tests</h1>
      <p className="mt-2">
        Your saved answers are safe.{" "}
        <a className="underline" href={retryHref}>
          Try again
        </a>{" "}
        or{" "}
        <a className="underline" href="/home">
          go back to the map
        </a>
        .
      </p>
    </main>
  );
}
