import { describe, expect, it } from "vitest";
import { parsePublicEnv, parseServerEnv } from "@/lib/env";

describe("env validation", () => {
  it("accepts a valid public env and applies the site URL default", () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    });
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("rejects a missing Supabase URL", () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" }),
    ).toThrow(/Invalid public environment/);
  });

  it("rejects a malformed ADMIN_EMAIL", () => {
    expect(() => parseServerEnv({ ADMIN_EMAIL: "not-an-email" })).toThrow(
      /Invalid server environment/,
    );
  });
});
