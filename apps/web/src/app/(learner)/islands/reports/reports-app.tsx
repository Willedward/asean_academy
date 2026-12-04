"use client";

import { useEffect, useState } from "react";

import { listQuestionReports } from "@/lib/api/question-reports";
import { reportFromApi } from "@/living-islands/api/reports";
import { LiveFrame } from "@/living-islands/components/live-frame";
import { StudentSession } from "@/living-islands/lib/student-session";
import { LiveReportsPage } from "@/living-islands/screens/misc/report-live";
import type { QuestionReport } from "@/living-islands/screens/misc/report-shared";

const loading = (
  <p role="status" className="p-8 text-center">
    Loading
  </p>
);

export function ReportsApp({
  studentId,
  today,
}: {
  studentId: string;
  today: string;
}) {
  return (
    <StudentSession studentId={studentId} today={today} fallback={loading}>
      <Reports />
    </StudentSession>
  );
}

function Reports() {
  const [reports, setReports] = useState<QuestionReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    listQuestionReports()
      .then((rows) => {
        const now = new Date();
        if (current) setReports(rows.map((row) => reportFromApi(row, now)));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, []);

  if (failed)
    return (
      <p role="alert" className="p-8 text-center">
        Your reports could not be loaded. Reload the page, or go{" "}
        <a className="underline" href="/islands">
          back to the map
        </a>
        .
      </p>
    );
  if (!reports) return loading;
  return (
    <LiveFrame>
      <LiveReportsPage reports={reports} backHref="/islands" />
    </LiveFrame>
  );
}
