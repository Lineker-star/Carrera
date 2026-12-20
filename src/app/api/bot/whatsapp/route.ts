import { timingSafeEqual } from "node:crypto";
import { verifyWhatsappSignature } from "@/lib/whatsapp-signature";
import { replyToText } from "@/server/bot/handler";
import { serverEnv } from "@/server/env";
import { replyWhatsapp } from "@/server/notifications/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Meta webhook verification handshake. */
export async function GET(req: Request) {
  const token = serverEnv().WHATSAPP_VERIFY_TOKEN;
  const q = new URL(req.url).searchParams;
  const got = q.get("hub.verify_token") ?? "";
  if (
    token &&
    q.get("hub.mode") === "subscribe" &&
    got.length === token.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(token))
  )
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  return new Response("forbidden", { status: 403 });
}

type Payload = {
  entry?: {
    changes?: {
      value?: {
        messages?: { from?: string; type?: string; text?: { body?: string } }[];
      };
    }[];
  }[];
};

export async function POST(req: Request) {
  const secret = serverEnv().WHATSAPP_APP_SECRET;
  if (!secret) return new Response("not configured", { status: 404 });
  const raw = await req.text();
  if (
    !verifyWhatsappSignature(
      raw,
      req.headers.get("x-hub-signature-256"),
      secret,
    )
  )
    return new Response("bad signature", { status: 401 });
  let payload: Payload;
  try {
    payload = JSON.parse(raw) as Payload;
  } catch {
    return new Response("bad request", { status: 400 });
  }
  const msgs = (payload.entry ?? [])
    .flatMap((e) => e.changes ?? [])
    .flatMap((c) => c.value?.messages ?? [])
    .slice(0, 10);
  for (const m of msgs) {
    if (!m.from) continue;
    try {
      const text = m.type === "text" ? (m.text?.body ?? "") : "";
      await replyWhatsapp(m.from, await replyToText(m.from, text));
    } catch (e) {
      console.error("whatsapp_bot_failed", e instanceof Error ? e.message : e);
    }
  }
  // always 200 once the signature is valid so Meta does not retry-storm
  return new Response("ok", { status: 200 });
}
