import { publicEnv } from "./env";

/** Public URL of an organisation logo stored in the `org-assets` bucket. */
export function orgLogoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/org-assets/${path}`;
}
