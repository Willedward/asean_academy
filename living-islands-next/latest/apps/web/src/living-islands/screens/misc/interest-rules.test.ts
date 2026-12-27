import { describe, expect, it } from "vitest";

import { firstName, maskWa, toWa, waOk } from "./interest-page";

/* Audit F-068 (2 Dec 2026): the waitlist form's validators. Cases from F-030 (how Indonesian parents type numbers). */
describe("toWa: what a parent types becomes +country digits", () => {
  it.each([
    ["0812 3456 7890", "+6281234567890"],
    ["+62 812 3456 7890", "+6281234567890"],
    ["62 812-3456-7890", "+6281234567890"],
    ["(0812) 3456.7890", "+6281234567890"],
    ["+62 0812 3456 7890", "+6281234567890"],
    ["0062 812 3456 7890", "+6281234567890"],
    ["812 3456 7890", "+6281234567890"],
    ["+65 9123 4567", "+6591234567"],
  ])("%s -> %s", (typed, wa) => expect(toWa(typed)).toBe(wa));
});

describe("waOk", () => {
  it.each(["0812 3456 7890", "+62 812 3456 7890", "+62 0812 3456 7890", "0062 812 3456 7890", "812 3456 7890", "0812-345-678", "+65 9123 4567"])(
    "accepts %s", (v) => expect(waOk(v)).toBe(true));
  it.each(["", "12345", "0212 3456 789", "+62 212 3456 7890", "0812 3456 7890 1234", "abc", "+1 23"])(
    "rejects %s", (v) => expect(waOk(v)).toBe(false));
});

describe("firstName: the greeting name", () => {
  it.each([
    ["Ibu Rahma", "Rahma"],
    ["  rahma   putri ", "rahma"],
    ["Bapak Budi Santoso", "Budi"],
    ["Pak. Budi", "Budi"],
    ["Mrs Tan", "Tan"],
    ["Ibu", ""],
    ["", ""],
  ])("%j -> %j", (full, first) => expect(firstName(full)).toBe(first));
});

describe("maskWa: the number on the thanks screen", () => {
  it.each([
    ["0812 3456 7890", "+62 812 •••• 890"],
    ["+65 9123 4567", "+65 •••• 567"],
    ["+60 12 345 6789", "+60 •••• 789"],
    ["+1 415 555 0123", "+1 •••• 123"],
    ["+852 9123 4567", "+852 •••• 567"],
  ])("%j -> %j", (v, shown) => expect(maskWa(v).shown).toBe(shown));
});
