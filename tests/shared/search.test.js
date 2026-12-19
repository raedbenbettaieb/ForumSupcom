import { expect, it } from "vitest";
import { matches, normalise, phoneDigits } from "../../shared/search.js";

const r = { reference: "RDX-7K2M9QXA", fullName: "Mohamed Élyes Trabelsi", email: "elyes@example.com", phone: "+216 22 345 678", organisation: "SUP'COM" };

it("normalises accents and case", () => {
  expect(normalise("Élyes")).toBe("elyes");
});
it("matches partial words in any order", () => {
  expect(matches(r, "trab moh")).toBe(true);
  expect(matches(r, "elyes")).toBe(true);
});
it("matches phone digits in any format", () => {
  expect(phoneDigits("+216 22-345-678")).toBe("21622345678");
  expect(matches(r, "22345678")).toBe(true);
  expect(matches(r, "22 345 678")).toBe(true);
});
it("matches the reference with or without the dash", () => {
  expect(matches(r, "rdx7k2m")).toBe(true);
  expect(matches(r, "RDX-7K2M9QXA")).toBe(true);
});
it("does not match unrelated text", () => {
  expect(matches(r, "ayari")).toBe(false);
});
it("an empty query matches everyone", () => {
  expect(matches(r, "  ")).toBe(true);
});
