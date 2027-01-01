"use client";

/*
 * Loads Umami (cookieless stats) on parent and public pages only, and keeps the
 * first campaign link a family arrived from. Renders nothing.
 * Off unless NEXT_PUBLIC_UMAMI_WEBSITE_ID is set (campaign tags alone can be kept
 * with NEXT_PUBLIC_KEEP_CAMPAIGN_TAGS=true). See lib/analytics/umami.ts for the rules.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { browserStorage, campaignTagsEnabled, captureFirstTouch, readFirstTouch } from "@/lib/analytics/first-touch";
import { isParentPublicPath, trackPageView } from "@/lib/analytics/umami";

const WEBSITE_ID = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() ?? "";
const SCRIPT_URL = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() || "https://cloud.umami.is/script.js";
const DOMAINS = process.env.NEXT_PUBLIC_UMAMI_DOMAINS?.trim() ?? "";
const SCRIPT_ID = "ns-umami";

function loadUmami(onReady: () => void) {
  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (existing) {
    if ((window as unknown as { umami?: unknown }).umami) onReady();
    else existing.addEventListener("load", onReady, { once: true });
    return;
  }
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.defer = true;
  script.src = SCRIPT_URL;
  script.dataset.websiteId = WEBSITE_ID;
  // We send page views ourselves, only on allowed paths and without query strings.
  script.dataset.autoTrack = "false";
  script.dataset.excludeSearch = "true";
  script.dataset.excludeHash = "true";
  script.dataset.doNotTrack = "true";
  if (DOMAINS) script.dataset.domains = DOMAINS;
  script.addEventListener("load", onReady, { once: true });
  document.head.appendChild(script);
}

export function ParentAnalytics() {
  const pathname = usePathname() ?? "";
  useEffect(() => {
    if (!campaignTagsEnabled() || !isParentPublicPath(pathname)) return;
    const storage = browserStorage();
    const touch = captureFirstTouch(window.location.search, storage) ?? readFirstTouch(storage, Date.now());
    if (!WEBSITE_ID) return;
    loadUmami(() => trackPageView(pathname, touch));
  }, [pathname]);
  return null;
}
