import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/server/env";
import { reconcilePending } from "@/server/payments/service";

export const maxDuration = 60;

function authorized(req: Request) {
  const secret = serverEnv().CRON_SECRET;
  if (!secret) return false;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return (
    got.length === want.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(want))
  );
}

/** Reconciliation: settles orders still pending after 10 minutes. Scheduled every 15 minutes. */
export async function GET(req: Request) {
  if (!authorized(req))
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  try {
    return Response.json(await reconcilePending());
  } catch (e) {
    return Response.json(
      {
        error: {
          code: "reconcile_failed",
          message: e instanceof Error ? e.message : "error",
        },
      },
      { status: 500 },
    );
  }
}
