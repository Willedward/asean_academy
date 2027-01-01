/* Practice tools (missing screens 22 Dec 2026, rows 7 to 9 and the Settings row): Build a short test, Messages and
 * reminders, the monthly tryout, and the new settings section. Screens in screens/practice-tools. */
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

export const PRACTICE_TOOLS_EXTRAS: Record<string, Extra> = {
  "short-test": { title: "Build a short test", brand: false, Screen: lazyScreen(() => import("../../screens/practice-tools/short-test").then((m) => m.ShortTest)) },
  messages: { title: "Messages", brand: false, Screen: lazyScreen(() => import("../../screens/practice-tools/messages").then((m) => m.Messages)) },
  reminders: { title: "Reminders", brand: false, Screen: lazyScreen(() => import("../../screens/practice-tools/messages").then((m) => m.Reminders)) },
  "quiet-hours": { title: "Quiet hours (parent)", brand: true, Screen: lazyScreen(() => import("../../screens/practice-tools/messages").then((m) => m.QuietHoursParent)) },
  tryout: { title: "Monthly tryout", brand: false, Screen: lazyScreen(() => import("../../screens/practice-tools/tryout").then((m) => m.TryoutPage)) },
  "more-settings": { title: "Language, test and reminders", brand: false, Screen: lazyScreen(() => import("../../screens/practice-tools/settings-section").then((m) => m.PracticeSettingsPage)) },
};
export const PRACTICE_TOOLS_DEMOS: ExtraDemo[] = [
  { title: "Short test", items: [["Build a short test (maths)", "short-test"], ["Build a short test (English cloze)", "short-test:english"], ["Build a short test (GAT grids)", "short-test:gat"], ["Short test: results (sample)", "short-test:results"]] },
  { title: "Messages and reminders", items: [["Messages (Me)", "messages"], ["Reminders", "reminders"], ["Quiet hours (parent)", "quiet-hours"], ["Settings: language, test, reminders", "more-settings"]] },
  { title: "Monthly tryout", items: [["Tryout (today)", "tryout"], ["Tryout: sign up", "tryout:signup"], ["Tryout: signed up", "tryout:signed"], ["Tryout: open today", "tryout:open"], ["Tryout: waiting for results", "tryout:waiting"], ["Tryout: results (sample)", "tryout:results"], ["Tryout: missed", "tryout:missed"]] },
];
