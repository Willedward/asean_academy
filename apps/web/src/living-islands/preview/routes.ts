/* Every target the preview's router handles (the first part of a target such as "lesson:n3:3").
 * route() in living-islands-preview.tsx switches on these; a target whose head is not here gets a plain
 * "not in the preview" line. routes.test.ts checks that every target the screens send is in this list, so a new
 * button without a route shows up as a failing test instead of a friendly message on screen. */
export const ROUTED = new Set([
  // map and pages
  "map", "lesson", "notes", "practise", "retry", "checkpoint", "checkpoint-answers", "island", "warm-up", "new-session",
  "progress", "plan", "streak", "quests", "shared-links", "question-reports", "report", "share-parent", "wear",
  // English and words
  "words", "words-review", "board", "english-lesson", "english-practice", "english-checkpoint", "english-essay",
  // GAT
  "gat-home", "rules", "gat-daily", "gat-lesson", "gat-drill", "gat-mock",
  // review, mocks, readiness
  "mock", "review", "english-review", "mixed-review", "all-review", "english-mixed", "review-list", "try-again", "english-review-list",
  "recheck", "readiness", "final-check",
  // start, sign-up, parent, misc
  "first-visit", "signup", "interest", "short-check", "parent-view", "celebrate", "sign-in", "sign-out", "delete-account",
  // phase 21: tutoring (parent page, tutor dashboard, the student's Me > Tutors)
  "tutoring", "tutor-dashboard", "tutors",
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
