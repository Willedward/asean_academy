/* Help and contact settings (23 Dec 2026): the one place to set the founders' WhatsApp number, the support email and
 * the reply hours. The number and email are still placeholders: the founders fill them in before launch. While they
 * are placeholders the WhatsApp buttons open nothing and show the placeholder instead, so no screen invents a number.
 * The reply hours are a SAMPLE the founders should confirm: they are a promise to families. */

/** The founders' WhatsApp number, digits only with the country code (e.g. 62812...), once it is known. */
export const WHATSAPP_NUMBER = "[WHATSAPP NUMBER]";
/** The support email, once it is known. */
export const SUPPORT_EMAIL = "[EMAIL]";
/** The address in the privacy notice (screens/signup/privacy-notice.tsx). */
export const PRIVACY_EMAIL = "privacy@nextscholar.id";

/** SAMPLE reply hours, EN and ID. */
export const REPLY_HOURS = {
  days: ["Monday to Saturday", "Senin sampai Sabtu"],
  hours: ["9am to 8pm WIB", "09.00 sampai 20.00 WIB"],
  wait: ["We reply within 1 working day, often the same day.", "Kami membalas paling lambat 1 hari kerja, sering di hari yang sama."],
  off: ["Sundays and public holidays: we read messages the next working day.", "Hari Minggu dan tanggal merah: pesan kami baca di hari kerja berikutnya."],
} as const satisfies Record<string, readonly [string, string]>;

/** True while a setting is still a "[...]" placeholder. */
export const isPlaceholder = (x: string) => /^\[.*\]$/.test(x.trim());

/** The wa.me link with a message already typed, or null while the number is a placeholder. */
export function waHref(text: string, number: string = WHATSAPP_NUMBER): string | null {
  const digits = number.replace(/[^\d]/g, "");
  if (isPlaceholder(number) || digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** A short reference for a sent report, so a family can quote it on WhatsApp. Made from the time, not stored. */
export const reportRef = (now: number) => `NS-${(Math.floor(now / 1000) % 100000).toString().padStart(5, "0")}`;
