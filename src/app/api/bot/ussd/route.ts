import { timingSafeEqual } from "node:crypto";
import { ussdReply } from "@/server/bot/ussd";
import { serverEnv } from "@/server/env";

export const runtime = "nodejs";
export const maxDuration = 15;

/** USSD aggregator callback (form-encoded: sessionId, phoneNumber, text). Secret in `?secret=`. */
export async function POST(req: Request) {
  const secret = serverEnv().USSD_SECRET;
  if (!secret) return new Response("not configured", { status: 404 });
  const got = new URL(req.url).searchParams.get("secret") ?? "";
  if (
    got.length !== secret.length ||
    !timingSafeEqual(Buffer.from(got), Buffer.from(secret))
  )
    return new Response("forbidden", { status: 403 });
  const form = await req.formData().catch(() => null);
  const phone = String(form?.get("phoneNumber") ?? "");
  const text = String(form?.get("text") ?? "").slice(0, 100);
  if (!phone) return new Response("END Error", { status: 400 });
  try {
    return new Response(await ussdReply(phone, text), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new Response("END Service unavailable", {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
