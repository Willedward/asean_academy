"use client";
/* The maths tutor for one practice question (port slice 9), and for one lesson ("Ask about this lesson"). A thin view
 * over beta-kit's useTutor, which owns the whole client contract (restore, one send at a time, close on leaving).
 * Mode, answer lock, quota and off-topic strikes are the server's: nothing here decides what the tutor may say.
 * Mount it keyed by question or lesson. */
import { useEffect, useRef } from "react";

import { modeLabel, resetLabel, waitAgainText } from "@/beta-kit/tutor/format";
import type { TutorNotice } from "@/beta-kit/tutor/types";
import { useTutor, type TutorIdentity, type TutorState } from "@/beta-kit/tutor/use-tutor";
import { TUTOR_MESSAGE_MAX_LENGTH, type TutorLessonContext } from "@/lib/api/tutor";

import type { LiveTutorNotice, LiveTutorView } from "./tutor-live";

const HELP = "Hints and Show me how still work.";
const LESSON_HELP = "The lesson and practice still work.";

/** What a chat is about: a practice question, or a whole lesson. */
export type TutorPlace = "question" | "lesson";

export function tutorNoticeText(notice: TutorNotice, now: Date = new Date(), place: TutorPlace = "question"): LiveTutorNotice {
  const n = (title: string, body: string, over: Partial<LiveTutorNotice> = {}): LiveTutorNotice => ({ title, body, retry: false, blocksSending: false, ...over });
  const help = place === "lesson" ? LESSON_HELP : HELP;
  const on = place === "lesson" ? "this lesson" : "this question";
  switch (notice.kind) {
    case "quota_low": return n(`${notice.remaining} message${notice.remaining === 1 ? "" : "s"} left`, `You get more at ${resetLabel(notice.resetsAt, now)}.`);
    case "out_for_today": return n("That's all the tutor help for today", `It's back at ${resetLabel(notice.resetsAt, now)}. ${help}`, { blocksSending: true });
    case "chat_closed_off_topic": return n(place === "lesson" ? "Let's get back to the lesson" : "Let's get back to this question", `You can ask me again tomorrow. ${help}`, { blocksSending: true });
    case "paused_off_topic": return n("The tutor is taking a break until tomorrow", `Too many messages weren't about maths lessons. ${place === "lesson" ? LESSON_HELP : "Hints, worked solutions and lessons still work."}`, { blocksSending: true });
    case "rate_limited": return n("That was quick! Wait a moment", waitAgainText(notice.retryAfterSeconds), { retry: true });
    case "session_expired": return n("This chat timed out", `Send your message again to start a new chat on ${on}.`, { retry: true });
    case "closed": return n("This chat has ended", `Send a message to start a new chat on ${on}.`);
    case "unavailable_question": return n(`The tutor can't help with ${on} yet`, help, { blocksSending: true });
    case "enrolment_required": return n("The tutor needs an active course", "Ask your teacher or parent to check your enrolment.", { blocksSending: true });
    case "attempt_required": return n("Have a go first", "Check an answer, then the tutor can help from there.");
    case "offline":
    case "error": return n("The tutor can't answer right now", `Try again in a moment. ${help}`, { retry: true });
  }
}

/** The panel's view of the shared tutor state. */
export function tutorView(state: TutorState, now?: Date, place: TutorPlace = "question"): Omit<LiveTutorView, "send" | "retry"> {
  const help = place === "lesson" ? LESSON_HELP : HELP;
  const off = state.availability === "disabled" ? { title: "The tutor is switched off right now", body: help, retry: false, blocksSending: true }
    : state.planRequired ? { title: "The tutor isn't part of your plan", body: help, retry: false, blocksSending: true } : null;
  return {
    messages: state.messages.map((m) => {
      const label = m.role === "assistant" ? modeLabel(m.mode) : null;
      return { id: m.id, from: m.role === "student" ? "student" : "tutor", failed: m.delivery === "failed", blocks: label ? [{ type: "text", content: `${label}. ` }, ...m.blocks] : m.blocks };
    }),
    busy: state.send === "sending" || state.session === "creating",
    suggestions: state.suggestions,
    nextStep: state.nextStep,
    notice: off ?? (state.notice ? tutorNoticeText(state.notice, now, place) : null),
    maxLength: TUTOR_MESSAGE_MAX_LENGTH,
  };
}

export function useLiveTutor(identity: TutorIdentity, open: boolean, onSignIn: () => void): LiveTutorView {
  const { state, ensureSession, send, retry } = useTutor({ ...identity, onSignIn });
  /* the chat starts only when the learner opens it */
  useEffect(() => { if (open) void ensureSession(); }, [open, ensureSession]);
  return { ...tutorView(state), send: (text) => void send(text), retry: () => void retry() };
}

/** "Ask about this lesson": the same tutor, pinned to one lesson. `where` is read at each send, so the server learns
 *  which part of the page the learner is reading and which "Check yourself" answers they have already seen. */
export function useLiveLessonTutor(lessonKey: string, open: boolean, onSignIn: () => void, where: () => TutorLessonContext): LiveTutorView {
  const { state, ensureSession, send, retry } = useTutor({ lessonKey, onSignIn });
  const whereRef = useRef(where);
  useEffect(() => { whereRef.current = where; }, [where]);
  useEffect(() => { if (open) void ensureSession(); }, [open, ensureSession]);
  return { ...tutorView(state, undefined, "lesson"), send: (text) => void send(text, whereRef.current()), retry: () => void retry() };
}
