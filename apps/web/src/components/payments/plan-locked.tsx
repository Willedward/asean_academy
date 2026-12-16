import type { components } from "@/lib/api/schema";

type Access = components["schemas"]["AccessView"];

/** The parts of the course the free plan does not include, as the API names them (paid_access.COURSE_FEATURES). */
export type LockedFeature = "all_lessons" | "english" | "checkpoints" | "mocks" | "gat";

const TITLES: Record<LockedFeature, { en: string; id: string }> = {
  all_lessons: { en: "The next lessons", id: "Pelajaran berikutnya" },
  english: { en: "English practice", id: "Latihan bahasa Inggris" },
  checkpoints: { en: "Checkpoints", id: "Checkpoint" },
  mocks: { en: "Mock tests", id: "Tes simulasi" },
  gat: { en: "GAT practice tests", id: "Tes latihan GAT" },
};

/** True on the free plan (only while the paywall is on: /me has no `access` otherwise, and nothing is locked). */
export const onFreePlan = (access?: Access | null) => access?.plan === "free";

/** The feature an API error says the plan does not include, or null for any other error. */
export function lockedFeature(error: unknown): LockedFeature | null {
  const e = error as { code?: unknown; details?: { feature?: unknown } | null } | null;
  if (!e || e.code !== "plan_upgrade_required") return null;
  const feature = e.details?.feature;
  return typeof feature === "string" && feature in TITLES ? (feature as LockedFeature) : "all_lessons";
}

/**
 * A page of the course the free plan does not include, shown in place of the page (never an error). Students never
 * see prices: the line asks them to have a parent choose a plan, and links to the public plans page.
 */
export function PlanLockedPage({ feature }: { feature: LockedFeature }) {
  const title = TITLES[feature];
  return (
    <main
      id="main-content"
      className="mx-auto flex max-w-xl flex-col items-center gap-3 p-8 text-center"
      data-testid="plan-locked"
      data-feature={feature}
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full border-[3px] border-[#0f3d40] bg-[#f2a93b]"
      >
        <svg viewBox="0 0 16 16" width={22} height={22}>
          <rect x="2.5" y="7" width="11" height="8" rx="2" fill="currentColor" />
          <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </span>
      <h1 className="m-0 text-2xl font-bold">{title.en}</h1>
      <p className="m-0 text-base">This is part of the full course. Ask your parent to choose a plan.</p>
      <p lang="id" className="m-0 text-sm text-[#4e6667]">
        {title.id}: ini bagian dari kursus lengkap. Minta orang tuamu memilih paket.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <a className="rounded-xl border-2 border-[#0f3d40] bg-[#f2a93b] px-4 py-2 font-bold no-underline" href="/plans">
          See the plans
        </a>
        <a className="rounded-xl border-2 border-[#0f3d40] bg-white px-4 py-2 font-bold no-underline" href="/home">
          Back to the map
        </a>
      </div>
    </main>
  );
}
