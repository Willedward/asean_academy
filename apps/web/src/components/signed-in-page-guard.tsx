"use client";

import { useEffect } from "react";

/* Once per page load: client-side moves inside the app never need this check. */
let checkedThisDocument = false;

function cameBackThroughHistory(): boolean {
  const entry = performance.getEntriesByType?.("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  return entry?.type === "back_forward";
}

/**
 * After Sign out, the browser's Back button can show a signed-in page again
 * from its cache, so a brother or sister on a shared phone could read the last
 * learner's map. When a signed-in page comes back that way, load it again: the
 * server then sends a signed-out visitor to the sign-in page.
 */
export function SignedInPageGuard() {
  useEffect(() => {
    if (!checkedThisDocument) {
      checkedThisDocument = true;
      // Back from another page (the sign-in page, say) drew this page from the HTTP cache.
      if (cameBackThroughHistory()) {
        window.location.reload();
        return;
      }
    }
    // Or the whole page was kept frozen in the back/forward cache.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
