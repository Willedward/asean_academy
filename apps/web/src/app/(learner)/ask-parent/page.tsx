import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireVerifiedSession } from "@/lib/auth/session";
import { getServerLearner } from "@/lib/server/learning-api";
import { B, Logo } from "@/living-islands/screens/signup/signup-parts";

export const metadata: Metadata = { title: "Ask your parent" };

/* Shown instead of the course while the paywall is on and the learner has no paid or free beta access. */
export default async function AskParentPage() {
  const session = await requireVerifiedSession("/ask-parent");
  if (!session) return null;
  const learner = await getServerLearner(session);
  if (!learner.access || learner.access.allowed) redirect("/learn");
  const host = (await headers()).get("host");
  const payLink = host ? `${host}/pay` : "/pay";
  return (
    <main className={B.main}>
      <Logo />
      <h1 className={B.h1}>Ask your parent to subscribe</h1>
      <section className={B.card}>
        <p>Your NextScholar access has ended, or hasn&apos;t started yet. Your progress is saved.</p>
        <p>Ask your parent to open the link below on their phone. They pay with QRIS and enter your email, <b>{learner.profile.email}</b>.</p>
        <p className="font-semibold [overflow-wrap:anywhere]">{payLink}</p>
        <p>Once we confirm the payment, you can carry on where you left off.</p>
      </section>
      <p className={B.fine}>Questions: nextscholar1@gmail.com</p>
    </main>
  );
}
