/* Shared by /join and the home page. */

import type { Device } from "@/living-islands/lib/viewport";
import { tryLessonEnabled } from "@/lib/features/try-lesson";

/** The landing page is public only when ASEAN_ACADEMY_WAITLIST_ENABLED is "true". */
export function landingPageEnabled(): boolean {
  return process.env.ASEAN_ACADEMY_WAITLIST_ENABLED?.trim().toLowerCase() === "true";
}

export function joinProps(params: { lang?: string; source?: string }) {
  const { lang, source } = params;
  return {
    lang: lang === "id" ? ("id" as const) : ("en" as const),
    source: source && /^[a-z0-9-]{1,40}$/.test(source) ? source : undefined,
    /* The maths-check buttons open the free lesson when it is switched on. */
    tryLesson: tryLessonEnabled(),
  };
}

/** The server's guess of the layout, so phones get the phone layout in the first paint (the page still measures its
 * width after loading and switches if the guess was wrong). Only phones are guessed; everything else stays desktop. */
export function guessDevice(headers: { get(name: string): string | null }): Device {
  if (headers.get("sec-ch-ua-mobile") === "?1") return "phone";
  return /\bMobi/i.test(headers.get("user-agent") ?? "") ? "phone" : "desktop";
}
