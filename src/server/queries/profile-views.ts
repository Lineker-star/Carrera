import "server-only";
import { createClient } from "../supabase/server";

export type ProfileViews = {
  days: number;
  total: number;
  viewers: {
    id: string;
    name: string | null;
    handle: string | null;
    headline: string | null;
    last_viewed: string;
  }[];
};

/** Logs a signed-in visit to a public profile (once per viewer per day, enforced in the database). */
export async function recordProfileView(profileId: string): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.rpc("record_profile_view", { p_profile: profileId });
  } catch {
    /* a failed counter must never break the profile page */
  }
}

export async function getMyProfileViews(days = 30): Promise<ProfileViews> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_profile_views", { p_days: days });
  const d = data as unknown as ProfileViews | null;
  return d ?? { days, total: 0, viewers: [] };
}
