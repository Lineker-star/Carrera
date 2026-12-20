import "server-only";
import { sendNotification } from "web-push";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "../env";

export function pushConfigured(): boolean {
  const env = serverEnv();
  return Boolean(
    publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
    env.VAPID_PRIVATE_KEY &&
    env.VAPID_SUBJECT,
  );
}

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushOutcome = "sent" | "gone" | "retry";

/** Sends one push message. "gone" means the browser unsubscribed: the caller deletes the row. */
export async function sendPush(
  target: PushTarget,
  payload: { title: string; body: string; url: string; tag: string },
): Promise<PushOutcome> {
  const env = serverEnv();
  const pub = publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!pub || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return "retry";
  try {
    await sendNotification(
      {
        endpoint: target.endpoint,
        keys: { p256dh: target.p256dh, auth: target.auth },
      },
      JSON.stringify(payload),
      {
        vapidDetails: {
          subject: env.VAPID_SUBJECT,
          publicKey: pub,
          privateKey: env.VAPID_PRIVATE_KEY,
        },
        TTL: 60 * 60 * 24,
        timeout: 10000,
      },
    );
    return "sent";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "retry";
  }
}
