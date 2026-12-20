import "server-only";
import { createClient } from "../supabase/server";

export async function getMyProfile(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, headline, region, city, locale, phone, deleted_at")
    .eq("id", userId)
    .single();
  if (error) throw new Error(`profile query failed: ${error.message}`);
  return data;
}
