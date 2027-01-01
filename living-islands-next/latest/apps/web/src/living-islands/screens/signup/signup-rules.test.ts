import { describe, expect, it } from "vitest";

import {
  CONSENTS, ageBand, ageFrom, buildConsentRecord, changedKeys, defaultChoices, inviteState, isEmail, isSixDigits, isWhatsApp,
  makeSignInCode, maskEmail, missingRequired, needsParentConsent, normalizeCode, requiredConsents, setChoice, tooYoung, type Invite,
} from "./signup-rules";

const TODAY = new Date(2026, 10, 3); // 3 Nov 2026
const INVITES: Invite[] = [
  { code: "NS-7K2P-QX4M", email: "ibu.rahma@example.com", until: "2026-12-31", status: "active" },
  { code: "NS-4Q9X-LM2T", email: "budi@gmail.com", until: "2026-10-01", status: "active" },
  { code: "NS-8HD3-PW7N", email: "sari@gmail.com", until: "2026-12-31", status: "revoked" },
  { code: "NS-2RT6-BV9K", email: "ana@gmail.com", until: "2026-12-31", status: "expired" },
];

describe("invite state", () => {
  it("normalizes typed codes", () => {
    expect(normalizeCode(" ns7k2p qx4m ")).toBe("NS-7K2P-QX4M");
    expect(normalizeCode("ns-7k2p-qx4m")).toBe("NS-7K2P-QX4M");
    expect(normalizeCode("")).toBe("");
  });
  it("accepts the right code for the right account, any case", () => {
    expect(inviteState("ns-7k2p-qx4m", "Ibu.Rahma@gmail.com", INVITES, TODAY)).toBe("ok");
  });
  it("says wrong account when the code was sent to someone else", () => {
    expect(inviteState("NS-7K2P-QX4M", "rahma.kantor@gmail.com", INVITES, TODAY)).toBe("wrong-account");
  });
  it("handles unknown, empty, expired by date, expired by status and revoked", () => {
    expect(inviteState("NS-0000-0000", "x@y.com", INVITES, TODAY)).toBe("not-invited");
    expect(inviteState("  ", "x@y.com", INVITES, TODAY)).toBe("empty");
    expect(inviteState("NS-4Q9X-LM2T", "budi@gmail.com", INVITES, TODAY)).toBe("expired");
    expect(inviteState("NS-2RT6-BV9K", "ana@gmail.com", INVITES, TODAY)).toBe("expired");
    expect(inviteState("NS-8HD3-PW7N", "sari@gmail.com", INVITES, TODAY)).toBe("revoked");
  });
  it("still works on its last day", () => {
    expect(inviteState("NS-7K2P-QX4M", "ibu.rahma@example.com", INVITES, new Date(2026, 11, 31, 23, 0))).toBe("ok");
    expect(inviteState("NS-7K2P-QX4M", "ibu.rahma@example.com", INVITES, new Date(2027, 0, 1))).toBe("expired");
  });
  it("masks emails", () => {
    expect(maskEmail("ibu.rahma@example.com")).toBe("i***a@gmail.com");
    expect(maskEmail("ab@x.id")).toBe("a***@x.id");
  });
});

describe("simple checks", () => {
  it("email, 6 digits, WhatsApp", () => {
    expect(isEmail("ibu.rahma@example.com")).toBe(true);
    expect(isEmail("ibu.rahma@gmail")).toBe(false);
    expect(isSixDigits("048213")).toBe(true);
    expect(isSixDigits("48213")).toBe(false);
    expect(isWhatsApp("")).toBe(true);
    expect(isWhatsApp("0812-3456-7890")).toBe(true);
    expect(isWhatsApp("+62 812 3456 7890")).toBe(true);
    expect(isWhatsApp("12345")).toBe(false);
  });
});

