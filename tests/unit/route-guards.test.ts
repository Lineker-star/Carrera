import { describe, expect, it } from "vitest";
import { classifyPath, splitLocale } from "@/lib/route-guards";
import { safeNext } from "@/lib/safe-next";

describe("route guards", () => {
  it("splits the locale prefix", () => {
    expect(splitLocale("/en/settings")).toEqual({
      locale: "en",
      path: "/settings",
    });
    expect(splitLocale("/fr")).toEqual({ locale: "fr", path: "/" });
    expect(splitLocale("/settings")).toEqual({
      locale: "fr",
      path: "/settings",
    });
  });

  it("classifies paths", () => {
    expect(classifyPath("/")).toBe("public");
    expect(classifyPath("/settings")).toBe("protected");
    expect(classifyPath("/org/acme/jobs")).toBe("protected");
    expect(classifyPath("/admin/users")).toBe("protected");
    expect(classifyPath("/onboarding")).toBe("protected");
    expect(classifyPath("/invite/abc")).toBe("protected");
    expect(classifyPath("/cohort-invite/abc")).toBe("protected");
    expect(classifyPath("/studio/abc")).toBe("protected");
    expect(classifyPath("/sign-in")).toBe("auth");
    expect(classifyPath("/verify")).toBe("auth");
    // /verify/[code] is the public credential page, not the OTP page.
    expect(classifyPath("/verify/ABC123")).toBe("public");
    expect(classifyPath("/jobsearch")).toBe("public");
  });
});

describe("safeNext", () => {
  it("rejects control characters", () => {
    expect(safeNext("/\t/evil.com")).toBe("/dashboard");
    expect(safeNext("/a b")).toBe("/dashboard");
  });
  it("accepts relative paths and rejects open redirects", () => {
    expect(safeNext("/jobs?x=1")).toBe("/jobs?x=1");
    expect(safeNext("//evil.com")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("/\\evil.com")).toBe("/dashboard");
    expect(safeNext(null)).toBe("/dashboard");
  });
});
