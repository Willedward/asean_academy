/* Question reports: the types, labels and looks shared by the preview (report.tsx, which also reads the bundled banks
 * for titles) and the app (report-live.tsx). No content imports here, so a live route never loads a bank (F-02). */

export type ReportCategory = "possible_error" | "unclear_wording" | "display_problem" | "other";
export type ReportStatus = "open" | "in_review" | "resolved" | "dismissed";

export const REPORT_CATEGORIES: [ReportCategory, string][] = [
  ["possible_error", "The answer or marking seems wrong"],
  ["unclear_wording", "The question is unclear or has a typo"],
  ["display_problem", "Something doesn't show properly (a diagram, the maths or the layout)"],
  ["other", "Something else"],
];
/** Label and pill colours (Tailwind classes) per status. */
export const REPORT_STATUS: Record<ReportStatus, [string, string]> = {
  open: ["Sent", "border-transparent bg-[#f3ead6] text-[#4e6667]"], in_review: ["Being checked", "border-[#9bdccf] bg-[#e3f2f3] text-[#0f3d40]"],
  resolved: ["Fixed", "border-[#2fb5a5] bg-[#e1f5ec] text-[#0e6b47]"], dismissed: ["No change needed", "border-[#f2a93b] bg-[#fdebc8] text-[#8a5a10]"],
};
/** The status pill; add a REPORT_STATUS colour. */
export const PILL = "whitespace-nowrap rounded-full border-2 px-[9px] py-[3px] text-[11px] font-black";
export const COMMENT_MAX = 1000;

/** One row of GET /api/v1/question-reports (question_title and when are display fields). */
export interface QuestionReport {
  report_id: string;
  question_key: string;
  question_title: string;
  category: ReportCategory;
  comment: string;
  status: ReportStatus;
  resolution: string | null;
  when: string;
}

/** The sheet over the paper (prototype .rpsheet). */
export const SHEET = "flex max-h-[720px] w-[600px] flex-col gap-3 overflow-y-auto rounded-[24px] border-[3px] border-b-[7px] border-ns-dark bg-[#fffaf0] px-[26px] py-[22px] font-ns text-[#0f3d40] animate-[li-pvrise_.28s_ease-out] motion-reduce:animate-none [&_h2]:m-0 [&_h2]:li-title font-ns [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:text-[#0f3d40]";
export const SMALL = "m-0 text-[13px] text-[#4e6667]";
