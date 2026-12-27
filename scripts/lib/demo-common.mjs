// Shared helpers for scripts/seed-demo.mjs and scripts/unseed-demo.mjs.
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const DEMO_DOMAIN = "@carrera-demo.invalid";
// Fixed namespace: every demo row id is uuidv5(NAMESPACE, "<kind>:<key>"), so ids are stable.
const NAMESPACE = "5d0c3b1e-7a44-4c52-9e1f-0c0ffee0d3a0";

export function uid(name) {
  const ns = Buffer.from(NAMESPACE.replace(/-/g, ""), "hex");
  const h = createHash("sha1").update(ns).update(String(name)).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export const CONVERSATION_KEYS = [
  "conv:direct-aminatou-didier",
  "conv:application-kamer",
];

export function requireEnvAndConsent(scriptName) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      `${scriptName}: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (use node --env-file=<file>).`,
    );
    process.exit(1);
  }
  // Demo data must never reach the live site: only the unseed script may touch production.
  if (
    scriptName === "seed-demo" &&
    url.includes("xupdmbhfxkrtlerwzsqb") &&
    process.env.ALLOW_PROD_SEED !== "1"
  ) {
    console.error(
      "seed-demo: refusing to seed the production project (demo data was removed on purpose).",
    );
    process.exit(1);
  }
  if (!process.argv.includes("--yes")) {
    let host = "(unparseable URL)";
    try {
      host = new URL(url).host;
    } catch {}
    console.error(
      `${scriptName}: this runs against ${host} with the service-role key. Re-run with --yes to confirm.`,
    );
    process.exit(1);
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function listDemoUsers(admin) {
  const out = [];
  for (let page = 1; page < 100; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    for (const u of data.users) {
      if (u.email?.toLowerCase().endsWith(DEMO_DOMAIN)) out.push(u);
    }
    if (data.users.length < 200) break;
  }
  return out;
}
