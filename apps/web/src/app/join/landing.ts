/* Shared by /join and the home page. */

/** The landing page is public only when ASEAN_ACADEMY_WAITLIST_ENABLED is "true". */
export function landingPageEnabled(): boolean {
  return process.env.ASEAN_ACADEMY_WAITLIST_ENABLED?.trim().toLowerCase() === "true";
}

export function joinProps(params: { lang?: string; source?: string }) {
  const { lang, source } = params;
  return {
    lang: lang === "id" ? ("id" as const) : ("en" as const),
    source: source && /^[a-z0-9-]{1,40}$/.test(source) ? source : undefined,
  };
}
