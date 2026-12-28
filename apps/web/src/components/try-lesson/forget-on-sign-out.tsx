"use client";

import { useEffect } from "react";

import { TRY_CLAIM_KEY, TRY_STORAGE_KEY } from "@/lib/api/try-lesson";

/** True for a form that posts to the sign-out route, wherever it sits. */
export function isSignOutForm(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLFormElement)) return false;
  try {
    return new URL(target.action, window.location.href).pathname === "/auth/signout";
  } catch {
    return false;
  }
}

/** Drop the free lesson's token and claim code from this browser. */
export function forgetTryLesson() {
  try {
    window.localStorage.removeItem(TRY_STORAGE_KEY);
    window.localStorage.removeItem(TRY_CLAIM_KEY);
  } catch {
    /* nothing kept */
  }
}

/**
 * On a shared phone the next student must not claim the last visitor's free lesson
 * (security review L5): every sign-out form clears its token and claim code first.
 */
export function ForgetTryLessonOnSignOut() {
  useEffect(() => {
    const onSubmit = (event: SubmitEvent) => {
      if (isSignOutForm(event.target)) forgetTryLesson();
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, []);
  return null;
}
