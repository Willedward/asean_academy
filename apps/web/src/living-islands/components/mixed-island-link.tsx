"use client";

import Link from "next/link";
import { useLiveData } from "../api/live-data";

export function MixedIslandLink({ year }: { year: number }) {
  const island = useLiveData()?.mixedIslands?.find(
    (item) => item.year === year,
  );
  if (!island) return null;
  return (
    <Link
      href={`/islands/mixed/${year}`}
      className="block rounded-3xl border-2 border-ns-dark bg-[#fffaf0] p-4 text-ns-ink shadow-md"
    >
      <span className="block text-sm font-semibold">
        Secondary {year} · Final island
      </span>
      <span className="block text-lg font-extrabold">Mixed problems</span>
      <span className="block text-sm">
        {island.state === "passed"
          ? "Mastered"
          : island.state === "in_progress"
            ? "Resume checkpoint"
            : island.state === "available"
              ? "Checkpoint ready"
              : "Worked example and practice"}{" "}
        ›
      </span>
    </Link>
  );
}
