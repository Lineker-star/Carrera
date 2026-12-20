import "server-only";
import { createClient } from "../supabase/server";

/**
 * Records a page view event for the signed-in user (allow-listed in SQL).
 * Anonymous visitors are not tracked. Failures never affect the page.
 */
export async function trackView(
  event: "course_viewed" | "job_viewed" | "profile_shared",
  id: string,
) {
  try {
    const supabase = await createClient();
    await supabase.rpc("track_view", { p_event: event, p_props: { id } });
  } catch {
    // analytics is best effort
  }
}
