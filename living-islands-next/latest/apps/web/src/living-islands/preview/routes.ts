/* Every target the preview's router handles (the first part of a target such as "lesson:n3:3").
 * route() in living-islands-preview.tsx switches on these; a target whose head is not here gets a plain
 * "not in the preview" line. routes.test.ts checks that every target the screens send is in this list, so a new
 * button without a route shows up as a failing test instead of a friendly message on screen. */
export const ROUTED = new Set([
  // phase 43: the screens in ./extra
  "help", "help-parent", "privacy-terms", "need-help-card", "parent-home", // 24 Dec 2026: support, parent home
  "season-busy", "season-home", "season-after", "season-plan", "season-back", "season-recap", // 24 Dec 2026: test season
  "parent-updates", "weekly-numbers", "session-change", // 24 Dec 2026: team and tutoring changes
  "plans", "pay", "pay-status", "plan-notice", "parent-link", "ask-parent", "link-code", // 25 Dec 2026: billing on William's QRIS and bank transfer flow
  "short-test", "messages", "reminders", "quiet-hours", "tryout", "more-settings", // 25 Dec 2026: practice tools
  "can-apply", "outcome", "test-day", "after-mock", "mistakes", "mock-day", "live-hour", "live-hour-parent", "interview", "quiet-list",
  // map and pages
  "map", "lesson", "notes", "practise", "retry", "checkpoint", "checkpoint-answers", "island", "warm-up", "new-session",
  "progress", "plan", "streak", "quests", "shared-links", "question-reports", "report", "share-parent", "wear",
  // English and words
  "words", "words-review", "board", "english-lesson", "english-practice", "english-checkpoint", "english-essay",
  // GAT
  "gat-home", "gat-guide", "gat-spot", "rules", "gat-daily", "gat-lesson", "gat-drill", "gat-mock",
  // review, mocks, readiness
  "mock", "review", "english-review", "mixed-review", "all-review", "english-mixed", "review-list", "try-again", "english-review-list",
  "recheck", "readiness", "final-check",
  // start, sign-up, parent, misc
  "test-look",
  "first-visit", "signup", "interest", "short-check", "parent-view", "celebrate", "sign-in", "sign-out", "delete-account", "music",
  // phase 21: tutoring (parent page, tutor dashboard, the student's Me > Tutors)
  "tutoring", "tutor-dashboard", "tutors",
  // 4 Dec 2026: the public mentor page ("mentors", "mentors:rina")
  "mentors",
  // 16 Dec 2026: the essay feedback monitor ("essay-monitor:overview", ":held", ":safety", ":gate"). It replaced the marker's console.
  "essay-monitor",
  // 4 Dec 2026: the application helper ("application", "application:press" for a Demo moment) and Me > Application
  "application", "my-application",
  // phase 21: the free plan and billing
  "billing", "locked",
  // phase 22: the League (Me > League and its Demo states)
  "league",
  // phase 22: study Groups (the student's Group page, the parent dashboard's Group card)
  "group", "parent-group",
]);

/** The head of a target: "lesson:n3:3" -> "lesson". */
export const headOf = (target: string) => target.split(":")[0] ?? "";
export const isRouted = (target: string) => ROUTED.has(headOf(target));
