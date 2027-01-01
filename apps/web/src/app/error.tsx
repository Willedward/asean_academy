"use client";

import Link from "next/link";

import { frauncesNoPreload as fraunces } from "./join/fonts-no-preload";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <main
      className={`${fraunces.variable} flex min-h-screen items-center justify-center bg-[#fbfaf7] px-5 py-12 text-[#0f3d40]`}
      role="alert"
    >
      <div className="flex w-full max-w-xl flex-col gap-3 rounded-[24px] border border-[#e4e1d8] bg-white px-6 py-7 sm:px-8">
        <p className="m-0 text-[13px] font-bold text-[#4e6667]">Something went wrong</p>
        <h1 className="m-0 [font-family:var(--font-display,Fraunces),Georgia,serif] text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[36px]">
          We could not load this page
        </h1>
        <p className="m-0 text-[16px] leading-[1.5] text-[#4e6667]">
          Please try again. If it still does not work, go back to home and try
          again later.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={retry}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[14px] border-0 bg-[#f2a93b] px-5 py-2 text-[15px] font-bold text-[#0f3d40] hover:bg-[#e89a26] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]"
          >
            Try again
          </button>
          <Link href="/learn" className="font-semibold text-[#176f77] underline underline-offset-2">
            Back to learning
          </Link>
        </div>
        {error.digest ? (
          <p className="m-0 text-xs text-[#4e6667]">
            Diagnostic reference: {error.digest}
          </p>
        ) : null}
      </div>
    </main>
  );
}
