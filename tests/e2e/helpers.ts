import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export const OTP = "123456";

let cached: SupabaseClient | null = null;
/** Service-role client: tests only, never shipped to the app. */
export function admin(): SupabaseClient {
  if (!cached) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase env vars missing for e2e");
    // The Supabase project is production: data-creating specs must never run against it by accident.
    if (process.env.E2E_ALLOW_REMOTE_DB !== "1")
      throw new Error(
        "Refusing to run data-creating e2e against a hosted database. Point .env.local at a separate staging project and set E2E_ALLOW_REMOTE_DB=1.",
      );
    cached = createClient(url, key, { auth: { persistSession: false } });
  }
  return cached;
}

/** Test OTP numbers (supabase/config.toml [auth.sms.test_otp]); one set per Playwright project. */
const SETS = {
  mobile: {
    owner: "699000011",
    invitee: "699000012",
    reviewer: "699000013",
    fresh: "699000014",
    pOwner: "699000015",
    pViewer: "699000016",
    aInstructor: "699000017",
    aLearner: "699000018",
    aAdmin: "699000019",
    jEmployer: "699000031",
    jSeeker: "699000032",
    aiUser: "699000033",
    aiAdmin: "699000034",
    payBuyer: "699000035",
    payInstructor: "699000036",
    payFinance: "699000037",
    notifUser: "699000038",
    msgA: "699000039",
    msgB: "699000051",
    admAdmin: "699000053",
    admTarget: "699000055",
    netA: "699000057",
    netB: "699000058",
    gigW: "699000061",
    gigC: "699000062",
    hubF: "699000065",
    hubI: "699000066",
    hubM: "699000067",
  },
  desktop: {
    owner: "699000021",
    invitee: "699000022",
    reviewer: "699000023",
    fresh: "699000024",
    pOwner: "699000025",
    pViewer: "699000026",
    aInstructor: "699000027",
    aLearner: "699000028",
    aAdmin: "699000029",
    jEmployer: "699000041",
    jSeeker: "699000042",
    aiUser: "699000043",
    aiAdmin: "699000044",
    payBuyer: "699000045",
    payInstructor: "699000046",
    payFinance: "699000047",
    notifUser: "699000048",
    msgA: "699000049",
    msgB: "699000052",
    admAdmin: "699000054",
    admTarget: "699000056",
    netA: "699000059",
    netB: "699000060",
    gigW: "699000063",
    gigC: "699000064",
    hubF: "699000068",
    hubI: "699000069",
    hubM: "699000070",
  },
} as const;
export function phones(info: TestInfo) {
  return SETS[info.project.name as keyof typeof SETS] ?? SETS.desktop;
}

async function findByPhone(national: string) {
  const full = `237${national}`;
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin().auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    const hit = data.users.find((u) => u.phone === full);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

export async function deleteUser(national: string) {
  const u = await findByPhone(national);
  if (u) await admin().auth.admin.deleteUser(u.id);
}

/** Creates (or reuses) a user; optionally marks onboarding complete and grants the admin role. */
export async function ensureUser(
  national: string,
  opts: { onboarded?: boolean; role?: "admin" | "finance" } = {},
) {
  let u = await findByPhone(national);
  if (!u) {
    const { data, error } = await admin().auth.admin.createUser({
      phone: `237${national}`,
      phone_confirm: true,
    });
    if (error) throw error;
    u = data.user;
  }
  if (opts.onboarded) {
    const { error } = await admin()
      .from("profiles")
      .update({ onboarding_step: 6, full_name: `E2E ${national}` })
      .eq("id", u.id);
    if (error) throw error;
  }
  if (opts.role) {
    await admin()
      .from("platform_roles")
      .upsert(
        { user_id: u.id, role: opts.role },
        { onConflict: "user_id,role" },
      );
  }
  return u;
}

export async function deleteOrgsOwnedBy(national: string) {
  const u = await findByPhone(national);
  if (!u) return;
  const { data } = await admin()
    .from("organization_members")
    .select("org_id")
    .eq("user_id", u.id)
    .eq("role", "owner");
  for (const m of data ?? [])
    await admin().from("organizations").delete().eq("id", m.org_id);
}

/** Phone OTP sign-in through the UI. Lands wherever the app sends the user. */
export async function signIn(page: Page, national: string, next?: string) {
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  await page.goto(`/en/sign-in${q}`);
  await page.getByRole("tab", { name: "Phone" }).click();
  await page.getByLabel("Phone number").fill(national);
  const send = page.getByRole("button", { name: "Send me a code" });
  await expect(send).toBeEnabled({ timeout: 30_000 });
  await send.click();
  await expect(page).toHaveURL(/\/en\/verify/);
  await page.getByLabel("6-digit code").fill(OTP);
  await page.getByRole("button", { name: "Verify and continue" }).click();
}

export async function signOut(page: Page) {
  await page.goto("/en/settings");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en$/);
}

export async function userIdOf(national: string): Promise<string> {
  const u = await findByPhone(national);
  if (!u) throw new Error(`no test user ${national}`);
  return u.id;
}
