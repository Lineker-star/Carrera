// Supabase Auth "Send SMS" hook. Verifies the Standard Webhooks signature,
// then delivers the OTP through the configured provider adapter.
import { Webhook } from "npm:standardwebhooks@1.0.0";
import { selectAdapter } from "./adapters.ts";

type HookPayload = {
  user: { id: string; phone: string };
  sms: { otp: string };
};

function jsonError(status: number, message: string) {
  return new Response(
    JSON.stringify({ error: { http_code: status, message } }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    },
  );
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return jsonError(405, "Method not allowed");

  const secret = Deno.env.get("SEND_SMS_HOOK_SECRET")?.replace("v1,whsec_", "");
  if (!secret) return jsonError(500, "Hook secret not configured");

  const payload = await req.text();
  let event: HookPayload;
  try {
    event = new Webhook(secret).verify(
      payload,
      Object.fromEntries(req.headers),
    ) as HookPayload;
  } catch {
    return jsonError(401, "Invalid signature");
  }

  try {
    const adapter = selectAdapter({
      SMS_PROVIDER: Deno.env.get("SMS_PROVIDER"),
      SMS_GATEWAY_URL: Deno.env.get("SMS_GATEWAY_URL"),
      SMS_GATEWAY_USER: Deno.env.get("SMS_GATEWAY_USER"),
      SMS_GATEWAY_TOKEN: Deno.env.get("SMS_GATEWAY_TOKEN"),
    });
    await adapter.send({
      to: event.user.phone.startsWith("+")
        ? event.user.phone
        : `+${event.user.phone}`,
      body: `Carreraa: ${event.sms.otp} is your verification code.`,
    });
    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("send-sms failed", e instanceof Error ? e.message : e);
    return jsonError(500, "Could not send SMS");
  }
});
