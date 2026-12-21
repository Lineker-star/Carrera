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
