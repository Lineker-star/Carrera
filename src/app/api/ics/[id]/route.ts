import { z } from "zod";
import { buildIcs } from "@/features/jobs/schemas";
import { getCurrentUser } from "@/server/auth/guards";
import { createClient } from "@/server/supabase/server";

export const dynamic = "force-dynamic";

/** Interview invite (.ics). RLS limits `interviews` to the applicant and the job's recruiters. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success)
    return new Response("Not found", { status: 404 });
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const supabase = await createClient();
  const { data: iv } = await supabase
    .from("interviews")
    .select(
      "id, application_id, scheduled_at, duration_min, mode, location_or_link, status",
    )
    .eq("id", id)
    .maybeSingle();
  if (!iv || iv.status !== "scheduled")
    return new Response("Not found", { status: 404 });
  const { data: app } = await supabase
    .from("applications")
    .select("job_id")
    .eq("id", iv.application_id)
    .maybeSingle();
  const { data: job } = app
    ? await supabase.rpc("get_public_job", { p_id: app.job_id })
    : { data: null };
  const title = job as {
    job?: { title?: string };
    org?: { name?: string };
  } | null;
  const summary = `Interview — ${title?.job?.title ?? "Carreraa"}${title?.org?.name ? ` (${title.org.name})` : ""}`;
  const ics = buildIcs({
    uid: iv.id,
    start: new Date(iv.scheduled_at),
    minutes: iv.duration_min,
    title: summary,
    description: `Mode: ${iv.mode}`,
    location: iv.location_or_link,
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="interview-${iv.id.slice(0, 8)}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
