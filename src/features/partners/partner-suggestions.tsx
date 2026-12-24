import { ArrowUpRight, GraduationCap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { partnerUrl } from "@/lib/partners";
import { suggestPartnerCourses } from "@/server/queries/partners";

/** "Get ready on ACADEXXA": free courses related to a role's skills, link-out only. */
export async function PartnerSuggestions({ terms }: { terms: string[] }) {
  const rows = await suggestPartnerCourses(terms, 3);
  if (rows.length === 0) return null;
  const t = await getTranslations("partners.suggest");
  return (
    <section
      aria-labelledby="prep-h"
      className="space-y-3 rounded-2xl border bg-surface bg-wash p-4"
    >
      <h2 id="prep-h" className="flex items-center gap-2 text-lg font-semibold">
        <GraduationCap className="size-5 text-primary" aria-hidden="true" />
        {t("title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("body")}</p>
      <ul className="grid gap-2 sm:grid-cols-3">
        {rows.map((c) => (
          <li key={c.id}>
            <a
              href={partnerUrl("acadexxa", `/courses/${c.slug}`, "job_prep")}
              target="_blank"
              rel="noopener"
              className="block h-full card-hover space-y-1 rounded-xl border bg-card p-3 text-sm"
            >
              <span className="block font-medium">{c.title}</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                {t("open")}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
