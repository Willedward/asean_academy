import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TryLessonAutoClaim } from "@/components/try-lesson/try-lesson-claim";

import { AppNudges } from "./app-nudges";
import { clockLabel, REMINDER_TIMES, snooze, snoozed, SNOOZE_MS } from "./device";
import { ReminderCard } from "./reminder-card";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("reminder times", () => {
  it("offers 07:00 to 20:30 in 15-minute steps, as the API accepts", () => {
    expect(REMINDER_TIMES[0]).toBe("07:00");
    expect(REMINDER_TIMES.at(-1)).toBe("20:30");
    expect(REMINDER_TIMES).toHaveLength(55);
    expect(clockLabel("19:00")).toBe("7:00 pm");
    expect(clockLabel("07:15")).toBe("7:15 am");
  });

  it("respects Not now for two weeks", () => {
    snooze("k");
    expect(snoozed("k")).toBe(true);
    expect(snoozed("k", Date.now() + SNOOZE_MS + 1)).toBe(false);
  });
});

describe("ReminderCard", () => {
  it("says plainly when the browser can't show reminders", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ enabled: false, remind_at: "19:00", timezone: "Asia/Jakarta", push_available: true, devices: 0, study_days: null })));
    render(<ReminderCard variant="page" />);
    expect(await screen.findByText(/can't show reminders/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on reminders" })).not.toBeInTheDocument();
  });

  it("shows the saved time when reminders are on", () => {
    render(<ReminderCard variant="page" initial={{ enabled: true, remind_at: "18:30", timezone: "Asia/Jakarta", push_available: true, devices: 1, study_days: null }} />);
    expect(screen.getByRole("heading", { name: "Reminders are on" })).toBeInTheDocument();
    expect(screen.getByText(/remind you at 6:30 pm/)).toBeInTheDocument();
  });
});

describe("AppNudges", () => {
  it("asks nothing on a laptop with the reminder switch off", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    const { container } = render(<AppNudges install={false} reminders={false} />);
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(container).toBeEmptyDOMElement();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("waits while another dialog, like the welcome tour, is open", async () => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn((query: string) => ({ matches: query.includes("coarse") || query.includes("max-width") })) as never;
    const tour = document.createElement("div");
    tour.setAttribute("role", "dialog");
    tour.setAttribute("aria-modal", "true");
    document.body.append(tour);
    render(<AppNudges install reminders={false} />);
    await act(async () => {
      window.dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt: vi.fn(), userChoice: Promise.resolve({ outcome: "accepted" }) }));
      vi.advanceTimersByTime(2000);
    });
    expect(screen.queryByRole("dialog", { name: "Add NextScholar to your home screen" })).not.toBeInTheDocument();
    tour.remove();
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("dialog", { name: "Add NextScholar to your home screen" })).toBeInTheDocument();
  });

  it("offers Android's install prompt on a phone and remembers Not now", async () => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn((query: string) => ({ matches: query.includes("coarse") || query.includes("max-width") })) as never;
    render(<AppNudges install reminders={false} />);
    const prompt = Object.assign(new Event("beforeinstallprompt"), {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    await act(async () => {
      window.dispatchEvent(prompt);
    });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    expect(screen.getByRole("dialog", { name: "Add NextScholar to your home screen" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(snoozed("ns-install-dismissed")).toBe(true);
  });
});

describe("TryLessonAutoClaim", () => {
  it("saves a code kept on this device once, then forgets it", async () => {
    window.localStorage.setItem("ns-try-claim", "NS-ABCD-EFGH");
    const fetcher = vi.fn(async () =>
      json({ status: "claimed", counted: true, lesson_key: "n1-lesson-01", lesson_title: "Primes and prime factorisation", lesson_href: "/lessons/n1-lesson-01", sections_counted: 2, reason: null }),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<TryLessonAutoClaim />);
    expect(await screen.findByRole("status")).toHaveTextContent(/Primes and prime factorisation/);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("ns-try-claim")).toBeNull();
  });

  it("drops a code the API will never accept", async () => {
    window.localStorage.setItem("ns-try-claim", "NS-ABCD-EFGH");
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: { code: "try_lesson_code_invalid", message: "x" } }, 404)));
    render(<TryLessonAutoClaim />);
    await vi.waitFor(() => expect(window.localStorage.getItem("ns-try-claim")).toBeNull());
  });
});
