import { describe, expect, it } from "vitest";

import { amountInCodeSource, crc16, formatAmount, hasValidCrc, MAX_QRIS_AMOUNT_IDR, parseQris, withAmount } from "./qris-amount";

/**
 * A made-up static QRIS (fake merchant, fake NMID) with a tip tag 55 and a fee tag 56.
 * Its checksum and the expected result were worked out separately with Python's binascii.crc_hqx(data, 0xFFFF).
 */
const STATIC =
  "00020101021126690017ID.CO.EXAMPLE.WWW011893600000000000000102150000000000000010303UMI" +
  "51660014ID.CO.QRIS.WWW01189360000000000000010215ID10200000000010303UMI" +
  "520482995303360550202560410005802ID5916NEXTSCHOLAR TEST6007JAKARTA61051011062070703A016304307B";
const EXPECTED_299047 =
  "00020101021226690017ID.CO.EXAMPLE.WWW011893600000000000000102150000000000000010303UMI" +
  "51660014ID.CO.QRIS.WWW01189360000000000000010215ID10200000000010303UMI" +
  "52048299530336054062990475802ID5916NEXTSCHOLAR TEST6007JAKARTA61051011062070703A0163048B3F";

/** Rebuild a string with a fresh, correct checksum (to test rules other than the checksum). */
function resign(body: string): string {
  const head = body.slice(0, body.lastIndexOf("6304") + 4);
  return head + crc16(head);
}

describe("crc16", () => {
  it("matches the CRC-16/CCITT-FALSE check value", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
  it("pads to four upper-case hex digits", () => {
    expect(crc16("")).toBe("FFFF");
    expect(crc16("x")).toMatch(/^[0-9A-F]{4}$/);
  });
  it("accepts the fixture's checksum and refuses a changed one", () => {
    expect(hasValidCrc(STATIC)).toBe(true);
    expect(hasValidCrc(STATIC.replace(/307B$/, "307C"))).toBe(false);
    expect(hasValidCrc(STATIC.replace("JAKARTA", "JAKARTB"))).toBe(false);
    expect(hasValidCrc(STATIC.toLowerCase().replace(/307b$/, "307b"))).toBe(false);
  });
});

describe("parseQris", () => {
  it("splits the top-level fields", () => {
    const fields = parseQris(STATIC)!;
    expect(fields.map((f) => f.tag)).toEqual(["00", "01", "26", "51", "52", "53", "55", "56", "58", "59", "60", "61", "62", "63"]);
    expect(fields.find((f) => f.tag === "59")?.value).toBe("NEXTSCHOLAR TEST");
  });
  it("refuses lengths that run past the end", () => {
    expect(parseQris("000201010211")).not.toBeNull();
    expect(parseQris("0002010102")).toBeNull();
    expect(parseQris("0002010x0211")).toBeNull();
  });
});

describe("formatAmount", () => {
  it("writes whole rupiah, digits only", () => {
    expect(formatAmount(299047)).toBe("299047");
    expect(formatAmount(1)).toBe("1");
    expect(formatAmount(MAX_QRIS_AMOUNT_IDR)).toBe("10000000");
  });
  it("refuses zero, negatives, decimals, huge and non-numbers", () => {
    for (const bad of [0, -5, 1.5, MAX_QRIS_AMOUNT_IDR + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatAmount(bad)).toBeNull();
    }
  });
});

describe("withAmount", () => {
  it("makes the code dynamic, drops tip and fee tags, adds tag 54 before 58 and re-signs it", () => {
    const out = withAmount(STATIC, 299047)!;
    expect(out).toBe(EXPECTED_299047);
    expect(hasValidCrc(out)).toBe(true);
    const fields = parseQris(out)!;
    expect(fields.find((f) => f.tag === "01")?.value).toBe("12");
    expect(fields.find((f) => f.tag === "54")?.value).toBe("299047");
    expect(fields.map((f) => f.tag)).not.toContain("55");
    expect(fields.map((f) => f.tag)).not.toContain("56");
    const tags = fields.map((f) => f.tag);
    expect(tags.indexOf("54")).toBe(tags.indexOf("58") - 1);
  });
  it("never changes the merchant fields", () => {
    const before = parseQris(STATIC)!;
    const after = parseQris(withAmount(STATIC, 1000)!)!;
    for (const tag of ["26", "51", "52", "53", "58", "59", "60", "61", "62"]) {
      expect(after.find((f) => f.tag === tag)).toEqual(before.find((f) => f.tag === tag));
    }
  });
  it("ignores spaces or a newline around the stored string", () => {
    expect(withAmount(`  ${STATIC}\n`, 299047)).toBe(EXPECTED_299047);
  });
  it("replaces an amount that was already there", () => {
    const withOld = resign(STATIC.replace("5802ID", "540550000" + "5802ID"));
    const out = withAmount(withOld, 299047)!;
    expect(parseQris(out)!.filter((f) => f.tag === "54")).toEqual([{ tag: "54", value: "299047" }]);
  });
  it("refuses a bad checksum", () => {
    expect(withAmount(STATIC.replace(/307B$/, "0000"), 299047)).toBeNull();
  });
  it("refuses a code that is already dynamic", () => {
    expect(withAmount(resign(STATIC.replace("010211", "010212")), 299047)).toBeNull();
  });
  it("refuses a non-rupiah or non-Indonesian code", () => {
    expect(withAmount(resign(STATIC.replace("5303360", "5303458")), 299047)).toBeNull();
    expect(withAmount(resign(STATIC.replace("5802ID", "5802MY")), 299047)).toBeNull();
  });
  it("refuses a code with no merchant account field", () => {
    const noMerchant = "000201010211520482995303360" + "5802ID5904TEST6007JAKARTA6304";
    expect(withAmount(noMerchant + crc16(noMerchant), 1000)).toBeNull();
  });
  it("refuses a repeated top-level tag, wrong first field or junk", () => {
    expect(withAmount(resign(STATIC.replace("5802ID", "5802ID5802ID")), 1000)).toBeNull();
    expect(withAmount(resign(STATIC.replace("000201", "000202")), 1000)).toBeNull();
    expect(withAmount("", 1000)).toBeNull();
    expect(withAmount("hello", 1000)).toBeNull();
  });
  it("refuses a bad amount", () => {
    expect(withAmount(STATIC, 0)).toBeNull();
    expect(withAmount(STATIC, 299047.5)).toBeNull();
    expect(withAmount(STATIC, MAX_QRIS_AMOUNT_IDR + 1)).toBeNull();
  });
});

describe("amountInCodeSource", () => {
  const on = { enabled: "true", payload: STATIC, version: "abc123def456" };
  it("is off unless the switch is exactly true", () => {
    expect(amountInCodeSource("abc123def456", { ...on, enabled: undefined })).toBeNull();
    expect(amountInCodeSource("abc123def456", { ...on, enabled: "1" })).toBeNull();
    expect(amountInCodeSource("abc123def456", on)).toBe(STATIC);
  });
  it("is off when the uploaded image changed since the string was saved", () => {
    expect(amountInCodeSource("newimage0000", on)).toBeNull();
    expect(amountInCodeSource(null, on)).toBeNull();
  });
  it("is off when the string or version is missing", () => {
    expect(amountInCodeSource("abc123def456", { ...on, payload: " " })).toBeNull();
    expect(amountInCodeSource("abc123def456", { ...on, version: "" })).toBeNull();
  });
  it("is off by default (no env set in tests)", () => {
    expect(amountInCodeSource("abc123def456")).toBeNull();
  });
});
