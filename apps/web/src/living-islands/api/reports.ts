/* Question reports from the learning API (port slice 9). Pure: no React, no fetching. */
import type { components } from "@/lib/api/schema";

import type { QuestionReport } from "../screens/misc/report-shared";

export type ApiQuestionReport = components["schemas"]["QuestionReportResponse"];

const DAY = 86_400_000;

/** "just now", "today", "yesterday", "3 days ago", then the date. */
export function reportWhen(createdAt: string, now: Date): string {
  const at = new Date(createdAt);
  if (Number.isNaN(at.getTime())) return "";
  if (now.getTime() - at.getTime() < 120_000) return "just now";
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(at)) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(at);
}

export function reportFromApi(r: ApiQuestionReport, now: Date): QuestionReport {
  return {
    report_id: r.report_id,
    question_key: r.question_key,
    question_title: r.question_title,
    category: r.category,
    comment: r.comment,
    status: r.status,
    resolution: r.resolution ?? null,
    when: reportWhen(r.created_at, now),
  };
}
