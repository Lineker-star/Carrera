import { ArrowUpRight, Briefcase, MapPin } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { attributeUrl, partnerUrl } from "@/lib/partners";
import { cn } from "@/lib/utils";
import { listPartnerJobs } from "@/server/queries/partner-listings";

/** Jobs curated by the Carreraa team that candidates apply for on One Village. Renders nothing when there are none. */
export async function PartnerJobs({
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
  const rows = await listPartnerJobs({ city, q, limit });
  if (rows.length === 0) return null;
  const [t, tj, format] = await Promise.all([
    getTranslations("partners.onevillage"),
    getTranslations("jobs"),
    getFormatter(),
  ]);
  return (
    <section aria-labelledby="ov-jobs-h" className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="ov-jobs-h"
            className="flex items-center gap-2 text-lg font-bold"
          >
            <Briefcase className="size-5 text-primary" aria-hidden="true" />
            {t("jobsTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("jobsIntro")}</p>
        </div>
        <a
          href={partnerUrl("onevillage", "/", "jobs_all")}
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
        {rows.map((j) => (
          <li key={j.id} className="w-[78%] shrink-0 sm:w-auto">
            <a
              href={attributeUrl("onevillage", j.url, "partner_job")}
              target="_blank"
              rel="noopener"
              className="block h-full card-hover space-y-1.5 rounded-2xl border bg-card p-4"
            >
              <span className="block text-sm font-semibold">{j.title}</span>
              <span className="block text-xs text-muted-foreground">
                {j.employer}
                {j.job_type
                  ? ` · ${tj(`types.${j.job_type}` as "types.full_time")}`
                  : ""}
              </span>
              {j.city ? (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {j.city}
                </span>
              ) : null}
              {j.summary ? (
                <span className="line-clamp-2 block text-xs">{j.summary}</span>
              ) : null}
              <span className="flex items-center justify-between pt-1 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-primary">
                  {t("applyOn")}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </span>
                {j.closes_on ? (
                  <span className="text-muted-foreground">
                    {t("closes", {
                      date: format.dateTime(new Date(j.closes_on), {
                        dateStyle: "medium",
                      }),
                    })}
                  </span>
                ) : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
