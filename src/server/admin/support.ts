import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { serverEnv } from "../env";
import { createLooseAdminClient } from "./loose";

/** Salted one-way hash of the sender's address, used only to rate limit the form. */
async function senderKey(): Promise<string> {
  const h = await headers();
  const ip =
    (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown";
  const salt =
    serverEnv().ANALYTICS_SALT ?? serverEnv().ADMIN_ACCESS_TOKEN ?? "carreraa";
  return createHash("sha256")
    .update(`${salt}|support|${ip}`)
    .digest("hex")
    .slice(0, 40);
}

/** Stores a request from the public form. Service role, because visitors have no table access at all. */
export async function insertSupportTicket(t: {
  userId: string | null;
  name: string;
  email: string;
  topic: string;
  message: string;
  locale: "fr" | "en";
}) {
  return createLooseAdminClient().rpc("create_support_ticket", {
    p_user: t.userId,
    p_key: await senderKey(),
    p_name: t.name,
    p_email: t.email,
    p_topic: t.topic,
    p_message: t.message,
    p_locale: t.locale,
  });
}
