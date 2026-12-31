import { describe, expect, it } from "vitest";
import { toLocalInput } from "@/features/network/local-input";
import { fitWithin } from "@/lib/post-media";

describe("fitWithin", () => {
  it("shrinks the longest edge and keeps the proportions", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });
  it("never enlarges and never reaches zero", () => {
    expect(fitWithin(300, 200, 1600)).toEqual({ width: 300, height: 200 });
    expect(fitWithin(8000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe("toLocalInput", () => {
  it("round-trips through the form field without moving the event", () => {
    const iso = "2027-01-05T17:30:00.000Z";
    expect(toLocalInput(iso)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(new Date(toLocalInput(iso)).toISOString()).toBe(iso);
  });
});
