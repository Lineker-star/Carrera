import { describe, expect, it } from "vitest";
import {
  supportReplySchema,
  supportRequestSchema,
} from "@/features/support/schemas";
import { orgLogoUrl } from "@/lib/org-logo";

const ok = {
  name: "Awa N.",
  email: "awa@example.com",
  topic: "account",
  message: "I cannot sign in any more.",
  locale: "fr",
};

describe("support request", () => {
  it("accepts a complete request", () => {
    expect(supportRequestSchema.safeParse(ok).success).toBe(true);
  });
  it.each([
    [{ email: "nope" }],
    [{ topic: "spam" }],
    [{ message: "short" }],
    [{ name: " " }],
    [{ message: "x".repeat(3001) }],
  ])("rejects %o", (bad) => {
    expect(supportRequestSchema.safeParse({ ...ok, ...bad }).success).toBe(
      false,
    );
  });
  it("lets staff close a request with an empty reply", () => {
    expect(
      supportReplySchema.safeParse({ id: crypto.randomUUID(), reply: " " }).data
        ?.reply,
    ).toBe("");
  });
});

describe("organisation logo", () => {
  it("has no URL without a file", () => {
    expect(orgLogoUrl(null)).toBeNull();
  });
});
