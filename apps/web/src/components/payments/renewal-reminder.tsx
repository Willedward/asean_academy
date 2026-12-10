import type { components } from "@/lib/api/schema";

type Access = components["schemas"]["AccessView"];

/** A quiet line for the learner in the last 7 days of their access. Only while the paywall is on. */
export function RenewalReminder({ access }: { access?: Access | null }) {
  if (!access?.allowed || !access.renewal_due || !access.ends_at) return null;
  const ends = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(new Date(access.ends_at));
  return (
    <p
      className="m-0 bg-[#fdf3e1] px-4 py-2 text-center text-[14px] font-semibold text-[#0f3d40]"
      data-testid="renewal-reminder"
      role="status"
    >
      Your access ends on {ends}. Ask your parent to renew at /pay so you can keep learning.
    </p>
  );
}
