import { OG_SIZE, ogCard } from "@/lib/og";
import { createPublicClient } from "@/server/supabase/public";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Carrera job";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id } = await params;
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const { data } = valid
    ? await createPublicClient()
        .from("jobs")
        .select("title, city")
        .eq("id", id)
        .eq("status", "published")
        .maybeSingle()
    : { data: null };
  return ogCard({
    title: data?.title ?? "Carrera",
    subtitle: data?.city,
    tagline: "Carrera · Learn. Prove. Work. Grow.",
  });
}
