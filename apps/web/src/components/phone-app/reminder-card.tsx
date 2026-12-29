"use client";

/* Daily study reminder: the student picks a time and allows notifications. One message a day at most,
 * never after 9 pm, and none on a day they have already practised (the API's sender checks all three). */

import { BellRing, Check } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import {
  getPushConfig,
  getStudyReminder,
  removePushSubscription,
  savePushSubscription,
  saveStudyReminder,
  vapidKeyBytes,
  type StudyReminder,
} from "@/lib/api/study-reminders";

import { clockLabel, pushSupported, registerServiceWorker, REMINDER_TIMES } from "./device";

type Status = "idle" | "working" | "on" | "blocked" | "error" | "unsupported";

export const REMINDER_WORDS = {
  title: "Get a daily reminder",
  lead: "We'll send one short message at the time you choose, only on days you haven't practised yet.",
  preview: "Time for today's practice",
  previewBody: "A few minutes today keeps you on track.",
  time: "Remind me at",
  rules: "Never after 9 pm. Turn it off any time.",
  turnOn: "Turn on reminders",
  working: "Turning on…",
  notNow: "Not now",
  onTitle: "Reminders are on",
  on: (time: string) => `We'll remind you at ${time} on days you haven't practised.`,
  save: "Save time",
  turnOff: "Turn off reminders",
  off: "Reminders are off.",
  blocked: "Notifications are blocked for NextScholar. Allow them in your browser or phone settings, then try again.",
  unsupported: "This browser can't show reminders. On iPhone, add NextScholar to your home screen first, then open it from there.",
  error: "We couldn't turn on reminders. Check your connection and try again.",
  done: "Done",
} as const;

async function subscribe(publicKey: string) {
  const registration = (await registerServiceWorker()) && (await navigator.serviceWorker.ready);
  if (!registration) throw new Error("no service worker");
  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKeyBytes(publicKey) }));
  await savePushSubscription(subscription.toJSON());
}

export function ReminderCard({
  variant = "sheet",
  onClose,
  initial,
}: {
  variant?: "sheet" | "page";
  onClose?: () => void;
  initial?: StudyReminder | null;
}) {
  const words = REMINDER_WORDS;
  const id = useId();
  const [reminder, setReminder] = useState<StudyReminder | null>(initial ?? null);
  const [time, setTime] = useState(initial?.remind_at ?? "19:00");
  const [status, setStatus] = useState<Status>(() => (initial?.enabled ? "on" : "idle"));
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    /* What the browser allows is only known in the browser, so it is read after the first paint. */
    void Promise.resolve().then(() => {
      if (!pushSupported()) setStatus("unsupported");
      else if (Notification.permission === "denied") setStatus("blocked");
    });
    if (initial !== undefined) return;
    getStudyReminder()
      .then((saved) => {
        setReminder(saved);
        setTime(saved.remind_at);
        if (saved.enabled && saved.devices > 0) setStatus("on");
      })
      .catch(() => undefined);
  }, [initial]);

  const turnOn = async () => {
    setStatus("working");
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "idle");
        return;
      }
      const config = await getPushConfig();
      if (!config.enabled || !config.public_key) throw new Error("push off");
      await subscribe(config.public_key);
      setReminder(await saveStudyReminder(true, time));
      setStatus("on");
    } catch (caught) {
      setStatus("error");
      setMessage(caught instanceof ApiRequestError && caught.status === 429 ? "Too many tries. Wait a few minutes, then try again." : null);
    }
  };

  const changeTime = async () => {
    setStatus("working");
    try {
      setReminder(await saveStudyReminder(true, time));
      setStatus("on");
      setMessage(null);
    } catch {
      setStatus("error");
    }
  };

  const turnOff = async () => {
    setStatus("working");
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(subscription.endpoint).catch(() => undefined);
        await subscription.unsubscribe().catch(() => undefined);
      }
      setReminder(await saveStudyReminder(false, time));
      setStatus("idle");
      setMessage(words.off);
    } catch {
      setStatus("error");
    }
  };

  const on = status === "on" || (status === "working" && reminder?.enabled);
  const Heading = variant === "page" ? "h1" : "h2";

  return (
    <div className={variant === "page" ? "nst-card" : undefined}>
      <div className="nst-sheet-head">
        <span className="nst-option-badge" aria-hidden style={on ? { background: "var(--nst-right)", color: "var(--nst-page)" } : undefined}>
          {on ? <Check size={22} /> : <BellRing size={22} />}
        </span>
        <Heading id={`${id}-title`} className={variant === "page" ? "nst-h2" : undefined} style={variant === "page" ? { margin: 0 } : undefined}>
          {on ? words.onTitle : words.title}
        </Heading>
      </div>

      {on ? (
        <p className="nst-small" style={{ marginTop: 12, fontSize: 15 }}>{words.on(clockLabel(reminder?.remind_at ?? time))}</p>
      ) : (
        <>
          <p className="nst-small" style={{ marginTop: 12, fontSize: 15 }}>{words.lead}</p>
          <div className="nst-notif" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element -- a fixed 32 px brand icon from /public */}
            <img src="/icons/icon-192.png" alt="" width={32} height={32} />
            <div>
              <b>{words.preview}</b>
              <span>{words.previewBody}</span>
            </div>
          </div>
        </>
      )}

      {status !== "unsupported" && status !== "blocked" ? (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16, flexWrap: "wrap" }}>
          <label className="nst-label" htmlFor={`${id}-time`} style={{ margin: 0 }}>{words.time}</label>
          <select id={`${id}-time`} className="nst-select" value={time} onChange={(event) => setTime(event.target.value)}>
            {REMINDER_TIMES.map((value) => (
              <option key={value} value={value}>{clockLabel(value)}</option>
            ))}
          </select>
        </div>
      ) : null}
      {status !== "unsupported" && status !== "blocked" ? <p className="nst-small" style={{ margin: "8px 0 0" }}>{words.rules}</p> : null}

      {status === "blocked" ? <p className="nst-banner" role="alert" style={{ marginTop: 14 }}>{words.blocked}</p> : null}
      {status === "unsupported" ? <p className="nst-banner" style={{ marginTop: 14 }}>{words.unsupported}</p> : null}
      {status === "error" ? <p className="nst-banner" role="alert" style={{ marginTop: 14 }}>{message ?? words.error}</p> : null}
      {message && status === "idle" ? <p className="nst-small" role="status" style={{ marginTop: 12 }}>{message}</p> : null}

      <div className="nst-actions" style={{ marginTop: 18 }}>
        {on ? (
          <>
            {reminder && time !== reminder.remind_at ? (
              <button type="button" className="nst-btn nst-btn-main" onClick={changeTime} disabled={status === "working"}>{words.save}</button>
            ) : variant === "sheet" ? (
              <button type="button" className="nst-btn nst-btn-main" onClick={onClose}>{words.done}</button>
            ) : null}
            {variant === "page" ? (
              <button type="button" className="nst-btn nst-btn-line" onClick={turnOff} disabled={status === "working"}>{words.turnOff}</button>
            ) : null}
          </>
        ) : (
          <>
            {status !== "unsupported" && status !== "blocked" ? (
              <button type="button" className="nst-btn nst-btn-main" onClick={turnOn} disabled={status === "working"}>
                {status === "working" ? words.working : words.turnOn}
              </button>
            ) : null}
            {onClose ? <button type="button" className="nst-btn nst-btn-line" onClick={onClose}>{words.notNow}</button> : null}
          </>
        )}
      </div>
    </div>
  );
}
