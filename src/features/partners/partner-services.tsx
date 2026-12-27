import { ArrowUpRight, BadgeCheck, MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { attributeUrl, partnerUrl } from "@/lib/partners";
import { cn } from "@/lib/utils";
import { listPartnerServices } from "@/server/queries/partner-listings";

/** Verified local service providers from One Village. Renders nothing until the first sync has found some. */
export async function PartnerServices({
  city,
  q,
  limit = 6,
  className,
}: {
  city?: string;
  q?: string;
  limit?: number;
  className?: string;
}) {
  const { rows, total } = await listPartnerServices({ city, q, limit });
  if (rows.length === 0) return null;
  const t = await getTranslations("partners.onevillage");
  return (
    <section
      aria-labelledby="ov-services-h"
      className={cn("space-y-3", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="ov-services-h"
            className="flex items-center gap-2 text-lg font-bold"
          >
            <BadgeCheck className="size-5 text-primary" aria-hidden="true" />
            {t("servicesTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("servicesIntro")}</p>
        </div>
        <a
          href={partnerUrl("onevillage", "/", "services_all")}
          target="_blank"
          rel="noopener"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "min-h-11",
          )}
        >
          {t("browseAll")}
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
      <ul className="hscroll sm:grid sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((s) => (
          <li key={s.id} className="w-[78%] shrink-0 sm:w-auto">
            <a
              href={attributeUrl("onevillage", s.url, "partner_service")}
              target="_blank"
              rel="noopener"
              className="block h-full card-hover space-y-1.5 rounded-2xl border bg-card p-4"
            >
              <span className="line-clamp-2 block text-sm font-semibold">
                {s.title}
              </span>
              {s.city ? (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {s.city}
                </span>
              ) : null}
              {s.summary ? (
                <span className="line-clamp-2 block text-xs">{s.summary}</span>
              ) : null}
              <span className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-primary">
                {t("viewProfile")}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </span>
            </a>
          </li>
        ))}
      </ul>
      {total > rows.length ? (
        <p className="text-xs text-muted-foreground">
          {t("moreServices", { count: total - rows.length })}
        </p>
      ) : null}
    </section>
  );
}
