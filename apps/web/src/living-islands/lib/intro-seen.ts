/* ------------------------------------------------------------------------------------------------
 * Which introductions this learner has already seen: the welcome on the map and the AI tutor tip in practice.
 * Kept in this browser, keyed by learner id, so a brother or sister on the same computer gets their own. A learner on
 * a new device sees them once more. When storage is blocked or full everything counts as seen: the welcome must never
 * come back on every visit.
 * ---------------------------------------------------------------------------------------------- */
export type Intro = "welcome" | "tutor-tip";

/** Set in a browser to keep every introduction closed (the browser tests, which press what is behind them). */
export const INTROS_OFF_KEY = "living-islands:intros-off";
export const introKey = (learnerId: string, intro: Intro) => `living-islands:seen:${intro}:${learnerId}`;

export function introSeen(learnerId: string, intro: Intro): boolean {
  try {
    const store = window.localStorage;
    if (store.getItem(INTROS_OFF_KEY) || store.getItem(introKey(learnerId, intro))) return true;
    /* storage that can be read but not written would show the introduction every time */
    const probe = `${introKey(learnerId, intro)}:probe`;
    store.setItem(probe, "1");
    store.removeItem(probe);
    return false;
  } catch { return true; }
}

export function markIntroSeen(learnerId: string, intro: Intro): void {
  try { window.localStorage.setItem(introKey(learnerId, intro), "1"); } catch { /* introSeen answers true then */ }
}
