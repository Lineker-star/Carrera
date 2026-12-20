import { handleWebhook } from "@/server/payments/service";

export const runtime = "nodejs";
export const maxDuration = 30;

async function run(
  req: Request,
  ctx: { params: Promise<{ provider: string }> },
) {
  const { provider } = await ctx.params;
  try {
    const { status, body } = await handleWebhook(provider, req);
    return Response.json(body, { status });
  } catch (e) {
    console.error(
      "payment_webhook_failed",
      provider,
      e instanceof Error ? e.message : e,
    );
    // 500 makes the provider retry; the event row makes the retry idempotent.
    return Response.json({ error: "processing_failed" }, { status: 500 });
  }
}

export const POST = run;
/** CamPay notifies with GET requests. */
export const GET = run;
