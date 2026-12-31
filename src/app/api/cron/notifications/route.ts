import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/server/admin/client";
import { sweepUnusedFiles } from "@/server/admin/unused-files";
import { serverEnv } from "@/server/env";
import { deliverNotifications } from "@/server/notifications/deliver";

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

/** Delivery worker: emails and web pushes for new notifications. Scheduled every 5 minutes. */
export async function GET(req: Request) {
  if (!authorized(req))
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  try {
    // announce newly published courses first so their notifications go out in the same run
    await createAdminClient()
      .rpc("notify_new_courses")
      .then(
        () => undefined,
        () => undefined,
      );
    const delivered = await deliverNotifications(50);
    return Response.json({
      ...delivered,
      filesRemoved: await sweepUnusedFiles(),
    });
  } catch (e) {
    return Response.json(
      {
        error: {
          code: "delivery_failed",
          message: e instanceof Error ? e.message : "error",
        },
      },
      { status: 500 },
    );
  }
}
