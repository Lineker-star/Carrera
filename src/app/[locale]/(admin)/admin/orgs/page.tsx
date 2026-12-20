import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { ReviewCard } from "@/features/admin/review-card";
import { requirePlatformRole } from "@/server/auth/guards";
import { listPendingVerifications } from "@/server/queries/orgs";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/orgs">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin.orgs" });
  return { title: t("title") };
}

export default async function AdminOrgsPage({
  params,
}: PageProps<"/[locale]/admin/orgs">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const [t, format, queue] = await Promise.all([
    getTranslations("admin.orgs"),
    getFormatter(),
    listPendingVerifications(),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("subtitle", { count: queue.length })}
        </p>
      </div>
      {queue.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="space-y-4">
          {queue.map((q) => (
            <ReviewCard
              key={q.id}
              item={{
                ...q,
                createdLabel: format.dateTime(new Date(q.created_at), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
