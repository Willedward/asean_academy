/* The test season, student side (23 Dec 2026, screens/test-season): busy weeks in plan set-up, the weeks to the test
 * with the lighter last two, the home in test week and the day before, after the test, the plan's missed and passed
 * states, welcome back after a long gap, and the "Your 4 months" recap with a certificate. */
import { isBusyView } from "../../screens/test-season/busy-weeks";
import { isPlanStateView } from "../../screens/test-season/plan-states";
import { isRecapView } from "../../screens/test-season/recap";
import { isTestHomeView } from "../../screens/test-season/test-home";
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

export const TEST_SEASON_EXTRAS: Record<string, Extra> = {
  "season-busy": { title: "Busy weeks", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/busy-weeks").then(({ BusyWeeks }) => (p) => <BusyWeeks view={isBusyView(p.arg) ? p.arg : "step"} onBack={p.onClose} onAction={p.onAction} />)) },
  "season-home": { title: "Test week", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/test-home").then(({ TestHome }) => (p) => <TestHome view={isTestHomeView(p.arg) ? p.arg : "week"} stage={p.stage} onBack={p.onClose} onAction={p.onAction} />)) },
  "season-after": { title: "After the test", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/after-test").then(({ AfterTest }) => (p) => <AfterTest onBack={p.onClose} onAction={p.onAction} />)) },
  "season-plan": { title: "Plan", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/plan-states").then(({ PlanStates }) => (p) => <PlanStates view={isPlanStateView(p.arg) ? p.arg : "missed"} onBack={p.onClose} onAction={p.onAction} />)) },
  "season-back": { title: "Welcome back", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/welcome-back").then(({ WelcomeBack }) => (p) => <WelcomeBack stage={p.stage} onBack={p.onClose} onAction={p.onAction} />)) },
  "season-recap": { title: "Your 4 months", brand: false, Screen: lazyScreen(() => import("../../screens/test-season/recap").then(({ RecapScreen }) => (p) => <RecapScreen view={isRecapView(p.arg) ? p.arg : "card"} onBack={p.onClose} onAction={p.onAction} />)) },
};
export const TEST_SEASON_DEMOS: ExtraDemo[] = [
  { title: "Test season (student)", items: [
    ["Plan set-up: busy weeks", "season-busy:step"], ["Weeks to the test, lighter last two", "season-busy:weeks"],
    ["Home: test is this week", "season-home:week"], ["Home: test is tomorrow", "season-home:tomorrow"], ["After the test (student)", "season-after"],
  ] },
  { title: "Plan gaps and the recap", items: [
    ["Plan: missed 3 days, re-plan", "season-plan:missed"], ["Plan: test date passed", "season-plan:passed"], ["Welcome back after 9 days", "season-back"],
    ["Your 4 months recap", "season-recap:card"], ["Certificate of effort", "season-recap:certificate"],
  ] },
];
