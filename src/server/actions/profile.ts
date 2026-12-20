"use server";

import { getLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { profileSchema } from "@/features/auth/schemas";
import { redirect } from "@/i18n/navigation";
import { fail, ok, type ActionResult } from "@/lib/result";
import { getCurrentUser } from "../auth/guards";
import { createClient } from "../supabase/server";

export async function updateProfile(
  input: unknown,
): Promise<ActionResult<{ locale: "fr" | "en" }>> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Invalid profile");
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized", "Sign in required");

  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.full_name || null,
      headline: v.headline || null,
      bio: v.bio || null,
      region: v.region || null,
      city: v.city || null,
      locale: v.locale,
    })
    .eq("id", user.id);
  if (error) return fail("unknown", error.message);
  revalidatePath("/", "layout");
  return ok({ locale: v.locale });
}

export async function requestAccountDeletion(): Promise<ActionResult<null>> {
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized", "Sign in required");
  const supabase = await createClient();
  const { error } = await supabase.rpc("request_account_deletion");
  if (error) return fail("unknown", error.message);
  await supabase.auth.signOut();
  const locale = await getLocale();
  redirect({ href: "/", locale });
  return ok(null);
}

export async function restoreAccount(): Promise<ActionResult<null>> {
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized", "Sign in required");
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_account");
  if (error) return fail("unknown", error.message);
  revalidatePath("/", "layout");
  return ok(null);
}
