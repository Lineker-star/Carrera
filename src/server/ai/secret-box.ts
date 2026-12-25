import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import { serverEnv } from "../env";

/**
 * Encrypts provider API keys before they are stored (AES-256-GCM). The key is derived from a server secret that
 * never reaches the database, so a database leak alone does not expose the keys.
 * Rotating that secret makes stored keys unreadable; the admin then re-enters them.
 */
function key(): Buffer {
  const env = serverEnv();
  const secret =
    env.AI_SETTINGS_SECRET ??
    env.CREDENTIAL_SIGNING_KEY ??
    env.ADMIN_ACCESS_TOKEN;
  if (!secret) throw new Error("no_settings_secret");
  return Buffer.from(
    hkdfSync("sha256", secret, "carreraa-ai-settings", "provider-keys-v1", 32),
  );
}

export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [
    "v1",
    iv.toString("base64"),
    c.getAuthTag().toString("base64"),
    enc.toString("base64"),
  ].join(".");
}

export function openSecret(sealed: string): string | null {
  try {
    const [v, iv, tag, data] = sealed.split(".");
    if (v !== "v1" || !iv || !tag || !data) return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([
      d.update(Buffer.from(data, "base64")),
      d.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
