/* Help and privacy (23 Dec 2026, screens/support): "Talk to us" for students (Me) and parents, the "Need help?" card
 * shown alone, and the privacy and terms page. */
import type { ReportKind } from "../../screens/support/support-copy";
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

const isLang = (x?: string): x is "en" | "id" => x === "en" || x === "id";
const START: readonly ReportKind[] = ["pay", "account", "broken", "answer", "idea", "other"];
const start = (x?: string) => (START as readonly string[]).includes(x ?? "") ? x as ReportKind : undefined;

export const SUPPORT_EXTRAS: Record<string, Extra> = {
  help: { title: "Talk to us", brand: false, Screen: lazyScreen(() => import("../../screens/support/help-student").then(({ HelpStudent }) => (p) => <HelpStudent start={start(p.arg)} onClose={p.onClose} onAction={p.onAction} />)) },
  /* "help-parent", "help-parent:en", "help-parent:pay", "help-parent:pay:en" */
  "help-parent": { title: "Talk to us (parent)", brand: true, Screen: lazyScreen(() => import("../../screens/support/help-parent").then(({ HelpParent }) => (p) => <HelpParent lang={isLang(p.arg) ? p.arg : isLang(p.arg2) ? p.arg2 : undefined} start={start(p.arg)} onClose={p.onClose} onAction={p.onAction} />)) },
  /* "privacy-terms", "privacy-terms:terms", "privacy-terms:privacy:en" */
  "privacy-terms": { title: "Privacy and terms", brand: true, Screen: lazyScreen(() => import("../../screens/support/privacy-terms").then(({ PrivacyTerms, isPtTab }) => (p) => <PrivacyTerms tab={isPtTab(p.arg) ? p.arg : undefined} lang={isLang(p.arg) ? p.arg : isLang(p.arg2) ? p.arg2 : undefined} onClose={p.onClose} />)) },
  "need-help-card": { title: "Need help? card", brand: true, Screen: lazyScreen(() => import("../../screens/support/need-help-demo").then(({ NeedHelpDemo }) => (p) => <NeedHelpDemo lang={isLang(p.arg2) ? p.arg2 : isLang(p.arg) ? p.arg : undefined} about={p.arg === "pay" ? "pay" : "general"} onClose={p.onClose} onAction={p.onAction} />)) },
};
export const SUPPORT_DEMOS: ExtraDemo[] = [
  { title: "Help and privacy", items: [
    ["Talk to us (student, in Me)", "help"], ["Talk to us (parent, Bahasa)", "help-parent"], ["Talk to us (parent, English)", "help-parent:en"],
    ["Talk to us from the pay page", "help-parent:pay"], ["Need help? card (parent home)", "need-help-card"], ["Need help? card (pay status)", "need-help-card:pay"],
    ["Privacy and terms (Bahasa)", "privacy-terms"], ["Privacy and terms (English)", "privacy-terms:privacy:en"], ["Beta terms (SAMPLE)", "privacy-terms:terms:en"],
  ] },
];
