/* Family and visitor pages around the test (screens/season): "Can my child apply?", the test-day kit, after the test. */
import { isOutcome } from "../../screens/season/season-rules";
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

const lang = (x?: string) => (x === "id" ? "id" as const : undefined);

export const FAMILY_EXTRAS: Record<string, Extra> = {
  "can-apply": { title: "Can my child apply?", brand: true, Screen: lazyScreen(() => import("../../screens/season/can-apply").then(({ CanApply }) => (p) => <CanApply lang={lang(p.arg)} onClose={p.onClose} onJoin={() => p.onAction("interest")} />)) },
  "test-day": { title: "Test-day kit", brand: true, Screen: lazyScreen(() => import("../../screens/season/test-day").then(({ TestDay }) => (p) => <TestDay lang={lang(p.arg)} onClose={p.onClose} onBack={() => p.onAction("application")} />)) },
  outcome: { title: "After the test", brand: true, Screen: lazyScreen(() => import("../../screens/season/outcome").then(({ Outcome }) => (p) => <Outcome view={isOutcome(p.arg) ? p.arg : "waiting"} lang={lang(p.arg2)} onClose={p.onClose} onBack={() => p.onAction("application")} />)) },
};
export const FAMILY_DEMOS: ExtraDemo[] = [
  { title: "Applying and test day", items: [["Can my child apply? (public)", "can-apply"], ["Can my child apply? in Bahasa", "can-apply:id"], ["Test-day kit", "test-day"], ["Test-day kit in Bahasa", "test-day:id"]] },
  { title: "After the test", items: [["Waiting", "outcome:waiting"], ["No test invitation", "outcome:no-test"], ["No interview", "outcome:no-interview"], ["No scholarship this time", "outcome:no-award"], ["Scholarship offer", "outcome:award"], ["Plan B", "outcome:plan-b"], ["Waiting in Bahasa", "outcome:waiting:id"], ["No scholarship in Bahasa", "outcome:no-award:id"]] },
];
