import { ArrowUpRight, GraduationCap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { partnerUrl } from "@/lib/partners";
import { cn } from "@/lib/utils";
import { listPartnerCourses } from "@/server/queries/partners";

/** "More training from ACADEXXA": link-out cards from the mirrored partner catalogue. */
export async function PartnerCourses({
  q,
  level,
}: {
  q?: string;
  level?: string;
}) {
  const [t, tl, { rows, total }] = await Promise.all([
    getTranslations("partners.acadexxa"),
    getTranslations("partners.levels"),
    listPartnerCourses({ q, level, limit: 6 }),
  ]);
  const all = partnerUrl("acadexxa", "/courses", "catalogue");
  return (
    <section
      aria-labelledby="acadexxa-h"
      className="space-y-4 rounded-3xl border bg-surface bg-wash p-5 shadow-soft md:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2
            id="acadexxa-h"
            className="flex items-center gap-2 text-xl font-bold"
          >
            <GraduationCap className="size-5 text-primary" aria-hidden="true" />
            {t("title")}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t("intro")}
          </p>
        </div>
        <a
          href={all}
          target="_blank"
          rel="noopener"
          className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
        >
          {t("browseAll")}
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((c) => (
            <li key={c.id}>
              <a
                href={partnerUrl("acadexxa", `/courses/${c.slug}`, "course")}
                target="_blank"
                rel="noopener"
                className="block h-full card-hover space-y-1 rounded-2xl border bg-card p-4"
              >
                <span className="block text-sm font-semibold">{c.title}</span>
                <span className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  {c.domain ? <span>{c.domain}</span> : null}
                  {c.level ? <span>{tl(c.level as "beginner")}</span> : null}
                </span>
                <span className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-primary">
                  {t("open")}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {total > rows.length ? (
        <p className="text-xs text-muted-foreground">
          {t("more", { count: total - rows.length })}
        </p>
      ) : null}
    </section>
  );
}
