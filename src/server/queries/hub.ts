import "server-only";
import { createClient } from "../supabase/server";
import type { Person } from "./network";

export type Bilingual = { en: string; fr: string };

export type Resource = {
  id: string;
  slug: string;
  kind: "guide" | "template" | "tool";
  title: Bilingual;
  summary: Bilingual;
  body: Bilingual;
  tags: string[];
  published: boolean;
};

export type Funding = {
  id: string;
  kind: "grant" | "competition" | "investor" | "loan" | "accelerator";
  organization: string;
  title: Bilingual;
  description: Bilingual;
  amount_min_minor: number | null;
  amount_max_minor: number | null;
  currency: string;
  deadline: string | null;
  link: string;
  sectors: string[];
  verified_on: string;
  published: boolean;
};

export type StartupRow = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  stage: string;
  sector: string | null;
  city: string | null;
  looking_for: string[];
  created_at: string;
  owner: Person;
};

export type StartupDetail = Omit<StartupRow, "owner"> & {
  description: string;
  website: string | null;
  status: "published" | "hidden";
  owner_id: string;
  owner: Person;
};

export type MyStartup = Omit<StartupDetail, "owner" | "owner_id"> & {
  hidden_reason: string | null;
};

export type Cofounder = {
  id: string;
  name: string | null;
  headline: string;
  bio: string;
  skills: string[];
  sector: string | null;
  commitment: "full_time" | "part_time" | "weekends";
};

export type CofounderProfile = {
  user_id: string;
  headline: string;
  bio: string;
  skills: string[];
  sector: string | null;
  commitment: "full_time" | "part_time" | "weekends";
  active: boolean;
};

export type Investor = {
  id: string;
  firm: string;
  bio: string;
  sectors: string[];
  stages: string[];
  ticket_min_minor: number | null;
  ticket_max_minor: number | null;
  currency: string;
  website: string | null;
};

export type InvestorProfile = Investor & {
  user_id: string;
  verification: "pending" | "verified" | "rejected";
};

export type InvestorApplication = Investor & {
  verification: string;
  created_at: string;
  person: Person;
};

export type Intro = {
  id: string;
  kind: "cofounder" | "investor";
  status: "pending" | "accepted" | "declined";
  message: string;
  created_at: string;
  incoming: boolean;
  other: Person;
  startup_name: string | null;
};

async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) return null;
  return (data ?? null) as T | null;
}

export async function listResources(all = false): Promise<Resource[]> {
  const supabase = await createClient();
  let q = supabase
    .from("hub_resources")
    .select("id, slug, kind, title, summary, body, tags, published")
    .order("created_at", { ascending: false });
  if (!all) q = q.eq("published", true);
  const { data } = await q;
  return (data ?? []) as unknown as Resource[];
}

export async function getResource(slug: string): Promise<Resource | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hub_resources")
    .select("id, slug, kind, title, summary, body, tags, published")
    .eq("slug", slug)
    .maybeSingle();
  return (data ?? null) as unknown as Resource | null;
}

export async function listFunding(all = false): Promise<Funding[]> {
  const supabase = await createClient();
  let q = supabase
    .from("funding_opportunities")
    .select(
      "id, kind, organization, title, description, amount_min_minor, amount_max_minor, currency, deadline, link, sectors, verified_on, published",
    )
    .order("deadline", { ascending: true, nullsFirst: false });
  if (!all) q = q.eq("published", true);
  const { data } = await q;
  return (data ?? []) as unknown as Funding[];
}

export async function listStartups(
  q = "",
  stage = "",
  looking = "",
): Promise<StartupRow[]> {
  return (
    (await rpc<StartupRow[]>("list_startups", {
      p_q: q || null,
      p_stage: stage || null,
      p_looking: looking || null,
    })) ?? []
  );
}
export const getStartup = (slug: string) =>
  rpc<StartupDetail>("get_startup", { p_slug: slug });
export async function myStartups(): Promise<MyStartup[]> {
  return (await rpc<MyStartup[]>("my_startups")) ?? [];
}
export async function listCofounders(q = ""): Promise<Cofounder[]> {
  return (await rpc<Cofounder[]>("list_cofounders", { p_q: q || null })) ?? [];
}
export const myCofounderProfile = () =>
  rpc<CofounderProfile>("my_cofounder_profile");
export async function listInvestors(): Promise<Investor[]> {
  return (await rpc<Investor[]>("list_investors")) ?? [];
}
export const myInvestorProfile = () =>
  rpc<InvestorProfile>("my_investor_profile");
export async function myIntros(): Promise<Intro[]> {
  return (await rpc<Intro[]>("my_intros")) ?? [];
}
export async function investorApplications(): Promise<InvestorApplication[]> {
  return (
    (await rpc<InvestorApplication[]>("admin_list_investor_applications")) ?? []
  );
}
