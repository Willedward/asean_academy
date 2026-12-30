/**
 * Put the exact rupiah amount inside our static QRIS code, so parents don't have to type it.
 *
 * A QRIS code is an EMVCo merchant-presented QR string: a list of tag, length, value fields
 * (2-digit tag, 2-digit length, then the value), ending with tag 63, a CRC16 checksum.
 * To add the amount we:
 *   1. check the stored static string is whole and its checksum is right,
 *   2. set tag 01 (point of initiation) from 11 (static) to 12 (dynamic),
 *   3. drop any amount, tip or fee fields (54, 55, 56, 57),
 *   4. add tag 54 with the amount, just before tag 58 (country),
 *   5. work out a new checksum for tag 63.
 * The merchant fields (26 to 51, the NMID and the merchant name) are never touched, so the money
 * still goes to the same merchant account. Anything unexpected returns null, and the page shows
 * the normal static QR image instead.
 */

/** BI's per-transaction QRIS limit is Rp 10.000.000; above that we keep the static code. */
export const MAX_QRIS_AMOUNT_IDR = 10_000_000;
/** EMVCo merchant-presented QR strings are at most 512 characters. */
const MAX_PAYLOAD_LENGTH = 512;

export type QrisField = { tag: string; value: string };

/** CRC-16/CCITT-FALSE (polynomial 0x1021, start 0xFFFF), as EMVCo and QRIS use, in 4 upper-case hex digits. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i += 1) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Split a QR string into its top-level fields. Returns null if the lengths don't add up exactly. */
export function parseQris(payload: string): QrisField[] | null {
  const fields: QrisField[] = [];
  let at = 0;
  while (at < payload.length) {
    const head = payload.slice(at, at + 4);
    if (!/^\d{4}$/.test(head)) return null;
    const tag = head.slice(0, 2);
    const length = Number(head.slice(2));
    const value = payload.slice(at + 4, at + 4 + length);
    if (value.length !== length) return null;
    fields.push({ tag, value });
    at += 4 + length;
  }
  return fields;
}

function field(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, "0")}${value}`;
}

/** True when the string is a whole QRIS code whose tag 63 checksum is right. */
export function hasValidCrc(payload: string): boolean {
  if (payload.length < 8 || !/^[\x20-\x7e]+$/.test(payload)) return false;
  const body = payload.slice(0, -4);
  if (!body.endsWith("6304")) return false;
  return crc16(body) === payload.slice(-4).toUpperCase();
}

/** The amount as tag 54 wants it: whole rupiah, digits only, no separators or decimals. Null if it isn't a sensible amount. */
export function formatAmount(amountIdr: number): string | null {
  if (!Number.isSafeInteger(amountIdr) || amountIdr < 1 || amountIdr > MAX_QRIS_AMOUNT_IDR) return null;
  return String(amountIdr);
}

/**
 * The static QRIS string with the amount added, or null if anything about the input is off
 * (bad checksum, already dynamic, not an Indonesian rupiah code, no merchant account, bad amount).
 */
export function withAmount(staticPayload: string, amountIdr: number): string | null {
  const payload = staticPayload.trim();
  const amount = formatAmount(amountIdr);
  if (!amount || payload.length > MAX_PAYLOAD_LENGTH || !hasValidCrc(payload)) return null;
  const fields = parseQris(payload);
  if (!fields || fields.length < 4) return null;
  const tags = fields.map((f) => f.tag);
  const get = (tag: string) => fields.find((f) => f.tag === tag)?.value;
  if (tags[0] !== "00" || get("00") !== "01") return null; // payload format indicator first
  if (tags[tags.length - 1] !== "63") return null; // checksum last
  if (new Set(tags).size !== tags.length) return null; // each top-level tag once
  if (get("01") !== "11") return null; // only convert a static code; never re-edit a dynamic one
  if (get("53") !== "360" || get("58") !== "ID") return null; // rupiah, Indonesia
  if (!tags.some((t) => Number(t) >= 26 && Number(t) <= 51)) return null; // a merchant account field

  const kept = fields.filter((f) => !["54", "55", "56", "57", "63"].includes(f.tag));
  const parts: string[] = [];
  for (const f of kept) {
    if (f.tag === "58") parts.push(field("54", amount));
    parts.push(field(f.tag, f.tag === "01" ? "12" : f.value));
  }
  const body = `${parts.join("")}6304`;
  const result = body + crc16(body);
  return result.length <= MAX_PAYLOAD_LENGTH ? result : null;
}

/**
 * The feature switch. On only when NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE is "true", the static string is set,
 * and the uploaded QR image is still the one the string came from (NEXT_PUBLIC_QRIS_PAYLOAD_VERSION
 * equals the page's qris_version). If staff upload a new image, the versions differ and the page goes
 * back to the static image until the string is updated too.
 */
export function amountInCodeSource(qrisVersion: string | null | undefined, env: {
  enabled?: string; payload?: string; version?: string;
} = {
  enabled: process.env.NEXT_PUBLIC_QRIS_AMOUNT_IN_CODE,
  payload: process.env.NEXT_PUBLIC_QRIS_STATIC_PAYLOAD,
  version: process.env.NEXT_PUBLIC_QRIS_PAYLOAD_VERSION,
}): string | null {
  if (env.enabled?.trim() !== "true") return null;
  const payload = env.payload?.trim();
  const version = env.version?.trim();
  if (!payload || !version || !qrisVersion || version !== qrisVersion) return null;
  return payload;
}
