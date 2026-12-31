import { ExternalLink, Layers } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIVE_TYPES, type LiveType } from "@/features/admin/live-types";
import { RemoveContent } from "@/features/admin/remove-content";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requirePlatformRole } from "@/server/auth/guards";
import { LIVE_PAGE, listLiveContent } from "@/server/queries/moderation";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/live">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.live" });
  return { title: t("title"), robots: { index: false } };
}

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminLivePage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/live">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const sp = await searchParams;
  const type: LiveType =
    LIVE_TYPES.find((x) => x === one(sp.type)) ?? LIVE_TYPES[0];
  const q = one(sp.q).trim().slice(0, 80);
  const page = Math.min(
    Math.max(Number.parseInt(one(sp.page), 10) || 1, 1),
    400,
  );
  const [t, format, { rows, total }] = await Promise.all([
    getTranslations("admin.live"),
    getFormatter(),
    listLiveContent(type, q, page),
  ]);
  const href = (p: number) => ({
    pathname: "/admin/live",
    query: { type, ...(q ? { q } : {}), page: String(p) },
  });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">{t("subtitle")}</p>
      </div>
      <nav aria-label={t("types")}>
        <ul className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {LIVE_TYPES.map((x) => (
            <li key={x} className="shrink-0">
              <Link
                href={{ pathname: "/admin/live", query: { type: x } }}
                aria-current={x === type ? "page" : undefined}
                className={cn(
                  buttonVariants({
                    variant: x === type ? "default" : "outline",
                  }),
                  "min-h-11 rounded-full",
                )}
              >
                {t(`type.${x}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <form method="get" role="search" className="flex max-w-xl gap-2">
        <input type="hidden" name="type" value={type} />
        <Input
          name="q"
          type="search"
          defaultValue={q}
          aria-label={t("search")}
          placeholder={t("search")}
          className="min-h-11"
        />
        <button className={cn(buttonVariants(), "min-h-11")}>
          {t("searchCta")}
        </button>
      </form>
      {rows.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={q ? t("noMatch") : t("empty")}
          description={q ? undefined : t("emptyBody")}
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {t("count", { count: total })}
          </p>
          <ul className="space-y-3">
            {rows.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <Link
                    href={r.link}
                    className="inline-flex items-start gap-1 font-medium hover:underline"
                  >
                    <span className="line-clamp-2">{r.label}</span>
                    <ExternalLink
                      className="mt-1 size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {[
                      r.owner,
                      format.dateTime(new Date(r.created_at), {
                        dateStyle: "medium",
                      }),
                      r.status === "paused" ? t("paused") : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <RemoveContent type={type} id={r.id} label={r.label} />
              </li>
            ))}
          </ul>
        </>
      )}
      {page > 1 || page * LIVE_PAGE < total ? (
        <nav aria-label={t("pages")} className="flex justify-between">
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
            >
              {t("prev")}
            </Link>
          ) : (
            <span />
          )}
          {page * LIVE_PAGE < total ? (
            <Link
              href={href(page + 1)}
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
