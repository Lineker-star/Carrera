import { describe, expect, it } from "vitest";
import { maskPhone, normalizePhone } from "@/lib/phone";

describe("phone", () => {
  it("normalises Cameroon numbers to E.164", () => {
    expect(normalizePhone("699 00 00 01")).toBe("+237699000001");
    expect(normalizePhone("+237 699000001")).toBe("+237699000001");
    expect(normalizePhone("00237699000001")).toBe("+237699000001");
  });
  it("accepts other countries when a prefix is given", () => {
    expect(normalizePhone("+33 6 12 34 56 78")).toBe("+33612345678");
  });
  it("rejects invalid numbers", () => {
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });
  it("masks the middle digits", () => {
    expect(maskPhone("+237699000001")).toMatch(/^\+237 •+ 01$/);
  });
});