describe("age band", () => {
  it("counts the birthday from the first of the birth month", () => {
    expect(ageFrom(11, 2014, TODAY)).toBe(12);
    expect(ageFrom(12, 2014, TODAY)).toBe(11);
  });
  it("under 13, 13 to 17, 18 plus, future", () => {
    expect(ageBand(5, 2014, TODAY)).toBe("under13");
    expect(ageBand(11, 2013, TODAY)).toBe("13to17");
    expect(ageBand(12, 2013, TODAY)).toBe("under13");
    expect(ageBand(11, 2008, TODAY)).toBe("18plus");
    expect(ageBand(12, 2008, TODAY)).toBe("13to17");
    expect(ageBand(12, 2026, TODAY)).toBe("future");
    expect(ageBand(1, 2027, TODAY)).toBe("future");
  });
  it("under 12 is too young, the same rule as the pay form", () => {
    expect(tooYoung(11, 2014, TODAY)).toBe(false);
    expect(tooYoung(12, 2014, TODAY)).toBe(true);
    expect(tooYoung(3, 2021, TODAY)).toBe(true);
  });
  it("under 13 and 13 to 17 take the same parent-consent path", () => {
    expect(needsParentConsent("under13")).toBe(true);
    expect(needsParentConsent("13to17")).toBe(true);
    expect(needsParentConsent("18plus")).toBe(false);
  });
});

describe("consent", () => {
  it("only learning data is required; marketing and the other options start off", () => {
    expect(requiredConsents()).toEqual(["learning"]);
    const d = defaultChoices();
    expect(d).toEqual({ learning: true, aiTutor: false, recordings: false, monthlyReport: false, marketing: false });
    expect(CONSENTS.map((c) => c.key)).toEqual(["learning", "aiTutor", "recordings", "monthlyReport", "marketing"]);
  });
  it("a required toggle can't be turned off; optional ones can", () => {
    const d = defaultChoices();
    expect(setChoice(d, "learning", false)).toBe(d);
    expect(setChoice(d, "aiTutor", true).aiTutor).toBe(true);
    expect(missingRequired({ ...d, learning: false })).toEqual(["learning"]);
    expect(changedKeys(d, setChoice(d, "monthlyReport", true))).toEqual(["monthlyReport"]);
  });
  it("builds a record with who, when and which toggles", () => {
    const at = new Date(Date.UTC(2026, 10, 3, 2, 15));
    const r = buildConsentRecord({ by: { name: " Rahma Sari ", email: "Ibu.Rahma@gmail.com", verifiedWith: "google" }, child: "Dimas", choices: { ...defaultChoices(), aiTutor: true }, at, lang: "id", source: "signup", seq: 7 });
    expect(r).toEqual({
      id: "cr-20261103-007", by: { name: "Rahma Sari", email: "ibu.rahma@example.com", verifiedWith: "google" }, child: "Dimas",
      at: "2026-11-03T02:15:00.000Z", choices: { learning: true, aiTutor: true, recordings: false, monthlyReport: false, marketing: false },
      noticeVersion: "2026-11-v1", lang: "id", source: "signup",
    });
  });
  it("refuses a record without the required consent or the parent's details", () => {
    const by = { name: "Rahma", email: "ibu.rahma@example.com", verifiedWith: "google" as const };
    expect(() => buildConsentRecord({ by, choices: { ...defaultChoices(), learning: false }, at: TODAY, lang: "en", source: "signup" })).toThrow(/learning/);
    expect(() => buildConsentRecord({ by: { ...by, name: " " }, choices: defaultChoices(), at: TODAY, lang: "en", source: "signup" })).toThrow();
  });
});

describe("child sign-in code", () => {
  it("is the first name and 4 digits, the same for the same seed", () => {
    const c = makeSignInCode("Dimas", 1);
    expect(c).toMatch(/^DIMAS-\d{4}$/);
    expect(makeSignInCode("Dimas", 1)).toBe(c);
    expect(makeSignInCode("Dimas", 2)).not.toBe(c);
    expect(makeSignInCode("Nur Aini", 3)).toMatch(/^NURAINI-\d{4}$/);
    expect(makeSignInCode("", 3)).toMatch(/^STUDENT-\d{4}$/);
  });
});
