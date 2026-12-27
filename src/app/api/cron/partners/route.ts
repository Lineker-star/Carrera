import { timingSafeEqual } from "node:crypto";
import { syncAcadexxa } from "@/server/partners/acadexxa";
import { syncOneVillage } from "@/server/partners/onevillage";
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

/** Refreshes the ACADEXXA course catalogue and the One Village provider listings. Scheduled daily. */
export async function GET(req: Request) {
  if (!authorized(req))
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  const [acadexxa, onevillage] = await Promise.allSettled([
    syncAcadexxa(),
    syncOneVillage(),
  ]);
  const out = (r: PromiseSettledResult<unknown>) =>
    r.status === "fulfilled"
      ? r.value
      : { error: r.reason instanceof Error ? r.reason.message : "error" };
  const failed =
    acadexxa.status === "rejected" && onevillage.status === "rejected";
  return Response.json(
    { acadexxa: out(acadexxa), onevillage: out(onevillage) },
    { status: failed ? 500 : 200 },
  );
}
