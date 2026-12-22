// Sets (or resets) the password of the ADMIN_EMAIL account so it can use the secret staff sign-in link.
// The password is read from ADMIN_NEW_PASSWORD (never stored, never committed). Run from a trusted machine:
//   $env:ADMIN_NEW_PASSWORD = "..."; node --env-file=.env.production.local scripts/set-admin-password.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_NEW_PASSWORD;
if (!url || !key || !email || !password || password.length < 12) {
  console.error(
    "Need NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL and ADMIN_NEW_PASSWORD (12+ chars).",
  );
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });
let user = null;
for (let page = 1; page < 50 && !user; page++) {
  const { data, error } = await admin.auth.admin.listUsers({
    page,
    perPage: 200,
  });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
  if (data.users.length < 200) break;
}
if (!user)
  throw new Error("Admin user not found: run scripts/seed-admin.mjs first.");
const { data: roles } = await admin
  .from("platform_roles")
  .select("role")
  .eq("user_id", user.id);
if (!(roles ?? []).some((r) => r.role === "admin"))
  throw new Error("This user has no admin role.");
const { error } = await admin.auth.admin.updateUserById(user.id, {
  password,
  email_confirm: true,
});
if (error) throw error;
console.log(`Password set for ${email}.`);
