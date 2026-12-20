import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Database } from "@/types/database.types";
import { createClient } from "../supabase/server";

type OrgRole = Database["public"]["Enums"]["org_member_role"];

export type MyOrg = {
  id: string;
  name: string;
  slug: string;
  type: Database["public"]["Enums"]["org_type"];
  verification: Database["public"]["Enums"]["verification_status"];
  role: OrgRole;
};

export const listMyOrgs = cache(async (userId: string): Promise<MyOrg[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("role, organizations(id, name, slug, type, verification)")
    .eq("user_id", userId)
    .not("accepted_at", "is", null);
  if (error) throw new Error(`orgs query failed: ${error.message}`);
  return (data ?? [])
    .filter((m) => m.organizations)
    .map((m) => ({
      ...(m.organizations as Omit<MyOrg, "role">),
      slug: String(m.organizations!.slug),
      role: m.role,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

/** The org for a URL slug plus the caller's role. 404 if the caller is not a member. */
export const getOrgContext = cache(async (slug: string, userId: string) => {
  const orgs = await listMyOrgs(userId);
  const mine = orgs.find((o) => o.slug === slug);
  if (!mine) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", mine.id)
    .single();
  if (error || !data) notFound();
  return { org: { ...data, slug: String(data.slug) }, role: mine.role };
});

export async function listMembers(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("org_roster", { p_org: orgId });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function listInvites(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_invites")
    .select(
      "id, email, phone, role, token, expires_at, accepted_at, created_at",
    )
    .eq("org_id", orgId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getLatestVerification(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("verification_requests")
    .select("id, status, notes, created_at, reviewed_at")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false })
    .limit(1);
  return data?.[0] ?? null;
}

export async function listPendingVerifications() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("verification_requests")
    .select(
      "id, documents, created_at, organizations(id, name, slug, type, registration_number, city, website, email, phone)",
    )
    .eq("status", "pending")
    .order("created_at");
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const withUrls = await Promise.all(
    rows.map(async (r) => {
      const { data: signed } = await supabase.storage
        .from("verification-docs")
        .createSignedUrls(r.documents, 600);
      return {
        id: r.id,
        created_at: r.created_at,
        org: r.organizations,
        files: (signed ?? []).map((s, i) => ({
          name: r.documents[i].split("/").pop() ?? "file",
          url: s.signedUrl ?? null,
        })),
      };
    }),
  );
  return withUrls;
}
