import { timingSafeEqual } from "node:crypto";
import { syncAcadexxa } from "@/server/partners/acadexxa";
import { serverEnv } from "@/server/env";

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

/** Refreshes the ACADEXXA partner catalogue. Scheduled daily. */
export async function GET(req: Request) {
  if (!authorized(req))
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  try {
    return Response.json(await syncAcadexxa());
  } catch (e) {
    return Response.json(
      {
        error: {
          code: "sync_failed",
          message: e instanceof Error ? e.message : "error",
        },
      },
      { status: 500 },
    );
  }
}
