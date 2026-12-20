import { getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { listActiveBanners } from "@/server/queries/admin";

/** Announcements managed in the admin console (CMS-lite). Renders nothing when none are active. */
export async function SiteBanners() {
  const [locale, banners] = await Promise.all([
    getLocale(),
    listActiveBanners(),
  ]);
  if (banners.length === 0) return null;
  const l = locale === "en" ? "en" : "fr";
  return (
    <div role="region" aria-label="Announcements" className="space-y-px">
      {banners.map((b) => {
        const text = b.message[l] ?? b.message.en;
        const cls = cn(
          "block px-4 py-2 text-center text-sm font-medium",
          b.level === "warning"
            ? "bg-highlight text-highlight-foreground"
            : "bg-secondary text-secondary-foreground",
        );
        if (!b.link)
          return (
            <p key={b.id} className={cls}>
              {text}
            </p>
          );
        return b.link.startsWith("/") ? (
          <Link key={b.id} href={b.link} className={cn(cls, "underline")}>
            {text}
          </Link>
        ) : (
          <a
            key={b.id}
            href={b.link}
            rel="noopener noreferrer"
            className={cn(cls, "underline")}
          >
            {text}
          </a>
        );
      })}
    </div>
  );
}
