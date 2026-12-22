import "server-only";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "../env";

/** Constant-time check of the secret staff-access link token. False when the token is not configured. */
export function validStaffToken(candidate: string): boolean {
  const secret = serverEnv().ADMIN_ACCESS_TOKEN;
  if (!secret || candidate.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(secret));
}
