import { describe, expect, it } from "vitest";
import {
  recommendSchema,
  respondRecommendationSchema,
} from "@/features/passport/schemas";

const id = "a3000000-0000-4000-8000-00000000000a";

describe("recommendation schemas", () => {
  it("accepts a valid recommendation and trims the body", () => {
    const r = recommendSchema.safeParse({
      userId: id,
      relationship: "mentor",
      body: "  She mentored me through my first year and always gave honest feedback.  ",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.body.startsWith("She")).toBe(true);
  });
  it("rejects short bodies, unknown relationships and bad ids", () => {
    expect(
      recommendSchema.safeParse({
        userId: id,
        relationship: "mentor",
        body: "too short",
      }).success,
    ).toBe(false);
    expect(
      recommendSchema.safeParse({
        userId: id,
        relationship: "friend",
        body: "x".repeat(40),
      }).success,
    ).toBe(false);
    expect(
      recommendSchema.safeParse({
        userId: "nope",
        relationship: "client",
        body: "x".repeat(40),
      }).success,
    ).toBe(false);
  });
  it("caps the body at 1200 characters", () => {
    expect(
      recommendSchema.safeParse({
        userId: id,
        relationship: "other",
        body: "x".repeat(1201),
      }).success,
    ).toBe(false);
  });
  it("respond needs a uuid and a boolean", () => {
    expect(
      respondRecommendationSchema.safeParse({ id, visible: true }).success,
    ).toBe(true);
    expect(
      respondRecommendationSchema.safeParse({ id, visible: "yes" }).success,
    ).toBe(false);
  });
});
