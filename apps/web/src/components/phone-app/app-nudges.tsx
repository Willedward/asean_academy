"use client";

/* On the student's home: one small sheet at a time. First "Add to home screen" on a phone or tablet (Android's own
 * install prompt, or the Share steps on iPhone), then the daily reminder. "Not now" hides a sheet for two weeks. */

import "@/components/try-lesson/try-lesson.css";

import { Plus, Share, SquarePlus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { getPushConfig } from "@/lib/api/study-reminders";

import {
  INSTALL_DISMISSED_KEY,
  isIos,
  isPhoneOrTablet,
  isStandalone,
  pushSupported,
  registerServiceWorker,
  REMINDER_DISMISSED_KEY,
  snooze,
  snoozed,
  type InstallPromptEvent,
} from "./device";
import { ReminderCard } from "./reminder-card";

type Sheet = "install-android" | "install-ios" | "reminder" | null;

export const INSTALL_WORDS = {
  title: "Add NextScholar to your home screen",
  lead: "Open your lessons in one tap, full screen, like an app. It uses almost no storage and needs no app store.",
  add: "Add to home screen",
  notNow: "Not now",
  close: "Close",
  iosLead: "In Safari, three taps:",
  ios1: "Tap the Share button at the bottom of the screen.",
  ios2: "Scroll down and tap Add to Home Screen.",
  ios3: "Tap Add in the top corner.",
  gotIt: "Got it",
} as const;

/** Another dialog (the welcome tour, a lesson sheet) is open: ours waits until it closes. */
const otherDialogOpen = () => document.querySelector('[role="dialog"][aria-modal="true"]') !== null;

export function AppNudges({ install, reminders }: { install: boolean; reminders: boolean }) {
  const [wanted, setSheet] = useState<Sheet>(null);
  const [blocked, setBlocked] = useState(true);
  const deferred = useRef<InstallPromptEvent | null>(null);
  const sheet = blocked ? null : wanted;

  useEffect(() => {
    if (!wanted) return;
    const check = () => setBlocked(otherDialogOpen());
    const timer = window.setInterval(check, 1500);
    const first = window.setTimeout(check, 0);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, [wanted]);

  const maybeReminder = useCallback(async () => {
    if (!reminders || !pushSupported() || snoozed(REMINDER_DISMISSED_KEY)) return;
    if (Notification.permission === "denied") return;
    /* iPhone shows notifications only from the home-screen app. */
    if (isIos() && !isStandalone()) return;
    try {
      const config = await getPushConfig();
      if (!config.enabled) return;
      const registration = await navigator.serviceWorker.getRegistration();
      if (Notification.permission === "granted" && (await registration?.pushManager.getSubscription())) return;
      setSheet("reminder");
    } catch {
      /* The reminder card is optional; the map works without it. */
    }
  }, [reminders]);

  useEffect(() => {
    if (install) void registerServiceWorker();
    const wantsInstall = install && isPhoneOrTablet() && !isStandalone() && !snoozed(INSTALL_DISMISSED_KEY);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      deferred.current = event as InstallPromptEvent;
      if (wantsInstall) setSheet((current) => current ?? "install-android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    /* Give the map a few seconds before asking anything. */
    const timer = window.setTimeout(() => {
      if (wantsInstall && isIos()) setSheet((current) => current ?? "install-ios");
      else if (!deferred.current || !wantsInstall) void maybeReminder();
    }, 4000);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.clearTimeout(timer);
    };
  }, [install, maybeReminder]);

  /* The sheet doesn't block the map, so it doesn't take focus when it appears; Escape closes it from inside. */
  const close = useCallback(() => {
    if (wanted === "reminder") snooze(REMINDER_DISMISSED_KEY);
    else if (wanted) snooze(INSTALL_DISMISSED_KEY);
    setSheet(null);
  }, [wanted]);

  const installNow = async () => {
    const event = deferred.current;
    if (!event) return;
    deferred.current = null;
    await event.prompt();
    const choice = await event.userChoice.catch(() => ({ outcome: "dismissed" as const }));
    if (choice.outcome === "dismissed") snooze(INSTALL_DISMISSED_KEY);
    setSheet(null);
    void maybeReminder();
  };

  if (!sheet) return null;
  const words = INSTALL_WORDS;
  return (
    <div className="nst">
      <div className="nst-sheet-wrap">
        <div
          className="nst-sheet"
          role="dialog"
          aria-modal="false"
          aria-label={sheet === "reminder" ? "Daily reminder" : undefined}
          aria-labelledby={sheet === "reminder" ? undefined : "nst-sheet-title"}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
          style={{ position: "relative" }}
        >
          <button type="button" className="nst-icon-btn" aria-label={words.close} onClick={close} style={{ position: "absolute", right: 8, top: 8 }}>
            <X size={20} aria-hidden />
          </button>
          {sheet === "reminder" ? (
            <ReminderCard onClose={close} />
          ) : (
            <>
              <div className="nst-sheet-head" style={{ paddingRight: 36 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a fixed 56 px brand icon from /public */}
                <img className="nst-app-icon" src="/icons/icon-192.png" alt="" width={56} height={56} style={{ width: 56, height: 56, borderRadius: 14 }} />
                <h2 id="nst-sheet-title">{words.title}</h2>
              </div>
              <p className="nst-small" style={{ marginTop: 12, fontSize: 15 }}>{words.lead}</p>
              {sheet === "install-ios" ? (
                <>
                  <p className="nst-small" style={{ margin: "12px 0 0", fontWeight: 700, color: "var(--nst-ink)" }}>{words.iosLead}</p>
                  <ol className="nst-ios-steps">
                    <li><span className="nst-step-n" aria-hidden><Share size={15} /></span>{words.ios1}</li>
                    <li><span className="nst-step-n" aria-hidden><SquarePlus size={15} /></span>{words.ios2}</li>
                    <li><span className="nst-step-n" aria-hidden><Plus size={15} /></span>{words.ios3}</li>
                  </ol>
                  <div className="nst-actions" style={{ marginTop: 18 }}>
                    <button type="button" className="nst-btn nst-btn-main" onClick={close}>{words.gotIt}</button>
                  </div>
                </>
              ) : (
                <div className="nst-actions" style={{ marginTop: 18 }}>
                  <button type="button" className="nst-btn nst-btn-main" onClick={installNow}>{words.add}</button>
                  <button type="button" className="nst-btn nst-btn-line" onClick={close}>{words.notNow}</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
