import "server-only";
import { createPublicClient } from "../supabase/public";
import { createClient } from "../supabase/server";

export type RecPerson = {
  id: string;
  name: string | null;
  handle: string | null;
  headline: string | null;
};
export type PublicRecommendation = {
  id: string;
  person: RecPerson;
  relationship: string;
  body: string;
  created_at: string;
};
export type MyRecommendation = PublicRecommendation & {
  status: "pending" | "visible" | "hidden";
};

export async function getPublicRecommendations(
  userId: string,
): Promise<PublicRecommendation[]> {
  const db = createPublicClient();
  const { data } = await db.rpc("public_recommendations", { p_user: userId });
  return (data as unknown as PublicRecommendation[] | null) ?? [];
}

export async function getMyRecommendations(): Promise<{
  received: MyRecommendation[];
  given: MyRecommendation[];
}> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_recommendations");
  const d = data as unknown as {
    received: MyRecommendation[];
    given: MyRecommendation[];
  } | null;
  return { received: d?.received ?? [], given: d?.given ?? [] };
}
