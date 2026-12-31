import { timingSafeEqual } from "node:crypto";
import { syncAcadexxa } from "@/server/partners/acadexxa";
import { syncOneVillage } from "@/server/partners/onevillage";
import { createLooseAdminClient } from "@/server/admin/loose";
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

const FRESH_MS = 20 * 3600_000;

/** The scheduler calls this on every run; the partner sites are only read about once a day. */
async function syncedRecently() {
  const { data } = await createLooseAdminClient()
    .from("partner_courses")
    .select("synced_at")
    .eq("source", "sync")
    .order("synced_at", { ascending: false })
    .limit(1);
  const last = (data?.[0] as { synced_at: string } | undefined)?.synced_at;
  return Boolean(last && Date.now() - Date.parse(last) < FRESH_MS);
}

/** Refreshes the ACADEXXA course catalogue and the One Village provider listings. Scheduled daily. */
export async function GET(req: Request) {
  if (!authorized(req))
    return Response.json({ error: { code: "unauthorized" } }, { status: 401 });
  if (await syncedRecently()) return Response.json({ skipped: "fresh" });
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
