"use client";
/* The maths tutor for one practice question (port slice 9). A thin view over beta-kit's useTutor, which owns the whole
 * client contract (restore, one send at a time, close on leaving the question). Mode, answer lock and quota are the
 * server's: nothing here decides what the tutor may say. Mount it keyed by question. */
import { useEffect } from "react";

import { modeLabel, resetLabel } from "@/beta-kit/tutor/format";
import type { TutorNotice } from "@/beta-kit/tutor/types";
import { useTutor, type TutorIdentity, type TutorState } from "@/beta-kit/tutor/use-tutor";
import { TUTOR_MESSAGE_MAX_LENGTH } from "@/lib/api/tutor";

import type { LiveTutorNotice, LiveTutorView } from "./tutor-live";

const HELP = "Hints and Show me how still work.";

export function tutorNoticeText(notice: TutorNotice, now: Date = new Date()): LiveTutorNotice {
  const n = (title: string, body: string, over: Partial<LiveTutorNotice> = {}): LiveTutorNotice => ({ title, body, retry: false, blocksSending: false, ...over });
  switch (notice.kind) {
    case "quota_low": return n(`${notice.remaining} message${notice.remaining === 1 ? "" : "s"} left`, `You get more at ${resetLabel(notice.resetsAt, now)}.`);
    case "out_for_today": return n("That's all the tutor help for today", `It's back at ${resetLabel(notice.resetsAt, now)}. ${HELP}`, { blocksSending: true });
    case "rate_limited": return n("That was quick! Wait a moment", "Send again in a few seconds.", { retry: true });
    case "session_expired": return n("This chat timed out", "Send your message again to start a new chat on this question.", { retry: true });
    case "closed": return n("This chat has ended", "Send a message to start a new chat on this question.");
    case "unavailable_question": return n("The tutor can't help with this question yet", HELP, { blocksSending: true });
    case "enrolment_required": return n("The tutor needs an active course", "Ask your teacher or parent to check your enrolment.", { blocksSending: true });
    case "attempt_required": return n("Have a go first", "Check an answer, then the tutor can help from there.");
    case "offline":
    case "error": return n("The tutor can't answer right now", `Try again in a moment. ${HELP}`, { retry: true });
  }
}

/** The panel's view of the shared tutor state. */
export function tutorView(state: TutorState, now?: Date): Omit<LiveTutorView, "send" | "retry"> {
  const off = state.availability === "disabled" ? { title: "The tutor is switched off right now", body: HELP, retry: false, blocksSending: true }
    : state.planRequired ? { title: "The tutor isn't part of your plan", body: HELP, retry: false, blocksSending: true } : null;
  return {
    messages: state.messages.map((m) => {
      const label = m.role === "assistant" ? modeLabel(m.mode) : null;
      return { id: m.id, from: m.role === "student" ? "student" : "tutor", failed: m.delivery === "failed", blocks: label ? [{ type: "text", content: `${label}. ` }, ...m.blocks] : m.blocks };
    }),
    busy: state.send === "sending" || state.session === "creating",
    suggestions: state.suggestions,
    nextStep: state.nextStep,
    notice: off ?? (state.notice ? tutorNoticeText(state.notice, now) : null),
    maxLength: TUTOR_MESSAGE_MAX_LENGTH,
  };
}

export function useLiveTutor(identity: TutorIdentity, open: boolean): LiveTutorView {
  const { state, ensureSession, send, retry } = useTutor({ ...identity, onSignIn: () => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`) });
  /* the chat starts only when the learner opens it */
  useEffect(() => { if (open) void ensureSession(); }, [open, ensureSession]);
  return { ...tutorView(state), send: (text) => void send(text), retry: () => void retry() };
}
