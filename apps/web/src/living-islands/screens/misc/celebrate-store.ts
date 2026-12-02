/* The Settings "Celebrations" switch (G30): confetti, the light rays, fireworks and the hornbill dance.
 * Kept in memory for the preview (like parent-store); in the app it is a student setting.
 * Turns off by itself when the device asks for reduced motion, as the switch's sub-text promises.
 * Read it with useCelebrations() wherever confetti or a dance appears: celebrate/cele-parts.tsx CeleLayer (level up,
 * streak, badge, island mastered), the hornbill dance on practice and Try again papers, and the finale (sail.tsx). */
import { useSyncExternalStore } from "react";

import { useReducedMotion } from "../../lib/viewport";
import { guardWrite, registerStudentStore } from "../../lib/store";

let on = true;
const subs = new Set<() => void>();

export const celebrateStore = {
  get: () => on,
  set(next: boolean) { guardWrite("celebrateStore"); on = next; subs.forEach((f) => f()); },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};

/** Celebrations show only when the switch is on and the device doesn't ask for reduced motion. */
export const celebrationsOn = (setting: boolean, reducedMotion: boolean) => setting && !reducedMotion;

/** The switch itself (for Settings). */
export function useCelebrateSetting(): boolean {
  return useSyncExternalStore(celebrateStore.subscribe, celebrateStore.get, celebrateStore.get);
}
/** Whether to show confetti and dances right now. */
export function useCelebrations(): boolean {
  const setting = useCelebrateSetting();
  /* the one reduced-motion hook (lib/viewport, audit F-17). Lite mode is not part of this switch: the Settings sub-text
     only promises reduced motion, and Lite mode's own CSS already calms the effects. */
  const reduced = useReducedMotion();
  return celebrationsOn(setting, reduced);
}

/* Cleared when the signed-in student changes (audit F-024, lib/store.ts). */
registerStudentStore("celebrate", () => celebrateStore.set(true));
