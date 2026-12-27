/** Partner platforms of the same group: ACADEXXA (courses, certificates) and One Village (jobs, services). */
export type PartnerKey = "acadexxa" | "onevillage";

const DEFAULTS: Record<PartnerKey, string> = {
  acadexxa: "https://app.acadexxa.online",
  onevillage: "https://www.onevillage.site",
};

const ALLOWED_HOSTS = new Set([
  "app.acadexxa.online",
  "www.onevillage.site",
  "onevillage.site",
]);

function base(key: PartnerKey): string {
  const env =
    key === "acadexxa"
      ? process.env.NEXT_PUBLIC_ACADEXXA_URL
      : process.env.NEXT_PUBLIC_ONEVILLAGE_URL;
  try {
    const u = new URL(env || DEFAULTS[key]);
    if (u.protocol === "https:" && ALLOWED_HOSTS.has(u.hostname))
      return u.origin;
  } catch {
    /* fall through to the default */
  }
  return DEFAULTS[key];
}

/** Outbound link to a partner page with attribution parameters. Path must start with "/". */
export function partnerUrl(
  key: PartnerKey,
  path = "/",
  campaign = "carrera",
): string {
  const u = new URL(path.startsWith("/") ? path : `/${path}`, base(key));
  u.searchParams.set("utm_source", "carrera");
  u.searchParams.set("utm_medium", "partner");
  u.searchParams.set("utm_campaign", campaign);
  return u.toString();
}

export const ACADEXXA_VERIFY_PATH = "/verify-certificate";

/** True when `raw` is an https URL on the partner's own domain. Used before storing any partner link. */
export function isPartnerUrl(key: PartnerKey, raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password) return false;
    return key === "acadexxa"
      ? u.hostname === "app.acadexxa.online"
      : u.hostname === "www.onevillage.site" ||
          u.hostname === "onevillage.site";
  } catch {
    return false;
  }
}

/** Extracts the ACADEXXA course slug from a course URL or a bare slug. */
export function acadexxaSlug(input: string): string | null {
  const v = input.trim();
  const bare = /^[a-z0-9][a-z0-9-]{1,120}$/.exec(v);
  if (bare) return v;
  if (!isPartnerUrl("acadexxa", v)) return null;
  const m = /^\/courses\/([a-z0-9][a-z0-9-]{1,120})\/?$/.exec(
    new URL(v).pathname,
  );
  return m?.[1] ?? null;
}

/** Adds attribution parameters to a stored partner link. Returns "#" if the link is not on the partner's domain. */
export function attributeUrl(
  key: PartnerKey,
  raw: string,
  campaign: string,
): string {
  if (!isPartnerUrl(key, raw)) return "#";
  const u = new URL(raw);
  u.searchParams.set("utm_source", "carrera");
  u.searchParams.set("utm_medium", "partner");
  u.searchParams.set("utm_campaign", campaign);
  return u.toString();
}
