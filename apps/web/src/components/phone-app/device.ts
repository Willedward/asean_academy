/* What this browser can do, for the install sheet and the reminder card. Every check is safe on the server. */

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export const INSTALL_DISMISSED_KEY = "ns-install-dismissed";
export const REMINDER_DISMISSED_KEY = "ns-reminder-dismissed";
/** A "Not now" is respected for two weeks. */
export const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  /* iPadOS reports itself as a Mac with touch. */
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isPhoneOrTablet(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(pointer: coarse)").matches && window.matchMedia?.("(max-width: 1100px)").matches;
}

export function pushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function snoozed(key: string, now = Date.now()): boolean {
  try {
    const at = Number(window.localStorage.getItem(key));
    return Number.isFinite(at) && at > 0 && now - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

export function snooze(key: string) {
  try {
    window.localStorage.setItem(key, String(Date.now()));
  } catch {
    /* Private mode: the sheet may come back next visit. */
  }
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  } catch {
    return null;
  }
}

/** 07:00 to 20:30 in 15-minute steps, the times the API accepts. */
export const REMINDER_TIMES: string[] = Array.from({ length: (20.5 - 7) * 4 + 1 }, (_, index) => {
  const minutes = 7 * 60 + index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** "19:00" -> "7:00 pm". */
export function clockLabel(value: string): string {
  const [hours = 0, minutes = 0] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "pm" : "am";
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelve}:${String(minutes).padStart(2, "0")} ${suffix}`;
}
