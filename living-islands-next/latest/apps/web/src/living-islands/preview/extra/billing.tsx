/* Billing screens redrawn to William's real flow (24 Dec 2026): plans with real prices, the pay page, the payment
 * status page and its states, the plan states on the parent card, "Ask your parent" and the parent link code.
 * Targets put the language last: "pay:practice-monthly:en", "plans::en". Parent pages are Bahasa first. */
import { today } from "../../lib/dates";
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

const lang = (x?: string) => (x === "en" ? "en" as const : x === "id" ? "id" as const : undefined);

export const BILLING_EXTRAS: Record<string, Extra> = {
  plans: { title: "Plans and prices", brand: true, Screen: lazyScreen(() => import("../../screens/billing/plans-view").then(({ PlansPage }) => (p) => <PlansPage lang={lang(p.arg2) ?? lang(p.arg)} onClose={p.onClose} onAction={p.onAction} />)) },
  pay: { title: "Pay", brand: true, Screen: lazyScreen(() => import("../../screens/billing/pay-view").then(({ PayPage }) => (p) => <PayPage arg={p.arg} lang={lang(p.arg2)} today={today()} onClose={p.onClose} onAction={p.onAction} />)) },
  "pay-status": { title: "Payment status", brand: true, Screen: lazyScreen(() => import("../../screens/billing/status-view").then(({ PayStatusPage }) => (p) => <PayStatusPage arg={p.arg} lang={lang(p.arg2)} today={today()} onClose={p.onClose} onAction={p.onAction} />)) },
  "plan-notice": { title: "Plan states", brand: true, Screen: lazyScreen(() => import("../../screens/billing/plan-notices").then(({ PlanNotices }) => (p) => <PlanNotices arg={p.arg} lang={lang(p.arg2)} onClose={p.onClose} onAction={p.onAction} />)) },
  "parent-link": { title: "Link a child", brand: true, Screen: lazyScreen(() => import("../../screens/billing/parent-link").then(({ ParentLinkPage }) => (p) => <ParentLinkPage lang={lang(p.arg2) ?? lang(p.arg)} onClose={p.onClose} />)) },
  "ask-parent": { title: "Ask your parent", brand: false, Screen: lazyScreen(() => import("../../screens/billing/child-pages").then((m) => m.AskParent)) },
  "link-code": { title: "Link your parent", brand: false, Screen: lazyScreen(() => import("../../screens/billing/child-pages").then((m) => m.ChildLinkCode)) },
};

export const BILLING_DEMOS: ExtraDemo[] = [
  { title: "Plans and paying (parents)", items: [
    ["Plans and prices", "plans::id"], ["Plans in English", "plans::en"],
    ["Pay with QRIS", "pay::id"], ["Pay: Practice + AI Tutor picked", "pay:practice_tutor-monthly:id"], ["Pay by bank transfer", "pay:bank:id"], ["Pay: not open yet", "pay:closed:id"], ["Pay in English", "pay::en"],
  ] },
  { title: "Payment status (parents)", items: [
    ["Waiting for the check", "pay-status:awaiting:id"], ["Not approved: upload again", "pay-status:rejected:id"], ["Approved: confirmation", "pay-status:approved:id"],
    ["Approved: sign-up link for a new child", "pay-status:approved-new:id"], ["Renewal reminder (last 7 days)", "pay-status:renew:id"], ["Plan ended, back to free", "pay-status:ended:id"],
    ["Upgrade to Practice + AI Tutor", "pay-status:upgrade:id"], ["Refunded", "pay-status:refunded:id"], ["Closed (expired)", "pay-status:expired:id"], ["Lost your status link?", "pay-status:lost:id"],
    ["The newest payment (after paying)", "pay-status::id"], ["Status in English", "pay-status:approved:en"],
  ] },
  { title: "Plan states on the parent card", items: [
    ["Payment waiting", "plan-notice:waiting:id"], ["Payment not approved", "plan-notice:rejected:id"], ["Renewal reminder", "plan-notice:renew:id"],
    ["Plan ended, back to free", "plan-notice:ended:id"], ["Free beta ending", "plan-notice:beta-ending:id"], ["Free beta ended", "plan-notice:beta-ended:id"],
  ] },
  { title: "Child and parent links", items: [
    ["Ask your parent (access ended)", "ask-parent"], ["Ask your parent: renew in 7 days", "ask-parent:renew"], ["Ask your parent: beta ending", "ask-parent:beta-ending"], ["Ask your parent: not started", "ask-parent:new"], ["Ask your parent: from a lock", "ask-parent:locked"],
    ["Settings: share a code with your parent", "link-code"], ["Parent: enter the code", "parent-link::id"],
  ] },
];
