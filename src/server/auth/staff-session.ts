import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { serverEnv } from "../env";

const COOKIE = "staff_2fa";
const TTL_SECONDS = 10 * 60;

function sign(payload: string): string {
  const key = serverEnv().ADMIN_ACCESS_TOKEN;
  if (!key) throw new Error("ADMIN_ACCESS_TOKEN is not configured");
  return createHmac("sha256", key)
    .update(`staff-2fa:${payload}`)
    .digest("base64url");
}

/** Remembers that the password step succeeded for this email (signed, httpOnly, 10 minutes). */
export async function markPasswordVerified(email: string): Promise<void> {
  const payload = Buffer.from(
    JSON.stringify({
      e: email,
      x: Math.floor(Date.now() / 1000) + TTL_SECONDS,
    }),
  ).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

/** Email whose password step is still valid, or null. */
export async function passwordVerifiedEmail(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const want = sign(payload);
  if (
    sig.length !== want.length ||
    !timingSafeEqual(Buffer.from(sig), Buffer.from(want))
  )
    return null;
  try {
    const { e, x } = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as {
      e?: string;
      x?: number;
    };
    if (typeof e !== "string" || typeof x !== "number" || x < Date.now() / 1000)
      return null;
    return e;
  } catch {
    return null;
  }
}

export async function clearPasswordVerified(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
