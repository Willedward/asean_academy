/* The Demo menu's list for the misc layers (offline and error screens, celebrations, interest page, brand). Kept
 * apart from misc-demo.tsx so the Demo menu doesn't import those screens; the shell loads MiscDemoLayer lazily (P-03). */
import type { InterestState } from "./interest-page";
import type { StateKind } from "./state-screen";

export type MiscDemo =
  | { kind: "state"; state: StateKind }
  | { kind: "celebrate"; what: "level" | "streak" | "badge" }
  | { kind: "interest"; state: InterestState; lang: "en" | "id" }
  | { kind: "brand" };

export const MISC_DEMO_GROUPS: { title: string; items: { label: string; cmd: MiscDemo }[] }[] = [
  {
    title: "Connection and errors",
    items: [
      { label: "Go offline", cmd: { kind: "state", state: "offline" } },
      { label: "Slow internet", cmd: { kind: "state", state: "slow" } },
      { label: "Signed out", cmd: { kind: "state", state: "signed-out" } },
      { label: "Page not found", cmd: { kind: "state", state: "not-found" } },
      { label: "Something went wrong", cmd: { kind: "state", state: "error" } },
      { label: "Practice session closed", cmd: { kind: "state", state: "session-closed" } },
    ],
  },
  {
    title: "Celebrations",
    items: [
      { label: "Level up", cmd: { kind: "celebrate", what: "level" } },
      { label: "7-day streak", cmd: { kind: "celebrate", what: "streak" } },
      { label: "New badge", cmd: { kind: "celebrate", what: "badge" } },
    ],
  },
  {
    title: "Interest page",
    items: [
      { label: "Page", cmd: { kind: "interest", state: "page", lang: "en" } },
      { label: "Form errors", cmd: { kind: "interest", state: "errors", lang: "en" } },
      { label: "Joined", cmd: { kind: "interest", state: "joined", lang: "en" } },
      { label: "Already on list", cmd: { kind: "interest", state: "already", lang: "en" } },
      { label: "List full", cmd: { kind: "interest", state: "full", lang: "en" } },
      { label: "In Bahasa", cmd: { kind: "interest", state: "page", lang: "id" } },
    ],
  },
  { title: "Brand", items: [{ label: "Instagram profile picture options", cmd: { kind: "brand" } }] },
];
