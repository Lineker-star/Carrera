import { describe, expect, it } from "vitest";
import { buildCsp, STATIC_SECURITY_HEADERS } from "@/lib/security-headers";

describe("security headers", () => {
  const csp = buildCsp({
    nonce: "abc123",
    isDev: false,
    supabaseUrl: "https://proj.supabase.co",
  });

  it("allows scripts only with the request nonce and never unsafe-inline or eval", () => {
    const script = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(script).toContain("'nonce-abc123'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("unsafe-inline");
    expect(script).not.toContain("unsafe-eval");
  });

  it("locks framing, plugins and base URI, and upgrades insecure requests", () => {
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("limits network and image sources to the app and Supabase", () => {
    expect(csp).toContain(
      "connect-src 'self' https://proj.supabase.co wss://proj.supabase.co",
    );
    expect(csp).toContain(
      "img-src 'self' data: blob: https://proj.supabase.co",
    );
  });

  it("only allows eval in development", () => {
    const dev = buildCsp({ nonce: "n", isDev: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("ships HSTS, nosniff, referrer and permissions policies on every route", () => {
    const keys = STATIC_SECURITY_HEADERS.map((h) => h.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "Strict-Transport-Security",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Permissions-Policy",
      ]),
    );
  });
});
