"use client";

/* ------------------------------------------------------------------------------------------------
 * For the preview's Demo menu (not part of the app): the prototype's groups "Connection and errors", "Celebrations",
 * "Interest page" and "Brand", with the same button names, and one component that shows the chosen layer.
 * The lead adds MISC_DEMO_GROUPS to demo-menu.tsx and renders <MiscDemoLayer> inside the 1280 x 800 stage.
 * Prototype differences: "Go offline" / "Slow internet" are on/off switches there that change every page; here they
 * open the offline screen (with the banner) and the loading skeleton. "Island mastered" stays with IslandMastered.
 * ---------------------------------------------------------------------------------------------- */
import { Celebration } from "./celebration";
import { BrandOptions } from "./brand-options";
import { InterestPreview } from "../../preview/interest-preview";
import { StateScreen } from "./state-screen";

import type { MiscDemo } from "./misc-demo-list";
export { MISC_DEMO_GROUPS, type MiscDemo } from "./misc-demo-list";

export function MiscDemoLayer({ demo, level, onClose, onAction }: {
  demo: MiscDemo;
  /** Current player level; the level-up demo shows the next one. */
  level: number;
  onClose: () => void;
  onAction?: (t: string) => string | void;
}) {
  switch (demo.kind) {
    case "state": return <StateScreen kind={demo.state} onClose={onClose} onAction={onAction} page="me" loadingMs={demo.state === "slow" ? 2600 : undefined} />;
    case "celebrate": return <Celebration kind={demo.what} level={level + 1} onDone={onClose} onAction={onAction} />;
    case "interest": return <InterestPreview key={demo.state + demo.lang} state={demo.state} lang={demo.lang} onClose={onClose} onAction={onAction} />;
    case "brand": return <BrandOptions onClose={onClose} />;
  }
}
