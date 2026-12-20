import type { MetadataRoute } from "next";
import { publicSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const base = publicSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // signed-in areas, APIs and auth flows hold no public content
        disallow: [
          "/api/",
          "/auth/",
          "/*/admin",
          "/*/settings",
          "/*/dashboard",
          "/*/messages",
          "/*/org/",
          "/*/studio",
          "/*/sign-in",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
