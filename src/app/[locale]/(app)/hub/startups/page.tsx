import { Rocket } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LOOKING_FOR, STAGES } from "@/features/hub/constants";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listStartups } from "@/server/queries/hub";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/hub/startups">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "hub.startups" });
  return { title: t("title"), robots: { index: false } };
}

export default async function StartupsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/hub/startups">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser("/hub/startups");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const stage =
    typeof sp.stage === "string" &&
    (STAGES as readonly string[]).includes(sp.stage)
      ? sp.stage
      : "";
  const looking =
    typeof sp.looking === "string" &&
    (LOOKING_FOR as readonly string[]).includes(sp.looking)
      ? sp.looking
      : "";
  const [t, rows] = await Promise.all([
    getTranslations("hub.startups"),
    listStartups(q, stage, looking),
  ]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Link
          href="/hub/startups/mine"
          className={buttonVariants({ className: "min-h-11" })}
        >
          {t("manage")}
        </Link>
      </div>
      <form
        role="search"
        className="grid gap-2 sm:grid-cols-[1fr_9rem_10rem_auto]"
      >
        <label htmlFor="st-q" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input
          id="st-q"
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="min-h-11"
        />
        <label htmlFor="st-stage" className="sr-only">
          {t("stage")}
        </label>
        <select
          id="st-stage"
          name="stage"
          defaultValue={stage}
          className="min-h-11 rounded-lg border bg-background px-2 text-sm"
        >
          <option value="">{t("allStages")}</option>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {t(`stages.${s}`)}
            </option>
          ))}
        </select>
        <label htmlFor="st-look" className="sr-only">
          {t("lookingFor")}
        </label>
        <select
          id="st-look"
          name="looking"
          defaultValue={looking}
          className="min-h-11 rounded-lg border bg-background px-2 text-sm"
        >
          <option value="">{t("anyNeed")}</option>
          {LOOKING_FOR.map((s) => (
            <option key={s} value={s}>
              {t(`looking.${s}`)}
            </option>
          ))}
        </select>
        <Button type="submit" className="min-h-11">
          {t("search")}
        </Button>
      </form>
      {rows.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((s) => (
            <li key={s.id}>
              <Link
                href={`/hub/startups/${s.slug}`}
                className="block space-y-1 rounded-xl border bg-card p-4 hover:bg-muted/40"
              >
                <span className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-semibold">{s.name}</span>
                  <Badge variant="outline">
                    {t(`stages.${s.stage as "idea"}`)}
                  </Badge>
                </span>
                <span className="block text-sm">{s.tagline}</span>
                <span className="block text-xs text-muted-foreground">
                  {[s.sector, s.city].filter(Boolean).join(" · ")}
                  {s.looking_for.length
                    ? ` · ${t("lookingFor")}: ${s.looking_for.map((k) => t(`looking.${k as "funding"}`)).join(", ")}`
                    : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
