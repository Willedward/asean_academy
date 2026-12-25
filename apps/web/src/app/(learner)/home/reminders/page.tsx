import "@/components/try-lesson/try-lesson.css";

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReminderCard } from "@/components/phone-app/reminder-card";
import { NsLogo } from "@/living-islands/components/ns-logo";
import { requireEnrolledLearner } from "@/lib/auth/learner";
import { webPushEnabled } from "@/lib/features/phone-app";

export const metadata: Metadata = { title: "Daily reminder" };
export const dynamic = "force-dynamic";

/* Change or turn off the daily reminder. Off unless ASEAN_ACADEMY_WEB_PUSH_ENABLED is "true". */
export default async function RemindersPage() {
  if (!webPushEnabled()) notFound();
  const learner = await requireEnrolledLearner("/home/reminders");
  if (!learner) return null;
  return (
    <div className="nst nst-page">
      <header className="nst-top">
        <div className="nst-top-in">
          <a href="/home" className="nst-icon-btn" style={{ width: "auto", padding: "0 6px", fontSize: 19 }}>
            <NsLogo tone="light" />
          </a>
        </div>
      </header>
      <main id="main-content" className="nst-main nst-narrow" style={{ paddingBottom: 48 }}>
        <ReminderCard variant="page" />
        <p className="nst-small" style={{ marginTop: 16 }}>
          <a href="/home" style={{ color: "inherit" }}>Back to my map</a>
        </p>
      </main>
    </div>
  );
}
