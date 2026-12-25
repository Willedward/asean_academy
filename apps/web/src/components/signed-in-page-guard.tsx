"use client";

import { useEffect } from "react";

/**
 * After Sign out, the browser's Back button can bring a signed-in page back
 * from its back/forward cache, so a brother or sister on a shared phone could
 * read the last learner's map. When a page comes back that way, load it again:
 * the server then sends a signed-out visitor to the sign-in page.
 */
export function SignedInPageGuard() {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
