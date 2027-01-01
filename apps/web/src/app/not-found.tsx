import Link from "next/link";

import { frauncesNoPreload as fraunces } from "./join/fonts-no-preload";

export default function NotFound() {
  return (
    <main className={`${fraunces.variable} flex min-h-screen items-center justify-center bg-[#fbfaf7] px-5 py-12 text-[#0f3d40]`}>
      <div className="flex w-full max-w-xl flex-col gap-3 rounded-[24px] border border-[#e4e1d8] bg-white px-6 py-7 sm:px-8">
        <p className="m-0 text-[13px] font-bold text-[#4e6667]">Error 404</p>
        <h1 className="m-0 [font-family:var(--font-display,Fraunces),Georgia,serif] text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[36px]">
          Page not found
        </h1>
        <p className="m-0 text-[16px] leading-[1.5] text-[#4e6667]">
          This page does not exist, or it has moved.
        </p>
        <Link
          className="mt-2 inline-flex min-h-11 items-center justify-center self-start rounded-[14px] bg-[#f2a93b] px-5 py-2 text-[15px] font-bold text-[#0f3d40] no-underline hover:bg-[#e89a26] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]"
          href="/"
        >
          Go to home
        </Link>
      </div>
    </main>
  );
}
