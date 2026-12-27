/* 23 Dec 2026: the team's parent update sender and weekly numbers, and changing a tutoring session (family side).
 * Targets: "parent-updates" (":dimas" opens one family), "weekly-numbers" (":0" opens the first week),
 * "session-change:<view>[:id]" (list, move, cancel, late, no-show, used-up, ended). */
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

const lang = (x?: string) => (x === "id" ? "id" as const : undefined);

export const TEAM_EXTRAS: Record<string, Extra> = {
  "parent-updates": { title: "Parent updates (team)", brand: true, Screen: lazyScreen(async () => {
    const { UpdateSender } = await import("../../screens/team/update-sender");
    return function ParentUpdates(p) { return <UpdateSender start={p.arg} onClose={p.onClose} />; };
  }) },
  "weekly-numbers": { title: "Weekly numbers (team)", brand: true, Screen: lazyScreen(async () => {
    const { WeeklyNumbers } = await import("../../screens/team/weekly-numbers");
    return function Weekly(p) { return <WeeklyNumbers week={p.arg ? Number(p.arg) : undefined} onClose={p.onClose} />; };
  }) },
  "session-change": { title: "Changing a session (parent)", brand: true, Screen: lazyScreen(async () => {
    const { SessionChanges, SESSION_CHANGE_VIEWS } = await import("../../screens/tutoring/session-changes");
    return function SessionChange(p) {
      const v = SESSION_CHANGE_VIEWS.find((x) => x === p.arg) ?? "list";
      return <SessionChanges view={v} lang={lang(p.arg2)} onClose={p.onClose} />;
    };
  }) },
};

export const TEAM_DEMOS: ExtraDemo[] = [
  { title: "Team: updates and numbers", items: [["Parent updates", "parent-updates"], ["Parent update for one family", "parent-updates:dimas"], ["Weekly numbers", "weekly-numbers"], ["Weekly numbers, first week", "weekly-numbers:0"]] },
  { title: "Tutoring changes (parent)", items: [
    ["Coming up, with Move and Cancel", "session-change:list"], ["Move a session", "session-change:move"], ["Cancel a session", "session-change:cancel"],
    ["Less than 24 hours to go", "session-change:late"], ["The mentor hasn't come", "session-change:no-show"], ["Pack used up", "session-change:used-up"],
    ["Pack ended", "session-change:ended"], ["The mentor hasn't come, in Bahasa", "session-change:no-show:id"], ["Pack used up, in Bahasa", "session-change:used-up:id"],
  ] },
];
