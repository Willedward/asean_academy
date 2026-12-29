import { describe, expect, it } from "vitest";

import { TutorApiError } from "@/lib/api/tutor";

import { errorAction, offTopicNotice, quotaNotice, resetLabel, waitAgainText } from "./format";

const quota = (remaining: number) => ({
  daily_messages_remaining: remaining,
  daily_tokens_remaining: 1000,
  monthly_cost_remaining_micros_sgd: 1000,
  resets_at: "2026-10-10T00:00:00Z",
});

const err = (status: number, code: string, details: Record<string, unknown> | null = null) =>
  new TutorApiError("message text is never parsed", status, code, "req_1", details);

describe("tutor quota", () => {
  it("stays hidden until 3 or fewer messages are left", () => {
    expect(quotaNotice(quota(10))).toBeNull();
    expect(quotaNotice(quota(4))).toBeNull();
    expect(quotaNotice(quota(3))).toMatchObject({ kind: "quota_low", remaining: 3 });
    expect(quotaNotice(quota(0))).toMatchObject({ kind: "out_for_today", resetsAt: "2026-10-10T00:00:00Z" });
  });

  it("names the reset time in the learner's time zone", () => {
    const now = new Date("2026-10-09T09:30:00+07:00");
    expect(resetLabel("2026-10-10T00:00:00Z", now, "Asia/Jakarta")).toBe("7:00 tomorrow");
    expect(resetLabel("2026-10-09T12:30:00Z", now, "Asia/Jakarta")).toBe("19:30 today");
    expect(resetLabel("2026-10-12T00:00:00Z", now, "Asia/Jakarta")).toBe("7:00 on Monday");
    expect(resetLabel(null, now, "Asia/Jakarta")).toBe("tomorrow");
  });
});

describe("tutor error handling", () => {
  it.each([
    [401, "authentication_required", { type: "sign_in" }],
    [403, "active_enrolment_required", { type: "notice", notice: { kind: "enrolment_required" } }],
    [404, "tutor_session_not_found", { type: "forget_session", notice: { kind: "session_expired" } }],
    [409, "tutor_session_closed", { type: "forget_session", notice: { kind: "closed" } }],
    [409, "tutor_grounding_unavailable", { type: "notice", notice: { kind: "unavailable_question" } }],
    [429, "rate_limited", { type: "notice", notice: { kind: "rate_limited", requestId: "req_1" } }],
    [503, "tutor_disabled", { type: "disable" }],
    [503, "tutor_provider_unavailable", { type: "notice", notice: { kind: "offline", requestId: "req_1" } }],
  ])("%i %s", (status, code, expected) => {
    expect(errorAction(err(status, code))).toEqual(expected);
  });

  it("shows the reset time from a quota error", () => {
    expect(errorAction(err(429, "tutor_quota_exceeded", { resets_at: "2026-10-10T00:00:00Z" }))).toEqual({
      type: "notice",
      notice: { kind: "out_for_today", resetsAt: "2026-10-10T00:00:00Z" },
    });
  });
});

describe("sending too fast", () => {
  it("says the server's real wait, which can be minutes", () => {
    expect(errorAction(err(429, "rate_limit_exceeded", { retry_after_seconds: 412 }))).toEqual({
      type: "notice",
      notice: { kind: "rate_limited", requestId: "req_1", retryAfterSeconds: 412 },
    });
    expect(waitAgainText(412)).toBe("Send again in about 7 minutes.");
    expect(waitAgainText(61)).toBe("Send again in about 2 minutes.");
    expect(waitAgainText(60)).toBe("Send again in about 1 minute.");
    expect(waitAgainText(20)).toBe("Send again in a few seconds.");
    expect(waitAgainText(undefined)).toBe("Send again in a few seconds.");
  });
});

describe("off-topic strikes and the spam rule", () => {
  const error = (code: string, status: number, details: Record<string, unknown> | null = null) =>
    new TutorApiError("never parsed", status, code, "req_2", details);
  it("maps a closed chat, a paused tutor and a too-quick message to notices", () => {
    expect(errorAction(error("tutor_chat_closed_off_topic", 409, { resets_at: "2026-12-15T00:00:00Z" }))).toEqual({
      type: "notice", notice: { kind: "chat_closed_off_topic", resetsAt: "2026-12-15T00:00:00Z" },
    });
    expect(errorAction(error("tutor_paused_off_topic", 429))).toEqual({ type: "notice", notice: { kind: "paused_off_topic", resetsAt: null } });
    expect(errorAction(error("tutor_message_too_soon", 429))).toEqual({ type: "notice", notice: { kind: "rate_limited", requestId: "req_2" } });
    expect(errorAction(error("tutor_message_too_soon", 429, { retry_after_seconds: 4 }))).toEqual({
      type: "notice", notice: { kind: "rate_limited", requestId: "req_2", retryAfterSeconds: 4 },
    });
  });
  it("turns the server's off-topic state into a notice", () => {
    expect(offTopicNotice("open")).toBeNull();
    expect(offTopicNotice(undefined)).toBeNull();
    expect(offTopicNotice("chat_closed_off_topic")?.kind).toBe("chat_closed_off_topic");
    expect(offTopicNotice("paused_off_topic")?.kind).toBe("paused_off_topic");
  });
});
