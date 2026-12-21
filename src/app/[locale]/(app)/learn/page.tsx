import { PartnerBanner } from "@/features/partners/partner-banner";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import { listMyEnrollments } from "@/server/queries/academy";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/learn">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academy.learn" });
  return { title: t("title") };
}

export default async function LearnPage({
  params,
}: PageProps<"/[locale]/learn">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { user } = await requireOnboardedUser("/learn");
  const [t, items] = await Promise.all([
    getTranslations("academy.learn"),
    listMyEnrollments(user.id),
  ]);
  return (
    <div className="max-w-6xl space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <Link
          href="/studio"
          className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
        >
          {t("teach")}
        </Link>
      </header>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-muted-foreground">{t("empty")}</p>
          <Link
            href="/courses"
            className={cn(buttonVariants(), "mt-4 min-h-11")}
          >
            {t("browse")}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {items.map((e) => (
            <li key={e.id} className="rounded-xl border bg-card p-4">
              <Link
                href={`/learn/${e.courses!.slug}`}
                className="font-semibold hover:underline"
              >
                {e.courses!.title}
              </Link>
              <div className="mt-2 flex items-center gap-3">
                <div
                  role="progressbar"
                  aria-label={t("progress")}
                  aria-valuenow={Math.round(Number(e.progress_pct))}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full bg-brand"
                    style={{ width: `${Number(e.progress_pct)}%` }}
                  />
                </div>
                <span className="text-xs tabular-nums">
                  {Math.round(Number(e.progress_pct))}%
                </span>
              </div>
              {e.completed_at ? (
                <p className="mt-1 text-xs font-medium text-brand-text">
                  {t("completed")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <PartnerBanner variant="learn" />
    </div>
  );
}
