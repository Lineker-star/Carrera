import { PartnerCourses } from "@/features/partners/partner-courses";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/brand/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { CourseCardView } from "@/features/academy/course-card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { listCategories, searchCourses } from "@/server/queries/academy";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/courses">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academy.catalog" });
  return {
    title: t("title"),
    description: t("subtitle"),
    alternates: { canonical: `/${locale}/courses` },
  };
}

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) || undefined;
const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base";

export default async function CatalogPage({
  params,
  searchParams,
}: PageProps<"/[locale]/courses">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const f = {
    q: one(sp.q),
    language: one(sp.language),
    level: one(sp.level),
    category: one(sp.category),
    price: one(sp.price),
    sort: one(sp.sort),
    page: Number(one(sp.page)) || 1,
  };
  const [t, tc, { courses, hasMore, page }, categories] = await Promise.all([
    getTranslations("academy.catalog"),
    getTranslations("academy.card"),
    searchCourses(f),
    listCategories(),
  ]);
  const l = (locale === "en" ? "en" : "fr") as "en" | "fr";
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, page: p }))
      if (v && !(k === "page" && v === 1)) u.set(k, String(v));
    return `/courses?${u.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:py-12">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form
        method="get"
        className="grid grid-cols-2 gap-x-2 gap-y-3 rounded-2xl border bg-card p-3 sm:gap-3 sm:rounded-xl sm:p-4 lg:grid-cols-6"
        role="search"
      >
        <div className="col-span-2 space-y-1">
          <label htmlFor="q" className="text-xs font-medium sm:text-sm">
            {t("search")}
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={f.q}
            className={selectCls}
            placeholder={t("placeholder")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="category" className="text-xs font-medium sm:text-sm">
            {t("category")}
          </label>
          <select
            id="category"
            name="category"
            defaultValue={f.category ?? ""}
            className={selectCls}
          >
            <option value="">{t("all")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name[l]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="level" className="text-xs font-medium sm:text-sm">
            {t("levelLabel")}
          </label>
          <select
            id="level"
            name="level"
            defaultValue={f.level ?? ""}
            className={selectCls}
          >
            <option value="">{t("all")}</option>
            {(["beginner", "intermediate", "advanced"] as const).map((v) => (
              <option key={v} value={v}>
                {tc(`level.${v}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="language" className="text-xs font-medium sm:text-sm">
            {t("languageLabel")}
          </label>
          <select
            id="language"
            name="language"
            defaultValue={f.language ?? ""}
            className={selectCls}
          >
            <option value="">{t("all")}</option>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="price" className="text-xs font-medium sm:text-sm">
            {t("priceLabel")}
          </label>
          <select
            id="price"
            name="price"
            defaultValue={f.price ?? ""}
            className={selectCls}
          >
            <option value="">{t("all")}</option>
            <option value="free">{tc("free")}</option>
            <option value="paid">{t("paid")}</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sort" className="text-xs font-medium sm:text-sm">
            {t("sortLabel")}
          </label>
          <select
            id="sort"
            name="sort"
            defaultValue={f.sort ?? "popular"}
            className={selectCls}
          >
            <option value="popular">{t("sort.popular")}</option>
            <option value="new">{t("sort.new")}</option>
            <option value="rating">{t("sort.rating")}</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="submit"
            className={cn(buttonVariants(), "min-h-11 w-full")}
          >
            {t("apply")}
          </button>
        </div>
      </form>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseCardView key={c.id} course={c} />
          ))}
        </ul>
      )}

      <PartnerCourses q={f.q} level={f.level} />

      {page > 1 || hasMore ? (
        <nav
          aria-label={t("pagination")}
          className="flex items-center justify-between"
        >
          {page > 1 ? (
            <Link
              href={qs(page - 1)}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          {hasMore ? (
            <Link
              href={qs(page + 1)}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("next")}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
