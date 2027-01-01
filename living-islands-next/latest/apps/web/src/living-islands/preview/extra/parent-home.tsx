/* 23 Dec 2026: the parent home (sign in, one page for the week, plan, consent and links) and the parent's side of
 * "Show my parent". Target "parent-home[:view[:lang]]": view sign-in (default), home, request or one (one child);
 * lang en or id (default id, Bahasa first). */
import { lazyScreen, type Extra, type ExtraDemo } from "./types";

export const PARENT_HOME_EXTRAS: Record<string, Extra> = {
  "parent-home": { title: "Parent home", brand: true, Screen: lazyScreen(() => import("../../screens/parent-home/parent-home").then(({ ParentHome }) => (p) => {
    const view = p.arg === "home" || p.arg === "request" ? p.arg : p.arg === "one" ? "home" : "sign-in";
    return <ParentHome view={view} oneChild={p.arg === "one"} lang={p.arg2 === "en" ? "en" : "id"} onClose={p.onClose} onAction={p.onAction} />;
  })) },
};

export const PARENT_HOME_DEMOS: ExtraDemo[] = [
  { title: "Parent home", items: [
    ["Parent: sign in", "parent-home"], ["Parent: sign in (English)", "parent-home:sign-in:en"],
    ["Parent home, two children", "parent-home:home"], ["Parent home (English)", "parent-home:home:en"],
    ["Parent home, one child", "parent-home:one"],
    ["Request from \"Show my parent\"", "parent-home:request"], ["Request from \"Show my parent\" (English)", "parent-home:request:en"],
  ] },
];
