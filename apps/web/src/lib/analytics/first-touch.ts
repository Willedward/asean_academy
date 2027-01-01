/*
 * Remembers which campaign link first brought a family to NextScholar, so a sign-up
 * can be credited to the Reel, post or WhatsApp message that sent them.
 *
 * Only the campaign tags (utm_* and our own ?source=) are kept, in this browser's
 * localStorage, for 30 days. It is not a cookie, holds no ID, and is never sent to a
 * third party except as a campaign name on the parent-page stats (see umami.ts).
 * The first link wins: a later visit does not overwrite it until it expires.
 */

export const FIRST_TOUCH_KEY = "ns_first_touch";
export const FIRST_TOUCH_DAYS = 30;

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export type FirstTouch = Partial<Record<UtmKey | "source", string>> & {
  /** When it was captured, in ms since 1970. */
  at: number;
};

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** Lower case, only letters, digits, dot, dash and underscore, at most 60 characters. */
export function cleanTag(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  // Something with an @ or 8 or more digits may be an email or phone number, not a campaign name: drop it.
  if (value.includes("@") || (value.match(/\d/g)?.length ?? 0) >= 8) return undefined;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return cleaned || undefined;
}

/** Reads the campaign tags from a query string. Returns null when there are none. */
export function tagsFromSearch(search: string, now: number): FirstTouch | null {
  const params = new URLSearchParams(search);
  const touch: FirstTouch = { at: now };
  let found = false;
  for (const key of [...UTM_KEYS, "source"] as const) {
    const value = cleanTag(params.get(key));
    if (value) {
      touch[key] = value;
      found = true;
    }
  }
  return found ? touch : null;
}

export function readFirstTouch(storage: StorageLike | null | undefined, now: number): FirstTouch | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(FIRST_TOUCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FirstTouch;
    if (typeof parsed?.at !== "number" || now - parsed.at > FIRST_TOUCH_DAYS * 86_400_000) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Saves the tags from this visit if there is no unexpired first touch yet. Returns the one in force. */
export function captureFirstTouch(search: string, storage: StorageLike | null | undefined, now = Date.now()): FirstTouch | null {
  const existing = readFirstTouch(storage, now);
  if (existing) return existing;
  const fresh = tagsFromSearch(search, now);
  if (fresh && storage) {
    try {
      storage.setItem(FIRST_TOUCH_KEY, JSON.stringify(fresh));
    } catch {
      /* Private mode or full storage: carry on without it. */
    }
  }
  return fresh;
}

/**
 * The waitlist `source` value (pattern ^[a-z0-9-]{1,40}$) for a first touch.
 * Our own ?source= wins; otherwise utm_source and utm_campaign, e.g. "instagram-reel01".
 */
export function sourceSlug(touch: FirstTouch | null | undefined): string | undefined {
  if (!touch) return undefined;
  const raw = touch.source ?? [touch.utm_source, touch.utm_campaign].filter(Boolean).join("-");
  const slug = raw
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || undefined;
}

/** Safe browser storage, or null on the server or when storage is blocked. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Campaign tags are kept only when stats are on, or when asked for on their own. */
export function campaignTagsEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim()) || process.env.NEXT_PUBLIC_KEEP_CAMPAIGN_TAGS === "true";
}
