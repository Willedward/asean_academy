/* Phase 43: the live hour, interview practice and the team's "Needs a hello" list. */
import { useEffect } from "react";

import { LayerFallback } from "../../components/layer-fallback";
import { lazyScreen, type Extra, type ExtraDemo, type ExtraProps } from "./types";

const StudentHour = lazyScreen(async () => {
  const { StudentLiveHour } = await import("../../screens/live-hour/student-live-hour");
  return ({ arg, onAction }) => <StudentLiveHour now={arg === "now" ? "2026-11-08T15:55" : undefined} onBack={() => onAction("tutors")} />;
});
/* "live-hour:parent" goes on to its own entry, because the parent's page has no student rail beside it. */
function LiveHour(p: ExtraProps) {
  const { arg, arg2, onAction } = p, parent = arg === "parent";
  useEffect(() => { if (parent) onAction(`live-hour-parent:${arg2 ?? "en"}`); }, [parent]); // eslint-disable-line react-hooks/exhaustive-deps
  return parent ? <LayerFallback /> : <StudentHour {...p} />;
}

export const PEOPLE_EXTRAS: Record<string, Extra> = {
  "live-hour": { title: "Live hour", brand: false, Screen: LiveHour },
  "live-hour-parent": { title: "Live hour (parent)", brand: true, Screen: lazyScreen(async () => {
    const { FamilyLiveHour } = await import("../../screens/live-hour/family-live-hour");
    return ({ arg, onClose, onAction }) => <FamilyLiveHour lang={arg === "id" ? "id" : "en"} onClose={onClose} onProblem={() => onAction("tutoring:problem")} />;
  }) },
  interview: { title: "Interview practice", brand: false, Screen: lazyScreen(async () => {
    const { InterviewPage } = await import("../../screens/interview/interview-page");
    return ({ arg, onAction }) => <InterviewPage start={arg} onBack={() => onAction("tutors")} onList={() => onAction("my-application")} />;
  }) },
  "quiet-list": { title: "Needs a hello (team)", brand: true, Screen: lazyScreen(async () => {
    const { QuietList } = await import("../../screens/team/quiet-list");
    return ({ arg, onClose }) => <QuietList start={arg} onClose={onClose} />;
  }) },
};

export const PEOPLE_DEMOS: ExtraDemo[] = [
  { title: "Live hour", items: [
    ["Live hour (student)", "live-hour"], ["Live hour: starting now", "live-hour:now"],
    ["Live hour (parent)", "live-hour:parent"], ["Live hour (parent) in Bahasa", "live-hour:parent:id"],
  ] },
  { title: "Interview practice", items: [
    ["Interview practice", "interview"], ["Interview: one question", "interview:q14"], ["Interview: from your best 5", "interview:mine"], ["Interview: mentor mock sheet", "interview:mock"],
  ] },
  { title: "NextScholar team", items: [["Needs a hello", "quiet-list"]] },
];
