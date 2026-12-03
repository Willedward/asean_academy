"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main
      className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-5"
      role="alert"
    >
      <p className="font-semibold uppercase tracking-wide text-teal-700">
        Something went wrong
      </p>
      <h1 className="text-3xl font-black">We could not load this page.</h1>
      <p className="text-slate-600">
        Please try again. If the problem continues, return to your learning page
        and try again later.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={retry}>Try again</Button>
        <Link href="/learn" className="font-semibold text-teal-800 underline">
          Back to learning
        </Link>
      </div>
      {error.digest ? (
        <p className="text-xs text-slate-500">
          Diagnostic reference: {error.digest}
        </p>
      ) : null}
    </main>
  );
}
