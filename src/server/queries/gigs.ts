import "server-only";
import { createClient } from "../supabase/server";
import type { Person } from "./network";

export type GigListing = {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string | null;
  base_price_minor: number;
  currency: string;
  created_at: string;
  worker_id: string;
  worker: Person;
  rating: { avg: number; count: number };
};

export type GigDetail = Omit<GigListing, "created_at"> & {
  status: "active" | "paused";
  created_at: string;
  my_quote_id: string | null;
  reviews: {
    rating: number;
    body: string;
    created_at: string;
    reviewer: Person;
  }[];
};

export type MyGigListing = {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string | null;
  base_price_minor: number;
  currency: string;
  status: "active" | "paused";
  created_at: string;
};

export type QuoteRow = {
  id: string;
  status: string;
  total_minor: number | null;
  currency: string;
  created_at: string;
  listing_title: string;
  i_am_client: boolean;
  other: Person;
};

export type Milestone = {
  id: string;
  position: number;
  title: string;
  amount_minor: number;
  status:
    | "draft"
    | "pending"
    | "funded"
    | "delivered"
    | "released"
    | "refunded"
    | "disputed";
  delivery_note: string | null;
  dispute_reason: string | null;
  delivered_at: string | null;
  product_id: string | null;
};

export type QuoteDetail = {
  id: string;
  status:
    | "requested"
    | "quoted"
    | "accepted"
    | "declined"
    | "cancelled"
    | "completed";
  brief: string;
  total_minor: number | null;
  currency: string;
  delivery_days: number | null;
  note: string | null;
  created_at: string;
  quoted_at: string | null;
  listing_id: string;
  listing_title: string;
  client_id: string;
  worker_id: string;
  i_am_client: boolean;
  client: Person;
  worker: Person;
  milestones: Milestone[];
  reviews: { reviewer_id: string; rating: number; body: string }[];
};

export type Dispute = {
  id: string;
  title: string;
  amount_minor: number;
  currency: string;
  dispute_reason: string | null;
  delivery_note: string | null;
  delivered_at: string | null;
  quote_id: string;
  brief: string;
  client: Person;
  worker: Person;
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

export async function listGigs(q = "", category = ""): Promise<GigListing[]> {
  return (
    (await rpc<GigListing[]>("list_gigs", {
      p_q: q || null,
      p_category: category || null,
    })) ?? []
  );
}
export const getGig = (id: string) => rpc<GigDetail>("get_gig", { p_id: id });
export async function myGigListings(): Promise<MyGigListing[]> {
  return (await rpc<MyGigListing[]>("my_gig_listings")) ?? [];
}
export async function myGigQuotes(): Promise<QuoteRow[]> {
  return (await rpc<QuoteRow[]>("my_gig_quotes")) ?? [];
}
export const getGigQuote = (id: string) =>
  rpc<QuoteDetail>("get_gig_quote", { p_id: id });
export async function listGigDisputes(): Promise<Dispute[]> {
  return (await rpc<Dispute[]>("list_gig_disputes")) ?? [];
}
