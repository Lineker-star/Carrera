import { OG_SIZE, ogCard } from "@/lib/og";
import { createPublicClient } from "@/server/supabase/public";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Carreraa course";

export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const { data } = await createPublicClient()
    .from("courses")
    .select("title, subtitle")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return ogCard({
    title: data?.title ?? "Carreraa",
    subtitle: data?.subtitle,
    tagline: "Carreraa · Learn. Prove. Work. Grow.",
  });
}
