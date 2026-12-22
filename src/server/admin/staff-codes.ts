import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { serverEnv } from "../env";
import { createAdminClient } from "./client";

const TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

function hash(email: string, code: string): string {
  const pepper = serverEnv().ADMIN_ACCESS_TOKEN ?? "";
  return createHash("sha256")
    .update(`${email}|${code}|${pepper}`)
    .digest("hex");
}

/** Creates a fresh 6-digit code for the email, replacing any earlier one. Returns the plain code once. */
export async function issueStaffCode(email: string): Promise<string> {
  const admin = createAdminClient();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await admin.from("staff_login_codes").delete().eq("email", email);
  const { error } = await admin.from("staff_login_codes").insert({
    email,
    code_hash: hash(email, code),
    expires_at: new Date(Date.now() + TTL_MS).toISOString(),
  });
  if (error) throw new Error("staff_code_store_failed");
  return code;
}

/** True once for a correct, unexpired, unused code; wrong guesses are counted and lock the code after 5. */
export async function consumeStaffCode(
  email: string,
  code: string,
): Promise<boolean> {
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("staff_login_codes")
    .select("id, code_hash, attempts, expires_at, used_at")
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!row || row.used_at || row.attempts >= MAX_ATTEMPTS) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) return false;
  const want = Buffer.from(row.code_hash);
  const got = Buffer.from(hash(email, code));
  if (want.length !== got.length || !timingSafeEqual(want, got)) {
    await admin
      .from("staff_login_codes")
      .update({ attempts: row.attempts + 1 })
      .eq("id", row.id);
    return false;
  }
  const { data: used } = await admin
    .from("staff_login_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("used_at", null)
    .select("id");
  return (used ?? []).length === 1;
}

/** Single-use token hash that the cookie client exchanges for a session (no email is sent). */
export async function mintSessionTokenHash(
  email: string,
): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error) return null;
  return data.properties?.hashed_token ?? null;
}
