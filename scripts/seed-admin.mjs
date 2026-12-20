// Grants the platform `admin` role to ADMIN_EMAIL (creating the auth user if needed).
// Usage:  pnpm seed:admin        (reads .env.local via --env-file)
// Idempotent. Uses the service-role key: run from a trusted machine only.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

if (!url || !key || !email) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_EMAIL.",
  );
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false } });

async function findUserByEmail(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await findUserByEmail(email);
if (!user) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });
  if (error) throw error;
  user = data.user;
  console.log(`Created auth user ${user.id}`);
}

const { error } = await admin
  .from("platform_roles")
  .upsert({ user_id: user.id, role: "admin" }, { onConflict: "user_id,role" });
if (error) throw error;
console.log(`Admin role granted to ${email} (${user.id}).`);
